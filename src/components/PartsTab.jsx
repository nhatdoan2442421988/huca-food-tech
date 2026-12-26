import React, { useState } from 'react';
import { Download, Edit3, Minus, Package, Plus, Trash2 } from 'lucide-react';
import { api } from '../api.js';
import { exportToCsv } from '../utils/exportCsv.js';
import { Badge, Modal } from './ui.jsx';

export default function PartsTab({ parts, user, onRefresh }) {
  const canManage = user.role === 'admin' || user.role === 'manager';
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    code: '', name: '', category: 'Linh kiện chung', unit: 'Cái',
    quantity: 0, min_stock: 2, location: '', compatible_equipment: '', notes: ''
  });

  const filtered = parts.filter((p) => {
    const q = search.toLowerCase();
    return !q || p.code.toLowerCase().includes(q) || p.name.toLowerCase().includes(q) || (p.compatible_equipment || '').toLowerCase().includes(q);
  });

  function openNew() {
    setEditing(null);
    setForm({
      code: '', name: '', category: 'Linh kiện chung', unit: 'Cái',
      quantity: 0, min_stock: 2, location: '', compatible_equipment: '', notes: ''
    });
    setModalOpen(true);
  }

  function openEdit(p) {
    setEditing(p);
    setForm({
      code: p.code, name: p.name, category: p.category, unit: p.unit,
      quantity: p.quantity, min_stock: p.min_stock, location: p.location || '',
      compatible_equipment: p.compatible_equipment || '', notes: p.notes || ''
    });
    setModalOpen(true);
  }

  async function save(e) {
    e.preventDefault();
    if (editing) await api.updatePart(editing.id, form);
    else await api.createPart(form);
    setModalOpen(false);
    onRefresh();
  }

  async function adjust(id, delta) {
    await api.adjustPart(id, delta);
    onRefresh();
  }

  async function remove(id) {
    if (!confirm('Xóa vật tư này khỏi kho?')) return;
    await api.deletePart(id);
    onRefresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Tìm theo mã, tên vật tư, máy sử dụng..."
          className="px-4 py-2 bg-white border border-slate-200 rounded-xl text-sm w-full sm:w-80 focus:outline-none focus:ring-2 focus:ring-amber-500"
        />
        <div className="flex items-center gap-2">
          <button
            onClick={() => exportToCsv(
              `VatTuDuTru_HucaFood.csv`,
              ['Mã VT', 'Tên vật tư', 'Nhóm', 'Đơn vị', 'Tồn kho', 'Tối thiểu', 'Máy tương thích', 'Vị trí kho'],
              filtered.map((p) => [p.code, p.name, p.category, p.unit, p.quantity, p.min_stock, p.compatible_equipment || '', p.location || ''])
            )}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-medium rounded-xl shadow-2xs"
          >
            <Download className="w-4 h-4" /> Xuất Excel
          </button>
          {canManage && (
            <button
              onClick={openNew}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-sm font-medium rounded-xl shadow-xs"
            >
              <Plus className="w-4 h-4" /> Thêm vật tư dự trù
            </button>
          )}
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 text-xs uppercase border-b border-slate-200">
              <tr>
                <th className="px-5 py-3.5">Mã VT</th>
                <th className="px-5 py-3.5">Tên vật tư / Linh kiện</th>
                <th className="px-5 py-3.5">Dùng cho máy</th>
                <th className="px-5 py-3.5">Vị trí kho</th>
                <th className="px-5 py-3.5">Tồn kho</th>
                <th className="px-5 py-3.5">Định mức tối thiểu</th>
                <th className="px-5 py-3.5">Trạng thái</th>
                <th className="px-5 py-3.5 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((p) => {
                const isLow = p.quantity <= p.min_stock;
                return (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5 font-mono font-semibold text-slate-700">{p.code}</td>
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-slate-900">{p.name}</div>
                      <div className="text-xs text-slate-500">{p.category}</div>
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">{p.compatible_equipment || '—'}</td>
                    <td className="px-5 py-3.5 text-slate-600">{p.location || '—'}</td>
                    <td className="px-5 py-3.5">
                      <div className="inline-flex items-center gap-2">
                        {canManage && (
                          <button
                            onClick={() => adjust(p.id, -1)}
                            className="p-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700"
                            title="Xuất 1"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <span className="font-semibold min-w-[48px] text-center">{p.quantity} {p.unit}</span>
                        {canManage && (
                          <button
                            onClick={() => adjust(p.id, 1)}
                            className="p-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700"
                            title="Nhập 1"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-slate-500">{p.min_stock} {p.unit}</td>
                    <td className="px-5 py-3.5">
                      {isLow ? (
                        <Badge className="bg-rose-100 text-rose-800 border-rose-200">Cần nhập thêm</Badge>
                      ) : (
                        <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200">Đủ dự trù</Badge>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right space-x-1 whitespace-nowrap">
                      {canManage ? (
                        <>
                          <button onClick={() => openEdit(p)} className="p-1.5 text-slate-500 hover:bg-slate-100 rounded-lg">
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button onClick={() => remove(p.id)} className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      ) : (
                        <span className="text-xs text-slate-400">Chỉ xem</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Cập nhật vật tư' : 'Thêm vật tư dự trù'}>
        <form onSubmit={save} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Mã vật tư *</label>
              <input required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="VD: VT-008" className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Nhóm vật tư</label>
              <input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Tên vật tư / linh kiện *</label>
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm" />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Đơn vị tính</label>
              <input value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Số lượng tồn</label>
              <input type="number" step="any" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Tối thiểu cảnh báo</label>
              <input type="number" step="any" value={form.min_stock} onChange={(e) => setForm({ ...form, min_stock: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Dùng cho máy / hệ thống</label>
              <input value={form.compatible_equipment} onChange={(e) => setForm({ ...form, compatible_equipment: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Vị trí lưu kho</label>
              <input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-xl">Hủy</button>
            <button type="submit" className="px-4 py-2 text-sm font-medium bg-amber-600 hover:bg-amber-700 text-white rounded-xl">Lưu vật tư</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
