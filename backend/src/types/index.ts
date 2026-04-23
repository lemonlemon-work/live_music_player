import { 
  Track, 
  PlayerStatus, 
  AddToPlaylistRequest, 
  RemoveFromPlaylistRequest,
  PlayRequest,
  ApiResponse,
  TracksResponse,
  PlaylistResponse,
  WebSocketMessage,
  PlayMessageData,
  PauseMessageData,
  ResumeMessageData,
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
  HeartbeatAckMessage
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
  WebSocketMessage,
  PlayMessageData,
  PauseMessageData,
  ResumeMessageData,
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
  HeartbeatAckMessage
};

export interface FullStatusResponse {
  player: PlayerStatus;
  playlist: Track[];
  playlistCurrentIndex: number;
  availableTracks: Track[];
  connectedClients: number;
}
