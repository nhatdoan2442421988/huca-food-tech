import React from 'react';
import { X } from 'lucide-react';

export const EQUIPMENT_CATEGORIES = [
  'Máy móc',
  'Hệ thống Điện',
  'Hệ thống Nước',
  'Hệ thống Khí nén',
];

export const EQUIPMENT_STATUS_MAP = {
  running: { label: 'Đang hoạt động', cls: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  incident: { label: 'Đang sự cố', cls: 'bg-rose-100 text-rose-800 border-rose-200' },
  maintenance: { label: 'Đang bảo trì', cls: 'bg-amber-100 text-amber-800 border-amber-200' },
  stopped: { label: 'Ngừng hoạt động', cls: 'bg-slate-100 text-slate-700 border-slate-200' },
};

export const SEVERITY_MAP = {
  critical: { label: 'Nghiêm trọng', cls: 'bg-rose-600 text-white' },
  high: { label: 'Cao', cls: 'bg-orange-100 text-orange-800 border border-orange-200' },
  medium: { label: 'Trung bình', cls: 'bg-amber-100 text-amber-800 border border-amber-200' },
  low: { label: 'Thấp', cls: 'bg-slate-100 text-slate-700 border border-slate-200' },
};

export const TASK_STATUS_MAP = {
  pending: { label: 'Chờ xử lý', cls: 'bg-slate-100 text-slate-700 border-slate-200' },
  in_progress: { label: 'Đang thực hiện', cls: 'bg-blue-100 text-blue-800 border-blue-200' },
  completed: { label: 'Hoàn thành', cls: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
};

export const PRIORITY_MAP = {
  urgent: { label: 'Khẩn cấp', cls: 'bg-rose-100 text-rose-800' },
  high: { label: 'Cao', cls: 'bg-orange-100 text-orange-800' },
  medium: { label: 'Trung bình', cls: 'bg-sky-100 text-sky-800' },
  low: { label: 'Thấp', cls: 'bg-slate-100 text-slate-600' },
};

export function Badge({ children, className = '' }) {
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border border-transparent ${className}`}>
      {children}
    </span>
  );
}

export function Modal({ open, onClose, title, children, maxWidth = 'max-w-xl' }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
      <div className={`bg-white rounded-2xl shadow-2xl w-full ${maxWidth} max-h-[90vh] flex flex-col overflow-hidden`}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <h3 className="text-lg font-semibold text-slate-900">{title}</h3>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-6 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}
