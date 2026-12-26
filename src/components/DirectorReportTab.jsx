import React, { useCallback, useEffect, useState } from 'react';
import { Activity, Award, Download, Eye, Wrench } from 'lucide-react';
import { api } from '../api.js';
import { exportToCsv } from '../utils/exportCsv.js';
import { Badge, EQUIPMENT_STATUS_MAP } from './ui.jsx';

export default function DirectorReportTab({ selectedMonth }) {
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.getDirectorReport(selectedMonth);
      setReport(data);
    } finally {
      setLoading(false);
    }
  }, [selectedMonth]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading || !report) {
    return <div className="p-8 text-center text-slate-500">Đang tổng hợp báo cáo Giám đốc tháng {selectedMonth}...</div>;
  }

  const { kpiSummary = [], machineReport = [] } = report;

  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-slate-900 to-slate-800 text-white rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-amber-500/20 text-amber-400 rounded-xl">
            <Eye className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-bold text-base">Báo cáo Tổng hợp Dành cho Giám đốc — Tháng {selectedMonth}</h2>
            <p className="text-xs text-slate-300">Chế độ chỉ xem: Theo dõi KPI từng thành viên, số liệu vận hành ngày/tháng và lịch sử sửa chữa máy</p>
          </div>
        </div>
        <button
          onClick={() => exportToCsv(
            `BaoCaoGiamDoc_VanHanh_${selectedMonth}.csv`,
            ['Mã máy', 'Tên máy', 'Phân xưởng', 'TB Chạy/ngày (h)', 'TB Dừng/ngày (h)', 'Tổng Chạy/tháng (h)', 'Tổng Dừng/tháng (h)', 'Bảo trì/tháng (h)', 'Hiệu suất (%)', 'Số sự cố'],
            machineReport.map((m) => [
              m.code, m.name, m.workshop_name, m.avg_daily_run, m.avg_daily_stop,
              m.month_run_hours, m.month_stop_hours, m.month_maint_hours, m.efficiency_percent, m.incidents.length
            ])
          )}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold rounded-xl transition"
        >
          <Download className="w-4 h-4" /> Xuất Báo cáo Excel
        </button>
      </div>

      {/* 1. KPI Summary per Member */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2">
          <Award className="w-5 h-5 text-amber-600" />
          <h3 className="font-semibold text-slate-900">1. Tổng hợp KPI từng thành viên (Tháng {selectedMonth})</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 text-xs uppercase border-b border-slate-200">
              <tr>
                <th className="px-5 py-3.5">Mã NV</th>
                <th className="px-5 py-3.5">Thành viên</th>
                <th className="px-5 py-3.5">Chức vụ</th>
                <th className="px-5 py-3.5">Chi tiết chỉ tiêu KPI</th>
                <th className="px-5 py-3.5 text-right">Điểm KPI đạt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {kpiSummary.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3.5 font-mono text-xs font-semibold text-slate-600">{s.code}</td>
                  <td className="px-5 py-3.5 font-medium text-slate-900">{s.name}</td>
                  <td className="px-5 py-3.5 text-xs text-slate-600">{s.role}</td>
                  <td className="px-5 py-3.5">
                    {s.items.length === 0 ? (
                      <span className="text-xs text-slate-400">Chưa giao KPI tháng này</span>
                    ) : (
                      <div className="space-y-1">
                        {s.items.map((k) => (
                          <div key={k.id} className="text-xs text-slate-700">
                            • <b>{k.title}</b>: {k.actual_value}/{k.target_value} {k.unit} (trọng số {k.weight}%)
                          </div>
                        ))}
                      </div>
                    )}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    {s.avg_score !== null ? (
                      <Badge className={s.avg_score >= 95 ? 'bg-emerald-100 text-emerald-800' : s.avg_score >= 80 ? 'bg-amber-100 text-amber-800' : 'bg-rose-100 text-rose-800'}>
                        {s.avg_score}%
                      </Badge>
                    ) : (
                      <span className="text-xs text-slate-400">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 2. Final Machine Operation & Repair Summary */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2">
          <Activity className="w-5 h-5 text-emerald-600" />
          <h3 className="font-semibold text-slate-900">2. Số liệu cuối cùng Vận hành, Sự cố & Lịch sử Sửa chữa Máy (Tháng {selectedMonth})</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 text-xs uppercase border-b border-slate-200">
              <tr>
                <th className="px-4 py-3.5">Máy / Thiết bị</th>
                <th className="px-4 py-3.5">Trạng thái</th>
                <th className="px-4 py-3.5">Chạy / Dừng TB ngày</th>
                <th className="px-4 py-3.5">Tổng Chạy / Dừng tháng</th>
                <th className="px-4 py-3.5">Hiệu suất</th>
                <th className="px-4 py-3.5">Sự cố & Lịch sử sửa chữa trong tháng</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {machineReport.map((m) => {
                const st = EQUIPMENT_STATUS_MAP[m.status] || EQUIPMENT_STATUS_MAP.running;
                return (
                  <tr key={m.id} className="hover:bg-slate-50/70 align-top">
                    <td className="px-4 py-3.5">
                      <div className="font-mono text-xs font-bold text-slate-600">{m.code}</div>
                      <div className="font-medium text-slate-900">{m.name}</div>
                      <div className="text-[11px] text-slate-500">{m.workshop_name}</div>
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge className={st.cls}>{st.label}</Badge>
                    </td>
                    <td className="px-4 py-3.5 text-xs whitespace-nowrap">
                      {m.days_logged > 0 ? (
                        <div>
                          <div>Chạy: <b className="text-emerald-700">{m.avg_daily_run}h/ngày</b></div>
                          <div>Dừng: <b className="text-rose-600">{m.avg_daily_stop}h/ngày</b></div>
                          <div className="text-[11px] text-slate-400">({m.days_logged} ngày ghi)</div>
                        </div>
                      ) : (
                        <span className="text-slate-400">Chưa ghi ngày</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-xs whitespace-nowrap">
                      <div>Chạy: <b className="text-emerald-700">{m.month_run_hours}h</b></div>
                      <div>Dừng: <b className="text-rose-600">{m.month_stop_hours}h</b></div>
                      <div>Bảo trì: <b className="text-amber-600">{m.month_maint_hours}h</b></div>
                    </td>
                    <td className="px-4 py-3.5 font-bold text-emerald-700 whitespace-nowrap">
                      {m.efficiency_percent}%
                    </td>
                    <td className="px-4 py-3.5 text-xs space-y-1.5 max-w-md">
                      {m.incidents.map((inc) => (
                        <div key={`inc-${inc.id}`} className="p-2 rounded-lg bg-rose-50/70 border border-rose-200/70 text-rose-900">
                          <b>[Sự cố]</b> {inc.title} — Dự kiến: {inc.estimated_hours}h
                          {inc.required_parts && <div className="text-[11px]">Linh kiện: {inc.required_parts}</div>}
                        </div>
                      ))}
                      {m.daily_repairs.map((r, idx) => (
                        <div key={`rep-${idx}`} className="p-2 rounded-lg bg-amber-50/60 border border-amber-200/60 text-slate-700">
                          <span className="inline-flex items-center gap-1 font-semibold">
                            <Wrench className="w-3 h-3 text-amber-700" /> {r.date}:
                          </span>{' '}
                          Dừng {r.downtime_hours}h — {r.reason || 'Bảo dưỡng/Sửa chữa'}
                          {r.parts && <div className="text-[11px] text-amber-900">Vật tư thay: {r.parts}</div>}
                        </div>
                      ))}
                      {m.incidents.length === 0 && m.daily_repairs.length === 0 && (
                        <span className="text-slate-400">Không có sự cố / sửa chữa</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
