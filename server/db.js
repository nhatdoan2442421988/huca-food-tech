import pg from 'pg';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const envLocalPath = path.join(__dirname, '..', '.env.local');
if (fs.existsSync(envLocalPath) && typeof process.loadEnvFile === 'function') {
  try {
    process.loadEnvFile(envLocalPath);
  } catch {
    // Ignore if already loaded
  }
}
export const isPg = Boolean(process.env.DATABASE_URL);

export function nowLocal() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export function plusDaysDate(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password, stored) {
  const [salt, keyHex] = (stored || '').split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

let sqliteDb = null;
let pgPool = null;

async function ensureConnection() {
  if (isPg) {
    if (!pgPool) {
      const useSsl = !process.env.DATABASE_URL.includes('localhost') && !process.env.DATABASE_URL.includes('127.0.0.1');
      pgPool = new pg.Pool({
        connectionString: process.env.DATABASE_URL,
        ssl: useSsl ? { rejectUnauthorized: false } : false,
      });
    }
  } else if (!sqliteDb) {
    const { DatabaseSync } = await import('node:sqlite');
    const dataDir = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    const dbPath = path.join(dataDir, 'huca_tech.db');
    sqliteDb = new DatabaseSync(dbPath);
    sqliteDb.exec('PRAGMA foreign_keys = ON;');
  }
}

function toPgSql(sql) {
  let idx = 0;
  return sql.replace(/\?/g, () => `$${++idx}`);
}

export async function dbGet(sql, ...params) {
  if (isPg) {
    const res = await pgPool.query(toPgSql(sql), params);
    return res.rows[0];
  }
  return sqliteDb.prepare(sql).get(...params);
}

export async function dbAll(sql, ...params) {
  if (isPg) {
    const res = await pgPool.query(toPgSql(sql), params);
    return res.rows;
  }
  return sqliteDb.prepare(sql).all(...params);
}

export async function dbRun(sql, ...params) {
  if (isPg) {
    let pgSql = toPgSql(sql).trim();
    const isInsert = /^INSERT\s+INTO/i.test(pgSql) && !/\bRETURNING\b/i.test(pgSql);
    if (isInsert) {
      pgSql = `${pgSql} RETURNING id`;
    }
    const res = await pgPool.query(pgSql, params);
    return {
      lastInsertRowid: isInsert ? res.rows[0]?.id : null,
      changes: res.rowCount || 0,
    };
  }
  return sqliteDb.prepare(sql).run(...params);
}

export async function dbExec(sql) {
  if (isPg) {
    await pgPool.query(sql);
  } else {
    sqliteDb.exec(sql);
  }
}

export async function initDatabase() {
  await ensureConnection();
  const pk = isPg ? 'SERIAL PRIMARY KEY' : 'INTEGER PRIMARY KEY AUTOINCREMENT';
  const nowDef = isPg ? "DEFAULT CURRENT_TIMESTAMP::text" : "DEFAULT (datetime('now', 'localtime'))";

  await dbExec(`
    CREATE TABLE IF NOT EXISTS staff (
      id ${pk},
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('Trưởng phòng', 'Phó phòng', 'Nhân viên')),
      specialty TEXT DEFAULT '',
      phone TEXT DEFAULT '',
      email TEXT DEFAULT '',
      address TEXT DEFAULT '',
      start_date TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'inactive')),
      annual_leave_quota REAL NOT NULL DEFAULT 12,
      created_at TEXT ${nowDef}
    );

    CREATE TABLE IF NOT EXISTS workshops (
      id ${pk},
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      description TEXT DEFAULT '',
      created_at TEXT ${nowDef}
    );

    CREATE TABLE IF NOT EXISTS equipment (
      id ${pk},
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      category TEXT NOT NULL CHECK(category IN ('Máy móc', 'Hệ thống Điện', 'Hệ thống Nước', 'Hệ thống Khí nén')),
      workshop_id INTEGER REFERENCES workshops(id) ON DELETE SET NULL,
      location TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'running' CHECK(status IN ('running', 'incident', 'maintenance', 'stopped')),
      specs TEXT DEFAULT '',
      last_maintenance TEXT DEFAULT '',
      created_at TEXT ${nowDef}
    );

    CREATE TABLE IF NOT EXISTS spare_parts (
      id ${pk},
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      category TEXT DEFAULT 'Linh kiện chung',
      unit TEXT NOT NULL DEFAULT 'Cái',
      quantity REAL NOT NULL DEFAULT 0,
      min_stock REAL NOT NULL DEFAULT 2,
      location TEXT DEFAULT '',
      compatible_equipment TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      updated_at TEXT ${nowDef}
    );

    CREATE TABLE IF NOT EXISTS incidents (
      id ${pk},
      equipment_id INTEGER NOT NULL REFERENCES equipment(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT DEFAULT '',
      severity TEXT NOT NULL DEFAULT 'medium' CHECK(severity IN ('low', 'medium', 'high', 'critical')),
      estimated_hours REAL NOT NULL DEFAULT 2,
      required_parts TEXT DEFAULT '',
      part_id INTEGER REFERENCES spare_parts(id) ON DELETE SET NULL,
      part_qty REAL DEFAULT 0,
      assigned_to INTEGER REFERENCES staff(id) ON DELETE SET NULL,
      status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open', 'in_progress', 'resolved')),
      reported_at TEXT ${nowDef},
      resolved_at TEXT DEFAULT NULL,
      resolution_note TEXT DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id ${pk},
      title TEXT NOT NULL,
      description TEXT DEFAULT '',
      assigned_to INTEGER REFERENCES staff(id) ON DELETE SET NULL,
      assigned_by INTEGER REFERENCES staff(id) ON DELETE SET NULL,
      equipment_id INTEGER REFERENCES equipment(id) ON DELETE SET NULL,
      priority TEXT NOT NULL DEFAULT 'medium' CHECK(priority IN ('low', 'medium', 'high', 'urgent')),
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'in_progress', 'completed')),
      due_date TEXT DEFAULT '',
      completion_percent INTEGER NOT NULL DEFAULT 0,
      report_note TEXT DEFAULT '',
      created_at TEXT ${nowDef},
      completed_at TEXT DEFAULT NULL
    );

    CREATE TABLE IF NOT EXISTS kpis (
      id ${pk},
      staff_id INTEGER NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
      month TEXT NOT NULL,
      title TEXT NOT NULL,
      target_value REAL NOT NULL DEFAULT 100,
      actual_value REAL NOT NULL DEFAULT 0,
      unit TEXT NOT NULL DEFAULT '%',
      weight INTEGER NOT NULL DEFAULT 25,
      note TEXT DEFAULT '',
      created_at TEXT ${nowDef}
    );

    CREATE TABLE IF NOT EXISTS operation_logs (
      id ${pk},
      equipment_id INTEGER NOT NULL REFERENCES equipment(id) ON DELETE CASCADE,
      month TEXT NOT NULL,
      run_hours REAL NOT NULL DEFAULT 0,
      repair_hours REAL NOT NULL DEFAULT 0,
      maintenance_hours REAL NOT NULL DEFAULT 0,
      note TEXT DEFAULT '',
      recorded_by TEXT DEFAULT '',
      created_at TEXT ${nowDef},
      UNIQUE(equipment_id, month)
    );

    CREATE TABLE IF NOT EXISTS daily_operation_logs (
      id ${pk},
      equipment_id INTEGER NOT NULL REFERENCES equipment(id) ON DELETE CASCADE,
      log_date TEXT NOT NULL,
      month TEXT NOT NULL,
      run_hours REAL NOT NULL DEFAULT 0,
      downtime_hours REAL NOT NULL DEFAULT 0,
      maintenance_hours REAL NOT NULL DEFAULT 0,
      downtime_reason TEXT DEFAULT '',
      replaced_parts TEXT DEFAULT '',
      recorded_by TEXT DEFAULT '',
      created_at TEXT ${nowDef},
      updated_at TEXT DEFAULT '',
      UNIQUE(equipment_id, log_date)
    );

    CREATE TABLE IF NOT EXISTS users (
      id ${pk},
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('admin', 'manager', 'director', 'staff')),
      staff_id INTEGER REFERENCES staff(id) ON DELETE SET NULL,
      full_name TEXT NOT NULL,
      phone TEXT DEFAULT '',
      address TEXT DEFAULT '',
      start_date TEXT DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT ${nowDef}
    );

    CREATE TABLE IF NOT EXISTS leave_requests (
      id ${pk},
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      staff_id INTEGER REFERENCES staff(id) ON DELETE SET NULL,
      leave_type TEXT NOT NULL DEFAULT 'Nghỉ phép năm',
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      days REAL NOT NULL DEFAULT 1,
      reason TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'approved', 'rejected')),
      reviewed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      review_note TEXT DEFAULT '',
      reviewed_at TEXT DEFAULT NULL,
      created_at TEXT ${nowDef}
    );

    CREATE TABLE IF NOT EXISTS maintenance_schedules (
      id ${pk},
      equipment_id INTEGER NOT NULL REFERENCES equipment(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      frequency_days INTEGER NOT NULL DEFAULT 30,
      last_done_date TEXT DEFAULT '',
      next_due_date TEXT NOT NULL,
      assigned_to INTEGER REFERENCES staff(id) ON DELETE SET NULL,
      checklist TEXT DEFAULT '',
      created_at TEXT ${nowDef}
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id ${pk},
      user_id INTEGER,
      username TEXT NOT NULL,
      full_name TEXT NOT NULL,
      role TEXT NOT NULL,
      method TEXT NOT NULL,
      path TEXT NOT NULL,
      summary TEXT DEFAULT '',
      created_at TEXT ${nowDef}
    );
  `);

  // Column migrations for both PostgreSQL and SQLite
  if (isPg) {
    await dbExec("ALTER TABLE staff ADD COLUMN IF NOT EXISTS address TEXT DEFAULT '';");
    await dbExec("ALTER TABLE staff ADD COLUMN IF NOT EXISTS start_date TEXT DEFAULT '';");
    await dbExec("ALTER TABLE users ADD COLUMN IF NOT EXISTS phone TEXT DEFAULT '';");
    await dbExec("ALTER TABLE users ADD COLUMN IF NOT EXISTS address TEXT DEFAULT '';");
    await dbExec("ALTER TABLE users ADD COLUMN IF NOT EXISTS start_date TEXT DEFAULT '';");
  } else {
    const eqCols = await dbAll('PRAGMA table_info(equipment)');
    if (!eqCols.some((c) => c.name === 'workshop_id')) {
      await dbExec('ALTER TABLE equipment ADD COLUMN workshop_id INTEGER REFERENCES workshops(id) ON DELETE SET NULL;');
    }
    const staffCols = await dbAll('PRAGMA table_info(staff)');
    if (!staffCols.some((c) => c.name === 'annual_leave_quota')) {
      await dbExec('ALTER TABLE staff ADD COLUMN annual_leave_quota REAL NOT NULL DEFAULT 12;');
    }
    if (!staffCols.some((c) => c.name === 'address')) {
      await dbExec("ALTER TABLE staff ADD COLUMN address TEXT DEFAULT '';");
    }
    if (!staffCols.some((c) => c.name === 'start_date')) {
      await dbExec("ALTER TABLE staff ADD COLUMN start_date TEXT DEFAULT '';");
    }
    const userCols = await dbAll('PRAGMA table_info(users)');
    if (!userCols.some((c) => c.name === 'phone')) {
      await dbExec("ALTER TABLE users ADD COLUMN phone TEXT DEFAULT '';");
    }
    if (!userCols.some((c) => c.name === 'address')) {
      await dbExec("ALTER TABLE users ADD COLUMN address TEXT DEFAULT '';");
    }
    if (!userCols.some((c) => c.name === 'start_date')) {
      await dbExec("ALTER TABLE users ADD COLUMN start_date TEXT DEFAULT '';");
    }
    const dailyCols = await dbAll('PRAGMA table_info(daily_operation_logs)');
    if (!dailyCols.some((c) => c.name === 'updated_at')) {
      await dbExec("ALTER TABLE daily_operation_logs ADD COLUMN updated_at TEXT DEFAULT '';");
      await dbExec("UPDATE daily_operation_logs SET updated_at = created_at WHERE updated_at = '';");
    }
  }

  await seedAllIfEmpty();
}

async function seedAllIfEmpty() {
  const staffCnt = await dbGet('SELECT COUNT(*) as cnt FROM staff');
  if (Number(staffCnt.cnt) === 0) {
    const currentMonth = new Date().toISOString().slice(0, 7);
    const prevDate = new Date();
    prevDate.setMonth(prevDate.getMonth() - 1);
    const prevMonth = prevDate.toISOString().slice(0, 7);

    // 1. Staff
    const staffSeed = [
      ['KT-01', 'Nguyễn Văn Hùng', 'Trưởng phòng', 'Quản lý chung & Hệ thống Điện', '0905111222', 'hung.nv@hucafood.vn'],
      ['KT-02', 'Trần Minh Tuấn', 'Phó phòng', 'Cơ khí & Dây chuyền rang xay', '0905222333', 'tuan.tm@hucafood.vn'],
      ['KT-03', 'Lê Hoàng Nam', 'Nhân viên', 'Máy chiết que & Đóng gói', '0905333444', 'nam.lh@hucafood.vn'],
      ['KT-04', 'Phạm Quốc Bảo', 'Nhân viên', 'Hệ thống Điện & Tủ điều khiển', '0905444555', 'bao.pq@hucafood.vn'],
      ['KT-05', 'Võ Thành Đạt', 'Nhân viên', 'Hệ thống Khí nén, Nước RO & Điện lạnh', '0905555666', 'dat.vt@hucafood.vn'],
      ['KT-06', 'Đặng Văn Khoa', 'Nhân viên', 'Bảo trì cơ khí & Máy rang/trộn', '0905666777', 'khoa.dv@hucafood.vn'],
    ];
    for (const s of staffSeed) {
      await dbRun('INSERT INTO staff (code, name, role, specialty, phone, email) VALUES (?, ?, ?, ?, ?, ?)', ...s);
    }

    // 2. Workshops
    const wsA = (await dbRun('INSERT INTO workshops (code, name, description) VALUES (?, ?, ?)', 'PX-A', 'Phân xưởng Rang - Xay - Trộn (Cà phê Hạt & Bột)', 'Máy rang hạt, máy xay công nghiệp, máy trộn cà phê hòa tan')).lastInsertRowid;
    const wsCQ = (await dbRun('INSERT INTO workshops (code, name, description) VALUES (?, ?, ?)', 'PX-CQ', 'Phân xưởng Chiết que Hòa tan (Phòng Sạch)', 'Máy chiết que 1 line, 2 line, máy lạnh kiểm soát độ ẩm, máy đóng date')).lastInsertRowid;
    const wsDG = (await dbRun('INSERT INTO workshops (code, name, description) VALUES (?, ?, ?)', 'PX-DG', 'Phân xưởng Đóng gói & Hoàn thiện', 'Máy hàn túi liên tục, máy đóng date túi/thùng')).lastInsertRowid;
    const wsPT = (await dbRun('INSERT INTO workshops (code, name, description) VALUES (?, ?, ?)', 'PX-C', 'Khu Phụ trợ & Hạ tầng Tổng', 'Trạm điện MSB, hệ thống nước RO, máy nén khí trung tâm')).lastInsertRowid;

    // 3. Equipment
    const eqSeed = [
      ['MM-01', 'Máy rang hạt cà phê 120kg/mẻ', 'Máy móc', wsA, 'PX Rang - Xay - Trộn', 'running', 'Công suất 120kg/mẻ, đầu đốt gas tự động', '2026-12-15'],
      ['MM-02', 'Máy xay cà phê công nghiệp 500kg/h', 'Máy móc', wsA, 'PX Rang - Xay - Trộn', 'running', 'Motor 15kW, năng suất 500kg/giờ', '2026-12-10'],
      ['TR-01', 'Máy trộn bột cà phê hòa tan 300kg', 'Máy móc', wsA, 'PX Rang - Xay - Trộn', 'running', 'Inox 304, biến tần điều chỉnh tốc độ 7.5kW', '2026-12-12'],
      ['CQ-01', 'Máy chiết que 1 line (Cà phê hòa tan)', 'Máy móc', wsCQ, 'Phòng Chiết que', 'running', 'Định lượng trục vít, tốc độ 50-60 que/phút', '2026-12-15'],
      ['CQ-02', 'Máy chiết que 2 line (Cà phê 3in1)', 'Máy móc', wsCQ, 'Phòng Chiết que', 'incident', '2 line độc lập, PLC Siemens, 100-120 que/phút', '2026-12-01'],
      ['AC-01', 'Máy lạnh phòng chiết que (Kiểm soát ẩm)', 'Máy móc', wsCQ, 'Phòng Chiết que', 'running', 'Công suất 5HP, duy trì 22°C & độ ẩm < 45% RH', '2026-12-18'],
      ['DT-01', 'Máy đóng date in phun Videojet', 'Máy móc', wsCQ, 'Phòng Chiết que', 'running', 'In NSX/HSD tốc độ cao trên màng que', '2026-12-14'],
      ['HT-01', 'Máy hàn túi liên tục có thổi khí', 'Máy móc', wsDG, 'PX Đóng gói', 'running', 'Nhiệt độ hàn 0-300°C, băng tải 12m/phút', '2026-12-10'],
      ['DT-02', 'Máy đóng date túi & thùng carton', 'Máy móc', wsDG, 'PX Đóng gói', 'running', 'In nhiệt / phun mực công nghiệp', '2026-12-10'],
      ['EL-01', 'Trạm biến áp & Tủ MSB 630kVA', 'Hệ thống Điện', wsPT, 'Phòng Điện tổng', 'running', '3 pha 380V, ATS chuyển nguồn tự động', '2026-12-01'],
      ['EL-02', 'Tủ tụ bù công suất phản kháng', 'Hệ thống Điện', wsPT, 'Phòng Điện tổng', 'running', '300 kVAr, bộ điều khiển Mikro', '2026-12-01'],
      ['WT-01', 'Hệ thống lọc nước RO công nghiệp', 'Hệ thống Nước', wsPT, 'Trạm xử lý nước', 'running', 'Công suất 3000 L/giờ, 2 màng RO 8040', '2026-12-12'],
      ['WT-02', 'Bơm tăng áp & Tháp giải nhiệt', 'Hệ thống Nước', wsPT, 'Khu vực phụ trợ', 'running', '2 bơm Grundfos chạy luân phiên 5.5kW', '2026-12-08'],
      ['AR-01', 'Máy nén khí trục vít Atlas Copco 37kW', 'Hệ thống Khí nén', wsPT, 'Phòng Máy nén khí', 'incident', 'Áp suất 8 bar, lưu lượng 6.2 m³/phút', '2026-11-20'],
      ['AR-02', 'Máy sấy khí tác nhân lạnh & Bình tích áp', 'Hệ thống Khí nén', wsPT, 'Phòng Máy nén khí', 'running', 'Bình 2000L, điểm sương 3°C', '2026-12-02'],
    ];
    const eqIds = {};
    for (const eq of eqSeed) {
      const r = await dbRun(
        'INSERT INTO equipment (code, name, category, workshop_id, location, status, specs, last_maintenance) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        ...eq
      );
      eqIds[eq[0]] = r.lastInsertRowid;
    }

    // 4. Spare parts
    const partsSeed = [
      ['VT-001', 'Cảm biến quang Omron E3Z-D61', 'Cảm biến - Điện', 'Cái', 4, 3, 'Kệ A1 - Kho KT', 'CQ-01, CQ-02 (Máy chiết que)', 'Dùng đọc vạch đen bao bì'],
      ['VT-002', 'Lọc tách dầu máy nén khí 37kW', 'Khí nén', 'Cái', 1, 2, 'Kệ B2 - Kho KT', 'AR-01 (Máy nén khí)', 'Cần nhập thêm vì dưới mức tối thiểu'],
      ['VT-003', 'Dây curoa SPB 2240', 'Truyền động', 'Sợi', 6, 4, 'Kệ C1 - Kho KT', 'MM-02, TR-01', 'Dây curoa truyền động motor'],
      ['VT-004', 'Bạc đạn SKF 6308-2Z', 'Cơ khí', 'Vòng', 8, 4, 'Kệ C2 - Kho KT', 'MM-01, MM-02, WT-02', 'Vòng bi chịu nhiệt'],
      ['VT-005', 'Contactor Schneider LC1D32M7', 'Điện công nghiệp', 'Cái', 3, 2, 'Kệ A2 - Kho KT', 'EL-01, EL-02', 'Cuộn hút 220VAC'],
      ['VT-006', 'Lõi lọc tinh 5 micron (20 inch)', 'Hệ thống Nước', 'Lõi', 10, 5, 'Kệ D1 - Kho KT', 'WT-01 (Hệ thống RO)', 'Thay định kỳ 3 tháng/lần'],
      ['VT-008', 'Điện trở gia nhiệt ngàm hàn que', 'Gia nhiệt - Chiết que', 'Cặp', 4, 3, 'Kệ B1 - Kho KT', 'CQ-01, CQ-02 (Máy chiết que)', 'Thay khi ngàm hàn không đủ nhiệt'],
      ['VT-009', 'Mực in & Dung môi máy đóng date', 'Vật tư in ấn', 'Bộ', 2, 3, 'Kệ D2 - Kho KT', 'DT-01, DT-02 (Máy đóng date)', 'Dưới định mức - cần nhập bổ sung'],
      ['VT-010', 'Dây đai nhiệt Teflon máy hàn túi', 'Đóng gói', 'Sợi', 12, 5, 'Kệ B2 - Kho KT', 'HT-01 (Máy hàn túi)', 'Chịu nhiệt 300°C'],
      ['VT-011', 'Phin lọc bụi & Gas lạnh R410A', 'Điện lạnh', 'Bộ', 3, 2, 'Kệ D3 - Kho KT', 'AC-01 (Máy lạnh phòng chiết que)', 'Bảo trì phòng sạch chiết que'],
    ];
    const partIds = {};
    for (const p of partsSeed) {
      const r = await dbRun(
        'INSERT INTO spare_parts (code, name, category, unit, quantity, min_stock, location, compatible_equipment, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        ...p
      );
      partIds[p[0]] = r.lastInsertRowid;
    }

    // 5. Incidents
    await dbRun(
      'INSERT INTO incidents (equipment_id, title, description, severity, estimated_hours, required_parts, part_id, part_qty, assigned_to, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      eqIds['CQ-02'], 'Lỗi cảm biến đọc vạch bao bì & lệch dao cắt', 'Máy chiết que 2 line dừng đột ngột khi chạy tốc độ cao, báo lỗi Sensor E04.', 'high', 4.5, '1x Cảm biến quang Omron E3Z-D61', partIds['VT-001'], 1, 3, 'in_progress'
    );
    await dbRun(
      'INSERT INTO incidents (equipment_id, title, description, severity, estimated_hours, required_parts, part_id, part_qty, assigned_to, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      eqIds['AR-01'], 'Áp suất khí nén sụt giảm & nhiệt độ dầu cao (105°C)', 'Máy nén khí Atlas Copco báo cảnh báo nhiệt độ cao, nghi nghẹt lọc tách dầu.', 'critical', 6.0, '1x Lọc tách dầu máy nén khí 37kW', partIds['VT-002'], 1, 5, 'open'
    );

    // 6. Tasks
    await dbRun(
      'INSERT INTO tasks (title, description, assigned_to, assigned_by, equipment_id, priority, status, due_date, completion_percent, report_note) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      'Khắc phục lỗi cảm biến máy chiết que 2 line (CQ-02)', 'Thay cảm biến Omron E3Z-D61 mới và căn chỉnh dao cắt.', 3, 1, eqIds['CQ-02'], 'urgent', 'in_progress', '2026-12-26', 60, 'Đã tháo cảm biến cũ, đang lắp cảm biến mới.'
    );
    await dbRun(
      'INSERT INTO tasks (title, description, assigned_to, assigned_by, equipment_id, priority, status, due_date, completion_percent, report_note) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      'Kiểm tra & thay lọc tách dầu máy nén khí AR-01', 'Xả áp, tháo lọc tách dầu cũ, vệ sinh két làm mát.', 5, 2, eqIds['AR-01'], 'urgent', 'pending', '2026-12-26', 10, 'Đang chờ nhận vật tư từ kho.'
    );
    await dbRun(
      'INSERT INTO tasks (title, description, assigned_to, assigned_by, equipment_id, priority, status, due_date, completion_percent, report_note, completed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      'Đo nhiệt độ & kiểm tra tiếp điểm tủ điện tổng MSB', 'Kiểm tra đầu cosse thanh cái và tủ tụ bù EL-02.', 4, 1, eqIds['EL-01'], 'medium', 'completed', '2026-12-24', 100, 'Nhiệt độ ổn định 38-42°C, cos phi 0.96.', '2026-12-24 16:30:00'
    );

    // 7. KPIs
    await dbRun('INSERT INTO kpis (staff_id, month, title, target_value, actual_value, unit, weight, note) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', 3, currentMonth, 'Tỷ lệ hoàn thành bảo trì đúng hạn', 95, 92, '%', 40, 'Tốt');
    await dbRun('INSERT INTO kpis (staff_id, month, title, target_value, actual_value, unit, weight, note) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', 4, currentMonth, 'Kiểm tra an toàn điện & tủ điều khiển', 100, 100, '%', 50, 'Hoàn thành 100%');
    await dbRun('INSERT INTO kpis (staff_id, month, title, target_value, actual_value, unit, weight, note) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', 5, currentMonth, 'Độ ổn định áp suất khí nén & phòng chiết que', 98, 94, '%', 50, 'Đang xử lý AR-01');
    await dbRun('INSERT INTO kpis (staff_id, month, title, target_value, actual_value, unit, weight, note) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', 6, currentMonth, 'Hoàn thành bảo trì máy rang & trộn', 12, 10, 'hạng mục', 50, 'Đạt 83%');

    // 8. Daily operation logs
    const dailyRows = [
      [eqIds['MM-01'], `${currentMonth}-22`, currentMonth, 16, 0, 0, '', '', 'Trần Minh Tuấn'],
      [eqIds['MM-01'], `${currentMonth}-23`, currentMonth, 15.5, 0.5, 0, 'Kiểm tra đầu đốt gas', '', 'Trần Minh Tuấn'],
      [eqIds['MM-01'], `${currentMonth}-24`, currentMonth, 14, 0, 2, 'Bảo trì tra mỡ bạc đạn định kỳ', 'Mỡ chịu nhiệt SKF', 'Đặng Văn Khoa'],
      [eqIds['CQ-02'], `${currentMonth}-23`, currentMonth, 15, 1, 0, 'Lệch dao cắt nhiệt', 'Cân chỉnh dao cắt', 'Lê Hoàng Nam'],
      [eqIds['CQ-02'], `${currentMonth}-24`, currentMonth, 10, 4.5, 1.5, 'Lỗi cảm biến quang E04', '1x Cảm biến quang Omron E3Z-D61', 'Lê Hoàng Nam'],
      [eqIds['AR-01'], `${currentMonth}-24`, currentMonth, 15, 3, 0, 'Nhiệt độ dầu lên cao 105°C', '1x Lọc tách dầu máy nén khí 37kW', 'Võ Thành Đạt'],
    ];
    for (const r of dailyRows) {
      await dbRun(
        'INSERT INTO daily_operation_logs (equipment_id, log_date, month, run_hours, downtime_hours, maintenance_hours, downtime_reason, replaced_parts, recorded_by, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        ...r, nowLocal()
      );
    }

    // 9. Monthly operation logs
    await dbRun('INSERT INTO operation_logs (equipment_id, month, run_hours, repair_hours, maintenance_hours, note, recorded_by) VALUES (?, ?, ?, ?, ?, ?, ?)', eqIds['MM-01'], prevMonth, 510, 1.0, 8, 'Chạy ổn định', 'Trần Minh Tuấn');
    await dbRun('INSERT INTO operation_logs (equipment_id, month, run_hours, repair_hours, maintenance_hours, note, recorded_by) VALUES (?, ?, ?, ?, ?, ?, ?)', eqIds['CQ-02'], prevMonth, 470, 6.0, 8, 'Cân chỉnh dao cắt', 'Lê Hoàng Nam');

    // 10. Maintenance schedules
    await dbRun('INSERT INTO maintenance_schedules (equipment_id, title, frequency_days, last_done_date, next_due_date, assigned_to, checklist) VALUES (?, ?, ?, ?, ?, ?, ?)', eqIds['CQ-02'], 'Vệ sinh ngàm hàn & cảm biến máy chiết que 2 line', 7, '2026-12-18', '2026-12-25', 3, 'Kiểm tra nhiệt độ ngàm hàn, test cảm biến vạch đen');
    await dbRun('INSERT INTO maintenance_schedules (equipment_id, title, frequency_days, last_done_date, next_due_date, assigned_to, checklist) VALUES (?, ?, ?, ?, ?, ?, ?)', eqIds['AC-01'], 'Vệ sinh phin lọc gió & kiểm tra gas máy lạnh phòng chiết que', 15, '2026-12-12', '2026-12-27', 5, 'Rửa lưới lọc bụi, kiểm tra độ ẩm < 45%');
    await dbRun('INSERT INTO maintenance_schedules (equipment_id, title, frequency_days, last_done_date, next_due_date, assigned_to, checklist) VALUES (?, ?, ?, ?, ?, ?, ?)', eqIds['MM-01'], 'Vệ sinh lồng rang & đầu đốt máy rang hạt', 15, '2026-12-15', '2026-12-30', 6, 'Hút bụi vỏ lụa, kiểm tra van gas');
  }

  // Ensure default users always exist
  const userCnt = await dbGet('SELECT COUNT(*) as cnt FROM users');
  if (Number(userCnt.cnt) === 0) {
    await dbRun('INSERT INTO users (username, password_hash, role, staff_id, full_name) VALUES (?, ?, ?, ?, ?)', 'admin', hashPassword('Huca2027'), 'admin', null, 'Quản trị viên Huca Food');
    await dbRun('INSERT INTO users (username, password_hash, role, staff_id, full_name) VALUES (?, ?, ?, ?, ?)', 'giamdoc', hashPassword('123456'), 'director', null, 'Giám đốc Huca Food');
    const head = await dbGet("SELECT id, name FROM staff WHERE role = 'Trưởng phòng' LIMIT 1");
    if (head) await dbRun('INSERT INTO users (username, password_hash, role, staff_id, full_name) VALUES (?, ?, ?, ?, ?)', 'truongphong', hashPassword('123456'), 'manager', head.id, head.name);
    const emp = await dbGet("SELECT id, name FROM staff WHERE role = 'Nhân viên' LIMIT 1");
    if (emp) await dbRun('INSERT INTO users (username, password_hash, role, staff_id, full_name) VALUES (?, ?, ?, ?, ?)', 'nhanvien1', hashPassword('123456'), 'staff', emp.id, emp.name);
  }
}
