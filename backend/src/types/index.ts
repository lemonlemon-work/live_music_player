export interface User {
  id: number;
  username: string;
  password: string;
  isAdmin: boolean;
  isBanned: boolean;
  createdAt: number;
  lastLoginAt?: number;
}

export interface PublicUser {
  id: number;
  username: string;
  isAdmin: boolean;
  isBanned: boolean;
  createdAt: number;
  lastLoginAt?: number;
}

export interface UserSession {
  userId: number;
  username: string;
  isAdmin: boolean;
  isBanned: boolean;
  ip: string;
  token: string;
  createdAt: number;
  expiresAt: number;
}

export interface OperationLog {
  id: number;
  userId: number;
  username: string;
  ip: string;
  action: string;
  targetType?: string;
  targetId?: number;
  details?: Record<string, unknown>;
  timestamp: number;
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

export interface UpdateUserStatusRequest {
  userId: number;
  isBanned: boolean;
}

export interface WebSocketMessage {
  type: 'init' | 'heartbeat' | 'heartbeat_ack' | 'status' | 
        'play' | 'pause' | 'resume' | 'stop' | 'progress' | 
        'trackEnd' | 'playlist_update' | 'error' | 'user_ban' |
        'user_login' | 'user_logout';
  data?: unknown;
}

export interface UserBanMessageData {
  userId: number;
  username: string;
  isBanned: boolean;
  reason?: string;
}

export interface UserBanMessage {
  type: 'user_ban';
  data: UserBanMessageData;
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

export interface FullStatusResponse {
  player: PlayerStatus;
  playlist: Track[];
  playlistCurrentIndex: number;
  availableTracks: Track[];
  connectedClients: number;
}
