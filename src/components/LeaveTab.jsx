import React, { useState } from 'react';
import { CalendarOff, CheckCircle2, Clock, Plus, Trash2, XCircle } from 'lucide-react';
import { api } from '../api.js';
import { Badge, Modal } from './ui.jsx';

const LEAVE_STATUS_MAP = {
  pending: { label: 'Chờ duyệt', cls: 'bg-amber-100 text-amber-800 border-amber-200' },
  approved: { label: 'Đã duyệt', cls: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  rejected: { label: 'Từ chối', cls: 'bg-rose-100 text-rose-800 border-rose-200' },
};

export default function LeaveTab({ leaves, leaveSummary = [], user, onRefresh }) {
  const canApprove = user.role === 'admin' || user.role === 'manager';
  const isReadOnly = user.role === 'director';

  const [createModal, setCreateModal] = useState(false);
  const [form, setForm] = useState({
    leave_type: 'Nghỉ phép năm',
    start_date: new Date().toISOString().slice(0, 10),
    end_date: new Date().toISOString().slice(0, 10),
    days: 1,
    reason: '',
  });

  const [reviewModal, setReviewModal] = useState(null);
  const [reviewNote, setReviewNote] = useState('');

  async function submitLeave(e) {
    e.preventDefault();
    await api.createLeave(form);
    setCreateModal(false);
    setForm({ ...form, reason: '' });
    onRefresh();
  }

  async function handleReview(status) {
    if (!reviewModal) return;
    await api.reviewLeave(reviewModal.id, { status, review_note: reviewNote });
    setReviewModal(null);
    setReviewNote('');
    onRefresh();
  }

  async function deleteLeave(id) {
    if (!confirm('Xóa đơn xin nghỉ phép này?')) return;
    await api.deleteLeave(id);
    onRefresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            {canApprove ? 'Quản lý & Duyệt đơn nghỉ phép' : 'Đơn xin nghỉ phép của tôi'}
          </h2>
          <p className="text-xs text-slate-500">
            {canApprove
              ? 'Trưởng phòng / Admin xem xét và phê duyệt đơn xin nghỉ phép của thành viên'
              : 'Gửi đơn xin nghỉ phép lên Trưởng phòng và theo dõi kết quả duyệt'}
          </p>
        </div>

        {!isReadOnly && (
          <button
            onClick={() => setCreateModal(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-sm font-medium rounded-xl shadow-xs"
          >
            <Plus className="w-4 h-4" /> Tạo đơn xin nghỉ phép
          </button>
        )}
      </div>

      {/* Leave Balance Summary per Employee (Trưởng phòng / Admin / Giám đốc / Nhân viên) */}
      {leaveSummary.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 bg-slate-50/70">
            <h3 className="text-sm font-semibold text-slate-800">
              Thống kê ngày phép năm {new Date().getFullYear()} (Đã nghỉ & Còn lại)
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-600 text-xs uppercase border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3">Mã NV</th>
                  <th className="px-5 py-3">Họ và tên</th>
                  <th className="px-5 py-3">Chức vụ</th>
                  <th className="px-5 py-3">Phép năm</th>
                  <th className="px-5 py-3">Đã nghỉ (Đã duyệt)</th>
                  <th className="px-5 py-3">Chờ duyệt</th>
                  <th className="px-5 py-3">Số ngày phép còn lại</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {leaveSummary.map((s) => (
                  <tr key={s.staff_id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 font-mono text-xs font-semibold text-slate-600">{s.code}</td>
                    <td className="px-5 py-3 font-medium text-slate-900">{s.name}</td>
                    <td className="px-5 py-3 text-xs text-slate-600">{s.role}</td>
                    <td className="px-5 py-3 text-slate-700">{s.annual_leave_quota} ngày</td>
                    <td className="px-5 py-3 font-semibold text-rose-600">{s.used_days} ngày</td>
                    <td className="px-5 py-3 text-amber-600">{s.pending_days} ngày</td>
                    <td className="px-5 py-3">
                      <Badge className={s.remaining_days > 3 ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}>
                        Còn {s.remaining_days} ngày
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4">
        {leaves.length === 0 ? (
          <div className="bg-white rounded-2xl p-8 text-center text-slate-500 border border-slate-200">
            Chưa có đơn xin nghỉ phép nào.
          </div>
        ) : (
          leaves.map((l) => {
            const st = LEAVE_STATUS_MAP[l.status] || LEAVE_STATUS_MAP.pending;
            return (
              <div key={l.id} className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge className={st.cls}>{st.label}</Badge>
                      <span className="font-semibold text-slate-900">{l.requester_name}</span>
                      {l.staff_role && (
                        <span className="text-xs px-2 py-0.5 bg-slate-100 text-slate-600 rounded">{l.staff_role}</span>
                      )}
                      <span className="text-xs text-amber-700 font-medium bg-amber-50 px-2 py-0.5 rounded">
                        {l.leave_type}
                      </span>
                    </div>
                    <p className="text-sm text-slate-700"><b>Lý do:</b> {l.reason}</p>
                    <div className="flex flex-wrap gap-4 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <CalendarOff className="w-3.5 h-3.5 text-slate-400" />
                        Từ <b>{l.start_date}</b> đến <b>{l.end_date}</b> ({l.days} ngày)
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        Gửi lúc: {l.created_at}
                      </span>
                    </div>
                    {l.reviewer_name && (
                      <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200/70 rounded-lg px-3 py-1.5 mt-1">
                        <b>Người duyệt ({l.reviewer_name}):</b> {l.review_note || (l.status === 'approved' ? 'Đồng ý' : 'Từ chối')}
                        {l.reviewed_at ? ` • ${l.reviewed_at}` : ''}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {canApprove && l.status === 'pending' && (
                      <button
                        onClick={() => {
                          setReviewModal(l);
                          setReviewNote('');
                        }}
                        className="px-3.5 py-1.5 text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white rounded-xl transition"
                      >
                        Duyệt đơn
                      </button>
                    )}
                    {(user.role === 'admin' || (l.user_id === user.id && l.status === 'pending')) && (
                      <button
                        onClick={() => deleteLeave(l.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg"
                        title="Xóa đơn"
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

      {/* Create Leave Modal */}
      <Modal open={createModal} onClose={() => setCreateModal(false)} title="Gửi đơn xin nghỉ phép">
        <form onSubmit={submitLeave} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Loại nghỉ phép</label>
              <select
                value={form.leave_type}
                onChange={(e) => setForm({ ...form, leave_type: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
              >
                <option value="Nghỉ phép năm">Nghỉ phép năm</option>
                <option value="Nghỉ ốm">Nghỉ ốm</option>
                <option value="Nghỉ việc riêng">Nghỉ việc riêng</option>
                <option value="Nghỉ bù">Nghỉ bù</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Số ngày nghỉ</label>
              <input
                type="number"
                step="0.5"
                min="0.5"
                required
                value={form.days}
                onChange={(e) => setForm({ ...form, days: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Từ ngày *</label>
              <input
                type="date"
                required
                value={form.start_date}
                onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Đến ngày *</label>
              <input
                type="date"
                required
                value={form.end_date}
                onChange={(e) => setForm({ ...form, end_date: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Lý do xin nghỉ *</label>
            <textarea
              required
              rows={3}
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
              placeholder="Ghi rõ lý do và người bàn giao công việc (nếu có)..."
              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCreateModal(false)} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-xl">Hủy</button>
            <button type="submit" className="px-4 py-2 text-sm font-medium bg-amber-600 hover:bg-amber-700 text-white rounded-xl">Gửi đơn</button>
          </div>
        </form>
      </Modal>

      {/* Review Leave Modal */}
      <Modal open={!!reviewModal} onClose={() => setReviewModal(null)} title="Phê duyệt đơn nghỉ phép">
        {reviewModal && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
              <div><b>Người xin nghỉ:</b> {reviewModal.requester_name}</div>
              <div><b>Thời gian:</b> {reviewModal.start_date} → {reviewModal.end_date} ({reviewModal.days} ngày)</div>
              <div><b>Lý do:</b> {reviewModal.reason}</div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Ghi chú của Trưởng phòng</label>
              <textarea
                rows={2}
                value={reviewNote}
                onChange={(e) => setReviewNote(e.target.value)}
                placeholder="VD: Đồng ý, bàn giao ca cho bạn Đạt hỗ trợ..."
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => handleReview('rejected')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-rose-600 hover:bg-rose-700 text-white rounded-xl"
              >
                <XCircle className="w-4 h-4" /> Từ chối
              </button>
              <button
                onClick={() => handleReview('approved')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl"
              >
                <CheckCircle2 className="w-4 h-4" /> Phê duyệt
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
