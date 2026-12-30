import React, { useState } from 'react';
import { Calendar, Edit3, Mail, MapPin, Phone, Plus, Trash2, UserCheck } from 'lucide-react';
import { api } from '../api.js';
import { Badge, Modal } from './ui.jsx';

const ROLE_COLORS = {
  'Trưởng phòng': 'bg-amber-100 text-amber-900 border-amber-200',
  'Phó phòng': 'bg-blue-100 text-blue-800 border-blue-200',
  'Nhân viên': 'bg-slate-100 text-slate-700 border-slate-200',
};

export default function StaffTab({ staff, user, onRefresh }) {
  const canManage = user?.role === 'admin' || user?.role === 'manager';
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    code: '', name: '', role: 'Nhân viên', specialty: '', phone: '', email: '', address: '', start_date: ''
  });

  function openNew() {
    setEditing(null);
    setForm({ code: `KT-0${staff.length + 1}`, name: '', role: 'Nhân viên', specialty: '', phone: '', email: '', address: '', start_date: new Date().toISOString().slice(0, 10) });
    setModalOpen(true);
  }

  function openEdit(s) {
    setEditing(s);
    setForm({
      code: s.code, name: s.name, role: s.role,
      specialty: s.specialty || '', phone: s.phone || '', email: s.email || '',
      address: s.address || '', start_date: s.start_date || ''
    });
    setModalOpen(true);
  }

  async function save(e) {
    e.preventDefault();
    if (editing) await api.updateStaff(editing.id, { ...form, status: 'active' });
    else await api.createStaff(form);
    setModalOpen(false);
    onRefresh();
  }

  async function remove(s) {
    if (!confirm(`Xóa nhân sự "${s.name}" (${s.role}) khỏi Bộ phận Kỹ thuật?`)) return;
    await api.deleteStaff(s.id);
    onRefresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Cơ cấu Bộ phận Kỹ thuật — Huca Food</h2>
          <p className="text-xs text-slate-500">Tổng số: {staff.length} nhân sự (có thể thêm mới hoặc xóa nhân viên linh hoạt)</p>
        </div>
        {canManage && (
          <button
            onClick={openNew}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-sm font-medium rounded-xl shadow-xs"
          >
            <Plus className="w-4 h-4" /> Thêm nhân sự
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {staff.map((s) => (
          <div key={s.id} className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-full bg-amber-100 text-amber-800 font-bold flex items-center justify-center text-sm shrink-0">
                    {s.name.split(' ').slice(-1)[0]?.[0] || 'K'}
                  </div>
                  <div>
                    <div className="font-semibold text-slate-900">{s.name}</div>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-xs font-mono text-slate-500">{s.code}</span>
                      <Badge className={ROLE_COLORS[s.role] || ROLE_COLORS['Nhân viên']}>{s.role}</Badge>
                    </div>
                  </div>
                </div>
                {canManage && (
                  <div className="flex items-center gap-1">
                    <button onClick={() => openEdit(s)} className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg">
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button onClick={() => remove(s)} className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              <div className="mt-4 space-y-1.5 text-xs text-slate-600">
                <div className="flex items-center gap-2">
                  <UserCheck className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span>Chuyên môn: <b>{s.specialty || 'Kỹ thuật tổng hợp'}</b></span>
                </div>
                <div className="flex items-center gap-2">
                  <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>Ngày vào làm: <b>{s.start_date || 'Chưa cập nhật'}</b></span>
                </div>
                <div className="flex items-center gap-2">
                  <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>SĐT: <b>{s.phone || '—'}</b></span>
                </div>
                <div className="flex items-center gap-2">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>Địa chỉ: <b>{s.address || 'Chưa cập nhật'}</b></span>
                </div>
                {s.email && (
                  <div className="flex items-center gap-2">
                    <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>{s.email}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <span>Việc đang làm: <b className="text-blue-600">{s.active_tasks || 0}</b></span>
              <span>Đã hoàn thành: <b className="text-emerald-600">{s.completed_tasks || 0}</b></span>
            </div>
          </div>
        ))}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Cập nhật thông tin nhân sự' : 'Thêm nhân sự kỹ thuật'}>
        <form onSubmit={save} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Mã nhân viên *</label>
              <input required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Chức vụ *</label>
              <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm">
                <option value="Trưởng phòng">Trưởng phòng</option>
                <option value="Phó phòng">Phó phòng</option>
                <option value="Nhân viên">Nhân viên</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Họ và tên *</label>
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Chuyên môn phụ trách</label>
            <input value={form.specialty} onChange={(e) => setForm({ ...form, specialty: e.target.value })} placeholder="VD: Điện công nghiệp, Khí nén, Cơ khí..." className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Thời gian vào làm</label>
              <input type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Số điện thoại</label>
              <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Địa chỉ</label>
              <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Email</label>
              <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-xl">Hủy</button>
            <button type="submit" className="px-4 py-2 text-sm font-medium bg-amber-600 hover:bg-amber-700 text-white rounded-xl">Lưu nhân sự</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
