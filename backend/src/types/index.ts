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

export interface WebSocketMessage {
  type: 'init' | 'heartbeat' | 'heartbeat_ack' | 'status' | 
        'play' | 'pause' | 'resume' | 'stop' | 'progress' | 
        'trackEnd' | 'playlist_update' | 'error';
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

export interface FullStatusResponse {
  player: PlayerStatus;
  playlist: Track[];
  playlistCurrentIndex: number;
  availableTracks: Track[];
  connectedClients: number;
}
