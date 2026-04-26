import { WebSocketServer, WebSocket } from 'ws';
import type { IncomingMessage } from 'http';
import type { MusicPlayer } from './musicPlayer';
import type { PlaylistManager } from './playlistManager';
import type { 
  Track, 
  PlayerStatus,
  WebSocketMessage,
  PlayMessage,
  PauseMessage,
  ResumeMessage,
  StopMessage,
  ProgressMessage,
  TrackEndMessage,
  PlaylistUpdateMessage,
  InitMessage,
  ErrorMessage,
  HeartbeatMessage,
  HeartbeatAckMessage,
  UserBanMessage,
  UserBanMessageData
} from './types';

interface ExtendedWebSocket extends WebSocket {
  isAlive?: boolean;
  lastHeartbeat?: number;
}

export class WebSocketHandler {
  private wss: WebSocketServer;
  private musicPlayer: MusicPlayer;
  private playlistManager: PlaylistManager;
  private clients: Set<ExtendedWebSocket>;
  private heartbeatInterval: ReturnType<typeof setInterval> | null;
  private readonly HEARTBEAT_INTERVAL: number;
  private readonly CLIENT_TIMEOUT: number;
  private isStopped: boolean;

  constructor(wss: WebSocketServer, musicPlayer: MusicPlayer, playlistManager: PlaylistManager) {
    this.wss = wss;
    this.musicPlayer = musicPlayer;
    this.playlistManager = playlistManager;
    this.clients = new Set();
    this.heartbeatInterval = null;
    this.HEARTBEAT_INTERVAL = 30000;
    this.CLIENT_TIMEOUT = 60000;
    this.isStopped = false;

    this.setupEventListeners();
    this.startHeartbeat();
  }

  private setupEventListeners(): void {
    this.wss.on('connection', (ws: ExtendedWebSocket, req: IncomingMessage) => {
      console.log('New client connected');
      
      ws.isAlive = true;
      ws.lastHeartbeat = Date.now();
      
      this.clients.add(ws);

      this.sendInitialState(ws);

      ws.on('message', (message: Buffer) => {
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

      ws.on('error', (error: Error) => {
        console.error('WebSocket error:', error);
        this.clients.delete(ws);
      });
    });

    this.musicPlayer.on('play', (track: Track) => {
      const status = this.musicPlayer.getStatus();
      const message: PlayMessage = {
        type: 'play',
        data: {
          track,
          currentTime: status.currentTime,
          duration: status.duration
        }
      };
      this.broadcast(message);
    });

    this.musicPlayer.on('pause', (data: { currentTime: number; duration: number; track: Track | null }) => {
      const message: PauseMessage = {
        type: 'pause',
        data
      };
      this.broadcast(message);
    });

    this.musicPlayer.on('resume', (data: { currentTime: number; duration: number; track: Track | null }) => {
      const message: ResumeMessage = {
        type: 'resume',
        data
      };
      this.broadcast(message);
    });

    this.musicPlayer.on('stop', () => {
      const message: StopMessage = {
        type: 'stop',
        data: {}
      };
      this.broadcast(message);
    });

    this.musicPlayer.on('progress', (data: { currentTime: number; duration: number; track: Track | null }) => {
      const message: ProgressMessage = {
        type: 'progress',
        data
      };
      this.broadcast(message);
    });

    this.musicPlayer.on('trackEnd', () => {
      const message: TrackEndMessage = {
        type: 'trackEnd',
        data: {}
      };
      this.broadcast(message);
    });

    this.musicPlayer.on('error', (error: string) => {
      const message: ErrorMessage = {
        type: 'error',
        data: { message: error }
      };
      this.broadcast(message);
    });
  }

  private startHeartbeat(): void {
    this.heartbeatInterval = setInterval(() => {
      const now = Date.now();
      
      this.clients.forEach((ws: ExtendedWebSocket) => {
        if (ws.lastHeartbeat && now - ws.lastHeartbeat > this.CLIENT_TIMEOUT) {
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

  private handleMessage(ws: ExtendedWebSocket, message: Buffer): void {
    if (this.isStopped) {
      console.log('[WebSocketHandler] Ignoring message - handler is stopped');
      return;
    }
    
    try {
      const data = JSON.parse(message.toString()) as HeartbeatMessage | { type: string };
      
      switch (data.type) {
        case 'heartbeat':
          ws.isAlive = true;
          ws.lastHeartbeat = Date.now();
          const ackMessage: HeartbeatAckMessage = {
            type: 'heartbeat_ack',
            data: { timestamp: Date.now() }
          };
          this.send(ws, ackMessage);
          break;
        
        case 'get_status':
          const statusMessage: { type: 'status'; data: ReturnType<WebSocketHandler['getFullStatus']> } = {
            type: 'status',
            data: this.getFullStatus()
          };
          this.send(ws, statusMessage);
          break;
        
        default:
          console.log('Unknown message type:', data.type);
      }
    } catch (error) {
      console.error('Error handling message:', error);
    }
  }

  private sendInitialState(ws: ExtendedWebSocket): void {
    const message: InitMessage = {
      type: 'init',
      data: this.getFullStatus()
    };
    this.send(ws, message);
  }

  getFullStatus(): {
    player: PlayerStatus;
    playlist: Track[];
    availableTracks: Track[];
    playlistCurrentIndex: number;
    serverTime: number;
  } {
    return {
      player: this.musicPlayer.getStatus(),
      playlist: this.playlistManager.getPlaylist(),
      availableTracks: this.playlistManager.getAvailableTracks(),
      playlistCurrentIndex: this.playlistManager.getCurrentIndex(),
      serverTime: Date.now()
    };
  }

  broadcastPlaylistUpdate(): void {
    const message: PlaylistUpdateMessage = {
      type: 'playlist_update',
      data: {
        playlist: this.playlistManager.getPlaylist(),
        currentTrack: this.playlistManager.getCurrentTrack(),
        currentIndex: this.playlistManager.getCurrentIndex()
      }
    };
    this.broadcast(message);
  }

  broadcastUserBanStatus(userId: number, username: string, isBanned: boolean): void {
    const message: UserBanMessage = {
      type: 'user_ban',
      data: {
        userId,
        username,
        isBanned
      }
    };
    console.log(`[WebSocketHandler] Broadcasting user ban status: ${username} (ID: ${userId}) - banned: ${isBanned}`);
    this.broadcast(message);
  }

  broadcast(message: WebSocketMessage): void {
    const messageString = JSON.stringify(message);
    
    this.clients.forEach((ws: ExtendedWebSocket) => {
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

  send(ws: ExtendedWebSocket, message: WebSocketMessage): void {
    if (ws.readyState === WebSocket.OPEN) {
      try {
        ws.send(JSON.stringify(message));
      } catch (error) {
        console.error('Error sending to client:', error);
      }
    }
  }

  getClientCount(): number {
    return this.clients.size;
  }

  stop(): void {
    console.log('[WebSocketHandler] Stopping WebSocket handler...');
    console.log(`[WebSocketHandler] Active clients: ${this.clients.size}`);
    
    this.isStopped = true;
    console.log('[WebSocketHandler] isStopped flag set to true');
    
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
      console.log('[WebSocketHandler] Heartbeat interval cleared');
    }

    let closedCount = 0;
    this.clients.forEach((ws: ExtendedWebSocket) => {
      try {
        ws.terminate();
        closedCount++;
      } catch (error) {
        console.error('[WebSocketHandler] Error terminating client:', error);
      }
    });
    
    console.log(`[WebSocketHandler] Terminated ${closedCount} client connections`);
    this.clients.clear();
    console.log('[WebSocketHandler] Clients set cleared');
  }
}

export default WebSocketHandler;
