import express from 'express';
import { createServer } from 'http';
import { WebSocketServer } from 'ws';
import cors from 'cors';
import * as path from 'path';
import * as fs from 'fs';
import createApiRouter from './routes/api';
import WebSocketHandler from './websocketHandler';
import MusicPlayer from './musicPlayer';
import PlaylistManager from './playlistManager';
import UserManager from './userManager';
import OperationLogger from './operationLogger';

const app = express();
const server = createServer(app);
const wss = new WebSocketServer({ server });

app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3000;
const MUSIC_DIR = path.join(__dirname, '..', 'music');
const LOG_DIR = path.join(__dirname, '..', 'logs');

if (!fs.existsSync(MUSIC_DIR)) {
  fs.mkdirSync(MUSIC_DIR, { recursive: true });
  console.log(`Created music directory at: ${MUSIC_DIR}`);
}

if (!fs.existsSync(LOG_DIR)) {
  fs.mkdirSync(LOG_DIR, { recursive: true });
  console.log(`Created logs directory at: ${LOG_DIR}`);
}

const playlistManager = new PlaylistManager(MUSIC_DIR);
const musicPlayer = new MusicPlayer(MUSIC_DIR);
const userManager = new UserManager();
const operationLogger = new OperationLogger(LOG_DIR);
const wsHandler = new WebSocketHandler(wss, musicPlayer, playlistManager);

app.use('/api', createApiRouter(playlistManager, musicPlayer, wsHandler, userManager, operationLogger));

const sessionCleanupInterval = setInterval(() => {
  userManager.cleanupExpiredSessions();
}, 60 * 60 * 1000);

app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

musicPlayer.on('trackEnd', () => {
  const nextPlaylistId = playlistManager.getNextPlaylistId();
  if (nextPlaylistId !== null) {
    const nextTrack = playlistManager.getTrackByPlaylistId(nextPlaylistId);
    if (nextTrack) {
      musicPlayer.play(nextTrack);
      wsHandler.broadcastPlaylistUpdate();
    }
  } else {
    musicPlayer.stop();
  }
});

server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`WebSocket server running on ws://localhost:${PORT}`);
  console.log(`Music directory: ${MUSIC_DIR}`);
});

process.on('SIGINT', () => {
  console.log('\n========================================');
  console.log('Shutting down server (SIGINT received)');
  console.log('========================================\n');
  
  console.log('[Shutdown] Step 0: Clearing interval timers...');
  if (sessionCleanupInterval) {
    clearInterval(sessionCleanupInterval);
  }
  console.log('[Shutdown] Interval timers cleared\n');
  
  console.log('[Shutdown] Step 1: Stopping music player...');
  musicPlayer.stop();
  console.log('[Shutdown] Music player stopped\n');
  
  console.log('[Shutdown] Step 2: Stopping WebSocket handler...');
  wsHandler.stop();
  console.log('[Shutdown] WebSocket handler stopped\n');
  
  console.log('[Shutdown] Step 3: Closing WebSocket server...');
  wss.close(() => {
    console.log('[Shutdown] WebSocket server closed');
  });
  console.log('[Shutdown] WebSocket server close initiated\n');
  
  console.log('[Shutdown] Step 4: Closing HTTP server...');
  server.close(() => {
    console.log('\n========================================');
    console.log('Server closed successfully');
    console.log('========================================');
    process.exit(0);
  });
  console.log('[Shutdown] HTTP server close initiated\n');
  
  console.log('[Shutdown] Setting 3 second force exit timeout...');
  setTimeout(() => {
    console.log('\n========================================');
    console.log('Force shutting down after timeout');
    console.log('========================================');
    process.exit(1);
  }, 3000);
});
