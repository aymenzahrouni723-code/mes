const express = require('express');
const db = require('../config/database');

const router = express.Router();

// POST /api/tracking/start
router.post('/start', (req, res) => {
  const { work_order_id, machine_id } = req.body;
  const userId = req.user.id;

  const activeLog = db.getActiveLogForUser(userId);
  if (activeLog) {
    return res.status(400).json({ error: 'Hai già un lavoro in corso. Termina prima quello attuale.' });
  }

  const log = db.startWork(userId, work_order_id, machine_id);

  if (req.app.io) {
    req.app.io.emit('tracking:start', { log, userId, machine_id, work_order_id });
    const machine = db.getMachineById(machine_id);
    req.app.io.emit('machine:update', machine);
  }

  res.status(201).json(log);
});

// POST /api/tracking/stop
router.post('/stop', (req, res) => {
  const userId = req.user.id;
  const log = db.stopWork(userId);
  if (!log) return res.status(400).json({ error: 'Nessun lavoro in corso.' });
  if (req.app.io) req.app.io.emit('tracking:stop', { log, userId });
  res.json(log);
});

// POST /api/tracking/confirm
router.post('/confirm', (req, res) => {
  const { log_id, quantity_good, quantity_scrap, scrap_reason_id, scrap_notes, duration_override } = req.body;

  const result = db.confirmWork(log_id, quantity_good, quantity_scrap, duration_override);
  if (!result) return res.status(404).json({ error: 'Log non trovato' });

  if (quantity_scrap > 0 && scrap_reason_id) {
    db.createScrapEntry({
      work_log_id: log_id, scrap_reason_id,
      quantity: quantity_scrap, notes: scrap_notes || ''
    });
  }

  if (req.app.io) {
    if (result.machine) req.app.io.emit('machine:update', result.machine);
    req.app.io.emit('tracking:confirm', { log_id, quantity_good, quantity_scrap });
    if (result.order) req.app.io.emit('order:update', result.order);
  }

  res.json({ success: true, order: result.order, log: result.log });
});

// =======================================================
// PUNTO 4 — Modifica tempi/quantità in autonomia
// =======================================================
// PUT /api/tracking/logs/:id — edit a confirmed work log
router.put('/logs/:id', (req, res) => {
  const logId = parseInt(req.params.id);
  const { start_time, end_time, quantity_good, quantity_scrap, notes } = req.body;

  const log = db.data.work_logs.find(l => l.id === logId);
  if (!log) return res.status(404).json({ error: 'Log non trovato' });

  // Store old values for audit trail
  const oldValues = {
    start_time: log.start_time, end_time: log.end_time,
    quantity_good: log.quantity_good, quantity_scrap: log.quantity_scrap
  };

  // Apply modifications
  if (start_time !== undefined) log.start_time = start_time;
  if (end_time !== undefined) log.end_time = end_time;
  if (quantity_good !== undefined) {
    // Recalculate order's quantity_produced
    const order = db.data.work_orders.find(o => o.id === log.work_order_id);
    if (order) {
      order.quantity_produced = order.quantity_produced - (log.quantity_good || 0) + quantity_good;
      order.updated_at = db.now();
    }
    log.quantity_good = quantity_good;
  }
  if (quantity_scrap !== undefined) log.quantity_scrap = quantity_scrap;
  if (notes !== undefined) log.notes = notes;

  // Recalculate duration if times changed
  if (log.start_time && log.end_time) {
    const s = new Date(log.start_time);
    const e = new Date(log.end_time);
    log.duration_seconds = Math.max(0, Math.floor((e - s) / 1000));
  }

  // Add audit trail entry
  if (!db.data._audit_log) db.data._audit_log = [];
  db.data._audit_log.push({
    timestamp: db.now(), user_id: req.user.id, user_name: req.user.name,
    action: 'EDIT_LOG', log_id: logId, old_values: oldValues,
    new_values: { start_time: log.start_time, end_time: log.end_time, quantity_good: log.quantity_good, quantity_scrap: log.quantity_scrap }
  });

  db.save();

  if (req.app.io) req.app.io.emit('tracking:edit', { log_id: logId });
  res.json({ success: true, log, message: 'Modifica salvata e registrata nel log di sistema' });
});

// GET /api/tracking/logs — list all work logs (for edit view)
router.get('/logs', (req, res) => {
  const { work_order_id, user_id } = req.query;
  let logs = [...db.data.work_logs];
  if (work_order_id) logs = logs.filter(l => l.work_order_id === parseInt(work_order_id));
  if (user_id) logs = logs.filter(l => l.user_id === parseInt(user_id));

  const enriched = logs.map(l => {
    const user = db.data.users.find(u => u.id === l.user_id);
    const machine = db.data.machines.find(m => m.id === l.machine_id);
    const order = db.data.work_orders.find(o => o.id === l.work_order_id);
    return {
      ...l, operator_name: user ? user.full_name : 'N/A',
      machine_code: machine ? machine.code : 'N/A',
      order_number: order ? order.order_number : 'N/A',
      article_name: order ? order.article_name : 'N/A'
    };
  }).sort((a, b) => b.created_at.localeCompare(a.created_at));
  res.json(enriched);
});

// GET /api/tracking/audit — audit trail
router.get('/audit', (req, res) => {
  res.json(db.data._audit_log || []);
});

// =======================================================
// PUNTO 5 — Auto-generare ODL di ripristino da scarto
// =======================================================
// POST /api/tracking/ripristino — auto-generate restoration ODL from scrap
router.post('/ripristino', (req, res) => {
  const { original_order_id, quantity_scrap, scrap_reason_id, notes } = req.body;

  const originalOrder = db.data.work_orders.find(o => o.id === original_order_id);
  if (!originalOrder) return res.status(404).json({ error: 'Ordine originale non trovato' });

  // Generate restoration order number
  const ripristinoNum = `RIP-${originalOrder.order_number}`;

  // Check if ripristino ODL already exists
  const existing = db.data.work_orders.find(o => o.order_number === ripristinoNum);
  if (existing) {
    // Add quantity to existing ripristino
    existing.quantity_required += quantity_scrap;
    existing.updated_at = db.now();
    db.save();
    if (req.app.io) req.app.io.emit('order:update', existing);
    return res.json({ success: true, order: existing, message: `Quantità aggiunta all'ODL di ripristino esistente: ${ripristinoNum}` });
  }

  // Create new ripristino ODL
  const newOrder = db.createOrder({
    order_number: ripristinoNum,
    article_code: originalOrder.article_code,
    article_name: `[RIPRISTINO] ${originalOrder.article_name}`,
    machine_id: originalOrder.machine_id,
    quantity_required: quantity_scrap,
    quantity_produced: 0,
    phase: `Ripristino - ${originalOrder.phase || 'Rilavorazione'}`,
    priority: 'high',
    due_date: originalOrder.due_date,
    status: 'waiting',
    cyberplan_ref: originalOrder.cyberplan_ref ? `RIP-${originalOrder.cyberplan_ref}` : null
  });

  // Add audit trail
  if (!db.data._audit_log) db.data._audit_log = [];
  db.data._audit_log.push({
    timestamp: db.now(), user_id: req.user.id, user_name: req.user.name,
    action: 'CREATE_RIPRISTINO', original_order: originalOrder.order_number,
    ripristino_order: ripristinoNum, quantity: quantity_scrap,
    scrap_reason_id, notes: notes || ''
  });
  db.save();

  if (req.app.io) req.app.io.emit('order:new', newOrder);
  res.status(201).json({
    success: true, order: newOrder,
    message: `ODL di ripristino creato: ${ripristinoNum} — ${quantity_scrap} pezzi da rilavorare`
  });
});

// GET /api/tracking/active
router.get('/active', (req, res) => {
  const activeLog = db.getActiveLogForUser(req.user.id);
  res.json(activeLog || null);
});

// GET /api/tracking/stats
router.get('/stats', (req, res) => {
  res.json(db.getDashboardStats());
});

module.exports = router;
