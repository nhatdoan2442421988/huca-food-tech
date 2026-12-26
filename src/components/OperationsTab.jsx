import React, { useCallback, useEffect, useState } from 'react';
import { Activity, Calendar, Cpu, Download, Edit3, Plus, Trash2, Wrench } from 'lucide-react';
import { api } from '../api.js';
import { exportToCsv } from '../utils/exportCsv.js';
import { Badge, EQUIPMENT_STATUS_MAP, Modal } from './ui.jsx';

export default function OperationsTab({ equipment, selectedMonth, onMonthChange, user }) {
  const canDelete = user.role === 'admin' || user.role === 'manager';
  const isReadOnly = user.role === 'director';
  const [selectedEqId, setSelectedEqId] = useState(() => equipment[0]?.id || '');
  const [dailyData, setDailyData] = useState({
    logs: [],
    summary: { days_logged: 0, total_run_hours: 0, total_downtime_hours: 0, total_maintenance_hours: 0, efficiency_percent: 100 },
  });
  const [loading, setLoading] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    equipment_id: '',
    log_date: `${selectedMonth}-01`,
    run_hours: 16,
    downtime_hours: 0,
    maintenance_hours: 0,
    downtime_reason: '',
    replaced_parts: '',
    recorded_by: user.full_name || '',
  });

  useEffect(() => {
    if (!selectedEqId && equipment.length > 0) {
      setSelectedEqId(equipment[0].id);
    }
  }, [equipment, selectedEqId]);

  const loadDaily = useCallback(async () => {
    if (!selectedEqId || !selectedMonth) return;
    setLoading(true);
    try {
      const res = await api.getDailyOperations(selectedEqId, selectedMonth);
      setDailyData(res);
    } finally {
      setLoading(false);
    }
  }, [selectedEqId, selectedMonth]);

  useEffect(() => {
    loadDaily();
  }, [loadDaily]);

  const activeEq = equipment.find((e) => String(e.id) === String(selectedEqId));
  const { logs, summary } = dailyData;

  function openNew() {
    const today = new Date().toISOString().slice(0, 10);
    const defaultDate = today.startsWith(selectedMonth) ? today : `${selectedMonth}-01`;
    setForm({
      equipment_id: selectedEqId,
      log_date: defaultDate,
      run_hours: 16,
      downtime_hours: 0,
      maintenance_hours: 0,
      downtime_reason: '',
      replaced_parts: '',
      recorded_by: user.full_name || '',
    });
    setModalOpen(true);
  }

  function openEdit(row) {
    setForm({
      equipment_id: row.equipment_id,
      log_date: row.log_date,
      run_hours: row.run_hours,
      downtime_hours: row.downtime_hours,
      maintenance_hours: row.maintenance_hours,
      downtime_reason: row.downtime_reason || '',
      replaced_parts: row.replaced_parts || '',
      recorded_by: row.recorded_by || user.full_name || '',
    });
    setModalOpen(true);
  }

  async function save(e) {
    e.preventDefault();
    await api.saveDailyOperation(form);
    setModalOpen(false);
    loadDaily();
  }

  async function remove(id) {
    if (!confirm('Xóa nhật ký vận hành ngày này?')) return;
    await api.deleteDailyOperation(id);
    loadDaily();
  }

  return (
    <div className="space-y-6">
      {/* Top Bar: Month & Add Button */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-3 py-2">
            <Calendar className="w-4 h-4 text-amber-600" />
            <span className="text-xs font-medium text-slate-600">Tháng:</span>
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => onMonthChange(e.target.value)}
              className="text-sm font-semibold text-slate-800 focus:outline-none"
            />
          </div>
          <span className="text-xs text-slate-500">
            Chọn từng máy bên dưới để xem nhật ký từng ngày và tổng kết hiệu suất cả tháng
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              if (!activeEq) return;
              exportToCsv(
                `VanHanh_${activeEq.code}_${selectedMonth}.csv`,
                ['Ngày', 'Mã máy', 'Tên máy', 'Giờ vận hành', 'Giờ dừng máy', 'Giờ bảo trì', 'Nguyên nhân dừng', 'Vật tư thay thế', 'Người ghi nhận'],
                logs.map((r) => [
                  r.log_date, activeEq.code, activeEq.name, r.run_hours, r.downtime_hours,
                  r.maintenance_hours, r.downtime_reason || '', r.replaced_parts || '', r.recorded_by || ''
                ])
              );
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-medium rounded-xl shadow-2xs"
          >
            <Download className="w-4 h-4" /> Xuất Excel
          </button>
          {!isReadOnly && (
            <button
              onClick={openNew}
              disabled={!selectedEqId}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-sm font-medium rounded-xl shadow-xs"
            >
              <Plus className="w-4 h-4" /> Cập nhật vận hành ngày
            </button>
          )}
        </div>
      </div>

      {/* Per-Machine Selector Pills */}
      <div className="bg-white rounded-2xl p-3 border border-slate-200/80 shadow-xs">
        <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider px-2 pb-2">
          Danh sách máy móc & hệ thống ({equipment.length})
        </div>
        <div className="flex flex-wrap gap-2">
          {equipment.map((eq) => {
            const active = String(eq.id) === String(selectedEqId);
            const st = EQUIPMENT_STATUS_MAP[eq.status] || EQUIPMENT_STATUS_MAP.running;
            return (
              <button
                key={eq.id}
                onClick={() => setSelectedEqId(eq.id)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium border transition ${
                  active
                    ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <Cpu className="w-3.5 h-3.5 shrink-0" />
                <span className="font-mono font-bold">{eq.code}</span>
                <span>{eq.name}</span>
                {!active && (
                  <span className={`w-2 h-2 rounded-full ${eq.status === 'running' ? 'bg-emerald-500' : eq.status === 'incident' ? 'bg-rose-500' : 'bg-amber-500'}`} title={st.label} />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Monthly Efficiency Summary for Selected Machine */}
      {activeEq && (
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold px-2 py-0.5 bg-amber-100 text-amber-800 rounded">
                  {activeEq.code}
                </span>
                <h3 className="font-bold text-slate-900">{activeEq.name}</h3>
                <Badge className={(EQUIPMENT_STATUS_MAP[activeEq.status] || EQUIPMENT_STATUS_MAP.running).cls}>
                  {(EQUIPMENT_STATUS_MAP[activeEq.status] || EQUIPMENT_STATUS_MAP.running).label}
                </Badge>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Tổng kết hiệu suất chạy máy tháng <b>{selectedMonth}</b> ({summary.days_logged} ngày đã ghi nhận)
              </p>
            </div>
            <div className="text-right">
              <div className="text-xs text-slate-500">Hiệu suất chạy máy cả tháng</div>
              <div className="text-2xl font-bold text-emerald-600">{summary.efficiency_percent}%</div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-100">
              <div className="text-xs text-emerald-700">Tổng giờ vận hành</div>
              <div className="text-xl font-bold text-emerald-800 mt-0.5">{summary.total_run_hours} giờ</div>
            </div>
            <div className="p-3.5 rounded-xl bg-rose-50/70 border border-rose-100">
              <div className="text-xs text-rose-700">Tổng giờ dừng máy</div>
              <div className="text-xl font-bold text-rose-700 mt-0.5">{summary.total_downtime_hours} giờ</div>
            </div>
            <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-100">
              <div className="text-xs text-amber-700">Tổng giờ bảo trì</div>
              <div className="text-xl font-bold text-amber-800 mt-0.5">{summary.total_maintenance_hours} giờ</div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70 flex flex-col justify-center">
              <div className="flex justify-between text-xs text-slate-600 mb-1.5">
                <span>Tỷ lệ chạy / tổng giờ</span>
                <b>{summary.efficiency_percent}%</b>
              </div>
              <div className="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-500 rounded-full transition-all"
                  style={{ width: `${summary.efficiency_percent}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Daily Breakdown Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Activity className="w-5 h-5 text-amber-600" />
            <h3 className="font-semibold text-slate-900">
              Nhật ký vận hành từng ngày — {activeEq ? `${activeEq.code} (${activeEq.name})` : ''}
            </h3>
          </div>
          {loading && <span className="text-xs text-slate-400">Đang tải...</span>}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 text-xs uppercase border-b border-slate-200">
              <tr>
                <th className="px-5 py-3.5">Ngày</th>
                <th className="px-5 py-3.5">Giờ vận hành</th>
                <th className="px-5 py-3.5">Giờ dừng máy</th>
                <th className="px-5 py-3.5">Giờ bảo trì</th>
                <th className="px-5 py-3.5">Nguyên nhân dừng máy</th>
                <th className="px-5 py-3.5">Vật tư thay thế khi sửa</th>
                <th className="px-5 py-3.5">Người ghi nhận</th>
                <th className="px-5 py-3.5 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan="8" className="px-5 py-8 text-center text-slate-500">
                    Chưa có nhật ký ngày nào cho máy này trong tháng {selectedMonth}. Nhấn "Cập nhật vận hành ngày" để thêm.
                  </td>
                </tr>
              ) : (
                logs.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5 font-mono font-semibold text-slate-800 whitespace-nowrap">
                      {row.log_date}
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-emerald-700">{row.run_hours} h</td>
                    <td className="px-5 py-3.5 font-semibold text-rose-600">{row.downtime_hours} h</td>
                    <td className="px-5 py-3.5 font-semibold text-amber-600">{row.maintenance_hours} h</td>
                    <td className="px-5 py-3.5 text-xs text-slate-700 max-w-xs">
                      {row.downtime_reason || <span className="text-slate-400">Không dừng</span>}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-700 max-w-xs">
                      {row.replaced_parts ? (
                        <span className="inline-flex items-center gap-1 bg-amber-50 text-amber-900 px-2 py-1 rounded-lg border border-amber-200/70">
                          <Wrench className="w-3 h-3 shrink-0" />
                          {row.replaced_parts}
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600">
                      <div className="font-medium text-slate-800">{row.recorded_by || '—'}</div>
                      {(row.updated_at || row.created_at) && (
                        <div className="text-[11px] text-slate-400">{row.updated_at || row.created_at}</div>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right space-x-1 whitespace-nowrap">
                      {!isReadOnly && (
                        <button onClick={() => openEdit(row)} className="p-1.5 text-slate-500 hover:bg-slate-100 rounded-lg" title="Sửa">
                          <Edit3 className="w-4 h-4" />
                        </button>
                      )}
                      {canDelete && (
                        <button onClick={() => remove(row.id)} className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg" title="Xóa">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit Daily Operation Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Cập nhật vận hành máy theo ngày">
        <form onSubmit={save} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Máy móc / Hệ thống *</label>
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
              <label className="block text-xs font-medium text-slate-600 mb-1">Ngày vận hành *</label>
              <input
                type="date"
                required
                value={form.log_date}
                onChange={(e) => setForm({ ...form, log_date: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Giờ vận hành (h)</label>
              <input type="number" step="0.5" min="0" value={form.run_hours} onChange={(e) => setForm({ ...form, run_hours: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Giờ dừng máy (h)</label>
              <input type="number" step="0.5" min="0" value={form.downtime_hours} onChange={(e) => setForm({ ...form, downtime_hours: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Giờ bảo trì (h)</label>
              <input type="number" step="0.5" min="0" value={form.maintenance_hours} onChange={(e) => setForm({ ...form, maintenance_hours: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Nguyên nhân dừng máy (nếu có)</label>
            <input
              value={form.downtime_reason}
              onChange={(e) => setForm({ ...form, downtime_reason: e.target.value })}
              placeholder="VD: Kẹt bao bì / Lệch cảm biến / Mất áp khí nén..."
              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Vật tư thay thế khi sửa máy</label>
            <input
              value={form.replaced_parts}
              onChange={(e) => setForm({ ...form, replaced_parts: e.target.value })}
              placeholder="VD: 1x Cảm biến quang Omron E3Z-D61"
              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Người ghi nhận (tự động theo tài khoản)</label>
            <input
              readOnly
              value={user.full_name || form.recorded_by}
              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm bg-slate-100 text-slate-600"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-xl">Hủy</button>
            <button type="submit" className="px-4 py-2 text-sm font-medium bg-amber-600 hover:bg-amber-700 text-white rounded-xl">Lưu nhật ký ngày</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
