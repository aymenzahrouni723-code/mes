const express = require('express');
const db = require('../config/database');

const router = express.Router();

// GET /api/orders
router.get('/', (req, res) => {
  const orders = db.getOrders(req.query);
  res.json(orders);
});

// GET /api/orders/:id
router.get('/:id', (req, res) => {
  const order = db.getOrderById(parseInt(req.params.id));
  if (!order) return res.status(404).json({ error: 'Ordine non trovato' });
  res.json(order);
});

// POST /api/orders
router.post('/', (req, res) => {
  const order = db.createOrder(req.body);
  if (!order) return res.status(400).json({ error: 'Numero ordine già esistente' });
  res.status(201).json(order);
});

// PUT /api/orders/:id
router.put('/:id', (req, res) => {
  const order = db.updateOrder(parseInt(req.params.id), req.body);
  if (!order) return res.status(404).json({ error: 'Ordine non trovato' });
  if (req.app.io) req.app.io.emit('order:update', order);
  res.json(order);
});

// DELETE /api/orders/:id
router.delete('/:id', (req, res) => {
  db.updateOrder(parseInt(req.params.id), { status: 'cancelled' });
  res.json({ success: true });
});

// GET /api/orders/:id/logs
router.get('/:id/logs', (req, res) => {
  const logs = db.getOrderLogs(parseInt(req.params.id));
  res.json(logs);
});

module.exports = router;
