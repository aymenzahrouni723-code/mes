const express = require('express');
const http = require('http');
const path = require('path');
const fs = require('fs');
const cors = require('cors');
const { Server } = require('socket.io');
const { authMiddleware } = require('./middleware/auth');

// Ensure database directory exists
const dbDir = path.join(__dirname, '..', 'database');
if (!fs.existsSync(dbDir)) fs.mkdirSync(dbDir, { recursive: true });

// Import routes
const authRoutes = require('./routes/auth');
const machineRoutes = require('./routes/machines');
const orderRoutes = require('./routes/orders');
const trackingRoutes = require('./routes/tracking');
const scrapRoutes = require('./routes/scraps');
const userRoutes = require('./routes/users');

// ============================================
// APP SETUP
// ============================================
const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

// Make io accessible in routes
app.io = io;

// Middleware
app.use(cors());
app.use(express.json());

// Serve frontend
app.use(express.static(path.join(__dirname, '..', 'client')));

// ============================================
// API ROUTES
// ============================================

// Public route (no auth)
app.use('/api/auth', authRoutes);

// Protected routes (require JWT)
app.use('/api/auth/me', authMiddleware, authRoutes);
app.use('/api/machines', authMiddleware, machineRoutes);
app.use('/api/orders', authMiddleware, orderRoutes);
app.use('/api/tracking', authMiddleware, trackingRoutes);
app.use('/api/scraps', authMiddleware, scrapRoutes);
app.use('/api/users', authMiddleware, userRoutes);

// SPA fallback — serve index.html for all non-API routes
app.get('*', (req, res) => {
  if (!req.path.startsWith('/api')) {
    res.sendFile(path.join(__dirname, '..', 'client', 'index.html'));
  }
});

// ============================================
// SOCKET.IO
// ============================================
io.on('connection', (socket) => {
  console.log(`🔌 Client connesso: ${socket.id}`);

  socket.on('disconnect', () => {
    console.log(`❌ Client disconnesso: ${socket.id}`);
  });
});

// ============================================
// START SERVER
// ============================================
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log('');
  console.log('╔══════════════════════════════════════════════╗');
  console.log('║                                              ║');
  console.log('║   🏭  MES Platform — Server Avviato          ║');
  console.log(`║   🌐  http://localhost:${PORT}                  ║`);
  console.log('║   📡  WebSocket attivo                       ║');
  console.log('║                                              ║');
  console.log('╚══════════════════════════════════════════════╝');
  console.log('');
});
