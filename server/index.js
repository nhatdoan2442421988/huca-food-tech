import express from 'express';
import cors from 'cors';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  dbGet, dbAll, dbRun, initDatabase, isPg, nowLocal, plusDaysDate, hashPassword, verifyPassword
} from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3001;
const TOKEN_SECRET = process.env.TOKEN_SECRET || 'huca-food-tech-secret-2027';

function createToken(payload) {
  const data = Buffer.from(JSON.stringify({ ...payload, exp: Date.now() + 7 * 24 * 3600 * 1000 })).toString('base64url');
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifyToken(token) {
  if (!token || !token.includes('.')) return null;
  const [data, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', TOKEN_SECRET).update(data).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
    if (parsed.exp && Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

async function requireAuth(req, res, next) {
  if (req.path === '/auth/login') return next();
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  const decoded = verifyToken(token);
  if (!decoded) return res.status(401).json({ error: 'Phiên đăng nhập hết hạn hoặc chưa đăng nhập' });
  try {
    const user = await dbGet('SELECT id, username, role, staff_id, full_name, is_active FROM users WHERE id = ?', decoded.id);
    if (!user || !user.is_active) return res.status(401).json({ error: 'Tài khoản không hợp lệ hoặc đã bị khóa' });
    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Bạn không có quyền thực hiện thao tác này' });
    }
    next();
  };
}

app.use('/api', requireAuth);

// Director account is strictly read-only
app.use('/api', (req, res, next) => {
  if (req.user?.role === 'director' && req.method !== 'GET' && req.path !== '/auth/change-password') {
    return res.status(403).json({ error: 'Tài khoản Giám đốc chỉ có quyền xem, không được phép thay đổi dữ liệu' });
  }
  next();
});

// Automatic audit logging for every data entry / modification
app.use('/api', (req, res, next) => {
  if (!req.user || req.method === 'GET' || req.path === '/auth/login') return next();
  res.on('finish', async () => {
    if (res.statusCode >= 200 && res.statusCode < 400) {
      try {
        const b = req.body || {};
        const detail = b.title || b.name || b.log_date || b.username || b.status || b.reason || '';
        const summary = detail ? String(detail).slice(0, 120) : '';
        await dbRun(
          'INSERT INTO audit_logs (user_id, username, full_name, role, method, path, summary, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
          req.user.id, req.user.username, req.user.full_name, req.user.role, req.method, req.path, summary, nowLocal()
        );
      } catch (e) {
        console.error('Audit log error:', e.message);
      }
    }
  });
  next();
});

function handleError(res, err) {
  console.error(err);
  const msg = err.message || 'Lỗi xử lý dữ liệu';
  const status = msg.includes('UNIQUE') || msg.includes('duplicate key') ? 409 : 400;
  res.status(status).json({ error: msg });
}

// ==================== AUTH & USERS ====================
app.post('/api/auth/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) return res.status(400).json({ error: 'Vui lòng nhập tên đăng nhập và mật khẩu' });
    const row = await dbGet('SELECT * FROM users WHERE username = ?', username.trim());
    if (!row || !row.is_active || !verifyPassword(password, row.password_hash)) {
      return res.status(401).json({ error: 'Sai tên đăng nhập hoặc mật khẩu' });
    }
    const user = { id: row.id, username: row.username, role: row.role, staff_id: row.staff_id, full_name: row.full_name };
    res.json({ token: createToken(user), user });
  } catch (err) {
    handleError(res, err);
  }
});

app.get('/api/auth/me', (req, res) => {
  res.json({ user: req.user });
});

app.post('/api/auth/change-password', async (req, res) => {
  try {
    const { old_password, new_password } = req.body;
    if (!old_password || !new_password || new_password.length < 4) {
      return res.status(400).json({ error: 'Mật khẩu mới phải có ít nhất 4 ký tự' });
    }
    const row = await dbGet('SELECT * FROM users WHERE id = ?', req.user.id);
    if (!verifyPassword(old_password, row.password_hash)) {
      return res.status(400).json({ error: 'Mật khẩu hiện tại không đúng' });
    }
    await dbRun('UPDATE users SET password_hash = ? WHERE id = ?', hashPassword(new_password), req.user.id);
    res.json({ ok: true });
  } catch (err) {
    handleError(res, err);
  }
});

app.get('/api/users', requireRole('admin'), async (req, res) => {
  try {
    const rows = await dbAll(`
      SELECT u.id, u.username, u.role, u.staff_id, u.full_name,
             COALESCE(NULLIF(u.phone, ''), s.phone, '') as phone,
             COALESCE(NULLIF(u.address, ''), s.address, '') as address,
             COALESCE(NULLIF(u.start_date, ''), s.start_date, '') as start_date,
             u.is_active, u.created_at,
             s.code as staff_code, s.role as staff_role
      FROM users u
      LEFT JOIN staff s ON u.staff_id = s.id
      ORDER BY CASE u.role WHEN 'admin' THEN 1 WHEN 'director' THEN 2 WHEN 'manager' THEN 3 ELSE 4 END, u.id ASC
    `);
    res.json(rows);
  } catch (err) {
    handleError(res, err);
  }
});

app.post('/api/users', requireRole('admin'), async (req, res) => {
  try {
    const { username, password, role = 'staff', staff_id = null, full_name, phone = '', address = '', start_date = '' } = req.body;
    if (!username || !password || !full_name) return res.status(400).json({ error: 'Thiếu tên đăng nhập, mật khẩu hoặc họ tên' });
    const info = await dbRun(
      'INSERT INTO users (username, password_hash, role, staff_id, full_name, phone, address, start_date, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      username.trim(), hashPassword(password), role, staff_id || null, full_name.trim(), phone.trim(), address.trim(), start_date, nowLocal()
    );
    if (staff_id) {
      await dbRun(
        'UPDATE staff SET phone = COALESCE(NULLIF(?, \'\'), phone), address = COALESCE(NULLIF(?, \'\'), address), start_date = COALESCE(NULLIF(?, \'\'), start_date) WHERE id = ?',
        phone.trim(), address.trim(), start_date, staff_id
      );
    }
    res.status(201).json(await dbGet('SELECT id, username, role, staff_id, full_name, phone, address, start_date, is_active, created_at FROM users WHERE id = ?', info.lastInsertRowid));
  } catch (err) {
    handleError(res, err);
  }
});

app.put('/api/users/:id', requireRole('admin'), async (req, res) => {
  try {
    const existing = await dbGet('SELECT * FROM users WHERE id = ?', req.params.id);
    if (!existing) return res.status(404).json({ error: 'Không tìm thấy tài khoản' });
    const {
      role = existing.role,
      staff_id = existing.staff_id,
      full_name = existing.full_name,
      phone = existing.phone || '',
      address = existing.address || '',
      start_date = existing.start_date || '',
      is_active = existing.is_active,
      password,
    } = req.body;
    if (existing.username === 'admin' && (is_active === 0 || is_active === false)) {
      return res.status(400).json({ error: 'Không thể khóa tài khoản admin mặc định' });
    }
    const newHash = password ? hashPassword(password) : existing.password_hash;
    await dbRun(
      'UPDATE users SET role = ?, staff_id = ?, full_name = ?, phone = ?, address = ?, start_date = ?, is_active = ?, password_hash = ? WHERE id = ?',
      role, staff_id || null, full_name, phone.trim(), address.trim(), start_date, is_active ? 1 : 0, newHash, req.params.id
    );
    if (staff_id) {
      await dbRun(
        'UPDATE staff SET phone = COALESCE(NULLIF(?, \'\'), phone), address = COALESCE(NULLIF(?, \'\'), address), start_date = COALESCE(NULLIF(?, \'\'), start_date) WHERE id = ?',
        phone.trim(), address.trim(), start_date, staff_id
      );
    }
    res.json(await dbGet('SELECT id, username, role, staff_id, full_name, phone, address, start_date, is_active, created_at FROM users WHERE id = ?', req.params.id));
  } catch (err) {
    handleError(res, err);
  }
});

app.delete('/api/users/:id', requireRole('admin'), async (req, res) => {
  try {
    const existing = await dbGet('SELECT * FROM users WHERE id = ?', req.params.id);
    if (existing?.username === 'admin') return res.status(400).json({ error: 'Không thể xóa tài khoản admin mặc định' });
    await dbRun('DELETE FROM users WHERE id = ?', req.params.id);
    res.json({ deleted: true });
  } catch (err) {
    handleError(res, err);
  }
});

// ==================== LEAVE REQUESTS (NGHỈ PHÉP) ====================
app.get('/api/leaves/summary', async (req, res) => {
  try {
    const year = req.query.year || new Date().toISOString().slice(0, 4);
    let staffSql = "SELECT id, code, name, role, COALESCE(annual_leave_quota, 12) as annual_leave_quota FROM staff WHERE status = 'active'";
    const params = [];
    if (req.user.role === 'staff' && req.user.staff_id) {
      staffSql += ' AND id = ?';
      params.push(req.user.staff_id);
    }
    staffSql += " ORDER BY CASE role WHEN 'Trưởng phòng' THEN 1 WHEN 'Phó phòng' THEN 2 ELSE 3 END, id ASC";
    const staffRows = await dbAll(staffSql, ...params);

    const leaveAgg = await dbAll(`
      SELECT
        COALESCE(l.staff_id, u.staff_id) as sid,
        SUM(CASE WHEN l.status = 'approved' THEN l.days ELSE 0 END) as used_days,
        SUM(CASE WHEN l.status = 'pending' THEN l.days ELSE 0 END) as pending_days
      FROM leave_requests l
      JOIN users u ON l.user_id = u.id
      WHERE substr(l.start_date, 1, 4) = ?
      GROUP BY COALESCE(l.staff_id, u.staff_id)
    `, year);

    const aggMap = new Map(leaveAgg.map((r) => [r.sid, r]));
    const summary = staffRows.map((s) => {
      const a = aggMap.get(s.id) || { used_days: 0, pending_days: 0 };
      const used = Number(a.used_days || 0);
      const pending = Number(a.pending_days || 0);
      const quota = Number(s.annual_leave_quota || 12);
      return {
        staff_id: s.id, code: s.code, name: s.name, role: s.role,
        annual_leave_quota: quota, used_days: used, pending_days: pending,
        remaining_days: Number((quota - used).toFixed(1)),
      };
    });
    res.json({ year, summary });
  } catch (err) {
    handleError(res, err);
  }
});

app.get('/api/leaves', async (req, res) => {
  try {
    let sql = `
      SELECT l.*, u.full_name as requester_name, u.username as requester_username,
             s.code as staff_code, s.role as staff_role,
             r.full_name as reviewer_name
      FROM leave_requests l
      JOIN users u ON l.user_id = u.id
      LEFT JOIN staff s ON l.staff_id = s.id
      LEFT JOIN users r ON l.reviewed_by = r.id
    `;
    const params = [];
    if (req.user.role === 'staff') {
      sql += ' WHERE l.user_id = ?';
      params.push(req.user.id);
    }
    sql += " ORDER BY CASE l.status WHEN 'pending' THEN 0 ELSE 1 END, l.created_at DESC";
    res.json(await dbAll(sql, ...params));
  } catch (err) {
    handleError(res, err);
  }
});

app.post('/api/leaves', async (req, res) => {
  try {
    const { leave_type = 'Nghỉ phép năm', start_date, end_date, days = 1, reason } = req.body;
    if (!start_date || !end_date || !reason) return res.status(400).json({ error: 'Vui lòng nhập đầy đủ ngày nghỉ và lý do' });
    const info = await dbRun(
      'INSERT INTO leave_requests (user_id, staff_id, leave_type, start_date, end_date, days, reason, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      req.user.id, req.user.staff_id || null, leave_type, start_date, end_date, Number(days), reason.trim(), nowLocal()
    );
    res.status(201).json(await dbGet('SELECT * FROM leave_requests WHERE id = ?', info.lastInsertRowid));
  } catch (err) {
    handleError(res, err);
  }
});

app.put('/api/leaves/:id/review', requireRole('admin', 'manager'), async (req, res) => {
  try {
    const { status, review_note = '' } = req.body;
    if (!['approved', 'rejected'].includes(status)) return res.status(400).json({ error: 'Trạng thái duyệt không hợp lệ' });
    await dbRun(
      'UPDATE leave_requests SET status = ?, reviewed_by = ?, review_note = ?, reviewed_at = ? WHERE id = ?',
      status, req.user.id, review_note, nowLocal(), req.params.id
    );
    res.json(await dbGet('SELECT * FROM leave_requests WHERE id = ?', req.params.id));
  } catch (err) {
    handleError(res, err);
  }
});

app.delete('/api/leaves/:id', async (req, res) => {
  try {
    const existing = await dbGet('SELECT * FROM leave_requests WHERE id = ?', req.params.id);
    if (!existing) return res.status(404).json({ error: 'Không tìm thấy đơn nghỉ phép' });
    if (req.user.role !== 'admin' && (existing.user_id !== req.user.id || existing.status !== 'pending')) {
      return res.status(403).json({ error: 'Không có quyền xóa đơn nghỉ phép này' });
    }
    await dbRun('DELETE FROM leave_requests WHERE id = ?', req.params.id);
    res.json({ deleted: true });
  } catch (err) {
    handleError(res, err);
  }
});

// ==================== DASHBOARD ====================
app.get('/api/dashboard', async (req, res) => {
  try {
    const month = req.query.month || new Date().toISOString().slice(0, 7);
    const staffCountRow = await dbGet("SELECT COUNT(*) as total FROM staff WHERE status = 'active'");
    const eqStats = await dbGet(`
      SELECT
        COUNT(*) as total,
        SUM(CASE WHEN status = 'running' THEN 1 ELSE 0 END) as running,
        SUM(CASE WHEN status = 'incident' THEN 1 ELSE 0 END) as incident,
        SUM(CASE WHEN status = 'maintenance' THEN 1 ELSE 0 END) as maintenance,
        SUM(CASE WHEN status = 'stopped' THEN 1 ELSE 0 END) as stopped
      FROM equipment
    `);
    const taskStats = await dbGet(`
      SELECT
        COUNT(*) as total,
        SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending,
        SUM(CASE WHEN status = 'in_progress' THEN 1 ELSE 0 END) as in_progress,
        SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed
      FROM tasks
    `);
    const openIncidents = await dbAll(`
      SELECT i.*, e.code as equipment_code, e.name as equipment_name, e.category as equipment_category, s.name as assignee_name
      FROM incidents i
      JOIN equipment e ON i.equipment_id = e.id
      LEFT JOIN staff s ON i.assigned_to = s.id
      WHERE i.status != 'resolved'
      ORDER BY CASE i.severity WHEN 'critical' THEN 1 WHEN 'high' THEN 2 WHEN 'medium' THEN 3 ELSE 4 END, i.reported_at DESC
    `);
    const lowStockParts = await dbAll('SELECT * FROM spare_parts WHERE quantity <= min_stock ORDER BY (quantity - min_stock) ASC');
    const opSummary = await dbGet(`
      SELECT
        COALESCE(SUM(run_hours), 0) as total_run_hours,
        COALESCE(SUM(repair_hours), 0) as total_repair_hours,
        COALESCE(SUM(maintenance_hours), 0) as total_maintenance_hours
      FROM operation_logs
      WHERE month = ?
    `, month);
    const dueMaintenance = await dbAll(`
      SELECT m.*, e.code as equipment_code, e.name as equipment_name, s.name as assignee_name
      FROM maintenance_schedules m
      JOIN equipment e ON m.equipment_id = e.id
      LEFT JOIN staff s ON m.assigned_to = s.id
      WHERE m.next_due_date <= ?
      ORDER BY m.next_due_date ASC
    `, plusDaysDate(3));

    res.json({
      month,
      staffCount: Number(staffCountRow.total || 0),
      equipment: eqStats,
      tasks: taskStats,
      openIncidents,
      lowStockParts,
      operationSummary: opSummary,
      dueMaintenance,
    });
  } catch (err) {
    handleError(res, err);
  }
});

// ==================== STAFF ====================
app.get('/api/staff', async (req, res) => {
  try {
    const canViewPersonal = ['admin', 'manager', 'director'].includes(req.user.role);
    const rows = await dbAll(`
      SELECT staff.*,
        (SELECT COUNT(*) FROM tasks WHERE assigned_to = staff.id AND status != 'completed') as active_tasks,
        (SELECT COUNT(*) FROM tasks WHERE assigned_to = staff.id AND status = 'completed') as completed_tasks
      FROM staff
      ORDER BY CASE role WHEN 'Trưởng phòng' THEN 1 WHEN 'Phó phòng' THEN 2 ELSE 3 END, id ASC
    `);
    if (!canViewPersonal) {
      return res.json(rows.map((r) => ({ ...r, phone: '', email: '', address: '', start_date: '' })));
    }
    res.json(rows);
  } catch (err) {
    handleError(res, err);
  }
});

app.post('/api/staff', requireRole('admin', 'manager'), async (req, res) => {
  try {
    const { code, name, role, specialty = '', phone = '', email = '', address = '', start_date = '' } = req.body;
    if (!code || !name || !role) return res.status(400).json({ error: 'Thiếu mã, họ tên hoặc chức vụ' });
    const info = await dbRun(
      'INSERT INTO staff (code, name, role, specialty, phone, email, address, start_date, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      code.trim(), name.trim(), role, specialty, phone, email, address, start_date, nowLocal()
    );
    res.status(201).json(await dbGet('SELECT * FROM staff WHERE id = ?', info.lastInsertRowid));
  } catch (err) {
    handleError(res, err);
  }
});

app.put('/api/staff/:id', requireRole('admin', 'manager'), async (req, res) => {
  try {
    const { code, name, role, specialty = '', phone = '', email = '', address = '', start_date = '', status = 'active' } = req.body;
    await dbRun(
      'UPDATE staff SET code = ?, name = ?, role = ?, specialty = ?, phone = ?, email = ?, address = ?, start_date = ?, status = ? WHERE id = ?',
      code, name, role, specialty, phone, email, address, start_date, status, req.params.id
    );
    res.json(await dbGet('SELECT * FROM staff WHERE id = ?', req.params.id));
  } catch (err) {
    handleError(res, err);
  }
});

app.delete('/api/staff/:id', requireRole('admin', 'manager'), async (req, res) => {
  try {
    await dbRun('DELETE FROM staff WHERE id = ?', req.params.id);
    res.json({ deleted: true });
  } catch (err) {
    handleError(res, err);
  }
});

// ==================== WORKSHOPS ====================
app.get('/api/workshops', async (req, res) => {
  try {
    res.json(await dbAll('SELECT * FROM workshops ORDER BY code ASC'));
  } catch (err) {
    handleError(res, err);
  }
});

app.post('/api/workshops', requireRole('admin'), async (req, res) => {
  try {
    const { code, name, description = '' } = req.body;
    if (!code || !name) return res.status(400).json({ error: 'Thiếu mã hoặc tên phân xưởng' });
    const info = await dbRun('INSERT INTO workshops (code, name, description, created_at) VALUES (?, ?, ?, ?)', code.trim(), name.trim(), description, nowLocal());
    res.status(201).json(await dbGet('SELECT * FROM workshops WHERE id = ?', info.lastInsertRowid));
  } catch (err) {
    handleError(res, err);
  }
});

app.put('/api/workshops/:id', requireRole('admin'), async (req, res) => {
  try {
    const { code, name, description = '' } = req.body;
    if (!code || !name) return res.status(400).json({ error: 'Thiếu mã hoặc tên phân xưởng' });
    await dbRun('UPDATE workshops SET code = ?, name = ?, description = ? WHERE id = ?', code.trim(), name.trim(), description, req.params.id);
    res.json(await dbGet('SELECT * FROM workshops WHERE id = ?', req.params.id));
  } catch (err) {
    handleError(res, err);
  }
});

app.delete('/api/workshops/:id', requireRole('admin'), async (req, res) => {
  try {
    await dbRun('DELETE FROM workshops WHERE id = ?', req.params.id);
    res.json({ deleted: true });
  } catch (err) {
    handleError(res, err);
  }
});

// ==================== EQUIPMENT ====================
app.get('/api/equipment', async (req, res) => {
  try {
    const { category, status, workshop_id } = req.query;
    let sql = `
      SELECT e.*, w.code as workshop_code, w.name as workshop_name
      FROM equipment e
      LEFT JOIN workshops w ON e.workshop_id = w.id
      WHERE 1=1
    `;
    const params = [];
    if (category && category !== 'all') { sql += ' AND e.category = ?'; params.push(category); }
    if (status && status !== 'all') { sql += ' AND e.status = ?'; params.push(status); }
    if (workshop_id && workshop_id !== 'all') { sql += ' AND e.workshop_id = ?'; params.push(workshop_id); }
    sql += ' ORDER BY w.code, e.category, e.code';
    res.json(await dbAll(sql, ...params));
  } catch (err) {
    handleError(res, err);
  }
});

app.post('/api/equipment', requireRole('admin'), async (req, res) => {
  try {
    const { code, name, category, workshop_id = null, location = '', status = 'running', specs = '', last_maintenance = '' } = req.body;
    if (!code || !name || !category) return res.status(400).json({ error: 'Thiếu mã, tên hoặc nhóm thiết bị' });
    const info = await dbRun(
      'INSERT INTO equipment (code, name, category, workshop_id, location, status, specs, last_maintenance, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      code.trim(), name.trim(), category, workshop_id || null, location, status, specs, last_maintenance, nowLocal()
    );
    res.status(201).json(await dbGet('SELECT * FROM equipment WHERE id = ?', info.lastInsertRowid));
  } catch (err) {
    handleError(res, err);
  }
});

app.patch('/api/equipment/:id/status', async (req, res) => {
  try {
    const { status } = req.body;
    if (!['running', 'incident', 'maintenance', 'stopped'].includes(status)) return res.status(400).json({ error: 'Trạng thái máy không hợp lệ' });
    await dbRun('UPDATE equipment SET status = ? WHERE id = ?', status, req.params.id);
    res.json(await dbGet('SELECT * FROM equipment WHERE id = ?', req.params.id));
  } catch (err) {
    handleError(res, err);
  }
});

app.put('/api/equipment/:id', requireRole('admin'), async (req, res) => {
  try {
    const { code, name, category, workshop_id = null, location = '', status, specs = '', last_maintenance = '' } = req.body;
    await dbRun(
      'UPDATE equipment SET code = ?, name = ?, category = ?, workshop_id = ?, location = ?, status = ?, specs = ?, last_maintenance = ? WHERE id = ?',
      code, name, category, workshop_id || null, location, status, specs, last_maintenance, req.params.id
    );
    res.json(await dbGet('SELECT * FROM equipment WHERE id = ?', req.params.id));
  } catch (err) {
    handleError(res, err);
  }
});

app.delete('/api/equipment/:id', requireRole('admin'), async (req, res) => {
  try {
    await dbRun('DELETE FROM equipment WHERE id = ?', req.params.id);
    res.json({ deleted: true });
  } catch (err) {
    handleError(res, err);
  }
});

// ==================== INCIDENTS ====================
app.get('/api/incidents', async (req, res) => {
  try {
    const rows = await dbAll(`
      SELECT i.*, e.code as equipment_code, e.name as equipment_name, e.category as equipment_category,
             s.name as assignee_name, p.name as part_name, p.unit as part_unit
      FROM incidents i
      JOIN equipment e ON i.equipment_id = e.id
      LEFT JOIN staff s ON i.assigned_to = s.id
      LEFT JOIN spare_parts p ON i.part_id = p.id
      ORDER BY CASE WHEN i.status = 'resolved' THEN 1 ELSE 0 END, i.reported_at DESC
    `);
    res.json(rows);
  } catch (err) {
    handleError(res, err);
  }
});

app.post('/api/incidents', async (req, res) => {
  try {
    const {
      equipment_id, title, description = '', severity = 'medium', estimated_hours = 2,
      required_parts = '', part_id = null, part_qty = 0, assigned_to = null, status = 'open',
    } = req.body;
    if (!equipment_id || !title) return res.status(400).json({ error: 'Chọn thiết bị và nhập tiêu đề sự cố' });
    const info = await dbRun(
      'INSERT INTO incidents (equipment_id, title, description, severity, estimated_hours, required_parts, part_id, part_qty, assigned_to, status, reported_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      equipment_id, title, description, severity, Number(estimated_hours), required_parts, part_id || null, Number(part_qty || 0), assigned_to || null, status, nowLocal()
    );
    if (status !== 'resolved') await dbRun("UPDATE equipment SET status = 'incident' WHERE id = ?", equipment_id);
    res.status(201).json(await dbGet('SELECT * FROM incidents WHERE id = ?', info.lastInsertRowid));
  } catch (err) {
    handleError(res, err);
  }
});

app.put('/api/incidents/:id', async (req, res) => {
  try {
    const existing = await dbGet('SELECT * FROM incidents WHERE id = ?', req.params.id);
    if (!existing) return res.status(404).json({ error: 'Không tìm thấy sự cố' });
    const {
      equipment_id = existing.equipment_id, title = existing.title, description = existing.description,
      severity = existing.severity, estimated_hours = existing.estimated_hours, required_parts = existing.required_parts,
      part_id = existing.part_id, part_qty = existing.part_qty, assigned_to = existing.assigned_to,
      status = existing.status, resolution_note = existing.resolution_note, deduct_stock = false,
    } = req.body;

    const resolvedAt = status === 'resolved' && existing.status !== 'resolved' ? nowLocal() : existing.resolved_at;
    await dbRun(
      `UPDATE incidents SET equipment_id = ?, title = ?, description = ?, severity = ?, estimated_hours = ?,
       required_parts = ?, part_id = ?, part_qty = ?, assigned_to = ?, status = ?, resolved_at = ?, resolution_note = ? WHERE id = ?`,
      equipment_id, title, description, severity, Number(estimated_hours), required_parts,
      part_id || null, Number(part_qty || 0), assigned_to || null, status, resolvedAt, resolution_note, req.params.id
    );

    if (status === 'resolved' && existing.status !== 'resolved' && deduct_stock && part_id && Number(part_qty) > 0) {
      await dbRun(
        'UPDATE spare_parts SET quantity = CASE WHEN quantity - ? < 0 THEN 0 ELSE quantity - ? END, updated_at = ? WHERE id = ?',
        Number(part_qty), Number(part_qty), nowLocal(), part_id
      );
    }

    const openCount = Number((await dbGet("SELECT COUNT(*) as cnt FROM incidents WHERE equipment_id = ? AND status != 'resolved'", equipment_id)).cnt);
    if (openCount > 0) await dbRun("UPDATE equipment SET status = 'incident' WHERE id = ?", equipment_id);
    else if (status === 'resolved') await dbRun("UPDATE equipment SET status = 'running' WHERE id = ? AND status = 'incident'", equipment_id);

    res.json(await dbGet('SELECT * FROM incidents WHERE id = ?', req.params.id));
  } catch (err) {
    handleError(res, err);
  }
});

app.delete('/api/incidents/:id', requireRole('admin', 'manager'), async (req, res) => {
  try {
    const existing = await dbGet('SELECT * FROM incidents WHERE id = ?', req.params.id);
    await dbRun('DELETE FROM incidents WHERE id = ?', req.params.id);
    if (existing) {
      const openCount = Number((await dbGet("SELECT COUNT(*) as cnt FROM incidents WHERE equipment_id = ? AND status != 'resolved'", existing.equipment_id)).cnt);
      if (openCount === 0) await dbRun("UPDATE equipment SET status = 'running' WHERE id = ? AND status = 'incident'", existing.equipment_id);
    }
    res.json({ deleted: true });
  } catch (err) {
    handleError(res, err);
  }
});

// ==================== TASKS ====================
app.get('/api/tasks', async (req, res) => {
  try {
    const { staff_id, status } = req.query;
    let sql = `
      SELECT t.*, s1.name as assignee_name, s1.role as assignee_role, s2.name as assigner_name,
             e.code as equipment_code, e.name as equipment_name
      FROM tasks t
      LEFT JOIN staff s1 ON t.assigned_to = s1.id
      LEFT JOIN staff s2 ON t.assigned_by = s2.id
      LEFT JOIN equipment e ON t.equipment_id = e.id
      WHERE 1=1
    `;
    const params = [];
    if (staff_id && staff_id !== 'all') { sql += ' AND t.assigned_to = ?'; params.push(staff_id); }
    if (status && status !== 'all') { sql += ' AND t.status = ?'; params.push(status); }
    sql += " ORDER BY CASE t.status WHEN 'in_progress' THEN 1 WHEN 'pending' THEN 2 ELSE 3 END, t.id DESC";
    res.json(await dbAll(sql, ...params));
  } catch (err) {
    handleError(res, err);
  }
});

app.post('/api/tasks', requireRole('admin', 'manager'), async (req, res) => {
  try {
    const {
      title, description = '', assigned_to = null, assigned_by = null, equipment_id = null,
      priority = 'medium', status = 'pending', due_date = '', completion_percent = 0, report_note = ''
    } = req.body;
    if (!title) return res.status(400).json({ error: 'Vui lòng nhập tên công việc' });
    const completedAt = status === 'completed' ? nowLocal() : null;
    const info = await dbRun(
      'INSERT INTO tasks (title, description, assigned_to, assigned_by, equipment_id, priority, status, due_date, completion_percent, report_note, created_at, completed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      title, description, assigned_to || null, assigned_by || null, equipment_id || null, priority, status, due_date, Number(completion_percent), report_note, nowLocal(), completedAt
    );
    res.status(201).json(await dbGet('SELECT * FROM tasks WHERE id = ?', info.lastInsertRowid));
  } catch (err) {
    handleError(res, err);
  }
});

app.put('/api/tasks/:id', async (req, res) => {
  try {
    const existing = await dbGet('SELECT * FROM tasks WHERE id = ?', req.params.id);
    if (!existing) return res.status(404).json({ error: 'Không tìm thấy công việc' });
    if (req.user.role === 'staff' && existing.assigned_to !== req.user.staff_id) {
      return res.status(403).json({ error: 'Nhân viên chỉ được báo cáo công việc được giao cho mình' });
    }
    const isManager = req.user.role === 'admin' || req.user.role === 'manager';
    const {
      title = existing.title, description = existing.description, assigned_to = existing.assigned_to,
      assigned_by = existing.assigned_by, equipment_id = existing.equipment_id, priority = existing.priority,
      status = existing.status, due_date = existing.due_date, completion_percent = existing.completion_percent,
      report_note = existing.report_note,
    } = isManager ? req.body : {
      status: req.body.status ?? existing.status,
      completion_percent: req.body.completion_percent ?? existing.completion_percent,
      report_note: req.body.report_note ?? existing.report_note
    };

    const pct = status === 'completed' ? 100 : Number(completion_percent);
    const completedAt = status === 'completed' ? (existing.completed_at || nowLocal()) : null;
    await dbRun(
      `UPDATE tasks SET title = ?, description = ?, assigned_to = ?, assigned_by = ?, equipment_id = ?,
       priority = ?, status = ?, due_date = ?, completion_percent = ?, report_note = ?, completed_at = ? WHERE id = ?`,
      title, description, assigned_to || null, assigned_by || null, equipment_id || null, priority, status, due_date, pct, report_note, completedAt, req.params.id
    );
    res.json(await dbGet('SELECT * FROM tasks WHERE id = ?', req.params.id));
  } catch (err) {
    handleError(res, err);
  }
});

app.delete('/api/tasks/:id', requireRole('admin', 'manager'), async (req, res) => {
  try {
    await dbRun('DELETE FROM tasks WHERE id = ?', req.params.id);
    res.json({ deleted: true });
  } catch (err) {
    handleError(res, err);
  }
});

// ==================== KPIs ====================
app.get('/api/kpis', async (req, res) => {
  try {
    const { month, staff_id } = req.query;
    let sql = `
      SELECT k.*, s.name as staff_name, s.role as staff_role, s.code as staff_code
      FROM kpis k JOIN staff s ON k.staff_id = s.id WHERE 1=1
    `;
    const params = [];
    if (month) { sql += ' AND k.month = ?'; params.push(month); }
    if (staff_id && staff_id !== 'all') { sql += ' AND k.staff_id = ?'; params.push(staff_id); }
    sql += ' ORDER BY s.id, k.id';
    res.json(await dbAll(sql, ...params));
  } catch (err) {
    handleError(res, err);
  }
});

app.post('/api/kpis', requireRole('admin', 'manager'), async (req, res) => {
  try {
    const { staff_id, month, title, target_value = 100, actual_value = 0, unit = '%', weight = 25, note = '' } = req.body;
    if (!staff_id || !month || !title) return res.status(400).json({ error: 'Thiếu nhân viên, tháng hoặc tên KPI' });
    const info = await dbRun(
      'INSERT INTO kpis (staff_id, month, title, target_value, actual_value, unit, weight, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      staff_id, month, title, Number(target_value), Number(actual_value), unit, Number(weight), note, nowLocal()
    );
    res.status(201).json(await dbGet('SELECT * FROM kpis WHERE id = ?', info.lastInsertRowid));
  } catch (err) {
    handleError(res, err);
  }
});

app.put('/api/kpis/:id', requireRole('admin', 'manager'), async (req, res) => {
  try {
    const { staff_id, month, title, target_value, actual_value, unit, weight, note = '' } = req.body;
    await dbRun(
      'UPDATE kpis SET staff_id = ?, month = ?, title = ?, target_value = ?, actual_value = ?, unit = ?, weight = ?, note = ? WHERE id = ?',
      staff_id, month, title, Number(target_value), Number(actual_value), unit, Number(weight), note, req.params.id
    );
    res.json(await dbGet('SELECT * FROM kpis WHERE id = ?', req.params.id));
  } catch (err) {
    handleError(res, err);
  }
});

app.delete('/api/kpis/:id', requireRole('admin', 'manager'), async (req, res) => {
  try {
    await dbRun('DELETE FROM kpis WHERE id = ?', req.params.id);
    res.json({ deleted: true });
  } catch (err) {
    handleError(res, err);
  }
});

// ==================== SPARE PARTS ====================
app.get('/api/parts', async (req, res) => {
  try {
    res.json(await dbAll('SELECT * FROM spare_parts ORDER BY CASE WHEN quantity <= min_stock THEN 0 ELSE 1 END, code ASC'));
  } catch (err) {
    handleError(res, err);
  }
});

app.post('/api/parts', requireRole('admin', 'manager'), async (req, res) => {
  try {
    const { code, name, category = 'Linh kiện chung', unit = 'Cái', quantity = 0, min_stock = 2, location = '', compatible_equipment = '', notes = '' } = req.body;
    if (!code || !name) return res.status(400).json({ error: 'Thiếu mã hoặc tên vật tư' });
    const info = await dbRun(
      'INSERT INTO spare_parts (code, name, category, unit, quantity, min_stock, location, compatible_equipment, notes, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      code.trim(), name.trim(), category, unit, Number(quantity), Number(min_stock), location, compatible_equipment, notes, nowLocal()
    );
    res.status(201).json(await dbGet('SELECT * FROM spare_parts WHERE id = ?', info.lastInsertRowid));
  } catch (err) {
    handleError(res, err);
  }
});

app.put('/api/parts/:id', requireRole('admin', 'manager'), async (req, res) => {
  try {
    const { code, name, category, unit, quantity, min_stock, location = '', compatible_equipment = '', notes = '' } = req.body;
    await dbRun(
      'UPDATE spare_parts SET code = ?, name = ?, category = ?, unit = ?, quantity = ?, min_stock = ?, location = ?, compatible_equipment = ?, notes = ?, updated_at = ? WHERE id = ?',
      code, name, category, unit, Number(quantity), Number(min_stock), location, compatible_equipment, notes, nowLocal(), req.params.id
    );
    res.json(await dbGet('SELECT * FROM spare_parts WHERE id = ?', req.params.id));
  } catch (err) {
    handleError(res, err);
  }
});

app.post('/api/parts/:id/adjust', requireRole('admin', 'manager'), async (req, res) => {
  try {
    const d = Number(req.body.delta || 0);
    await dbRun(
      'UPDATE spare_parts SET quantity = CASE WHEN quantity + ? < 0 THEN 0 ELSE quantity + ? END, updated_at = ? WHERE id = ?',
      d, d, nowLocal(), req.params.id
    );
    res.json(await dbGet('SELECT * FROM spare_parts WHERE id = ?', req.params.id));
  } catch (err) {
    handleError(res, err);
  }
});

app.delete('/api/parts/:id', requireRole('admin', 'manager'), async (req, res) => {
  try {
    await dbRun('DELETE FROM spare_parts WHERE id = ?', req.params.id);
    res.json({ deleted: true });
  } catch (err) {
    handleError(res, err);
  }
});

// ==================== OPERATION LOGS ====================
app.get('/api/operations', async (req, res) => {
  try {
    const { month, equipment_id } = req.query;
    let sql = `
      SELECT o.*, e.code as equipment_code, e.name as equipment_name, e.category as equipment_category
      FROM operation_logs o JOIN equipment e ON o.equipment_id = e.id WHERE 1=1
    `;
    const params = [];
    if (month && month !== 'all') { sql += ' AND o.month = ?'; params.push(month); }
    if (equipment_id && equipment_id !== 'all') { sql += ' AND o.equipment_id = ?'; params.push(equipment_id); }
    sql += ' ORDER BY o.month DESC, e.code ASC';
    res.json(await dbAll(sql, ...params));
  } catch (err) {
    handleError(res, err);
  }
});

app.post('/api/operations', async (req, res) => {
  try {
    const { equipment_id, month, run_hours = 0, repair_hours = 0, maintenance_hours = 0, note = '' } = req.body;
    if (!equipment_id || !month) return res.status(400).json({ error: 'Chọn thiết bị và tháng vận hành' });
    const recorder = req.user.full_name;
    const existing = await dbGet('SELECT id FROM operation_logs WHERE equipment_id = ? AND month = ?', equipment_id, month);
    if (existing) {
      await dbRun(
        'UPDATE operation_logs SET run_hours = ?, repair_hours = ?, maintenance_hours = ?, note = ?, recorded_by = ? WHERE id = ?',
        Number(run_hours), Number(repair_hours), Number(maintenance_hours), note, recorder, existing.id
      );
      return res.json(await dbGet('SELECT * FROM operation_logs WHERE id = ?', existing.id));
    }
    const info = await dbRun(
      'INSERT INTO operation_logs (equipment_id, month, run_hours, repair_hours, maintenance_hours, note, recorded_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      equipment_id, month, Number(run_hours), Number(repair_hours), Number(maintenance_hours), note, recorder, nowLocal()
    );
    res.status(201).json(await dbGet('SELECT * FROM operation_logs WHERE id = ?', info.lastInsertRowid));
  } catch (err) {
    handleError(res, err);
  }
});

app.delete('/api/operations/:id', async (req, res) => {
  try {
    await dbRun('DELETE FROM operation_logs WHERE id = ?', req.params.id);
    res.json({ deleted: true });
  } catch (err) {
    handleError(res, err);
  }
});

// ==================== DAILY OPERATION LOGS ====================
app.get('/api/daily-operations', async (req, res) => {
  try {
    const { equipment_id, month } = req.query;
    if (!equipment_id || !month) return res.status(400).json({ error: 'Thiếu equipment_id hoặc month' });
    const rows = await dbAll('SELECT * FROM daily_operation_logs WHERE equipment_id = ? AND month = ? ORDER BY log_date ASC', equipment_id, month);
    const totals = rows.reduce(
      (acc, r) => ({
        run: acc.run + Number(r.run_hours || 0),
        downtime: acc.downtime + Number(r.downtime_hours || 0),
        maintenance: acc.maintenance + Number(r.maintenance_hours || 0),
      }),
      { run: 0, downtime: 0, maintenance: 0 }
    );
    const totalAll = totals.run + totals.downtime + totals.maintenance;
    const efficiency = totalAll > 0 ? Number(((totals.run / totalAll) * 100).toFixed(1)) : 100;
    res.json({
      logs: rows,
      summary: {
        days_logged: rows.length,
        total_run_hours: Number(totals.run.toFixed(1)),
        total_downtime_hours: Number(totals.downtime.toFixed(1)),
        total_maintenance_hours: Number(totals.maintenance.toFixed(1)),
        efficiency_percent: efficiency,
      },
    });
  } catch (err) {
    handleError(res, err);
  }
});

app.post('/api/daily-operations', async (req, res) => {
  try {
    const { equipment_id, log_date, run_hours = 0, downtime_hours = 0, maintenance_hours = 0, downtime_reason = '', replaced_parts = '' } = req.body;
    if (!equipment_id || !log_date) return res.status(400).json({ error: 'Vui lòng chọn máy và ngày ghi nhận' });
    const month = log_date.slice(0, 7);
    const recorder = req.user.full_name;
    const ts = nowLocal();

    const existing = await dbGet('SELECT id FROM daily_operation_logs WHERE equipment_id = ? AND log_date = ?', equipment_id, log_date);
    let savedId;
    if (existing) {
      await dbRun(
        `UPDATE daily_operation_logs SET month = ?, run_hours = ?, downtime_hours = ?, maintenance_hours = ?,
         downtime_reason = ?, replaced_parts = ?, recorded_by = ?, updated_at = ? WHERE id = ?`,
        month, Number(run_hours), Number(downtime_hours), Number(maintenance_hours), downtime_reason, replaced_parts, recorder, ts, existing.id
      );
      savedId = existing.id;
    } else {
      const info = await dbRun(
        `INSERT INTO daily_operation_logs (equipment_id, log_date, month, run_hours, downtime_hours, maintenance_hours, downtime_reason, replaced_parts, recorded_by, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        equipment_id, log_date, month, Number(run_hours), Number(downtime_hours), Number(maintenance_hours), downtime_reason, replaced_parts, recorder, ts, ts
      );
      savedId = info.lastInsertRowid;
    }
    res.json(await dbGet('SELECT * FROM daily_operation_logs WHERE id = ?', savedId));
  } catch (err) {
    handleError(res, err);
  }
});

app.delete('/api/daily-operations/:id', requireRole('admin', 'manager'), async (req, res) => {
  try {
    await dbRun('DELETE FROM daily_operation_logs WHERE id = ?', req.params.id);
    res.json({ deleted: true });
  } catch (err) {
    handleError(res, err);
  }
});

// ==================== PREVENTIVE MAINTENANCE ====================
app.get('/api/maintenance', async (req, res) => {
  try {
    const rows = await dbAll(`
      SELECT m.*, e.code as equipment_code, e.name as equipment_name, e.category as equipment_category,
             w.name as workshop_name, s.name as assignee_name
      FROM maintenance_schedules m
      JOIN equipment e ON m.equipment_id = e.id
      LEFT JOIN workshops w ON e.workshop_id = w.id
      LEFT JOIN staff s ON m.assigned_to = s.id
      ORDER BY m.next_due_date ASC
    `);
    res.json(rows);
  } catch (err) {
    handleError(res, err);
  }
});

app.post('/api/maintenance', requireRole('admin', 'manager'), async (req, res) => {
  try {
    const { equipment_id, title, frequency_days = 30, last_done_date = '', next_due_date, assigned_to = null, checklist = '' } = req.body;
    if (!equipment_id || !title || !next_due_date) return res.status(400).json({ error: 'Thiếu thiết bị, nội dung hoặc ngày bảo trì tiếp theo' });
    const info = await dbRun(
      'INSERT INTO maintenance_schedules (equipment_id, title, frequency_days, last_done_date, next_due_date, assigned_to, checklist, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      equipment_id, title.trim(), Number(frequency_days), last_done_date, next_due_date, assigned_to || null, checklist, nowLocal()
    );
    res.status(201).json(await dbGet('SELECT * FROM maintenance_schedules WHERE id = ?', info.lastInsertRowid));
  } catch (err) {
    handleError(res, err);
  }
});

app.put('/api/maintenance/:id', requireRole('admin', 'manager'), async (req, res) => {
  try {
    const { equipment_id, title, frequency_days, last_done_date = '', next_due_date, assigned_to = null, checklist = '' } = req.body;
    await dbRun(
      'UPDATE maintenance_schedules SET equipment_id = ?, title = ?, frequency_days = ?, last_done_date = ?, next_due_date = ?, assigned_to = ?, checklist = ? WHERE id = ?',
      equipment_id, title, Number(frequency_days), last_done_date, next_due_date, assigned_to || null, checklist, req.params.id
    );
    res.json(await dbGet('SELECT * FROM maintenance_schedules WHERE id = ?', req.params.id));
  } catch (err) {
    handleError(res, err);
  }
});

app.post('/api/maintenance/:id/complete', async (req, res) => {
  try {
    const row = await dbGet('SELECT * FROM maintenance_schedules WHERE id = ?', req.params.id);
    if (!row) return res.status(404).json({ error: 'Không tìm thấy lịch bảo trì' });
    const today = new Date().toISOString().slice(0, 10);
    const nextDue = plusDaysDate(Number(row.frequency_days || 30));
    await dbRun('UPDATE maintenance_schedules SET last_done_date = ?, next_due_date = ? WHERE id = ?', today, nextDue, req.params.id);
    await dbRun('UPDATE equipment SET last_maintenance = ? WHERE id = ?', today, row.equipment_id);
    res.json(await dbGet('SELECT * FROM maintenance_schedules WHERE id = ?', req.params.id));
  } catch (err) {
    handleError(res, err);
  }
});

app.delete('/api/maintenance/:id', requireRole('admin', 'manager'), async (req, res) => {
  try {
    await dbRun('DELETE FROM maintenance_schedules WHERE id = ?', req.params.id);
    res.json({ deleted: true });
  } catch (err) {
    handleError(res, err);
  }
});

// ==================== DIRECTOR EXECUTIVE REPORT ====================
app.get('/api/director/report', requireRole('admin', 'director', 'manager'), async (req, res) => {
  try {
    const month = req.query.month || new Date().toISOString().slice(0, 7);
    const staffList = await dbAll("SELECT id, code, name, role, specialty FROM staff WHERE status = 'active' ORDER BY id ASC");
    const kpis = await dbAll('SELECT * FROM kpis WHERE month = ?', month);
    const kpiSummary = staffList.map((s) => {
      const items = kpis.filter((k) => k.staff_id === s.id);
      const totalWeight = items.reduce((acc, k) => acc + Number(k.weight || 0), 0);
      let score = 0;
      if (items.length > 0) {
        if (totalWeight > 0) {
          score = items.reduce((acc, k) => {
            const pct = k.target_value > 0 ? Math.min(120, (k.actual_value / k.target_value) * 100) : 0;
            return acc + (pct * Number(k.weight || 0)) / totalWeight;
          }, 0);
        } else {
          score = items.reduce((acc, k) => acc + (k.target_value > 0 ? (k.actual_value / k.target_value) * 100 : 0), 0) / items.length;
        }
      }
      return { ...s, kpi_count: items.length, avg_score: items.length > 0 ? Number(score.toFixed(1)) : null, items };
    });

    const equipments = await dbAll('SELECT e.*, w.name as workshop_name FROM equipment e LEFT JOIN workshops w ON e.workshop_id = w.id ORDER BY e.code ASC');
    const dailyLogs = await dbAll('SELECT * FROM daily_operation_logs WHERE month = ? ORDER BY log_date ASC', month);
    const monthlyLogs = await dbAll('SELECT * FROM operation_logs WHERE month = ?', month);
    const incidents = await dbAll(`
      SELECT i.*, s.name as assignee_name FROM incidents i
      LEFT JOIN staff s ON i.assigned_to = s.id
      WHERE substr(i.reported_at, 1, 7) = ? OR i.status != 'resolved'
      ORDER BY i.reported_at DESC
    `, month);

    const machineReport = equipments.map((eq) => {
      const dLogs = dailyLogs.filter((d) => d.equipment_id === eq.id);
      const mLog = monthlyLogs.find((m) => m.equipment_id === eq.id);
      const dailyRunSum = dLogs.reduce((a, d) => a + Number(d.run_hours || 0), 0);
      const dailyStopSum = dLogs.reduce((a, d) => a + Number(d.downtime_hours || 0), 0);
      const dailyMaintSum = dLogs.reduce((a, d) => a + Number(d.maintenance_hours || 0), 0);

      const monthRun = dLogs.length > 0 ? dailyRunSum : Number(mLog?.run_hours || 0);
      const monthStop = dLogs.length > 0 ? dailyStopSum : Number(mLog?.repair_hours || 0);
      const monthMaint = dLogs.length > 0 ? dailyMaintSum : Number(mLog?.maintenance_hours || 0);
      const totalHrs = monthRun + monthStop + monthMaint;
      const efficiency = totalHrs > 0 ? Number(((monthRun / totalHrs) * 100).toFixed(1)) : 100;

      return {
        id: eq.id, code: eq.code, name: eq.name, category: eq.category,
        workshop_name: eq.workshop_name || '—', status: eq.status,
        days_logged: dLogs.length,
        avg_daily_run: dLogs.length > 0 ? Number((dailyRunSum / dLogs.length).toFixed(1)) : 0,
        avg_daily_stop: dLogs.length > 0 ? Number((dailyStopSum / dLogs.length).toFixed(1)) : 0,
        month_run_hours: Number(monthRun.toFixed(1)),
        month_stop_hours: Number(monthStop.toFixed(1)),
        month_maint_hours: Number(monthMaint.toFixed(1)),
        efficiency_percent: efficiency,
        incidents: incidents.filter((i) => i.equipment_id === eq.id),
        daily_repairs: dLogs
          .filter((d) => Number(d.downtime_hours) > 0 || d.downtime_reason || d.replaced_parts)
          .map((d) => ({ date: d.log_date, downtime_hours: d.downtime_hours, reason: d.downtime_reason, parts: d.replaced_parts, by: d.recorded_by })),
      };
    });

    res.json({ month, kpiSummary, machineReport });
  } catch (err) {
    handleError(res, err);
  }
});

// ==================== AUDIT LOGS ====================
app.get('/api/audit-logs', requireRole('admin', 'manager', 'director'), async (req, res) => {
  try {
    res.json(await dbAll('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 150'));
  } catch (err) {
    handleError(res, err);
  }
});

// Serve built frontend in production
const distPath = path.join(__dirname, '..', 'dist');
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath));
  app.get('/{*splat}', (req, res) => {
    if (!req.path.startsWith('/api')) {
      res.sendFile(path.join(distPath, 'index.html'));
    }
  });
}

initDatabase()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Huca Food Tech Server running at http://localhost:${PORT} (DB: ${isPg ? 'PostgreSQL' : 'SQLite'})`);
    });
  })
  .catch((err) => {
    console.error('Failed to initialize database:', err);
    process.exit(1);
  });
