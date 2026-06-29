const express = require('express');
const db = require('../config/database');

const router = express.Router();

// GET /api/scraps/reasons
router.get('/reasons', (req, res) => {
  res.json(db.getScrapReasons());
});

// POST /api/scraps/reasons
router.post('/reasons', (req, res) => {
  const reason = db.createScrapReason(req.body);
  if (!reason) return res.status(400).json({ error: 'Codice causale già esistente' });
  res.status(201).json(reason);
});

// GET /api/scraps
router.get('/', (req, res) => {
  res.json(db.getScrapEntries());
});

// GET /api/scraps/stats
router.get('/stats', (req, res) => {
  res.json(db.getScrapStats());
});

module.exports = router;
