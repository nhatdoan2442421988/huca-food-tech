import React, { useState } from 'react';
import { Award, CheckSquare, Edit3, Plus, Trash2 } from 'lucide-react';
import { api } from '../api.js';
import { Badge, Modal, PRIORITY_MAP, TASK_STATUS_MAP } from './ui.jsx';

export default function TasksKpiTab({ tasks, kpis, staff, equipment, selectedMonth, user, onRefresh }) {
  const canManage = user.role === 'admin' || user.role === 'manager';
  const [subTab, setSubTab] = useState('tasks');
  const [staffFilter, setStaffFilter] = useState(user.role === 'staff' && user.staff_id ? String(user.staff_id) : 'all');

  // Task Modal
  const [taskModal, setTaskModal] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [taskForm, setTaskForm] = useState({
    title: '', description: '', assigned_to: '', assigned_by: '', equipment_id: '',
    priority: 'medium', status: 'pending', due_date: '', completion_percent: 0, report_note: ''
  });

  // KPI Modal
  const [kpiModal, setKpiModal] = useState(false);
  const [editingKpi, setEditingKpi] = useState(null);
  const [kpiForm, setKpiForm] = useState({
    staff_id: '', month: selectedMonth, title: '', target_value: 100, actual_value: 0, unit: '%', weight: 25, note: ''
  });

  const filteredTasks = tasks.filter((t) => staffFilter === 'all' || String(t.assigned_to) === String(staffFilter));
  const filteredKpis = kpis.filter((k) => staffFilter === 'all' || String(k.staff_id) === String(staffFilter));

  function openNewTask() {
    setEditingTask(null);
    const managers = staff.filter((s) => s.role !== 'Nhân viên');
    setTaskForm({
      title: '', description: '',
      assigned_to: staff.find((s) => s.role === 'Nhân viên')?.id || staff[0]?.id || '',
      assigned_by: managers[0]?.id || staff[0]?.id || '',
      equipment_id: '', priority: 'medium', status: 'pending',
      due_date: new Date().toISOString().slice(0, 10), completion_percent: 0, report_note: ''
    });
    setTaskModal(true);
  }

  function openEditTask(t) {
    setEditingTask(t);
    setTaskForm({
      title: t.title, description: t.description || '',
      assigned_to: t.assigned_to || '', assigned_by: t.assigned_by || '',
      equipment_id: t.equipment_id || '', priority: t.priority, status: t.status,
      due_date: t.due_date || '', completion_percent: t.completion_percent || 0,
      report_note: t.report_note || ''
    });
    setTaskModal(true);
  }

  async function saveTask(e) {
    e.preventDefault();
    if (editingTask) await api.updateTask(editingTask.id, taskForm);
    else await api.createTask(taskForm);
    setTaskModal(false);
    onRefresh();
  }

  async function deleteTask(id) {
    if (!confirm('Xóa công việc này?')) return;
    await api.deleteTask(id);
    onRefresh();
  }

  function openNewKpi() {
    setEditingKpi(null);
    setKpiForm({
      staff_id: staff.find((s) => s.role === 'Nhân viên')?.id || staff[0]?.id || '',
      month: selectedMonth, title: '', target_value: 100, actual_value: 0, unit: '%', weight: 25, note: ''
    });
    setKpiModal(true);
  }

  function openEditKpi(k) {
    setEditingKpi(k);
    setKpiForm({
      staff_id: k.staff_id, month: k.month, title: k.title,
      target_value: k.target_value, actual_value: k.actual_value,
      unit: k.unit, weight: k.weight, note: k.note || ''
    });
    setKpiModal(true);
  }

  async function saveKpi(e) {
    e.preventDefault();
    if (editingKpi) await api.updateKpi(editingKpi.id, kpiForm);
    else await api.createKpi(kpiForm);
    setKpiModal(false);
    onRefresh();
  }

  async function deleteKpi(id) {
    if (!confirm('Xóa chỉ tiêu KPI này?')) return;
    await api.deleteKpi(id);
    onRefresh();
  }

  return (
    <div className="space-y-6">
      {/* Sub-navigation & filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex bg-white p-1 rounded-xl border border-slate-200 shadow-xs">
          <button
            onClick={() => setSubTab('tasks')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition ${
              subTab === 'tasks' ? 'bg-amber-600 text-white' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <CheckSquare className="w-4 h-4" />
            Phân công & Báo cáo ({filteredTasks.length})
          </button>
          <button
            onClick={() => setSubTab('kpi')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition ${
              subTab === 'kpi' ? 'bg-amber-600 text-white' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Award className="w-4 h-4" />
            KPI Tháng {selectedMonth} ({filteredKpis.length})
          </button>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={staffFilter}
            onChange={(e) => setStaffFilter(e.target.value)}
            className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm"
          >
            <option value="all">Tất cả nhân sự</option>
            {staff.map((s) => (
              <option key={s.id} value={s.id}>{s.name} ({s.role})</option>
            ))}
          </select>

          {canManage && (
            subTab === 'tasks' ? (
              <button
                onClick={openNewTask}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-sm font-medium rounded-xl shadow-xs"
              >
                <Plus className="w-4 h-4" /> Giao công việc
              </button>
            ) : (
              <button
                onClick={openNewKpi}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-sm font-medium rounded-xl shadow-xs"
              >
                <Plus className="w-4 h-4" /> Đưa KPI xuống
              </button>
            )
          )}
        </div>
      </div>

      {subTab === 'tasks' ? (
        <div className="grid grid-cols-1 gap-4">
          {filteredTasks.length === 0 ? (
            <div className="bg-white rounded-2xl p-8 text-center text-slate-500 border border-slate-200">
              Chưa có công việc nào.
            </div>
          ) : (
            filteredTasks.map((t) => {
              const st = TASK_STATUS_MAP[t.status] || TASK_STATUS_MAP.pending;
              const pr = PRIORITY_MAP[t.priority] || PRIORITY_MAP.medium;
              return (
                <div key={t.id} className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1.5 flex-1 min-w-[260px]">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge className={st.cls}>{st.label}</Badge>
                        <Badge className={pr.cls}>{pr.label}</Badge>
                        {t.equipment_code && (
                          <span className="text-xs font-mono px-2 py-0.5 bg-slate-100 text-slate-700 rounded">
                            {t.equipment_code} - {t.equipment_name}
                          </span>
                        )}
                      </div>
                      <h4 className="font-semibold text-slate-900">{t.title}</h4>
                      {t.description && <p className="text-xs text-slate-500">{t.description}</p>}

                      <div className="flex flex-wrap gap-4 text-xs text-slate-600 pt-1">
                        <span>Thực hiện: <b>{t.assignee_name || 'Chưa giao'}</b></span>
                        <span>Người giao: <b>{t.assigner_name || '—'}</b></span>
                        <span>Hạn chót: <b>{t.due_date || '—'}</b></span>
                      </div>

                      {t.report_note && (
                        <div className="mt-2 text-xs bg-slate-50 border border-slate-200/70 rounded-xl px-3.5 py-2.5 text-slate-700">
                          <span className="font-semibold text-slate-800">Báo cáo công việc: </span>
                          {t.report_note}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-col items-end gap-2 shrink-0">
                      <div className="flex items-center gap-1">
                        {(canManage || (user.staff_id && String(t.assigned_to) === String(user.staff_id))) && (
                          <button
                            onClick={() => openEditTask(t)}
                            className="px-3 py-1.5 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg transition"
                          >
                            {canManage ? 'Báo cáo / Sửa' : 'Báo cáo tiến độ'}
                          </button>
                        )}
                        {canManage && (
                          <button
                            onClick={() => deleteTask(t.id)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                      <div className="w-32">
                        <div className="flex justify-between text-[11px] text-slate-500 mb-1">
                          <span>Tiến độ</span>
                          <span className="font-semibold">{t.completion_percent}%</span>
                        </div>
                        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${t.completion_percent >= 100 ? 'bg-emerald-500' : 'bg-amber-500'}`}
                            style={{ width: `${Math.min(100, t.completion_percent)}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-600 text-xs uppercase border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3.5">Nhân viên</th>
                  <th className="px-5 py-3.5">Chỉ tiêu KPI</th>
                  <th className="px-5 py-3.5">Trọng số</th>
                  <th className="px-5 py-3.5">Mục tiêu</th>
                  <th className="px-5 py-3.5">Thực đạt</th>
                  <th className="px-5 py-3.5">Đánh giá</th>
                  <th className="px-5 py-3.5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredKpis.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="px-5 py-8 text-center text-slate-500">
                      Chưa có KPI nào trong tháng {selectedMonth}.
                    </td>
                  </tr>
                ) : (
                  filteredKpis.map((k) => {
                    const ratio = k.target_value > 0 ? Math.round((k.actual_value / k.target_value) * 100) : 0;
                    return (
                      <tr key={k.id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3.5">
                          <div className="font-medium text-slate-900">{k.staff_name}</div>
                          <div className="text-xs text-slate-500">{k.staff_role}</div>
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="font-medium text-slate-800">{k.title}</div>
                          {k.note && <div className="text-xs text-slate-500">{k.note}</div>}
                        </td>
                        <td className="px-5 py-3.5 text-slate-600">{k.weight}%</td>
                        <td className="px-5 py-3.5 font-medium">{k.target_value} {k.unit}</td>
                        <td className="px-5 py-3.5 font-semibold text-amber-700">{k.actual_value} {k.unit}</td>
                        <td className="px-5 py-3.5">
                          <Badge className={ratio >= 95 ? 'bg-emerald-100 text-emerald-800' : ratio >= 80 ? 'bg-amber-100 text-amber-800' : 'bg-rose-100 text-rose-800'}>
                            {ratio}% đạt
                          </Badge>
                        </td>
                        <td className="px-5 py-3.5 text-right space-x-1 whitespace-nowrap">
                          {canManage ? (
                            <>
                              <button onClick={() => openEditKpi(k)} className="p-1.5 text-slate-500 hover:bg-slate-100 rounded-lg">
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button onClick={() => deleteKpi(k.id)} className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg">
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          ) : (
                            <span className="text-xs text-slate-400">Chỉ xem</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Task Modal */}
      <Modal open={taskModal} onClose={() => setTaskModal(false)} title={editingTask ? 'Cập nhật & Báo cáo công việc' : 'Phân công công việc mới'}>
        <form onSubmit={saveTask} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Tên công việc *</label>
            <input
              required
              disabled={!canManage}
              value={taskForm.title}
              onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm disabled:bg-slate-100"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Nội dung chi tiết</label>
            <textarea
              rows={2}
              value={taskForm.description}
              onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Giao cho nhân viên</label>
              <select
                value={taskForm.assigned_to}
                onChange={(e) => setTaskForm({ ...taskForm, assigned_to: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
              >
                <option value="">-- Chọn --</option>
                {staff.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.role})</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Người giao việc</label>
              <select
                value={taskForm.assigned_by}
                onChange={(e) => setTaskForm({ ...taskForm, assigned_by: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
              >
                <option value="">-- Chọn --</option>
                {staff.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.role})</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Thiết bị liên quan</label>
              <select
                value={taskForm.equipment_id}
                onChange={(e) => setTaskForm({ ...taskForm, equipment_id: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
              >
                <option value="">-- Chung --</option>
                {equipment.map((eq) => <option key={eq.id} value={eq.id}>{eq.code} - {eq.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Ưu tiên</label>
              <select
                value={taskForm.priority}
                onChange={(e) => setTaskForm({ ...taskForm, priority: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
              >
                <option value="low">Thấp</option>
                <option value="medium">Trung bình</option>
                <option value="high">Cao</option>
                <option value="urgent">Khẩn cấp</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Hạn hoàn thành</label>
              <input
                type="date"
                value={taskForm.due_date}
                onChange={(e) => setTaskForm({ ...taskForm, due_date: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Trạng thái</label>
              <select
                value={taskForm.status}
                onChange={(e) => setTaskForm({ ...taskForm, status: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
              >
                <option value="pending">Chờ xử lý</option>
                <option value="in_progress">Đang thực hiện</option>
                <option value="completed">Hoàn thành</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Tiến độ (%): {taskForm.completion_percent}%</label>
              <input
                type="range"
                min="0"
                max="100"
                step="5"
                value={taskForm.completion_percent}
                onChange={(e) => setTaskForm({ ...taskForm, completion_percent: Number(e.target.value) })}
                className="w-full mt-2 accent-amber-600"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Báo cáo kết quả / Tiến độ của nhân viên</label>
            <textarea
              rows={2}
              value={taskForm.report_note}
              onChange={(e) => setTaskForm({ ...taskForm, report_note: e.target.value })}
              placeholder="Ghi nhận kết quả thực hiện, vấn đề phát sinh..."
              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setTaskModal(false)} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-xl">Hủy</button>
            <button type="submit" className="px-4 py-2 text-sm font-medium bg-amber-600 hover:bg-amber-700 text-white rounded-xl">Lưu công việc</button>
          </div>
        </form>
      </Modal>

      {/* KPI Modal */}
      <Modal open={kpiModal} onClose={() => setKpiModal(false)} title={editingKpi ? 'Cập nhật KPI' : 'Đưa KPI xuống nhân viên'}>
        <form onSubmit={saveKpi} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Nhân viên *</label>
              <select
                required
                value={kpiForm.staff_id}
                onChange={(e) => setKpiForm({ ...kpiForm, staff_id: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
              >
                {staff.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.role})</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Tháng áp dụng *</label>
              <input
                type="month"
                required
                value={kpiForm.month}
                onChange={(e) => setKpiForm({ ...kpiForm, month: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Tên chỉ tiêu KPI *</label>
            <input
              required
              value={kpiForm.title}
              onChange={(e) => setKpiForm({ ...kpiForm, title: e.target.value })}
              placeholder="VD: Tỷ lệ hoàn thành bảo trì đúng hạn"
              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
            />
          </div>
          <div className="grid grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Mục tiêu</label>
              <input type="number" step="any" value={kpiForm.target_value} onChange={(e) => setKpiForm({ ...kpiForm, target_value: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Thực đạt</label>
              <input type="number" step="any" value={kpiForm.actual_value} onChange={(e) => setKpiForm({ ...kpiForm, actual_value: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Đơn vị</label>
              <input value={kpiForm.unit} onChange={(e) => setKpiForm({ ...kpiForm, unit: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Trọng số (%)</label>
              <input type="number" value={kpiForm.weight} onChange={(e) => setKpiForm({ ...kpiForm, weight: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Ghi chú đánh giá</label>
            <input value={kpiForm.note} onChange={(e) => setKpiForm({ ...kpiForm, note: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setKpiModal(false)} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-xl">Hủy</button>
            <button type="submit" className="px-4 py-2 text-sm font-medium bg-amber-600 hover:bg-amber-700 text-white rounded-xl">Lưu KPI</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
