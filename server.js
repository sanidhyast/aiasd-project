/**
 * AI Attendance System Backend - Node.js
 *
 * Express + MongoDB + WebSocket + Face Recognition + Email/OTP.
 * Strict implementation of SRS v1.0 and functional parity with Python FastAPI backend.
 */

require('dotenv').config();

const http = require('http');
const express = require('express');
const cors = require('cors');
const { WebSocketServer } = require('ws');
const { connectDB } = require('./db');
const { decodeToken } = require('./middleware/auth');
const { wsManager } = require('./ws_manager');
const swaggerUi = require('swagger-ui-express');
const swaggerDocument = require('./swagger.json');

// Import routes
const authRoutes = require('./routes/auth');
const studentRoutes = require('./routes/students');
const teacherRoutes = require('./routes/teachers');
const sessionRoutes = require('./routes/sessions');
const adminRoutes = require('./routes/admin');

const app = express();
const server = http.createServer(app);

// Configure CORS
app.use(
  cors({
    origin: '*',
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  })
);

// Body parser with 50mb limit for group photo base64 payloads
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// API Router
const apiRouter = express.Router();

// Root API Healthcheck
apiRouter.get('/', (req, res) => {
  return res.json({ message: 'AI Attendance System API', status: 'ok' });
});

// Mount modular sub-routes
apiRouter.use('/auth', authRoutes);
apiRouter.use('/', studentRoutes);
apiRouter.use('/teachers', teacherRoutes);
apiRouter.use('/sessions', sessionRoutes);
apiRouter.use('/admin', adminRoutes);

// Mount API router at /api
app.use('/api', apiRouter);

// Static assets & interactive Login Test Console
const path = require('path');
app.use(express.static(path.join(__dirname, 'public')));
app.get(['/login', '/test-login', '/test'], (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'login-test.html'));
});

// Swagger Documentation at /docs (interactive Swagger UI like FastAPI)
app.use('/docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));
app.get('/docs.json', (req, res) => res.json(swaggerDocument));

// WebSocket for real-time student notifications
const wss = new WebSocketServer({ noServer: true });

server.on('upgrade', (request, socket, head) => {
  const urlObj = new URL(request.url, `http://${request.headers.host}`);

  if (urlObj.pathname === '/api/ws/notifications') {
    const token = urlObj.searchParams.get('token');
    if (!token) {
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
      socket.destroy();
      return;
    }

    let payload;
    try {
      payload = decodeToken(token);
    } catch (e) {
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
      socket.destroy();
      return;
    }

    if (payload.role !== 'student') {
      socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
      socket.destroy();
      return;
    }

    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit('connection', ws, request, payload);
    });
  } else {
    socket.destroy();
  }
});

wss.on('connection', (ws, request, payload) => {
  const studentId = payload.sub;
  wsManager.connect(studentId, ws);

  ws.on('message', (msg) => {
    // Keep-alive or client ping
  });

  ws.on('close', () => {
    wsManager.disconnect(studentId, ws);
  });

  ws.on('error', (err) => {
    console.warn(`[WS] WebSocket error for student ${studentId}:`, err.message);
    wsManager.disconnect(studentId, ws);
  });
});

const PORT = parseInt(process.env.PORT || '8000', 10);

async function startServer() {
  try {
    await connectDB();
    server.listen(PORT, () => {
      console.log(`=================================================`);
      console.log(` AI Attendance System Backend (Node.js)`);
      console.log(` Server running on http://localhost:${PORT}`);
      console.log(` 📘 Swagger Docs UI  : http://localhost:${PORT}/docs`);
      console.log(` 🧪 Login Test Page  : http://localhost:${PORT}/login`);
      console.log(` ⚡ WebSocket Stream : ws://localhost:${PORT}/api/ws/notifications`);
      console.log(`=================================================`);
    });
  } catch (err) {
    console.error('[Server] Fatal startup error:', err);
    process.exit(1);
  }
}

// Start if executed directly
if (require.main === module) {
  startServer();
}

module.exports = {
  app,
  server,
  startServer,
};
