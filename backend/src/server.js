const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const apiRoutes = require('./routes/api');
const WebSocketHandler = require('./websocketHandler');
const MusicPlayer = require('./musicPlayer');
const PlaylistManager = require('./playlistManager');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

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

app.use('/api', apiRoutes(playlistManager, musicPlayer, wsHandler));

app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

musicPlayer.on('trackEnd', () => {
  const nextTrack = playlistManager.getNextTrack();
  if (nextTrack) {
    musicPlayer.play(nextTrack);
    wsHandler.broadcastPlaylistUpdate();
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
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});
