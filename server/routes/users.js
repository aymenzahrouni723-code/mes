const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../config/database');

const router = express.Router();

// GET /api/users
router.get('/', (req, res) => {
  res.json(db.getAllUsers());
});

// POST /api/users
router.post('/', (req, res) => {
  const { username, password, full_name, role } = req.body;
  if (!username || !password || !full_name) {
    return res.status(400).json({ error: 'Tutti i campi sono obbligatori' });
  }
  const hash = bcrypt.hashSync(password, 10);
  const user = db.createUser({ username, password_hash: hash, full_name, role });
  if (!user) return res.status(400).json({ error: 'Username già esistente' });
  const { password_hash, ...safe } = user;
  res.status(201).json(safe);
});

// PUT /api/users/:id
router.put('/:id', (req, res) => {
  const updates = { ...req.body };
  if (updates.password) {
    updates.password_hash = bcrypt.hashSync(updates.password, 10);
    delete updates.password;
  }
  const user = db.updateUser(parseInt(req.params.id), updates);
  if (!user) return res.status(404).json({ error: 'Utente non trovato' });
  const { password_hash, ...safe } = user;
  res.json(safe);
});

// DELETE /api/users/:id
router.delete('/:id', (req, res) => {
  db.deleteUser(parseInt(req.params.id));
  res.json({ success: true });
});

module.exports = router;
