import React, { useCallback, useEffect, useState } from 'react';
import { History } from 'lucide-react';
import { api } from '../api.js';
import { Badge } from './ui.jsx';

const METHOD_MAP = {
  POST: { label: 'Thêm / Ghi nhận', cls: 'bg-emerald-100 text-emerald-800' },
  PUT: { label: 'Cập nhật', cls: 'bg-blue-100 text-blue-800' },
  PATCH: { label: 'Đổi trạng thái', cls: 'bg-amber-100 text-amber-800' },
  DELETE: { label: 'Xóa', cls: 'bg-rose-100 text-rose-800' },
};

export default function AuditLogsTab() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setLogs(await api.getAuditLogs());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Nhật ký Thao tác & Nhập liệu Hệ thống</h2>
          <p className="text-xs text-slate-500">Tự động lưu tên tài khoản người ghi nhận và thời gian thực hiện cho mọi thao tác nhập/sửa số liệu</p>
        </div>
        {loading && <span className="text-xs text-slate-400">Đang tải...</span>}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 text-xs uppercase border-b border-slate-200">
              <tr>
                <th className="px-5 py-3.5">Thời gian</th>
                <th className="px-5 py-3.5">Người ghi nhận</th>
                <th className="px-5 py-3.5">Tài khoản</th>
                <th className="px-5 py-3.5">Thao tác</th>
                <th className="px-5 py-3.5">Mục dữ liệu</th>
                <th className="px-5 py-3.5">Chi tiết</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan="6" className="px-5 py-8 text-center text-slate-500">
                    Chưa có nhật ký thao tác nào được ghi nhận.
                  </td>
                </tr>
              ) : (
                logs.map((l) => {
                  const m = METHOD_MAP[l.method] || { label: l.method, cls: 'bg-slate-100 text-slate-700' };
                  return (
                    <tr key={l.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3 font-mono text-xs text-slate-600 whitespace-nowrap">{l.created_at}</td>
                      <td className="px-5 py-3 font-medium text-slate-900">{l.full_name}</td>
                      <td className="px-5 py-3 font-mono text-xs text-slate-500">{l.username} ({l.role})</td>
                      <td className="px-5 py-3"><Badge className={m.cls}>{m.label}</Badge></td>
                      <td className="px-5 py-3 font-mono text-xs text-slate-600">{l.path}</td>
                      <td className="px-5 py-3 text-xs text-slate-700 max-w-xs truncate">{l.summary || '—'}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
