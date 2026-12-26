import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock, Edit3, Plus, Trash2, Wrench } from 'lucide-react';
import { api } from '../api.js';
import { Badge, EQUIPMENT_CATEGORIES, EQUIPMENT_STATUS_MAP, Modal, SEVERITY_MAP } from './ui.jsx';

export default function EquipmentTab({ equipment, workshops = [], incidents, staff, parts, user, onRefresh }) {
  const canManageMaster = user.role === 'admin';
  const isReadOnly = user.role === 'director';
  const [wsFilter, setWsFilter] = useState('all');
  const [catFilter, setCatFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  // Equipment modal state
  const [eqModal, setEqModal] = useState(false);
  const [editingEq, setEditingEq] = useState(null);
  const [eqForm, setEqForm] = useState({
    code: '', name: '', category: 'Máy móc', workshop_id: '', location: '', status: 'running', specs: '', last_maintenance: ''
  });

  // Incident modal state
  const [incModal, setIncModal] = useState(false);
  const [editingInc, setEditingInc] = useState(null);
  const [incForm, setIncForm] = useState({
    equipment_id: '', title: '', description: '', severity: 'medium',
    estimated_hours: 2, required_parts: '', part_id: '', part_qty: 1,
    assigned_to: '', status: 'open', resolution_note: '', deduct_stock: true
  });

  const filteredEq = equipment.filter((e) => {
    if (wsFilter !== 'all' && String(e.workshop_id) !== String(wsFilter)) return false;
    if (catFilter !== 'all' && e.category !== catFilter) return false;
    if (statusFilter !== 'all' && e.status !== statusFilter) return false;
    return true;
  });

  function openNewEq() {
    setEditingEq(null);
    setEqForm({ code: '', name: '', category: 'Máy móc', workshop_id: workshops[0]?.id || '', location: '', status: 'running', specs: '', last_maintenance: '' });
    setEqModal(true);
  }

  function openEditEq(eq) {
    setEditingEq(eq);
    setEqForm({
      code: eq.code, name: eq.name, category: eq.category, workshop_id: eq.workshop_id || '', location: eq.location,
      status: eq.status, specs: eq.specs, last_maintenance: eq.last_maintenance || ''
    });
    setEqModal(true);
  }

  async function saveEq(e) {
    e.preventDefault();
    if (editingEq) {
      await api.updateEquipment(editingEq.id, eqForm);
    } else {
      await api.createEquipment(eqForm);
    }
    setEqModal(false);
    onRefresh();
  }

  async function deleteEq(id) {
    if (!confirm('Xóa thiết bị/hệ thống này?')) return;
    await api.deleteEquipment(id);
    onRefresh();
  }

  function openNewInc(eqId = '') {
    setEditingInc(null);
    setIncForm({
      equipment_id: eqId || (equipment[0]?.id ?? ''),
      title: '', description: '', severity: 'medium',
      estimated_hours: 2, required_parts: '', part_id: '', part_qty: 1,
      assigned_to: staff[0]?.id ?? '', status: 'open', resolution_note: '', deduct_stock: true
    });
    setIncModal(true);
  }

  function openEditInc(inc) {
    setEditingInc(inc);
    setIncForm({
      equipment_id: inc.equipment_id,
      title: inc.title,
      description: inc.description || '',
      severity: inc.severity,
      estimated_hours: inc.estimated_hours,
      required_parts: inc.required_parts || '',
      part_id: inc.part_id || '',
      part_qty: inc.part_qty || 1,
      assigned_to: inc.assigned_to || '',
      status: inc.status,
      resolution_note: inc.resolution_note || '',
      deduct_stock: true
    });
    setIncModal(true);
  }

  async function saveInc(e) {
    e.preventDefault();
    if (editingInc) {
      await api.updateIncident(editingInc.id, incForm);
    } else {
      await api.createIncident(incForm);
    }
    setIncModal(false);
    onRefresh();
  }

  async function deleteInc(id) {
    if (!confirm('Xóa bản ghi sự cố này?')) return;
    await api.deleteIncident(id);
    onRefresh();
  }

  return (
    <div className="space-y-6">
      {/* Header & Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={wsFilter}
            onChange={(e) => setWsFilter(e.target.value)}
            className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
          >
            <option value="all">Tất cả phân xưởng</option>
            {workshops.map((w) => (
              <option key={w.id} value={w.id}>{w.code} - {w.name}</option>
            ))}
          </select>
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
          >
            <option value="all">Tất cả hệ thống</option>
            {EQUIPMENT_CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
          >
            <option value="all">Mọi trạng thái</option>
            {Object.entries(EQUIPMENT_STATUS_MAP).map(([k, v]) => (
              <option key={k} value={k}>{v.label}</option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          {!isReadOnly && (
            <button
              onClick={() => openNewInc()}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-sm font-medium rounded-xl shadow-xs transition"
            >
              <AlertTriangle className="w-4 h-4" />
              Báo cáo sự cố
            </button>
          )}
          {canManageMaster && (
            <button
              onClick={openNewEq}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-sm font-medium rounded-xl shadow-xs transition"
            >
              <Plus className="w-4 h-4" />
              Thêm máy / hệ thống
            </button>
          )}
        </div>
      </div>

      {/* Equipment Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 text-xs uppercase border-b border-slate-200">
              <tr>
                <th className="px-5 py-3.5">Mã</th>
                <th className="px-5 py-3.5">Tên thiết bị / Hệ thống</th>
                <th className="px-5 py-3.5">Nhóm</th>
                <th className="px-5 py-3.5">Vị trí</th>
                <th className="px-5 py-3.5">Trạng thái</th>
                <th className="px-5 py-3.5">Bảo trì gần nhất</th>
                <th className="px-5 py-3.5 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredEq.map((eq) => {
                const st = EQUIPMENT_STATUS_MAP[eq.status] || EQUIPMENT_STATUS_MAP.running;
                return (
                  <tr key={eq.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5 font-mono font-semibold text-slate-700">{eq.code}</td>
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-slate-900">{eq.name}</div>
                      {eq.specs && <div className="text-xs text-slate-500">{eq.specs}</div>}
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">{eq.category}</td>
                    <td className="px-5 py-3.5 text-slate-600">{eq.location}</td>
                    <td className="px-5 py-3.5">
                      {isReadOnly ? (
                        <Badge className={st.cls}>{st.label}</Badge>
                      ) : (
                        <select
                          value={eq.status}
                          onChange={async (e) => {
                            await api.updateEquipmentStatus(eq.id, e.target.value);
                            onRefresh();
                          }}
                          className={`text-xs font-medium rounded-full px-2.5 py-1 border cursor-pointer focus:outline-none ${st.cls}`}
                          title="Cập nhật tình trạng máy"
                        >
                          {Object.entries(EQUIPMENT_STATUS_MAP).map(([k, v]) => (
                            <option key={k} value={k} className="bg-white text-slate-800">{v.label}</option>
                          ))}
                        </select>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-slate-500">{eq.last_maintenance || '—'}</td>
                    <td className="px-5 py-3.5 text-right space-x-1 whitespace-nowrap">
                      {!isReadOnly && (
                        <button
                          onClick={() => openNewInc(eq.id)}
                          title="Báo sự cố thiết bị này"
                          className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg transition"
                        >
                          <AlertTriangle className="w-4 h-4" />
                        </button>
                      )}
                      {canManageMaster && (
                        <>
                          <button
                            onClick={() => openEditEq(eq)}
                            title="Chỉnh sửa"
                            className="p-1.5 text-slate-500 hover:bg-slate-100 rounded-lg transition"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => deleteEq(eq.id)}
                            title="Xóa"
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Incidents List */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2">
          <Wrench className="w-5 h-5 text-rose-600" />
          <h3 className="font-semibold text-slate-900">Danh sách sự cố & Phương án khắc phục</h3>
        </div>
        <div className="divide-y divide-slate-100">
          {incidents.length === 0 ? (
            <div className="p-8 text-center text-slate-500 text-sm">Chưa có sự cố nào được ghi nhận.</div>
          ) : (
            incidents.map((inc) => {
              const sev = SEVERITY_MAP[inc.severity] || SEVERITY_MAP.medium;
              const isResolved = inc.status === 'resolved';
              return (
                <div key={inc.id} className={`p-5 ${isResolved ? 'bg-slate-50/50 opacity-80' : ''}`}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold px-2 py-0.5 bg-slate-100 rounded text-slate-700">
                          {inc.equipment_code}
                        </span>
                        <span className="font-semibold text-slate-900">{inc.equipment_name}</span>
                        <Badge className={sev.cls}>{sev.label}</Badge>
                        {isResolved ? (
                          <Badge className="bg-emerald-100 text-emerald-800">
                            <CheckCircle2 className="w-3 h-3 mr-1" /> Đã khắc phục
                          </Badge>
                        ) : (
                          <Badge className="bg-amber-100 text-amber-800">
                            {inc.status === 'in_progress' ? 'Đang sửa chữa' : 'Mới ghi nhận'}
                          </Badge>
                        )}
                      </div>
                      <p className="text-sm font-medium text-slate-800">{inc.title}</p>
                      {inc.description && <p className="text-xs text-slate-500">{inc.description}</p>}
                      <div className="flex flex-wrap gap-4 pt-1 text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-amber-600" />
                          Dự kiến khắc phục: <b>{inc.estimated_hours} giờ</b>
                        </span>
                        <span>Phụ trách: <b>{inc.assignee_name || 'Chưa phân công'}</b></span>
                        <span>Ghi nhận: {inc.reported_at}</span>
                      </div>
                      {inc.required_parts && (
                        <div className="text-xs text-slate-700 bg-amber-50/70 border border-amber-200/60 rounded-lg px-3 py-1.5 mt-2">
                          <b>Linh kiện cần thay:</b> {inc.required_parts}
                          {inc.part_name ? ` (Kho: ${inc.part_name} × ${inc.part_qty} ${inc.part_unit || ''})` : ''}
                        </div>
                      )}
                      {inc.resolution_note && (
                        <div className="text-xs text-emerald-700 mt-1">
                          <b>Kết quả xử lý:</b> {inc.resolution_note}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      {!isReadOnly && (
                        <button
                          onClick={() => openEditInc(inc)}
                          className="px-3 py-1.5 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg transition"
                        >
                          Cập nhật
                        </button>
                      )}
                      {canManageMaster && (
                        <button
                          onClick={() => deleteInc(inc.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg transition"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Equipment Modal */}
      <Modal open={eqModal} onClose={() => setEqModal(false)} title={editingEq ? 'Cập nhật thiết bị / hệ thống' : 'Thêm máy móc / hệ thống mới'}>
        <form onSubmit={saveEq} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Mã thiết bị *</label>
              <input
                required
                value={eqForm.code}
                onChange={(e) => setEqForm({ ...eqForm, code: e.target.value })}
                placeholder="VD: MM-05"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Nhóm hệ thống *</label>
              <select
                value={eqForm.category}
                onChange={(e) => setEqForm({ ...eqForm, category: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
              >
                {EQUIPMENT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Tên máy móc / hệ thống *</label>
            <input
              required
              value={eqForm.name}
              onChange={(e) => setEqForm({ ...eqForm, name: e.target.value })}
              placeholder="VD: Máy rang cà phê 60kg"
              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Phân xưởng</label>
              <select
                value={eqForm.workshop_id}
                onChange={(e) => setEqForm({ ...eqForm, workshop_id: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
              >
                <option value="">-- Chọn phân xưởng --</option>
                {workshops.map((w) => (
                  <option key={w.id} value={w.id}>{w.code} - {w.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Trạng thái</label>
              <select
                value={eqForm.status}
                onChange={(e) => setEqForm({ ...eqForm, status: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
              >
                {Object.entries(EQUIPMENT_STATUS_MAP).map(([k, v]) => (
                  <option key={k} value={k}>{v.label}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Vị trí lắp đặt chi tiết</label>
            <input
              value={eqForm.location}
              onChange={(e) => setEqForm({ ...eqForm, location: e.target.value })}
              placeholder="VD: Xưởng Rang - Khu A"
              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Thông số kỹ thuật</label>
              <input
                value={eqForm.specs}
                onChange={(e) => setEqForm({ ...eqForm, specs: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Bảo trì gần nhất</label>
              <input
                type="date"
                value={eqForm.last_maintenance}
                onChange={(e) => setEqForm({ ...eqForm, last_maintenance: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setEqModal(false)} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-xl">Hủy</button>
            <button type="submit" className="px-4 py-2 text-sm font-medium bg-amber-600 hover:bg-amber-700 text-white rounded-xl">Lưu thiết bị</button>
          </div>
        </form>
      </Modal>

      {/* Incident Modal */}
      <Modal open={incModal} onClose={() => setIncModal(false)} title={editingInc ? 'Cập nhật xử lý sự cố' : 'Báo cáo sự cố máy móc'}>
        <form onSubmit={saveInc} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Thiết bị gặp sự cố *</label>
              <select
                required
                value={incForm.equipment_id}
                onChange={(e) => setIncForm({ ...incForm, equipment_id: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
              >
                {equipment.map((eq) => (
                  <option key={eq.id} value={eq.id}>{eq.code} - {eq.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Mức độ</label>
              <select
                value={incForm.severity}
                onChange={(e) => setIncForm({ ...incForm, severity: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
              >
                <option value="low">Thấp</option>
                <option value="medium">Trung bình</option>
                <option value="high">Cao</option>
                <option value="critical">Nghiêm trọng</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Tên sự cố *</label>
            <input
              required
              value={incForm.title}
              onChange={(e) => setIncForm({ ...incForm, title: e.target.value })}
              placeholder="VD: Hỏng cảm biến nhiệt / Rò rỉ khí nén"
              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Mô tả chi tiết hiện tượng</label>
            <textarea
              rows={2}
              value={incForm.description}
              onChange={(e) => setIncForm({ ...incForm, description: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Dự kiến khắc phục (giờ) *</label>
              <input
                type="number"
                step="0.5"
                min="0.5"
                required
                value={incForm.estimated_hours}
                onChange={(e) => setIncForm({ ...incForm, estimated_hours: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Nhân viên phụ trách</label>
              <select
                value={incForm.assigned_to}
                onChange={(e) => setIncForm({ ...incForm, assigned_to: e.target.value })}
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
            <label className="block text-xs font-medium text-slate-600 mb-1">Linh kiện cần thay thế (ghi chú)</label>
            <input
              value={incForm.required_parts}
              onChange={(e) => setIncForm({ ...incForm, required_parts: e.target.value })}
              placeholder="VD: 1x Cảm biến Omron + 2x Bạc đạn SKF"
              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block text-xs font-medium text-slate-600 mb-1">Chọn vật tư từ kho (tùy chọn)</label>
              <select
                value={incForm.part_id}
                onChange={(e) => setIncForm({ ...incForm, part_id: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
              >
                <option value="">-- Không chọn --</option>
                {parts.map((p) => (
                  <option key={p.id} value={p.id}>{p.code} - {p.name} (Tồn: {p.quantity} {p.unit})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Số lượng</label>
              <input
                type="number"
                min="0"
                step="1"
                value={incForm.part_qty}
                onChange={(e) => setIncForm({ ...incForm, part_qty: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Trạng thái xử lý</label>
              <select
                value={incForm.status}
                onChange={(e) => setIncForm({ ...incForm, status: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
              >
                <option value="open">Mới ghi nhận</option>
                <option value="in_progress">Đang sửa chữa</option>
                <option value="resolved">Đã khắc phục xong</option>
              </select>
            </div>
            {incForm.status === 'resolved' && incForm.part_id && (
              <div className="flex items-end pb-2">
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={incForm.deduct_stock}
                    onChange={(e) => setIncForm({ ...incForm, deduct_stock: e.target.checked })}
                    className="rounded border-slate-300"
                  />
                  Tự động trừ tồn kho vật tư
                </label>
              </div>
            )}
          </div>
          {incForm.status === 'resolved' && (
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Báo cáo kết quả khắc phục</label>
              <input
                value={incForm.resolution_note}
                onChange={(e) => setIncForm({ ...incForm, resolution_note: e.target.value })}
                placeholder="Đã thay thế và chạy thử ổn định..."
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
              />
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setIncModal(false)} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-xl">Hủy</button>
            <button type="submit" className="px-4 py-2 text-sm font-medium bg-rose-600 hover:bg-rose-700 text-white rounded-xl">Lưu sự cố</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
