export * from './shared';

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
