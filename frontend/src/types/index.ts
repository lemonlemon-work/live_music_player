import { 
  Track, 
  PlayerStatus, 
  ApiResponse,
  PlaylistResponse,
  WebSocketMessage,
  PlayMessageData,
  PauseMessageData,
  ProgressMessageData,
  PlaylistUpdateMessageData,
  InitMessageData,
  ErrorMessageData,
  HeartbeatMessageData,
  HeartbeatAckMessageData,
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
  AddToPlaylistRequest,
  RemoveFromPlaylistRequest,
  PlayRequest,
  TracksResponse
} from '../../../shared/types';

export { 
  Track, 
  PlayerStatus, 
  ApiResponse,
  PlaylistResponse,
  WebSocketMessage,
  PlayMessageData,
  PauseMessageData,
  ProgressMessageData,
  PlaylistUpdateMessageData,
  InitMessageData,
  ErrorMessageData,
  HeartbeatMessageData,
  HeartbeatAckMessageData,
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
  AddToPlaylistRequest,
  RemoveFromPlaylistRequest,
  PlayRequest,
  TracksResponse
};

export interface AppState {
  isConnected: boolean;
  isPlaying: boolean;
  isPaused: boolean;
  currentTrack: Track | null;
  currentTime: number;
  duration: number;
  availableTracks: Track[];
  playlist: Track[];
  playlistCurrentIndex: number;
  isUIEnabled: boolean;
}

export interface AppConfig {
  apiBaseUrl: string;
  wsUrl: string;
  reconnectInterval: number;
  heartbeatInterval: number;
}

export interface Elements {
  connectionStatus: HTMLElement | null;
  statusIndicator: HTMLElement | null;
  statusText: HTMLElement | null;
  disconnectedBanner: HTMLElement | null;
  statusMessage: HTMLElement | null;
  
  currentTrackTitle: HTMLElement | null;
  currentTrackFilename: HTMLElement | null;
  currentTime: HTMLElement | null;
  duration: HTMLElement | null;
  progressFill: HTMLElement | null;
  
  btnPrev: HTMLButtonElement | null;
  btnPlayPause: HTMLButtonElement | null;
  btnNext: HTMLButtonElement | null;
  btnStop: HTMLButtonElement | null;
  btnClearPlaylist: HTMLButtonElement | null;
  
  playIcon: SVGElement | null;
  pauseIcon: SVGElement | null;
  
  tracksList: HTMLElement | null;
  playlist: HTMLElement | null;
}
