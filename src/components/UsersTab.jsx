import React, { useState } from 'react';
import { Edit3, KeyRound, Plus, Shield, Trash2 } from 'lucide-react';
import { api } from '../api.js';
import { Badge, Modal } from './ui.jsx';

const ACCOUNT_ROLE_MAP = {
  admin: { label: 'Admin (Toàn quyền)', cls: 'bg-purple-100 text-purple-800 border-purple-200' },
  director: { label: 'Giám đốc (Chỉ xem)', cls: 'bg-slate-800 text-white border-slate-700' },
  manager: { label: 'Trưởng phòng (Quản lý)', cls: 'bg-amber-100 text-amber-900 border-amber-200' },
  staff: { label: 'Nhân viên', cls: 'bg-blue-100 text-blue-800 border-blue-200' },
};

export default function UsersTab({ users, staff, onRefresh }) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    username: '', password: '', role: 'staff', staff_id: '', full_name: '',
    phone: '', address: '', start_date: '', is_active: true
  });

  function openNew() {
    setEditing(null);
    setError('');
    setForm({
      username: '', password: '', role: 'staff', staff_id: '', full_name: '',
      phone: '', address: '', start_date: new Date().toISOString().slice(0, 10), is_active: true
    });
    setModalOpen(true);
  }

  function openEdit(u) {
    setEditing(u);
    setError('');
    setForm({
      username: u.username,
      password: '',
      role: u.role,
      staff_id: u.staff_id || '',
      full_name: u.full_name,
      phone: u.phone || '',
      address: u.address || '',
      start_date: u.start_date || '',
      is_active: Boolean(u.is_active),
    });
    setModalOpen(true);
  }

  function handleSelectStaff(staffId) {
    const found = staff.find((s) => String(s.id) === String(staffId));
    if (found) {
      const inferredRole = found.role === 'Trưởng phòng' ? 'manager' : 'staff';
      setForm({
        ...form,
        staff_id: staffId,
        full_name: found.name,
        role: inferredRole,
        phone: found.phone || form.phone,
        address: found.address || form.address,
        start_date: found.start_date || form.start_date,
      });
    } else {
      setForm({ ...form, staff_id: '' });
    }
  }

  async function save(e) {
    e.preventDefault();
    setError('');
    try {
      if (editing) {
        const payload = {
          role: form.role,
          staff_id: form.staff_id || null,
          full_name: form.full_name,
          phone: form.phone,
          address: form.address,
          start_date: form.start_date,
          is_active: form.is_active,
        };
        if (form.password) payload.password = form.password;
        await api.updateUser(editing.id, payload);
      } else {
        await api.createUser({
          ...form,
          staff_id: form.staff_id || null,
        });
      }
      setModalOpen(false);
      onRefresh();
    } catch (err) {
      setError(err.message || 'Lỗi lưu tài khoản');
    }
  }

  async function remove(u) {
    if (!confirm(`Xóa tài khoản "${u.username}"?`)) return;
    await api.deleteUser(u.id);
    onRefresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Quản lý Tài khoản Đăng nhập (Admin)</h2>
          <p className="text-xs text-slate-500">Tạo tài khoản và phân quyền cho Trưởng phòng & từng Nhân viên</p>
        </div>
        <button
          onClick={openNew}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-sm font-medium rounded-xl shadow-xs"
        >
          <Plus className="w-4 h-4" /> Tạo tài khoản thành viên
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 text-xs uppercase border-b border-slate-200">
              <tr>
                <th className="px-5 py-3.5">Tên đăng nhập</th>
                <th className="px-5 py-3.5">Họ và tên</th>
                <th className="px-5 py-3.5">Cấp quyền</th>
                <th className="px-5 py-3.5">Ngày vào làm</th>
                <th className="px-5 py-3.5">SĐT & Địa chỉ</th>
                <th className="px-5 py-3.5">Trạng thái</th>
                <th className="px-5 py-3.5 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => {
                const r = ACCOUNT_ROLE_MAP[u.role] || ACCOUNT_ROLE_MAP.staff;
                return (
                  <tr key={u.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5 font-mono font-semibold text-slate-800">{u.username}</td>
                    <td className="px-5 py-3.5 font-medium text-slate-900">{u.full_name}</td>
                    <td className="px-5 py-3.5">
                      <Badge className={r.cls}>{r.label}</Badge>
                    </td>
                    <td className="px-5 py-3.5 text-slate-600 text-xs whitespace-nowrap">
                      {u.start_date || '—'}
                      {u.staff_code && <div className="text-[11px] text-slate-400">Mã: {u.staff_code}</div>}
                    </td>
                    <td className="px-5 py-3.5 text-slate-600 text-xs">
                      <div>{u.phone || '—'}</div>
                      {u.address && <div className="text-[11px] text-slate-400 max-w-xs truncate">{u.address}</div>}
                    </td>
                    <td className="px-5 py-3.5">
                      {u.is_active ? (
                        <Badge className="bg-emerald-100 text-emerald-800">Đang hoạt động</Badge>
                      ) : (
                        <Badge className="bg-slate-100 text-slate-500">Đã khóa</Badge>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right space-x-1 whitespace-nowrap">
                      <button onClick={() => openEdit(u)} className="p-1.5 text-slate-500 hover:bg-slate-100 rounded-lg" title="Sửa / Đổi mật khẩu">
                        <Edit3 className="w-4 h-4" />
                      </button>
                      {u.username !== 'admin' && (
                        <button onClick={() => remove(u)} className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg" title="Xóa tài khoản">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? `Cập nhật tài khoản: ${editing.username}` : 'Tạo tài khoản thành viên mới'}>
        <form onSubmit={save} className="space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">{error}</div>
          )}
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Liên kết hồ sơ nhân sự (khuyến nghị)</label>
            <select
              value={form.staff_id}
              onChange={(e) => handleSelectStaff(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
            >
              <option value="">-- Không liên kết / Tài khoản quản trị --</option>
              {staff.map((s) => (
                <option key={s.id} value={s.id}>{s.code} - {s.name} ({s.role})</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Tên đăng nhập *</label>
              <input
                required
                disabled={!!editing}
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                placeholder="VD: bao.pq"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm disabled:bg-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                {editing ? 'Mật khẩu mới (để trống nếu giữ nguyên)' : 'Mật khẩu *'}
              </label>
              <input
                required={!editing}
                type="password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="Nhập mật khẩu"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Họ và tên *</label>
              <input
                required
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Cấp quyền *</label>
              <select
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
                disabled={editing?.username === 'admin'}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm disabled:bg-slate-100"
              >
                <option value="staff">Nhân viên</option>
                <option value="manager">Trưởng phòng (Quản lý & Giao việc & Duyệt phép)</option>
                <option value="director">Giám đốc (Chỉ xem báo cáo & thông số)</option>
                <option value="admin">Admin (Toàn quyền)</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Thời gian vào làm</label>
              <input
                type="date"
                value={form.start_date}
                onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Số điện thoại</label>
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="VD: 0905123456"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Địa chỉ</label>
            <input
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              placeholder="VD: Số 12, Đường..., TP. Nha Trang"
              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
            />
          </div>
          {editing && editing.username !== 'admin' && (
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.is_active}
                onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
              />
              Cho phép tài khoản đăng nhập
            </label>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-xl">Hủy</button>
            <button type="submit" className="px-4 py-2 text-sm font-medium bg-amber-600 hover:bg-amber-700 text-white rounded-xl">Lưu tài khoản</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
