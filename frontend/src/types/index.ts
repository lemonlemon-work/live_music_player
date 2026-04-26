export interface PublicUser {
  id: number;
  username: string;
  isAdmin: boolean;
  isBanned: boolean;
  createdAt: number;
  lastLoginAt?: number;
}

export interface RequestedBy {
  userId: number;
  username: string;
  ip: string;
  timestamp: number;
}

export interface Track {
  id: number;
  filename: string;
  title: string;
  duration: number;
  playlistId?: number;
  requestedBy?: RequestedBy;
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
  code?: string;
}

export interface TracksResponse {
  tracks: Track[];
}

export interface PlaylistResponse {
  tracks: Track[];
  currentIndex: number;
}

export interface RegisterRequest {
  username: string;
  password: string;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface LoginResponse {
  user: PublicUser;
  token: string;
}

export interface UserBanMessageData {
  userId: number;
  username: string;
  isBanned: boolean;
  reason?: string;
}

export interface WebSocketMessage {
  type: 'init' | 'heartbeat' | 'heartbeat_ack' | 'status' | 
        'play' | 'pause' | 'resume' | 'stop' | 'progress' | 
        'trackEnd' | 'playlist_update' | 'error' | 'user_ban' |
        'user_login' | 'user_logout';
  data?: unknown;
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

export interface ResumeMessageData {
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

export interface ErrorMessageData {
  message: string;
}

export interface HeartbeatMessageData {
  timestamp: number;
}

export interface HeartbeatAckMessageData {
  timestamp: number;
}

export interface PlayMessage {
  type: 'play';
  data: PlayMessageData;
}

export interface PauseMessage {
  type: 'pause';
  data: PauseMessageData;
}

export interface ResumeMessage {
  type: 'resume';
  data: ResumeMessageData;
}

export interface StopMessage {
  type: 'stop';
  data: Record<string, never>;
}

export interface ProgressMessage {
  type: 'progress';
  data: ProgressMessageData;
}

export interface TrackEndMessage {
  type: 'trackEnd';
  data: Record<string, never>;
}

export interface PlaylistUpdateMessage {
  type: 'playlist_update';
  data: PlaylistUpdateMessageData;
}

export interface InitMessage {
  type: 'init';
  data: InitMessageData;
}

export interface ErrorMessage {
  type: 'error';
  data: ErrorMessageData;
}

export interface HeartbeatMessage {
  type: 'heartbeat';
  data: HeartbeatMessageData;
}

export interface HeartbeatAckMessage {
  type: 'heartbeat_ack';
  data: HeartbeatAckMessageData;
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
  currentUser: PublicUser | null;
  isLoggedIn: boolean;
  authToken: string | null;
  isAdmin: boolean;
  allUsers: PublicUser[];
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
  
  userSection: HTMLElement | null;
  loginForm: HTMLElement | null;
  registerForm: HTMLElement | null;
  userInfo: HTMLElement | null;
  adminPanel: HTMLElement | null;
  usersList: HTMLElement | null;
  
  loginUsername: HTMLInputElement | null;
  loginPassword: HTMLInputElement | null;
  registerUsername: HTMLInputElement | null;
  registerPassword: HTMLInputElement | null;
  registerPasswordConfirm: HTMLInputElement | null;
  
  btnLogin: HTMLButtonElement | null;
  btnRegister: HTMLButtonElement | null;
  btnLogout: HTMLButtonElement | null;
  btnShowRegister: HTMLButtonElement | null;
  btnShowLogin: HTMLButtonElement | null;
  btnOpenAdminPanel: HTMLButtonElement | null;
  btnCloseAdminPanel: HTMLButtonElement | null;
  btnRefreshUsers: HTMLButtonElement | null;
  
  loginError: HTMLElement | null;
  registerError: HTMLElement | null;
  userMessage: HTMLElement | null;
  currentUserName: HTMLElement | null;
}
