const express = require('express');
const db = require('../config/database');

const router = express.Router();

// GET /api/machines
router.get('/', (req, res) => {
  const machines = db.getMachines(req.query);
  res.json(machines);
});

// GET /api/machines/departments/list
router.get('/departments/list', (req, res) => {
  res.json(db.getDepartments());
});

// GET /api/machines/:id
router.get('/:id', (req, res) => {
  const machine = db.getMachineById(parseInt(req.params.id));
  if (!machine) return res.status(404).json({ error: 'Macchina non trovata' });
  res.json(machine);
});

// PUT /api/machines/:id/status
router.put('/:id/status', (req, res) => {
  const { status, userId } = req.body;
  const machine = db.updateMachine(parseInt(req.params.id), { status, current_user_id: userId || null });
  if (!machine) return res.status(404).json({ error: 'Macchina non trovata' });
  if (req.app.io) req.app.io.emit('machine:update', machine);
  res.json(machine);
});

// POST /api/machines
router.post('/', (req, res) => {
  const machine = db.createMachine(req.body);
  if (!machine) return res.status(400).json({ error: 'Codice macchina già esistente' });
  res.status(201).json(machine);
});

// PUT /api/machines/:id
router.put('/:id', (req, res) => {
  const machine = db.updateMachine(parseInt(req.params.id), req.body);
  if (!machine) return res.status(404).json({ error: 'Macchina non trovata' });
  res.json(machine);
});

// DELETE /api/machines/:id
router.delete('/:id', (req, res) => {
  db.deleteMachine(parseInt(req.params.id));
  res.json({ success: true });
});

module.exports = router;
