import React, { useState } from 'react';
import { CalendarClock, CheckCircle2, Edit3, Plus, Trash2 } from 'lucide-react';
import { api } from '../api.js';
import { Badge, Modal } from './ui.jsx';

export default function MaintenanceTab({ maintenance, equipment, staff, user, onRefresh }) {
  const canManage = user.role === 'admin' || user.role === 'manager';
  const isReadOnly = user.role === 'director';
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    equipment_id: '', title: '', frequency_days: 15, last_done_date: '', next_due_date: '', assigned_to: '', checklist: ''
  });

  const today = new Date().toISOString().slice(0, 10);

  function getDueBadge(nextDue) {
    if (nextDue < today) return { label: 'Quá hạn', cls: 'bg-rose-600 text-white' };
    const diff = (new Date(nextDue) - new Date(today)) / (1000 * 3600 * 24);
    if (diff <= 3) return { label: 'Sắp đến hạn', cls: 'bg-amber-100 text-amber-800 border-amber-200' };
    return { label: 'Đúng lịch', cls: 'bg-emerald-100 text-emerald-800 border-emerald-200' };
  }

  function openNew() {
    setEditing(null);
    const next = new Date();
    next.setDate(next.getDate() + 15);
    setForm({
      equipment_id: equipment[0]?.id || '',
      title: '',
      frequency_days: 15,
      last_done_date: today,
      next_due_date: next.toISOString().slice(0, 10),
      assigned_to: staff.find((s) => s.role === 'Nhân viên')?.id || '',
      checklist: '',
    });
    setModalOpen(true);
  }

  function openEdit(m) {
    setEditing(m);
    setForm({
      equipment_id: m.equipment_id,
      title: m.title,
      frequency_days: m.frequency_days,
      last_done_date: m.last_done_date || '',
      next_due_date: m.next_due_date,
      assigned_to: m.assigned_to || '',
      checklist: m.checklist || '',
    });
    setModalOpen(true);
  }

  async function save(e) {
    e.preventDefault();
    if (editing) await api.updateMaintenance(editing.id, form);
    else await api.createMaintenance(form);
    setModalOpen(false);
    onRefresh();
  }

  async function complete(m) {
    if (!confirm(`Xác nhận đã hoàn thành bảo trì "${m.title}" cho ${m.equipment_code}? Hệ thống sẽ tự động lên lịch kỳ tiếp theo.`)) return;
    await api.completeMaintenance(m.id);
    onRefresh();
  }

  async function remove(id) {
    if (!confirm('Xóa lịch bảo trì định kỳ này?')) return;
    await api.deleteMaintenance(id);
    onRefresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Kế hoạch Bảo trì Định kỳ (PM) — Huca Food</h2>
          <p className="text-xs text-slate-500">
            Theo dõi chu kỳ bảo dưỡng máy rang hạt, máy chiết que 1-2 line, máy lạnh phòng chiết que, máy nén khí...
          </p>
        </div>
        {canManage && (
          <button
            onClick={openNew}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-sm font-medium rounded-xl shadow-xs"
          >
            <Plus className="w-4 h-4" /> Thêm lịch bảo trì
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4">
        {maintenance.length === 0 ? (
          <div className="bg-white rounded-2xl p-8 text-center text-slate-500 border border-slate-200">
            Chưa có lịch bảo trì định kỳ nào.
          </div>
        ) : (
          maintenance.map((m) => {
            const b = getDueBadge(m.next_due_date);
            return (
              <div key={m.id} className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1.5 flex-1 min-w-[260px]">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge className={b.cls}>{b.label}</Badge>
                      <span className="font-mono text-xs font-bold px-2 py-0.5 bg-slate-100 text-slate-700 rounded">
                        {m.equipment_code}
                      </span>
                      <span className="font-semibold text-slate-900">{m.equipment_name}</span>
                      {m.workshop_name && (
                        <span className="text-xs text-amber-700 bg-amber-50 px-2 py-0.5 rounded">{m.workshop_name}</span>
                      )}
                    </div>
                    <p className="text-sm font-medium text-slate-800">{m.title}</p>
                    {m.checklist && (
                      <div className="text-xs bg-slate-50 border border-slate-200/70 rounded-xl px-3.5 py-2 text-slate-600">
                        <b>Hạng mục kiểm tra:</b> {m.checklist}
                      </div>
                    )}
                    <div className="flex flex-wrap gap-4 text-xs text-slate-500 pt-1">
                      <span className="inline-flex items-center gap-1">
                        <CalendarClock className="w-3.5 h-3.5 text-amber-600" />
                        Chu kỳ: <b>{m.frequency_days} ngày/lần</b>
                      </span>
                      <span>Lần gần nhất: <b>{m.last_done_date || '—'}</b></span>
                      <span>Kỳ tiếp theo: <b className="text-slate-900">{m.next_due_date}</b></span>
                      <span>Phụ trách: <b>{m.assignee_name || 'Chưa phân công'}</b></span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {!isReadOnly && (
                      <button
                        onClick={() => complete(m)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-xs transition"
                      >
                        <CheckCircle2 className="w-4 h-4" /> Hoàn thành bảo trì
                      </button>
                    )}
                    {canManage && (
                      <>
                        <button onClick={() => openEdit(m)} className="p-2 text-slate-500 hover:bg-slate-100 rounded-lg">
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button onClick={() => remove(m.id)} className="p-2 text-slate-400 hover:text-rose-600 rounded-lg">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Cập nhật lịch bảo trì định kỳ' : 'Tạo lịch bảo trì định kỳ'}>
        <form onSubmit={save} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Thiết bị *</label>
              <select
                required
                value={form.equipment_id}
                onChange={(e) => setForm({ ...form, equipment_id: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
              >
                {equipment.map((eq) => (
                  <option key={eq.id} value={eq.id}>{eq.code} - {eq.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Nhân viên phụ trách</label>
              <select
                value={form.assigned_to}
                onChange={(e) => setForm({ ...form, assigned_to: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
              >
                <option value="">-- Chọn nhân viên --</option>
                {staff.map((s) => (
                  <option key={s.id} value={s.id}>{s.name} ({s.role})</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Tên công việc bảo trì *</label>
            <input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="VD: Vệ sinh ngàm hàn & kiểm tra cảm biến máy chiết que"
              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Chu kỳ (ngày)</label>
              <input type="number" min="1" required value={form.frequency_days} onChange={(e) => setForm({ ...form, frequency_days: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Lần làm gần nhất</label>
              <input type="date" value={form.last_done_date} onChange={(e) => setForm({ ...form, last_done_date: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Ngày đến hạn tiếp *</label>
              <input type="date" required value={form.next_due_date} onChange={(e) => setForm({ ...form, next_due_date: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Checklist kiểm tra chi tiết</label>
            <textarea
              rows={2}
              value={form.checklist}
              onChange={(e) => setForm({ ...form, checklist: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-xl">Hủy</button>
            <button type="submit" className="px-4 py-2 text-sm font-medium bg-amber-600 hover:bg-amber-700 text-white rounded-xl">Lưu lịch bảo trì</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
