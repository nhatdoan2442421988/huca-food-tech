import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity, CalendarClock, CalendarOff, CheckSquare, Coffee, Cpu, FileBarChart2, History, KeyRound, LayoutDashboard,
  LogOut, Menu, Package, RefreshCw, ShieldCheck, Users, X
} from 'lucide-react';
import { api, getToken, setToken } from './api.js';
import { Modal } from './components/ui.jsx';
import LoginPage from './components/LoginPage.jsx';
import DashboardTab from './components/DashboardTab.jsx';
import DirectorReportTab from './components/DirectorReportTab.jsx';
import EquipmentTab from './components/EquipmentTab.jsx';
import TasksKpiTab from './components/TasksKpiTab.jsx';
import PartsTab from './components/PartsTab.jsx';
import OperationsTab from './components/OperationsTab.jsx';
import MaintenanceTab from './components/MaintenanceTab.jsx';
import StaffTab from './components/StaffTab.jsx';
import LeaveTab from './components/LeaveTab.jsx';
import UsersTab from './components/UsersTab.jsx';
import AuditLogsTab from './components/AuditLogsTab.jsx';

const ROLE_LABELS = {
  admin: 'Admin (Toàn quyền)',
  director: 'Giám đốc (Chỉ xem)',
  manager: 'Trưởng phòng',
  staff: 'Nhân viên',
};

export default function App() {
  const [user, setUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);

  const [activeTab, setActiveTab] = useState('dashboard');
  const [selectedMonth, setSelectedMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [mobileMenu, setMobileMenu] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Change password modal for current logged-in user
  const [pwModal, setPwModal] = useState(false);
  const [pwForm, setPwForm] = useState({ old_password: '', new_password: '', confirm_password: '' });
  const [pwError, setPwError] = useState('');
  const [pwSuccess, setPwSuccess] = useState('');

  const [dashboard, setDashboard] = useState(null);
  const [workshops, setWorkshops] = useState([]);
  const [staff, setStaff] = useState([]);
  const [equipment, setEquipment] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [kpis, setKpis] = useState([]);
  const [parts, setParts] = useState([]);
  const [operations, setOperations] = useState([]);
  const [maintenance, setMaintenance] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [leaveSummary, setLeaveSummary] = useState([]);
  const [users, setUsers] = useState([]);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setAuthChecking(false);
      return;
    }
    api.getMe()
      .then((res) => setUser(res.user))
      .catch(() => setToken(''))
      .finally(() => setAuthChecking(false));
  }, []);

  const loadAll = useCallback(async () => {
    if (!user) return;
    try {
      setLoading(true);
      setError('');
      const requests = [
        api.getDashboard(selectedMonth),
        api.getStaff(),
        api.getEquipment(),
        api.getIncidents(),
        api.getTasks(),
        api.getKpis(selectedMonth),
        api.getParts(),
        api.getOperations(selectedMonth),
        api.getLeaves(),
        api.getWorkshops(),
        api.getMaintenance(),
        api.getLeaveSummary(selectedMonth.slice(0, 4)),
      ];
      if (user.role === 'admin') {
        requests.push(api.getUsers());
      }
      const results = await Promise.all(requests);
      setDashboard(results[0]);
      setStaff(results[1]);
      setEquipment(results[2]);
      setIncidents(results[3]);
      setTasks(results[4]);
      setKpis(results[5]);
      setParts(results[6]);
      setOperations(results[7]);
      setLeaves(results[8]);
      setWorkshops(results[9] || []);
      setMaintenance(results[10] || []);
      setLeaveSummary(results[11]?.summary || []);
      if (user.role === 'admin') {
        setUsers(results[12] || []);
      }
    } catch (err) {
      if (err.status === 401) {
        setUser(null);
      } else {
        setError(err.message || 'Không thể kết nối máy chủ');
      }
    } finally {
      setLoading(false);
    }
  }, [user, selectedMonth]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  function handleLogout() {
    setToken('');
    setUser(null);
    setActiveTab('dashboard');
  }

  async function handleChangePassword(e) {
    e.preventDefault();
    setPwError('');
    setPwSuccess('');
    if (pwForm.new_password.length < 4) {
      setPwError('Mật khẩu mới phải có ít nhất 4 ký tự');
      return;
    }
    if (pwForm.new_password !== pwForm.confirm_password) {
      setPwError('Xác nhận mật khẩu mới không khớp');
      return;
    }
    try {
      await api.changePassword(pwForm.old_password, pwForm.new_password);
      setPwSuccess('Đổi mật khẩu thành công!');
      setPwForm({ old_password: '', new_password: '', confirm_password: '' });
      setTimeout(() => {
        setPwModal(false);
        setPwSuccess('');
      }, 1000);
    } catch (err) {
      setPwError(err.message || 'Không thể đổi mật khẩu');
    }
  }

  if (authChecking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-900 text-slate-300 text-sm">
        Đang kiểm tra phiên đăng nhập...
      </div>
    );
  }

  if (!user) {
    return <LoginPage onLoginSuccess={(u) => { setUser(u); setActiveTab(u.role === 'director' ? 'director_report' : 'dashboard'); }} />;
  }

  const pendingLeavesCount = leaves.filter((l) => l.status === 'pending').length;

  const navItems = [
    ...(user.role === 'director' || user.role === 'admin'
      ? [{ id: 'director_report', label: 'Báo cáo Giám đốc', icon: FileBarChart2 }]
      : []),
    { id: 'dashboard', label: 'Tổng quan nhà máy', icon: LayoutDashboard },
    { id: 'equipment', label: 'Máy móc & Sự cố', icon: Cpu },
    { id: 'tasks', label: 'Công việc & KPI', icon: CheckSquare },
    { id: 'parts', label: 'Vật tư dự trù', icon: Package },
    { id: 'operations', label: 'Lịch sử vận hành', icon: Activity },
    { id: 'maintenance', label: 'Bảo trì định kỳ', icon: CalendarClock },
    { id: 'leaves', label: 'Nghỉ phép', icon: CalendarOff, badge: ((user.role === 'admin' || user.role === 'manager') && pendingLeavesCount > 0) ? pendingLeavesCount : 0 },
    ...(user.role === 'admin' || user.role === 'manager' || user.role === 'director'
      ? [
          { id: 'staff', label: 'Nhân sự Kỹ thuật', icon: Users },
          { id: 'audit', label: 'Nhật ký nhập liệu', icon: History },
        ]
      : []),
    ...(user.role === 'admin'
      ? [{ id: 'users', label: 'Quản lý Tài khoản', icon: ShieldCheck }]
      : []),
  ];

  const currentNav = navItems.find((n) => n.id === activeTab) || navItems[0];

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-800">
      {mobileMenu && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden"
          onClick={() => setMobileMenu(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-slate-900 text-slate-100 flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileMenu ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="px-5 py-5 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-600 flex items-center justify-center text-white shadow-md">
              <Coffee className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-white tracking-tight">HUCA FOOD</div>
              <div className="text-[11px] text-amber-400 font-medium">Bộ phận Kỹ thuật</div>
            </div>
          </div>
          <button onClick={() => setMobileMenu(false)} className="lg:hidden text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMenu(false);
                }}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition ${
                  active
                    ? 'bg-amber-600 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.badge > 0 && (
                  <span className="px-2 py-0.5 text-[11px] font-bold rounded-full bg-rose-500 text-white">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* User Info, Change Password & Logout */}
        <div className="p-4 border-t border-slate-800 space-y-2.5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-amber-600/20 text-amber-400 font-bold flex items-center justify-center text-xs shrink-0">
              {user.full_name?.split(' ').slice(-1)[0]?.[0] || 'U'}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-white truncate">{user.full_name}</div>
              <div className="text-[11px] text-amber-400">{ROLE_LABELS[user.role] || user.role}</div>
            </div>
          </div>
          <button
            onClick={() => {
              setPwForm({ old_password: '', new_password: '', confirm_password: '' });
              setPwError('');
              setPwSuccess('');
              setPwModal(true);
            }}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-amber-300 text-xs font-medium transition"
          >
            <KeyRound className="w-3.5 h-3.5" /> Đổi mật khẩu
          </button>
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium transition"
          >
            <LogOut className="w-3.5 h-3.5" /> Đăng xuất
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-slate-200/80 px-4 sm:px-8 py-4 flex flex-wrap items-center justify-between gap-3 sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileMenu(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <h1 className="text-lg sm:text-xl font-bold text-slate-900">{currentNav.label}</h1>
              <p className="text-xs text-slate-500">Công ty TNHH Huca Food — Quản lý Bảo trì & Công việc Kỹ thuật</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <label className="inline-flex items-center gap-2 bg-slate-100 rounded-xl px-3 py-1.5 text-xs font-medium text-slate-700">
              <span>Tháng:</span>
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="bg-transparent font-semibold text-slate-900 focus:outline-none"
              />
            </label>
            <button
              onClick={loadAll}
              disabled={loading}
              className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 transition"
              title="Làm mới dữ liệu"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">
          {error && (
            <div className="mb-4 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
              Lỗi: {error}
            </div>
          )}

          {activeTab === 'director_report' && (user.role === 'director' || user.role === 'admin') && (
            <DirectorReportTab selectedMonth={selectedMonth} />
          )}
          {activeTab === 'dashboard' && (
            <DashboardTab
              data={dashboard}
              workshops={workshops}
              equipment={equipment}
              user={user}
              onRefresh={loadAll}
              onNavigate={setActiveTab}
            />
          )}
          {activeTab === 'equipment' && (
            <EquipmentTab
              equipment={equipment}
              workshops={workshops}
              incidents={incidents}
              staff={staff}
              parts={parts}
              user={user}
              onRefresh={loadAll}
            />
          )}
          {activeTab === 'tasks' && (
            <TasksKpiTab
              tasks={tasks}
              kpis={kpis}
              staff={staff}
              equipment={equipment}
              selectedMonth={selectedMonth}
              user={user}
              onRefresh={loadAll}
            />
          )}
          {activeTab === 'parts' && (
            <PartsTab parts={parts} user={user} onRefresh={loadAll} />
          )}
          {activeTab === 'operations' && (
            <OperationsTab
              operations={operations}
              equipment={equipment}
              staff={staff}
              selectedMonth={selectedMonth}
              onMonthChange={setSelectedMonth}
              user={user}
              onRefresh={loadAll}
            />
          )}
          {activeTab === 'maintenance' && (
            <MaintenanceTab
              maintenance={maintenance}
              equipment={equipment}
              staff={staff}
              user={user}
              onRefresh={loadAll}
            />
          )}
          {activeTab === 'leaves' && (
            <LeaveTab leaves={leaves} leaveSummary={leaveSummary} user={user} onRefresh={loadAll} />
          )}
          {activeTab === 'staff' && (
            <StaffTab staff={staff} user={user} onRefresh={loadAll} />
          )}
          {activeTab === 'audit' && (user.role === 'admin' || user.role === 'manager' || user.role === 'director') && (
            <AuditLogsTab />
          )}
          {activeTab === 'users' && user.role === 'admin' && (
            <UsersTab users={users} staff={staff} onRefresh={loadAll} />
          )}
        </main>
      </div>

      {/* Change Password Modal */}
      <Modal open={pwModal} onClose={() => setPwModal(false)} title={`Đổi mật khẩu (${user.username})`} maxWidth="max-w-md">
        <form onSubmit={handleChangePassword} className="space-y-4">
          {pwError && <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">{pwError}</div>}
          {pwSuccess && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-medium">{pwSuccess}</div>}
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Mật khẩu hiện tại *</label>
            <input
              type="password"
              required
              value={pwForm.old_password}
              onChange={(e) => setPwForm({ ...pwForm, old_password: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Mật khẩu mới *</label>
            <input
              type="password"
              required
              value={pwForm.new_password}
              onChange={(e) => setPwForm({ ...pwForm, new_password: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Xác nhận mật khẩu mới *</label>
            <input
              type="password"
              required
              value={pwForm.confirm_password}
              onChange={(e) => setPwForm({ ...pwForm, confirm_password: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setPwModal(false)} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-xl">Hủy</button>
            <button type="submit" className="px-4 py-2 text-sm font-medium bg-amber-600 hover:bg-amber-700 text-white rounded-xl">Lưu mật khẩu mới</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
