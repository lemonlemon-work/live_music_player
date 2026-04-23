export interface Track {
  id: number;
  filename: string;
  title: string;
  duration: number;
  playlistId?: number;
}

export interface PlayerStatus {
  isPlaying: boolean;
  isPaused: boolean;
  currentTrack: Track | null;
  currentTime: number;
  duration: number;
  ffplayAvailable: boolean;
}

export interface AddToPlaylistRequest {
  trackId: number;
}

export interface RemoveFromPlaylistRequest {
  playlistId: number;
}

export interface PlayRequest {
  playlistId: number;
  startTime?: number;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

export interface TracksResponse {
  tracks: Track[];
}

export interface PlaylistResponse {
  tracks: Track[];
  currentIndex: number;
}

export interface FullStatusResponse {
  player: PlayerStatus;
  playlist: Track[];
  playlistCurrentIndex: number;
  availableTracks: Track[];
  connectedClients: number;
}

export interface WebSocketMessage {
  type: 'init' | 'heartbeat' | 'heartbeat_ack' | 'status' | 
        'play' | 'pause' | 'resume' | 'stop' | 'progress' | 
        'trackEnd' | 'playlist_update' | 'error';
  data?: unknown;
}

export interface PlayMessage {
  type: 'play';
  data: {
    track: Track;
    currentTime: number;
    duration: number;
  };
}

export interface PauseMessage {
  type: 'pause';
  data: {
    currentTime: number;
    duration: number;
    track: Track | null;
  };
}

export interface ResumeMessage {
  type: 'resume';
  data: {
    currentTime: number;
    duration: number;
    track: Track | null;
  };
}

export interface StopMessage {
  type: 'stop';
  data: Record<string, never>;
}

export interface ProgressMessage {
  type: 'progress';
  data: {
    currentTime: number;
    duration: number;
    track: Track | null;
  };
}

export interface TrackEndMessage {
  type: 'trackEnd';
  data: Record<string, never>;
}

export interface PlaylistUpdateMessage {
  type: 'playlist_update';
  data: {
    playlist: Track[];
    currentTrack: Track | null;
    currentIndex: number;
  };
}

export interface InitMessage {
  type: 'init';
  data: {
    player: PlayerStatus;
    playlist: Track[];
    availableTracks: Track[];
    playlistCurrentIndex?: number;
    serverTime: number;
  };
}

export interface ErrorMessage {
  type: 'error';
  data: {
    message: string;
  };
}

export interface HeartbeatMessage {
  type: 'heartbeat';
  data: {
    timestamp: number;
  };
}

export interface HeartbeatAckMessage {
  type: 'heartbeat_ack';
  data: {
    timestamp: number;
  };
}
