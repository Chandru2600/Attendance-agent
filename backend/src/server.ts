import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import { config } from './config';
import apiRoutes from './routes/api.routes';

const app = express();
const server = http.createServer(app);

// Initialize Socket.io for real-time live attendance feed
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
});

app.set('io', io);

// Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// REST API routes
app.use('/api', apiRoutes);

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'HEALTHY',
    system: 'AUTONOMOUS ATTENDANCE AGENT',
    tagline: 'SMART • SECURE • RELIABLE',
    timestamp: new Date().toISOString(),
  });
});

// Socket.io connection handling
io.on('connection', (socket) => {
  console.log(`[Socket.io] Client connected: ${socket.id}`);

  socket.on('join_session', (sessionId) => {
    socket.join(`session_${sessionId}`);
    console.log(`[Socket.io] Client ${socket.id} joined session_${sessionId}`);
  });

  socket.on('disconnect', () => {
    console.log(`[Socket.io] Client disconnected: ${socket.id}`);
  });
});

server.listen(config.port, () => {
  console.log(`=======================================================`);
  console.log(`🤖 AUTONOMOUS ATTENDANCE AGENT BACKEND RUNNING`);
  console.log(`   Tagline: SMART • SECURE • RELIABLE`);
  console.log(`   Port: ${config.port}`);
  console.log(`   Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`=======================================================`);
});
