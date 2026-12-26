import React, { useState } from 'react';
import {
  Activity, AlertTriangle, CheckCircle2, Clock, Cpu, Droplets, Edit3,
  FolderOpen, Package, Plus, Trash2, Users, Wind, Wrench, Zap
} from 'lucide-react';
import { api } from '../api.js';
import { Badge, EQUIPMENT_CATEGORIES, EQUIPMENT_STATUS_MAP, Modal, SEVERITY_MAP } from './ui.jsx';

const CATEGORY_ICONS = {
  'Máy móc': Cpu,
  'Hệ thống Điện': Zap,
  'Hệ thống Nước': Droplets,
  'Hệ thống Khí nén': Wind,
};

export default function DashboardTab({ data, workshops = [], equipment = [], user, onRefresh, onNavigate }) {
  const isAdmin = user?.role === 'admin';
  const [selectedWorkshopId, setSelectedWorkshopId] = useState(null);

  // Workshop modal (Admin only)
  const [wsModal, setWsModal] = useState(false);
  const [editingWs, setEditingWs] = useState(null);
  const [wsForm, setWsForm] = useState({ code: '', name: '', description: '' });

  // Quick add equipment inside workshop (Admin only)
  const [eqModal, setEqModal] = useState(false);
  const [eqForm, setEqForm] = useState({
    code: '', name: '', category: 'Máy móc', workshop_id: '', location: '', status: 'running', specs: ''
  });

  if (!data) {
    return <div className="p-8 text-center text-slate-500">Đang tải dữ liệu tổng quan...</div>;
  }

  const { equipment: eqSummary, tasks, openIncidents, lowStockParts, operationSummary, staffCount, month, dueMaintenance = [] } = data;
  const totalOpHours =
    (operationSummary.total_run_hours || 0) +
    (operationSummary.total_repair_hours || 0) +
    (operationSummary.total_maintenance_hours || 0);
  const uptimePct = totalOpHours > 0
    ? ((operationSummary.total_run_hours / totalOpHours) * 100).toFixed(1)
    : '100.0';

  function openNewWs() {
    setEditingWs(null);
    setWsForm({ code: `PX-${workshops.length + 1}`, name: '', description: '' });
    setWsModal(true);
  }

  function openEditWs(ws) {
    setEditingWs(ws);
    setWsForm({ code: ws.code, name: ws.name, description: ws.description || '' });
    setWsModal(true);
  }

  async function saveWs(e) {
    e.preventDefault();
    if (editingWs) await api.updateWorkshop(editingWs.id, wsForm);
    else await api.createWorkshop(wsForm);
    setWsModal(false);
    onRefresh();
  }

  async function deleteWs(ws) {
    if (!confirm(`Xóa phân xưởng "${ws.name}"? Các thiết bị bên trong sẽ không bị xóa nhưng sẽ bỏ liên kết phân xưởng.`)) return;
    await api.deleteWorkshop(ws.id);
    if (selectedWorkshopId === ws.id) setSelectedWorkshopId(null);
    onRefresh();
  }

  function openAddEqInWorkshop(wsId, category = 'Máy móc') {
    setEqForm({
      code: '', name: '', category, workshop_id: wsId, location: '', status: 'running', specs: ''
    });
    setEqModal(true);
  }

  async function saveEq(e) {
    e.preventDefault();
    await api.createEquipment(eqForm);
    setEqModal(false);
    onRefresh();
  }

  const activeWorkshop = workshops.find((w) => w.id === selectedWorkshopId) || workshops[0] || null;
  const activeWorkshopEq = activeWorkshop
    ? equipment.filter((e) => String(e.workshop_id) === String(activeWorkshop.id))
    : [];

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div
          onClick={() => onNavigate('equipment')}
          className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs hover:border-amber-300 cursor-pointer transition"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">Máy móc & Hệ thống</span>
            <div className="p-2.5 bg-emerald-50 text-emerald-600 rounded-xl">
              <Cpu className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-slate-900">{eqSummary.running || 0}/{eqSummary.total || 0}</span>
            <span className="text-xs font-medium text-emerald-600">đang chạy tốt</span>
          </div>
          <div className="mt-2 flex gap-3 text-xs text-slate-500">
            <span className="text-rose-600 font-medium">{eqSummary.incident || 0} sự cố</span>
            <span>•</span>
            <span className="text-amber-600 font-medium">{eqSummary.maintenance || 0} bảo trì</span>
          </div>
        </div>

        <div
          onClick={() => onNavigate('tasks')}
          className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs hover:border-amber-300 cursor-pointer transition"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">Công việc kỹ thuật</span>
            <div className="p-2.5 bg-blue-50 text-blue-600 rounded-xl">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-slate-900">{tasks.completed || 0}/{tasks.total || 0}</span>
            <span className="text-xs font-medium text-blue-600">hoàn thành</span>
          </div>
          <div className="mt-2 flex gap-3 text-xs text-slate-500">
            <span>{tasks.in_progress || 0} đang làm</span>
            <span>•</span>
            <span>{tasks.pending || 0} chờ xử lý</span>
          </div>
        </div>

        <div
          onClick={() => onNavigate('operations')}
          className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs hover:border-amber-300 cursor-pointer transition"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">Vận hành tháng {month}</span>
            <div className="p-2.5 bg-amber-50 text-amber-600 rounded-xl">
              <Activity className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-slate-900">{uptimePct}%</span>
            <span className="text-xs font-medium text-slate-500">hiệu suất chạy máy</span>
          </div>
          <div className="mt-2 flex gap-2 text-xs text-slate-500">
            <span>Chạy: <b>{operationSummary.total_run_hours}h</b></span>
            <span>•</span>
            <span className="text-rose-600">Sửa: <b>{operationSummary.total_repair_hours}h</b></span>
            <span>•</span>
            <span className="text-amber-600">Bảo trì: <b>{operationSummary.total_maintenance_hours}h</b></span>
          </div>
        </div>

        <div
          onClick={() => onNavigate('parts')}
          className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs hover:border-amber-300 cursor-pointer transition"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">Nhân sự & Vật tư</span>
            <div className="p-2.5 bg-purple-50 text-purple-600 rounded-xl">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-slate-900">{staffCount}</span>
            <span className="text-xs font-medium text-slate-500">nhân sự kỹ thuật</span>
          </div>
          <div className="mt-2 text-xs">
            {lowStockParts.length > 0 ? (
              <span className="text-rose-600 font-medium">
                ⚠ {lowStockParts.length} vật tư sắp hết / cần dự trù
              </span>
            ) : (
              <span className="text-emerald-600 font-medium">Kho vật tư dự trù ổn định</span>
            )}
          </div>
        </div>
      </div>

      {/* Workshops Folder Section (Phân xưởng) */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <FolderOpen className="w-5 h-5 text-amber-600" />
            <div>
              <h2 className="font-semibold text-slate-900">Thư mục Phân xưởng Nhà máy</h2>
              <p className="text-xs text-slate-500">
                Mỗi phân xưởng quản lý riêng Hệ thống Điện, Nước, Khí nén và Máy móc {isAdmin ? '(Admin có quyền thêm/sửa/xóa)' : '(Chỉ Admin được chỉnh sửa cơ cấu)'}
              </p>
            </div>
          </div>
          {isAdmin && (
            <button
              onClick={openNewWs}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold rounded-xl shadow-xs transition"
            >
              <Plus className="w-4 h-4" /> Tạo Phân xưởng
            </button>
          )}
        </div>

        {/* Workshop Tabs */}
        <div className="px-6 pt-4 flex flex-wrap gap-2 border-b border-slate-100 pb-3 bg-slate-50/60">
          {workshops.map((ws) => {
            const isActive = activeWorkshop && activeWorkshop.id === ws.id;
            const wsCount = equipment.filter((e) => String(e.workshop_id) === String(ws.id)).length;
            return (
              <div key={ws.id} className="flex items-center">
                <button
                  onClick={() => setSelectedWorkshopId(ws.id)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold border transition ${
                    isActive
                      ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                  <span>{ws.code}: {ws.name}</span>
                  <span className={`px-1.5 py-0.5 rounded-full text-[10px] ${isActive ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'}`}>
                    {wsCount}
                  </span>
                </button>
                {isAdmin && isActive && (
                  <div className="flex items-center ml-1 gap-0.5">
                    <button onClick={() => openEditWs(ws)} className="p-1.5 text-slate-500 hover:bg-slate-200 rounded-lg" title="Sửa phân xưởng">
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={() => deleteWs(ws)} className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg" title="Xóa phân xưởng">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* 4 Categories inside the selected Workshop */}
        {activeWorkshop ? (
          <div className="p-6">
            {activeWorkshop.description && (
              <p className="text-xs text-slate-500 mb-4">{activeWorkshop.description}</p>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
              {EQUIPMENT_CATEGORIES.map((cat) => {
                const Icon = CATEGORY_ICONS[cat] || Cpu;
                const items = activeWorkshopEq.filter((e) => e.category === cat);
                return (
                  <div key={cat} className="rounded-2xl border border-slate-200/80 bg-slate-50/50 p-4 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2">
                          <div className="p-2 rounded-lg bg-amber-100 text-amber-700">
                            <Icon className="w-4 h-4" />
                          </div>
                          <h4 className="font-semibold text-sm text-slate-900">{cat}</h4>
                        </div>
                        {isAdmin && (
                          <button
                            onClick={() => openAddEqInWorkshop(activeWorkshop.id, cat)}
                            className="p-1 text-amber-700 hover:bg-amber-100 rounded-lg"
                            title={`Thêm ${cat} vào ${activeWorkshop.name}`}
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        )}
                      </div>

                      {items.length === 0 ? (
                        <div className="text-xs text-slate-400 italic py-3">Chưa có thiết bị thuộc nhóm này</div>
                      ) : (
                        <div className="space-y-2">
                          {items.map((item) => {
                            const st = EQUIPMENT_STATUS_MAP[item.status] || EQUIPMENT_STATUS_MAP.running;
                            return (
                              <div key={item.id} className="bg-white rounded-xl p-2.5 border border-slate-200/70 shadow-2xs">
                                <div className="flex items-center justify-between gap-1">
                                  <span className="font-mono text-[11px] font-bold text-slate-600">{item.code}</span>
                                  <Badge className={`${st.cls} text-[10px] px-2 py-0`}>{st.label}</Badge>
                                </div>
                                <div className="text-xs font-medium text-slate-900 mt-1">{item.name}</div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="p-8 text-center text-sm text-slate-500">Chưa có phân xưởng nào.</div>
        )}
      </div>

      {/* Main 2-column detail */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Active Incidents */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-rose-500" />
              <h2 className="font-semibold text-slate-900">Sự cố máy móc đang xử lý</h2>
            </div>
            <button
              onClick={() => onNavigate('equipment')}
              className="text-xs font-medium text-amber-700 hover:underline"
            >
              Xem tất cả →
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {openIncidents.length === 0 ? (
              <div className="p-8 text-center text-slate-500 text-sm">
                Không có sự cố nào đang mở. Toàn bộ dây chuyền hoạt động bình thường.
              </div>
            ) : (
              openIncidents.map((inc) => {
                const sev = SEVERITY_MAP[inc.severity] || SEVERITY_MAP.medium;
                return (
                  <div key={inc.id} className="p-5 hover:bg-slate-50/70 transition">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono font-semibold px-2 py-0.5 bg-slate-100 text-slate-700 rounded">
                            {inc.equipment_code}
                          </span>
                          <span className="font-semibold text-slate-900">{inc.equipment_name}</span>
                          <Badge className={sev.cls}>{sev.label}</Badge>
                        </div>
                        <p className="mt-1 text-sm font-medium text-slate-800">{inc.title}</p>
                        {inc.description && (
                          <p className="mt-0.5 text-xs text-slate-500">{inc.description}</p>
                        )}
                      </div>
                      <div className="text-right text-xs">
                        <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 font-medium">
                          <Clock className="w-3.5 h-3.5" />
                          Dự kiến: {inc.estimated_hours} giờ
                        </div>
                        {inc.assignee_name && (
                          <div className="mt-1 text-slate-500">Phụ trách: <b>{inc.assignee_name}</b></div>
                        )}
                      </div>
                    </div>
                    {inc.required_parts && (
                      <div className="mt-3 flex items-center gap-1.5 text-xs bg-slate-50 border border-slate-200/70 rounded-lg px-3 py-2 text-slate-700">
                        <Wrench className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                        <span><b>Linh kiện cần thay:</b> {inc.required_parts}</span>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Low Stock & Preventive Maintenance */}
        <div className="space-y-6">
          {/* Due Maintenance */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="w-5 h-5 text-rose-500" />
                <h2 className="font-semibold text-slate-900">Bảo trì định kỳ cần làm</h2>
              </div>
              <button
                onClick={() => onNavigate('maintenance')}
                className="text-xs font-medium text-amber-700 hover:underline"
              >
                Lịch bảo trì →
              </button>
            </div>
            <div className="divide-y divide-slate-100">
              {dueMaintenance.length === 0 ? (
                <div className="p-6 text-center text-slate-500 text-xs">
                  Không có lịch bảo trì nào sắp đến hạn trong 3 ngày tới.
                </div>
              ) : (
                dueMaintenance.map((m) => (
                  <div key={m.id} className="p-4 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-mono font-bold text-slate-600">{m.equipment_code} • {m.equipment_name}</div>
                      <div className="text-xs font-medium text-slate-800 mt-0.5">{m.title}</div>
                      {m.assignee_name && <div className="text-[11px] text-slate-400">Phụ trách: {m.assignee_name}</div>}
                    </div>
                    <span className="shrink-0 px-2 py-1 rounded-lg bg-amber-50 text-amber-800 font-semibold text-[11px]">
                      Hạn: {m.next_due_date}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Low Stock Alert */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Package className="w-5 h-5 text-amber-600" />
                <h2 className="font-semibold text-slate-900">Vật tư cần dự trù thêm</h2>
              </div>
              <button
                onClick={() => onNavigate('parts')}
                className="text-xs font-medium text-amber-700 hover:underline"
              >
                Kho vật tư →
              </button>
            </div>
            <div className="divide-y divide-slate-100">
              {lowStockParts.length === 0 ? (
                <div className="p-8 text-center text-slate-500 text-sm">
                  Tất cả vật tư đều đủ định mức tối thiểu.
                </div>
              ) : (
                lowStockParts.map((part) => (
                  <div key={part.id} className="p-4 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-mono text-slate-500">{part.code}</div>
                      <div className="text-sm font-medium text-slate-900">{part.name}</div>
                      <div className="text-xs text-slate-500">{part.compatible_equipment}</div>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="inline-block px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 font-semibold text-xs">
                        Còn {part.quantity} {part.unit}
                      </span>
                      <div className="text-[11px] text-slate-400 mt-0.5">Tối thiểu: {part.min_stock}</div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Workshop Modal (Admin) */}
      <Modal open={wsModal} onClose={() => setWsModal(false)} title={editingWs ? 'Cập nhật Phân xưởng' : 'Tạo Phân xưởng mới'}>
        <form onSubmit={saveWs} className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Mã phân xưởng *</label>
              <input required value={wsForm.code} onChange={(e) => setWsForm({ ...wsForm, code: e.target.value })} placeholder="VD: PX-D" className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm" />
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-medium text-slate-600 mb-1">Tên phân xưởng *</label>
              <input required value={wsForm.name} onChange={(e) => setWsForm({ ...wsForm, name: e.target.value })} placeholder="VD: Phân xưởng Hòa tan" className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Mô tả khu vực</label>
            <textarea rows={2} value={wsForm.description} onChange={(e) => setWsForm({ ...wsForm, description: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setWsModal(false)} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-xl">Hủy</button>
            <button type="submit" className="px-4 py-2 text-sm font-medium bg-amber-600 hover:bg-amber-700 text-white rounded-xl">Lưu phân xưởng</button>
          </div>
        </form>
      </Modal>

      {/* Quick Add Equipment Modal (Admin) */}
      <Modal open={eqModal} onClose={() => setEqModal(false)} title="Thêm thiết bị vào Phân xưởng">
        <form onSubmit={saveEq} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Mã thiết bị *</label>
              <input required value={eqForm.code} onChange={(e) => setEqForm({ ...eqForm, code: e.target.value })} placeholder="VD: EL-03" className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Nhóm hệ thống *</label>
              <select value={eqForm.category} onChange={(e) => setEqForm({ ...eqForm, category: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm">
                {EQUIPMENT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Tên máy / hệ thống *</label>
            <input required value={eqForm.name} onChange={(e) => setEqForm({ ...eqForm, name: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Phân xưởng</label>
              <select value={eqForm.workshop_id} onChange={(e) => setEqForm({ ...eqForm, workshop_id: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm">
                {workshops.map((w) => <option key={w.id} value={w.id}>{w.code} - {w.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Thông số</label>
              <input value={eqForm.specs} onChange={(e) => setEqForm({ ...eqForm, specs: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setEqModal(false)} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-xl">Hủy</button>
            <button type="submit" className="px-4 py-2 text-sm font-medium bg-amber-600 hover:bg-amber-700 text-white rounded-xl">Thêm thiết bị</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
