const BASE = '/api';
const TOKEN_KEY = 'huca_tech_token';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function request(path, options = {}) {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const res = await fetch(`${BASE}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && !path.startsWith('/auth/login')) {
      setToken('');
    }
    const err = new Error(data.error || `HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  // Auth
  login: (username, password) =>
    request('/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) }),
  getMe: () => request('/auth/me'),
  changePassword: (old_password, new_password) =>
    request('/auth/change-password', { method: 'POST', body: JSON.stringify({ old_password, new_password }) }),

  // Users (Admin)
  getUsers: () => request('/users'),
  createUser: (body) => request('/users', { method: 'POST', body: JSON.stringify(body) }),
  updateUser: (id, body) => request(`/users/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteUser: (id) => request(`/users/${id}`, { method: 'DELETE' }),

  // Leaves
  getLeaves: () => request('/leaves'),
  getLeaveSummary: (year) => request(`/leaves/summary?year=${encodeURIComponent(year)}`),
  createLeave: (body) => request('/leaves', { method: 'POST', body: JSON.stringify(body) }),
  reviewLeave: (id, body) => request(`/leaves/${id}/review`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteLeave: (id) => request(`/leaves/${id}`, { method: 'DELETE' }),

  // Director executive report
  getDirectorReport: (month) => request(`/director/report?month=${encodeURIComponent(month)}`),

  // Audit logs
  getAuditLogs: () => request('/audit-logs'),

  getDashboard: (month) => request(`/dashboard?month=${encodeURIComponent(month)}`),

  // Staff
  getStaff: () => request('/staff'),
  createStaff: (body) => request('/staff', { method: 'POST', body: JSON.stringify(body) }),
  updateStaff: (id, body) => request(`/staff/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteStaff: (id) => request(`/staff/${id}`, { method: 'DELETE' }),

  // Workshops (Admin manages)
  getWorkshops: () => request('/workshops'),
  createWorkshop: (body) => request('/workshops', { method: 'POST', body: JSON.stringify(body) }),
  updateWorkshop: (id, body) => request(`/workshops/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteWorkshop: (id) => request(`/workshops/${id}`, { method: 'DELETE' }),

  // Equipment
  getEquipment: (category = 'all', status = 'all') =>
    request(`/equipment?category=${encodeURIComponent(category)}&status=${encodeURIComponent(status)}`),
  createEquipment: (body) => request('/equipment', { method: 'POST', body: JSON.stringify(body) }),
  updateEquipment: (id, body) => request(`/equipment/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  updateEquipmentStatus: (id, status) =>
    request(`/equipment/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
  deleteEquipment: (id) => request(`/equipment/${id}`, { method: 'DELETE' }),

  // Incidents
  getIncidents: () => request('/incidents'),
  createIncident: (body) => request('/incidents', { method: 'POST', body: JSON.stringify(body) }),
  updateIncident: (id, body) => request(`/incidents/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteIncident: (id) => request(`/incidents/${id}`, { method: 'DELETE' }),

  // Tasks
  getTasks: (staffId = 'all', status = 'all') =>
    request(`/tasks?staff_id=${encodeURIComponent(staffId)}&status=${encodeURIComponent(status)}`),
  createTask: (body) => request('/tasks', { method: 'POST', body: JSON.stringify(body) }),
  updateTask: (id, body) => request(`/tasks/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteTask: (id) => request(`/tasks/${id}`, { method: 'DELETE' }),

  // KPIs
  getKpis: (month, staffId = 'all') =>
    request(`/kpis?month=${encodeURIComponent(month)}&staff_id=${encodeURIComponent(staffId)}`),
  createKpi: (body) => request('/kpis', { method: 'POST', body: JSON.stringify(body) }),
  updateKpi: (id, body) => request(`/kpis/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteKpi: (id) => request(`/kpis/${id}`, { method: 'DELETE' }),

  // Spare parts
  getParts: () => request('/parts'),
  createPart: (body) => request('/parts', { method: 'POST', body: JSON.stringify(body) }),
  updatePart: (id, body) => request(`/parts/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  adjustPart: (id, delta) => request(`/parts/${id}/adjust`, { method: 'POST', body: JSON.stringify({ delta }) }),
  deletePart: (id) => request(`/parts/${id}`, { method: 'DELETE' }),

  // Operation logs
  getOperations: (month = 'all', equipmentId = 'all') =>
    request(`/operations?month=${encodeURIComponent(month)}&equipment_id=${encodeURIComponent(equipmentId)}`),
  saveOperation: (body) => request('/operations', { method: 'POST', body: JSON.stringify(body) }),
  deleteOperation: (id) => request(`/operations/${id}`, { method: 'DELETE' }),

  // Daily per-machine operation logs
  getDailyOperations: (equipmentId, month) =>
    request(`/daily-operations?equipment_id=${encodeURIComponent(equipmentId)}&month=${encodeURIComponent(month)}`),
  saveDailyOperation: (body) => request('/daily-operations', { method: 'POST', body: JSON.stringify(body) }),
  deleteDailyOperation: (id) => request(`/daily-operations/${id}`, { method: 'DELETE' }),

  // Preventive maintenance
  getMaintenance: () => request('/maintenance'),
  createMaintenance: (body) => request('/maintenance', { method: 'POST', body: JSON.stringify(body) }),
  updateMaintenance: (id, body) => request(`/maintenance/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  completeMaintenance: (id) => request(`/maintenance/${id}/complete`, { method: 'POST' }),
  deleteMaintenance: (id) => request(`/maintenance/${id}`, { method: 'DELETE' }),
};
