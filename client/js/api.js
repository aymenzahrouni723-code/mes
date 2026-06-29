// ================================================
// MES API CLIENT — Connects frontend to backend
// ================================================

const API_BASE = '/api';

class MesAPI {
  constructor() {
    this.token = localStorage.getItem('mes_token');
    this.user = JSON.parse(localStorage.getItem('mes_user') || 'null');
  }

  // --- HTTP helpers ---
  async request(method, path, body = null) {
    const opts = {
      method,
      headers: { 'Content-Type': 'application/json' }
    };
    if (this.token) opts.headers['Authorization'] = `Bearer ${this.token}`;
    if (body) opts.body = JSON.stringify(body);

    const res = await fetch(`${API_BASE}${path}`, opts);
    if (res.status === 401) {
      this.logout();
      throw new Error('Sessione scaduta');
    }
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Errore server');
    return data;
  }

  get(path) { return this.request('GET', path); }
  post(path, body) { return this.request('POST', path, body); }
  put(path, body) { return this.request('PUT', path, body); }
  delete(path) { return this.request('DELETE', path); }

  // --- Auth ---
  async login(username, password) {
    const data = await this.post('/auth/login', { username, password });
    this.token = data.token;
    this.user = data.user;
    localStorage.setItem('mes_token', data.token);
    localStorage.setItem('mes_user', JSON.stringify(data.user));
    return data;
  }

  logout() {
    this.token = null;
    this.user = null;
    localStorage.removeItem('mes_token');
    localStorage.removeItem('mes_user');
  }

  isLoggedIn() { return !!this.token; }

  // --- Machines ---
  getMachines(params = {}) {
    const q = new URLSearchParams(params).toString();
    return this.get(`/machines${q ? '?' + q : ''}`);
  }
  getMachine(id) { return this.get(`/machines/${id}`); }
  updateMachineStatus(id, status, userId) { return this.put(`/machines/${id}/status`, { status, userId }); }
  createMachine(data) { return this.post('/machines', data); }
  updateMachine(id, data) { return this.put(`/machines/${id}`, data); }
  deleteMachine(id) { return this.delete(`/machines/${id}`); }

  // --- Orders ---
  getOrders(params = {}) {
    const q = new URLSearchParams(params).toString();
    return this.get(`/orders${q ? '?' + q : ''}`);
  }
  getOrder(id) { return this.get(`/orders/${id}`); }
  createOrder(data) { return this.post('/orders', data); }
  updateOrder(id, data) { return this.put(`/orders/${id}`, data); }
  getOrderLogs(id) { return this.get(`/orders/${id}/logs`); }

  // --- Tracking ---
  startWork(work_order_id, machine_id) { return this.post('/tracking/start', { work_order_id, machine_id }); }
  stopWork() { return this.post('/tracking/stop', {}); }
  confirmWork(data) { return this.post('/tracking/confirm', data); }
  getActiveWork() { return this.get('/tracking/active'); }
  getDashboardStats() { return this.get('/tracking/stats'); }

  // --- Punto 4: Edit logs ---
  getWorkLogs(params = {}) { const q = new URLSearchParams(params).toString(); return this.get(`/tracking/logs${q ? '?' + q : ''}`); }
  editWorkLog(id, data) { return this.put(`/tracking/logs/${id}`, data); }
  getAuditTrail() { return this.get('/tracking/audit'); }

  // --- Punto 5: Ripristino ODL ---
  createRipristino(data) { return this.post('/tracking/ripristino', data); }

  // --- Scraps ---
  getScrapReasons() { return this.get('/scraps/reasons'); }
  getScrapEntries() { return this.get('/scraps'); }
  getScrapStats() { return this.get('/scraps/stats'); }
  createScrapReason(data) { return this.post('/scraps/reasons', data); }

  // --- Users ---
  getUsers() { return this.get('/users'); }
  createUser(data) { return this.post('/users', data); }
  updateUser(id, data) { return this.put(`/users/${id}`, data); }
  deleteUser(id) { return this.delete(`/users/${id}`); }
}

// Global instance
window.api = new MesAPI();
