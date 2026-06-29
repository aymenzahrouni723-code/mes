/**
 * MES Platform — JSON File Database Engine
 * Pure JavaScript, no native compilation needed.
 * Data is persisted to JSON files on disk.
 */
const fs = require('fs');
const path = require('path');

const DB_DIR = path.join(__dirname, '..', 'database');
const DB_FILE = path.join(DB_DIR, 'mes_data.json');

// Ensure database directory exists
if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR, { recursive: true });

class JsonDatabase {
  constructor() {
    this.data = {
      users: [],
      machines: [],
      work_orders: [],
      work_logs: [],
      scrap_reasons: [],
      scrap_entries: [],
      _counters: { users: 0, machines: 0, work_orders: 0, work_logs: 0, scrap_reasons: 0, scrap_entries: 0 }
    };
    this.load();
  }

  // --- Persistence ---
  load() {
    try {
      if (fs.existsSync(DB_FILE)) {
        const raw = fs.readFileSync(DB_FILE, 'utf8');
        this.data = JSON.parse(raw);
      }
    } catch (err) {
      console.error('⚠️ DB load error, starting fresh:', err.message);
    }
  }

  save() {
    try {
      fs.writeFileSync(DB_FILE, JSON.stringify(this.data, null, 2), 'utf8');
    } catch (err) {
      console.error('⚠️ DB save error:', err.message);
    }
  }

  // --- Auto ID ---
  nextId(table) {
    this.data._counters[table] = (this.data._counters[table] || 0) + 1;
    return this.data._counters[table];
  }

  now() {
    return new Date().toISOString().replace('T', ' ').replace('Z', '').substring(0, 19);
  }

  today() {
    return new Date().toISOString().substring(0, 10);
  }

  // =============================================
  // USERS
  // =============================================
  getUsers() {
    return this.data.users.filter(u => u.active !== 0).map(u => {
      const { password_hash, ...safe } = u;
      return safe;
    });
  }

  getAllUsers() {
    return this.data.users.map(u => {
      const { password_hash, ...safe } = u;
      return safe;
    });
  }

  getUserById(id) {
    return this.data.users.find(u => u.id === id) || null;
  }

  getUserByUsername(username) {
    return this.data.users.find(u => u.username === username && u.active !== 0) || null;
  }

  createUser({ username, password_hash, full_name, role }) {
    if (this.data.users.find(u => u.username === username)) return null;
    const user = {
      id: this.nextId('users'), username, password_hash, full_name,
      role: role || 'operatore', active: 1,
      created_at: this.now(), last_login: null
    };
    this.data.users.push(user);
    this.save();
    return user;
  }

  updateUser(id, updates) {
    const user = this.data.users.find(u => u.id === id);
    if (!user) return null;
    Object.assign(user, updates);
    this.save();
    return user;
  }

  deleteUser(id) {
    const user = this.data.users.find(u => u.id === id);
    if (user) { user.active = 0; this.save(); }
    return !!user;
  }

  // =============================================
  // MACHINES
  // =============================================
  getMachines(filters = {}) {
    let machines = this.data.machines.filter(m => m.active !== 0);
    if (filters.department) machines = machines.filter(m => m.department === filters.department);
    if (filters.status) machines = machines.filter(m => m.status === filters.status);
    // Attach current operator name
    return machines.map(m => {
      const operator = m.current_user_id ? this.data.users.find(u => u.id === m.current_user_id) : null;
      return { ...m, current_operator: operator ? operator.full_name : null };
    }).sort((a, b) => a.department.localeCompare(b.department) || a.code.localeCompare(b.code));
  }

  getMachineById(id) {
    const m = this.data.machines.find(m => m.id === id);
    if (!m) return null;
    const operator = m.current_user_id ? this.data.users.find(u => u.id === m.current_user_id) : null;
    return { ...m, current_operator: operator ? operator.full_name : null };
  }

  createMachine({ code, name, department, type }) {
    if (this.data.machines.find(m => m.code === code)) return null;
    const machine = {
      id: this.nextId('machines'), code, name, department,
      type: type || 'manual', status: 'free', active: 1,
      current_user_id: null, current_order_id: null
    };
    this.data.machines.push(machine);
    this.save();
    return machine;
  }

  updateMachine(id, updates) {
    const machine = this.data.machines.find(m => m.id === id);
    if (!machine) return null;
    Object.assign(machine, updates);
    this.save();
    return machine;
  }

  deleteMachine(id) {
    const machine = this.data.machines.find(m => m.id === id);
    if (machine) { machine.active = 0; this.save(); }
    return !!machine;
  }

  getDepartments() {
    return [...new Set(this.data.machines.filter(m => m.active).map(m => m.department))].sort();
  }

  // =============================================
  // WORK ORDERS
  // =============================================
  getOrders(filters = {}) {
    let orders = [...this.data.work_orders];
    if (filters.machine_id) orders = orders.filter(o => o.machine_id === parseInt(filters.machine_id));
    if (filters.status) orders = orders.filter(o => o.status === filters.status);
    if (filters.priority) orders = orders.filter(o => o.priority === filters.priority);
    // Attach machine info
    return orders.map(o => {
      const machine = this.data.machines.find(m => m.id === o.machine_id);
      return { ...o, machine_code: machine ? machine.code : null, machine_name: machine ? machine.name : null };
    }).sort((a, b) => {
      const pOrder = { high: 1, medium: 2, low: 3 };
      return (pOrder[a.priority] || 2) - (pOrder[b.priority] || 2);
    });
  }

  getOrderById(id) {
    const o = this.data.work_orders.find(o => o.id === id);
    if (!o) return null;
    const machine = this.data.machines.find(m => m.id === o.machine_id);
    return { ...o, machine_code: machine ? machine.code : null, machine_name: machine ? machine.name : null };
  }

  createOrder(data) {
    if (this.data.work_orders.find(o => o.order_number === data.order_number)) return null;
    const order = {
      id: this.nextId('work_orders'),
      order_number: data.order_number,
      article_code: data.article_code,
      article_name: data.article_name,
      machine_id: data.machine_id,
      quantity_required: data.quantity_required || 0,
      quantity_produced: data.quantity_produced || 0,
      phase: data.phase || null,
      priority: data.priority || 'medium',
      due_date: data.due_date || null,
      status: data.status || 'waiting',
      cyberplan_ref: data.cyberplan_ref || null,
      created_at: this.now(),
      updated_at: this.now()
    };
    this.data.work_orders.push(order);
    this.save();
    return order;
  }

  updateOrder(id, updates) {
    const order = this.data.work_orders.find(o => o.id === id);
    if (!order) return null;
    Object.assign(order, updates, { updated_at: this.now() });
    this.save();
    return order;
  }

  getOrderLogs(orderId) {
    return this.data.work_logs
      .filter(l => l.work_order_id === orderId)
      .map(l => {
        const user = this.data.users.find(u => u.id === l.user_id);
        const machine = this.data.machines.find(m => m.id === l.machine_id);
        return { ...l, operator_name: user ? user.full_name : null, machine_code: machine ? machine.code : null };
      })
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }

  // =============================================
  // WORK LOGS (TRACKING)
  // =============================================
  getActiveLogForUser(userId) {
    const log = this.data.work_logs.find(l => l.user_id === userId && !l.end_time);
    if (!log) return null;
    const order = this.data.work_orders.find(o => o.id === log.work_order_id);
    const machine = this.data.machines.find(m => m.id === log.machine_id);
    return {
      ...log,
      order_number: order ? order.order_number : null,
      article_code: order ? order.article_code : null,
      article_name: order ? order.article_name : null,
      quantity_required: order ? order.quantity_required : 0,
      quantity_produced: order ? order.quantity_produced : 0,
      phase: order ? order.phase : null,
      machine_code: machine ? machine.code : null,
      machine_name: machine ? machine.name : null
    };
  }

  startWork(userId, workOrderId, machineId) {
    const log = {
      id: this.nextId('work_logs'),
      work_order_id: workOrderId,
      user_id: userId,
      machine_id: machineId,
      start_time: this.now(),
      end_time: null,
      duration_seconds: 0,
      quantity_good: 0,
      quantity_scrap: 0,
      confirmed: 0,
      notes: null,
      created_at: this.now()
    };
    this.data.work_logs.push(log);

    // Update order status
    this.updateOrder(workOrderId, { status: 'in_progress' });
    // Update machine
    this.updateMachine(machineId, { status: 'busy', current_user_id: userId, current_order_id: workOrderId });

    this.save();
    return log;
  }

  stopWork(userId) {
    const log = this.data.work_logs.find(l => l.user_id === userId && !l.end_time);
    if (!log) return null;

    const now = this.now();
    const start = new Date(log.start_time);
    const end = new Date(now);
    const durationMs = end - start;
    const durationSec = Math.max(0, Math.floor(durationMs / 1000));

    log.end_time = now;
    log.duration_seconds = durationSec;
    this.save();
    return log;
  }

  confirmWork(logId, quantityGood, quantityScrap, durationOverride) {
    const log = this.data.work_logs.find(l => l.id === logId);
    if (!log) return null;

    log.quantity_good = quantityGood;
    log.quantity_scrap = quantityScrap;
    if (durationOverride) log.duration_seconds = durationOverride;
    log.confirmed = 1;

    // Update order produced count
    const order = this.data.work_orders.find(o => o.id === log.work_order_id);
    if (order) {
      order.quantity_produced += quantityGood;
      order.updated_at = this.now();
      if (order.quantity_produced >= order.quantity_required) {
        order.status = 'completed';
      }
    }

    // Release machine
    const machine = this.data.machines.find(m => m.id === log.machine_id);
    if (machine) {
      machine.status = 'free';
      machine.current_user_id = null;
      machine.current_order_id = null;
    }

    this.save();
    return { log, order, machine };
  }

  // =============================================
  // SCRAP REASONS
  // =============================================
  getScrapReasons() {
    return this.data.scrap_reasons.filter(r => r.active !== 0);
  }

  createScrapReason({ code, description }) {
    if (this.data.scrap_reasons.find(r => r.code === code)) return null;
    const reason = { id: this.nextId('scrap_reasons'), code, description, active: 1 };
    this.data.scrap_reasons.push(reason);
    this.save();
    return reason;
  }

  // =============================================
  // SCRAP ENTRIES
  // =============================================
  createScrapEntry({ work_log_id, scrap_reason_id, quantity, notes }) {
    const entry = {
      id: this.nextId('scrap_entries'),
      work_log_id, scrap_reason_id, quantity,
      notes: notes || '', created_at: this.now()
    };
    this.data.scrap_entries.push(entry);
    this.save();
    return entry;
  }

  getScrapEntries(limit = 100) {
    return this.data.scrap_entries
      .map(se => {
        const reason = this.data.scrap_reasons.find(r => r.id === se.scrap_reason_id);
        const log = this.data.work_logs.find(l => l.id === se.work_log_id);
        const order = log ? this.data.work_orders.find(o => o.id === log.work_order_id) : null;
        const machine = log ? this.data.machines.find(m => m.id === log.machine_id) : null;
        const user = log ? this.data.users.find(u => u.id === log.user_id) : null;
        return {
          ...se,
          reason_desc: reason ? reason.description : 'N/A',
          reason_code: reason ? reason.code : 'N/A',
          order_number: order ? order.order_number : 'N/A',
          machine_code: machine ? machine.code : 'N/A',
          operator: user ? user.full_name : 'N/A'
        };
      })
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, limit);
  }

  getScrapStats() {
    const byReason = {};
    const byMachine = {};

    for (const se of this.data.scrap_entries) {
      const reason = this.data.scrap_reasons.find(r => r.id === se.scrap_reason_id);
      const log = this.data.work_logs.find(l => l.id === se.work_log_id);
      const machine = log ? this.data.machines.find(m => m.id === log.machine_id) : null;

      if (reason) {
        if (!byReason[reason.description]) byReason[reason.description] = { description: reason.description, code: reason.code, total_qty: 0, occurrences: 0 };
        byReason[reason.description].total_qty += se.quantity;
        byReason[reason.description].occurrences++;
      }
      if (machine) {
        if (!byMachine[machine.code]) byMachine[machine.code] = { machine_code: machine.code, total_qty: 0 };
        byMachine[machine.code].total_qty += se.quantity;
      }
    }

    return {
      by_reason: Object.values(byReason).sort((a, b) => b.total_qty - a.total_qty),
      by_machine: Object.values(byMachine).sort((a, b) => b.total_qty - a.total_qty)
    };
  }

  // =============================================
  // DASHBOARD STATS
  // =============================================
  getDashboardStats() {
    const today = this.today();
    const allMachines = this.data.machines.filter(m => m.active !== 0);
    const activeMachines = allMachines.filter(m => m.status === 'busy');

    // Today's confirmed logs
    const todayLogs = this.data.work_logs.filter(l => l.confirmed === 1 && l.created_at.startsWith(today));
    const piecesToday = todayLogs.reduce((sum, l) => sum + (l.quantity_good || 0), 0);
    const scrapToday = todayLogs.reduce((sum, l) => sum + (l.quantity_scrap || 0), 0);
    const totalProduced = piecesToday + scrapToday;
    const scrapRate = totalProduced > 0 ? ((scrapToday / totalProduced) * 100).toFixed(1) : '0.0';

    // Simplified OEE
    const oee = allMachines.length > 0
      ? ((activeMachines.length / allMachines.length) * 100 * 0.85).toFixed(1)
      : '0.0';

    // Hourly production
    const hourlyMap = {};
    for (const log of todayLogs) {
      if (log.end_time) {
        const hour = log.end_time.substring(11, 13);
        hourlyMap[hour] = (hourlyMap[hour] || 0) + (log.quantity_good || 0);
      }
    }
    const hourlyProduction = Object.entries(hourlyMap)
      .map(([hour, produced]) => ({ hour, produced }))
      .sort((a, b) => a.hour.localeCompare(b.hour));

    // Scrap by reason (last 7 days)
    const sevenDaysAgo = new Date(Date.now() - 7 * 86400000).toISOString().substring(0, 10);
    const recentScraps = {};
    for (const se of this.data.scrap_entries) {
      if (se.created_at >= sevenDaysAgo) {
        const reason = this.data.scrap_reasons.find(r => r.id === se.scrap_reason_id);
        if (reason) {
          recentScraps[reason.description] = (recentScraps[reason.description] || 0) + se.quantity;
        }
      }
    }
    const scrapByReason = Object.entries(recentScraps)
      .map(([description, total]) => ({ description, total }))
      .sort((a, b) => b.total - a.total);

    // Recent logs
    const recentLogs = this.data.work_logs
      .filter(l => l.confirmed === 1)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, 10)
      .map(l => {
        const order = this.data.work_orders.find(o => o.id === l.work_order_id);
        const machine = this.data.machines.find(m => m.id === l.machine_id);
        const user = this.data.users.find(u => u.id === l.user_id);
        return {
          ...l,
          order_number: order ? order.order_number : 'N/A',
          machine_code: machine ? machine.code : 'N/A',
          operator: user ? user.full_name : 'N/A'
        };
      });

    return {
      machines_active: activeMachines.length,
      machines_total: allMachines.length,
      oee,
      pieces_today: piecesToday,
      scrap_today: scrapToday,
      scrap_rate: scrapRate,
      hourly_production: hourlyProduction,
      scrap_by_reason: scrapByReason,
      recent_logs: recentLogs
    };
  }
}

// Singleton
const db = new JsonDatabase();
module.exports = db;
