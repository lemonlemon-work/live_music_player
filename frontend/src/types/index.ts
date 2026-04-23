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

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

export interface PlaylistResponse {
  tracks: Track[];
  currentIndex: number;
}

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

export interface WebSocketMessage {
  type: 'init' | 'heartbeat' | 'heartbeat_ack' | 'status' | 
        'play' | 'pause' | 'resume' | 'stop' | 'progress' | 
        'trackEnd' | 'playlist_update' | 'error';
  data?: unknown;
}

export function isHTMLButtonElement(element: HTMLElement | null): element is HTMLButtonElement {
  return element !== null && element.tagName === 'BUTTON';
}

export function isSVGElement(element: HTMLElement | null): element is SVGElement {
  return element !== null && element.namespaceURI === 'http://www.w3.org/2000/svg';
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
