const WebSocket = require('ws');

class WebSocketHandler {
  constructor(wss, musicPlayer, playlistManager) {
    this.wss = wss;
    this.musicPlayer = musicPlayer;
    this.playlistManager = playlistManager;
    this.clients = new Set();
    this.heartbeatInterval = null;
    this.HEARTBEAT_INTERVAL = 30000;
    this.CLIENT_TIMEOUT = 60000;

    this.setupEventListeners();
    this.startHeartbeat();
  }

  setupEventListeners() {
    this.wss.on('connection', (ws, req) => {
      console.log('New client connected');
      
      ws.isAlive = true;
      ws.lastHeartbeat = Date.now();
      
      this.clients.add(ws);

      this.sendInitialState(ws);

      ws.on('message', (message) => {
        this.handleMessage(ws, message);
      });

      ws.on('pong', () => {
        ws.isAlive = true;
        ws.lastHeartbeat = Date.now();
      });

      ws.on('close', () => {
        console.log('Client disconnected');
        this.clients.delete(ws);
      });

      ws.on('error', (error) => {
        console.error('WebSocket error:', error);
        this.clients.delete(ws);
      });
    });

    this.musicPlayer.on('play', (track) => {
      this.broadcast({
        type: 'play',
        data: {
          track,
          currentTime: 0,
          duration: this.musicPlayer.duration
        }
      });
    });

    this.musicPlayer.on('pause', (data) => {
      this.broadcast({
        type: 'pause',
        data
      });
    });

    this.musicPlayer.on('resume', (data) => {
      this.broadcast({
        type: 'resume',
        data
      });
    });

    this.musicPlayer.on('stop', () => {
      this.broadcast({
        type: 'stop',
        data: {}
      });
    });

    this.musicPlayer.on('progress', (data) => {
      this.broadcast({
        type: 'progress',
        data
      });
    });

    this.musicPlayer.on('trackEnd', () => {
      this.broadcast({
        type: 'trackEnd',
        data: {}
      });
    });

    this.musicPlayer.on('error', (error) => {
      this.broadcast({
        type: 'error',
        data: { message: error }
      });
    });
  }

  startHeartbeat() {
    this.heartbeatInterval = setInterval(() => {
      const now = Date.now();
      
      this.clients.forEach((ws) => {
        if (now - ws.lastHeartbeat > this.CLIENT_TIMEOUT) {
          console.log('Client timed out, terminating connection');
          ws.terminate();
          this.clients.delete(ws);
          return;
        }

        if (ws.isAlive === false) {
          console.log('Client not responding, terminating connection');
          ws.terminate();
          this.clients.delete(ws);
          return;
        }

        ws.isAlive = false;
        ws.ping();
      });
    }, this.HEARTBEAT_INTERVAL);
  }

  handleMessage(ws, message) {
    try {
      const data = JSON.parse(message);
      
      switch (data.type) {
        case 'heartbeat':
          ws.isAlive = true;
          ws.lastHeartbeat = Date.now();
          this.send(ws, {
            type: 'heartbeat_ack',
            data: { timestamp: Date.now() }
          });
          break;
        
        case 'get_status':
          this.send(ws, {
            type: 'status',
            data: this.getFullStatus()
          });
          break;
        
        default:
          console.log('Unknown message type:', data.type);
      }
    } catch (error) {
      console.error('Error handling message:', error);
    }
  }

  sendInitialState(ws) {
    this.send(ws, {
      type: 'init',
      data: this.getFullStatus()
    });
  }

  getFullStatus() {
    return {
      player: this.musicPlayer.getStatus(),
      playlist: this.playlistManager.getPlaylist(),
      availableTracks: this.playlistManager.getAvailableTracks(),
      serverTime: Date.now()
    };
  }

  broadcastPlaylistUpdate() {
    this.broadcast({
      type: 'playlist_update',
      data: {
        playlist: this.playlistManager.getPlaylist(),
        currentTrack: this.playlistManager.getCurrentTrack(),
        currentIndex: this.playlistManager.getCurrentIndex()
      }
    });
  }

  broadcast(message) {
    const messageString = JSON.stringify(message);
    
    this.clients.forEach((ws) => {
      if (ws.readyState === WebSocket.OPEN) {
        try {
          ws.send(messageString);
        } catch (error) {
          console.error('Error broadcasting to client:', error);
          this.clients.delete(ws);
        }
      }
    });
  }

  send(ws, message) {
    if (ws.readyState === WebSocket.OPEN) {
      try {
        ws.send(JSON.stringify(message));
      } catch (error) {
        console.error('Error sending to client:', error);
      }
    }
  }

  getClientCount() {
    return this.clients.size;
  }

  stop() {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }

    this.clients.forEach((ws) => {
      ws.close();
    });
    this.clients.clear();
  }
}

module.exports = WebSocketHandler;
