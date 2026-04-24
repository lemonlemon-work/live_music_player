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

const app = express();
const server = createServer(app);
const wss = new WebSocketServer({ server });

app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3000;
const MUSIC_DIR = path.join(__dirname, '..', 'music');

if (!fs.existsSync(MUSIC_DIR)) {
  fs.mkdirSync(MUSIC_DIR, { recursive: true });
  console.log(`Created music directory at: ${MUSIC_DIR}`);
}

const playlistManager = new PlaylistManager(MUSIC_DIR);
const musicPlayer = new MusicPlayer(MUSIC_DIR);
const wsHandler = new WebSocketHandler(wss, musicPlayer, playlistManager);

app.use('/api', createApiRouter(playlistManager, musicPlayer, wsHandler));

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
  console.log('\nShutting down server...');
  
  musicPlayer.stop();
  
  wsHandler.stop();
  
  wss.close(() => {
    console.log('WebSocket server closed');
  });
  
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
  
  setTimeout(() => {
    console.log('Force shutting down...');
    process.exit(1);
  }, 2000);
});
