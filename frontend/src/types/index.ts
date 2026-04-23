import { 
  Track, 
  PlayerStatus, 
  ApiResponse,
  PlaylistResponse,
  WebSocketMessage
} from '../../../shared/types';

export { 
  Track, 
  PlayerStatus, 
  ApiResponse,
  PlaylistResponse,
  WebSocketMessage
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

export interface PlayMessageData {
  track: Track;
  currentTime: number;
  duration: number;
}

export interface PauseMessageData {
  currentTime: number;
  duration: number;
  track: Track | null;
}

export interface ProgressMessageData {
  currentTime: number;
  duration: number;
  track: Track | null;
}

export interface PlaylistUpdateMessageData {
  playlist: Track[];
  currentTrack: Track | null;
  currentIndex: number;
}

export interface InitMessageData {
  player: PlayerStatus;
  playlist: Track[];
  availableTracks: Track[];
  playlistCurrentIndex?: number;
  serverTime: number;
}
