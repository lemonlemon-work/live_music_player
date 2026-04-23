import { 
  Track, 
  PlayerStatus, 
  AddToPlaylistRequest, 
  RemoveFromPlaylistRequest,
  PlayRequest,
  ApiResponse,
  TracksResponse,
  PlaylistResponse,
  WebSocketMessage
} from '../../../shared/types';

export { 
  Track, 
  PlayerStatus, 
  AddToPlaylistRequest, 
  RemoveFromPlaylistRequest,
  PlayRequest,
  ApiResponse,
  TracksResponse,
  PlaylistResponse,
  WebSocketMessage
};

export interface FullStatusResponse {
  player: PlayerStatus;
  playlist: Track[];
  playlistCurrentIndex: number;
  availableTracks: Track[];
  connectedClients: number;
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
