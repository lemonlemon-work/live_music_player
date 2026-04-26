import type { 
  Track, 
  PlayerStatus, 
  AppState, 
  AppConfig, 
  Elements,
  ApiResponse,
  PlaylistResponse,
  WebSocketMessage,
  PlayMessageData,
  PauseMessageData,
  ProgressMessageData,
  PlaylistUpdateMessageData,
  InitMessageData,
  PublicUser,
  LoginResponse,
  UserBanMessageData
} from './types';

interface ApiError extends Error {
  code?: string;
}

class MusicPlayerApp {
  private config: AppConfig;
  private state: AppState;
  private ws: WebSocket | null;
  private heartbeatTimer: ReturnType<typeof setInterval> | null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null;
  private wsConnecting: boolean;
  private elements: Elements;
  private lastMessageTime: number;
  private connectionMonitorTimer: ReturnType<typeof setInterval> | null;
  private isFirstConnection: boolean;
  private hasEverConnected: boolean;
  private messageTimeout: ReturnType<typeof setTimeout> | null;

  private readonly TOKEN_STORAGE_KEY = 'live_music_player_token';
  private readonly USER_STORAGE_KEY = 'live_music_player_user';

  constructor() {
    this.config = {
      apiBaseUrl: 'http://localhost:3000/api',
      wsUrl: 'ws://localhost:3000',
      reconnectInterval: 5000,
      heartbeatInterval: 2000
    };
    this.lastMessageTime = 0;
    this.connectionMonitorTimer = null;
    this.isFirstConnection = true;
    this.hasEverConnected = false;
    this.messageTimeout = null;

    const savedToken = localStorage.getItem(this.TOKEN_STORAGE_KEY);
    const savedUser = localStorage.getItem(this.USER_STORAGE_KEY);
    const parsedUser = savedUser ? JSON.parse(savedUser) as PublicUser : null;

    this.state = {
      isConnected: false,
      isPlaying: false,
      isPaused: false,
      currentTrack: null,
      currentTime: 0,
      duration: 0,
      availableTracks: [],
      playlist: [],
      playlistCurrentIndex: -1,
      isUIEnabled: true,
      currentUser: parsedUser,
      isLoggedIn: !!savedToken && !!parsedUser,
      authToken: savedToken,
      isAdmin: parsedUser?.isAdmin ?? false,
      allUsers: []
    };

    this.ws = null;
    this.heartbeatTimer = null;
    this.reconnectTimer = null;
    this.wsConnecting = false;

    this.elements = {} as Elements;

    this.initElements();
    this.initEventListeners();
    this.updateUserUI();
    this.connect();
  }

  private initElements(): void {
    this.elements = {
      connectionStatus: document.getElementById('connection-status'),
      statusIndicator: document.querySelector('.status-indicator'),
      statusText: document.querySelector('.status-text'),
      disconnectedBanner: document.getElementById('disconnected-banner'),
      statusMessage: document.getElementById('status-message'),
      
      currentTrackTitle: document.getElementById('current-track-title'),
      currentTrackFilename: document.getElementById('current-track-filename'),
      currentTime: document.getElementById('current-time'),
      duration: document.getElementById('duration'),
      progressFill: document.getElementById('progress-fill'),
      
      btnPrev: document.getElementById('btn-prev') as unknown as HTMLButtonElement | null,
      btnPlayPause: document.getElementById('btn-play-pause') as unknown as HTMLButtonElement | null,
      btnNext: document.getElementById('btn-next') as unknown as HTMLButtonElement | null,
      btnStop: document.getElementById('btn-stop') as unknown as HTMLButtonElement | null,
      btnClearPlaylist: document.getElementById('btn-clear-playlist') as unknown as HTMLButtonElement | null,
      
      playIcon: document.getElementById('play-icon') as unknown as SVGElement | null,
      pauseIcon: document.getElementById('pause-icon') as unknown as SVGElement | null,
      
      tracksList: document.getElementById('tracks-list'),
      playlist: document.getElementById('playlist'),

      userSection: document.getElementById('user-section'),
      loginForm: document.getElementById('login-form'),
      registerForm: document.getElementById('register-form'),
      userInfo: document.getElementById('user-info'),
      adminPanel: document.getElementById('admin-panel'),
      usersList: document.getElementById('users-list'),
      
      loginUsername: document.getElementById('login-username') as HTMLInputElement | null,
      loginPassword: document.getElementById('login-password') as HTMLInputElement | null,
      registerUsername: document.getElementById('register-username') as HTMLInputElement | null,
      registerPassword: document.getElementById('register-password') as HTMLInputElement | null,
      registerPasswordConfirm: document.getElementById('register-password-confirm') as HTMLInputElement | null,
      
      btnLogin: document.getElementById('btn-login') as HTMLButtonElement | null,
      btnRegister: document.getElementById('btn-register') as HTMLButtonElement | null,
      btnLogout: document.getElementById('btn-logout') as HTMLButtonElement | null,
      btnShowRegister: document.getElementById('btn-show-register') as HTMLButtonElement | null,
      btnShowLogin: document.getElementById('btn-show-login') as HTMLButtonElement | null,
      btnOpenAdminPanel: document.getElementById('btn-open-admin-panel') as HTMLButtonElement | null,
      btnCloseAdminPanel: document.getElementById('btn-close-admin-panel') as HTMLButtonElement | null,
      btnRefreshUsers: document.getElementById('btn-refresh-users') as HTMLButtonElement | null,
      
      loginError: document.getElementById('login-error'),
      registerError: document.getElementById('register-error'),
      userMessage: document.getElementById('user-message'),
      currentUserName: document.getElementById('current-user-name')
    };
  }

  private initEventListeners(): void {
    if (this.elements.btnPlayPause) {
      this.elements.btnPlayPause.addEventListener('click', () => this.togglePlayPause());
    }
    if (this.elements.btnNext) {
      this.elements.btnNext.addEventListener('click', () => this.playNext());
    }
    if (this.elements.btnPrev) {
      this.elements.btnPrev.addEventListener('click', () => this.playPrev());
    }
    if (this.elements.btnStop) {
      this.elements.btnStop.addEventListener('click', () => this.stop());
    }
    if (this.elements.btnClearPlaylist) {
      this.elements.btnClearPlaylist.addEventListener('click', () => this.clearPlaylist());
    }

    if (this.elements.btnShowLogin) {
      this.elements.btnShowLogin.addEventListener('click', () => this.showLoginForm());
    }
    if (this.elements.btnShowRegister) {
      this.elements.btnShowRegister.addEventListener('click', () => this.showRegisterForm());
    }
    if (this.elements.btnLogout) {
      this.elements.btnLogout.addEventListener('click', () => this.logout());
    }
    if (this.elements.btnOpenAdminPanel) {
      this.elements.btnOpenAdminPanel.addEventListener('click', () => this.openAdminPanel());
    }
    if (this.elements.btnCloseAdminPanel) {
      this.elements.btnCloseAdminPanel.addEventListener('click', () => this.closeAdminPanel());
    }
    if (this.elements.btnRefreshUsers) {
      this.elements.btnRefreshUsers.addEventListener('click', () => this.loadAllUsers());
    }

    const loginFormEl = document.getElementById('login-form-element');
    if (loginFormEl) {
      loginFormEl.addEventListener('submit', (e) => {
        e.preventDefault();
        this.handleLogin();
      });
    }

    const registerFormEl = document.getElementById('register-form-element');
    if (registerFormEl) {
      registerFormEl.addEventListener('submit', (e) => {
        e.preventDefault();
        this.handleRegister();
      });
    }

    const modalOverlay = document.getElementById('modal-overlay');
    if (modalOverlay) {
      modalOverlay.addEventListener('click', () => this.hideAllModals());
    }

    window.addEventListener('beforeunload', () => {
      if (this.ws) {
        this.ws.close();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        this.hideAllModals();
      }
    });
  }

  private updateUserUI(): void {
    const loginPrompt = document.getElementById('login-prompt');
    const loginRequiredBanner = document.getElementById('login-required-banner');
    
    if (this.state.isLoggedIn && this.state.currentUser) {
      if (loginPrompt) loginPrompt.classList.add('hidden');
      if (this.elements.userInfo) this.elements.userInfo.classList.remove('hidden');
      if (this.elements.currentUserName) {
        this.elements.currentUserName.textContent = this.state.currentUser.username;
      }
      if (this.elements.btnOpenAdminPanel) {
        if (this.state.isAdmin) {
          this.elements.btnOpenAdminPanel.classList.remove('hidden');
        } else {
          this.elements.btnOpenAdminPanel.classList.add('hidden');
        }
      }
      if (loginRequiredBanner) loginRequiredBanner.classList.add('hidden');
    } else {
      if (loginPrompt) loginPrompt.classList.remove('hidden');
      if (this.elements.userInfo) this.elements.userInfo.classList.add('hidden');
      if (loginRequiredBanner) loginRequiredBanner.classList.remove('hidden');
    }

    this.updateButtonsBasedOnLogin();
  }

  private updateButtonsBasedOnLogin(): void {
    const isLoggedIn = this.state.isLoggedIn;
    
    if (this.elements.btnPrev) {
      this.elements.btnPrev.disabled = !isLoggedIn || !this.state.isUIEnabled;
    }
    if (this.elements.btnPlayPause) {
      this.elements.btnPlayPause.disabled = !isLoggedIn || !this.state.isUIEnabled;
    }
    if (this.elements.btnNext) {
      this.elements.btnNext.disabled = !isLoggedIn || !this.state.isUIEnabled;
    }
    if (this.elements.btnStop) {
      this.elements.btnStop.disabled = !isLoggedIn || !this.state.isUIEnabled;
    }
    if (this.elements.btnClearPlaylist) {
      this.elements.btnClearPlaylist.disabled = !isLoggedIn || !this.state.isUIEnabled;
    }

    this.renderTracks();
    this.renderPlaylist();
  }

  showLoginForm(): void {
    this.hideAllModals();
    if (this.elements.loginForm) this.elements.loginForm.classList.remove('hidden');
    const modalOverlay = document.getElementById('modal-overlay');
    if (modalOverlay) modalOverlay.classList.remove('hidden');
    if (this.elements.loginError) this.elements.loginError.classList.add('hidden');
    if (this.elements.loginUsername) this.elements.loginUsername.focus();
  }

  hideLoginForm(): void {
    if (this.elements.loginForm) this.elements.loginForm.classList.add('hidden');
    const modalOverlay = document.getElementById('modal-overlay');
    if (modalOverlay) modalOverlay.classList.add('hidden');
  }

  showRegisterForm(): void {
    this.hideAllModals();
    if (this.elements.registerForm) this.elements.registerForm.classList.remove('hidden');
    const modalOverlay = document.getElementById('modal-overlay');
    if (modalOverlay) modalOverlay.classList.remove('hidden');
    if (this.elements.registerError) this.elements.registerError.classList.add('hidden');
    if (this.elements.registerUsername) this.elements.registerUsername.focus();
  }

  hideRegisterForm(): void {
    if (this.elements.registerForm) this.elements.registerForm.classList.add('hidden');
    const modalOverlay = document.getElementById('modal-overlay');
    if (modalOverlay) modalOverlay.classList.add('hidden');
  }

  hideAllModals(): void {
    this.hideLoginForm();
    this.hideRegisterForm();
    this.closeAdminPanel();
  }

  private showMessage(message: string, type: 'success' | 'error' | 'info' = 'info'): void {
    if (!this.elements.userMessage) return;

    this.elements.userMessage.textContent = message;
    this.elements.userMessage.className = 'user-message';
    this.elements.userMessage.classList.add(type);
    this.elements.userMessage.classList.remove('hidden');

    if (this.messageTimeout) {
      clearTimeout(this.messageTimeout);
    }

    this.messageTimeout = setTimeout(() => {
      if (this.elements.userMessage) {
        this.elements.userMessage.classList.add('hidden');
      }
    }, 3000);
  }

  private async handleLogin(): Promise<void> {
    const username = this.elements.loginUsername?.value.trim();
    const password = this.elements.loginPassword?.value;

    if (!username || !password) {
      if (this.elements.loginError) {
        this.elements.loginError.textContent = '请输入用户名和密码';
        this.elements.loginError.classList.remove('hidden');
      }
      return;
    }

    try {
      const response = await this.apiPost<LoginResponse>('/user/login', {
        username,
        password
      });

      if (response.success && response.data) {
        this.state.currentUser = response.data.user;
        this.state.authToken = response.data.token;
        this.state.isLoggedIn = true;
        this.state.isAdmin = response.data.user.isAdmin;

        localStorage.setItem(this.TOKEN_STORAGE_KEY, response.data.token);
        localStorage.setItem(this.USER_STORAGE_KEY, JSON.stringify(response.data.user));

        if (this.elements.loginUsername) this.elements.loginUsername.value = '';
        if (this.elements.loginPassword) this.elements.loginPassword.value = '';

        this.hideLoginForm();
        this.updateUserUI();
        this.showMessage(`欢迎回来, ${response.data.user.username}!`, 'success');
      } else {
        if (this.elements.loginError) {
          this.elements.loginError.textContent = response.error || '登录失败';
          this.elements.loginError.classList.remove('hidden');
        }
      }
    } catch (error) {
      const err = error as ApiError;
      if (this.elements.loginError) {
        this.elements.loginError.textContent = err.message || '网络错误，请稍后重试';
        this.elements.loginError.classList.remove('hidden');
      }
    }
  }

  private async handleRegister(): Promise<void> {
    const username = this.elements.registerUsername?.value.trim();
    const password = this.elements.registerPassword?.value;
    const passwordConfirm = this.elements.registerPasswordConfirm?.value;

    if (!username || !password || !passwordConfirm) {
      if (this.elements.registerError) {
        this.elements.registerError.textContent = '请填写所有字段';
        this.elements.registerError.classList.remove('hidden');
      }
      return;
    }

    if (username.length < 3 || username.length > 20) {
      if (this.elements.registerError) {
        this.elements.registerError.textContent = '用户名长度应为3-20个字符';
        this.elements.registerError.classList.remove('hidden');
      }
      return;
    }

    if (password.length < 6) {
      if (this.elements.registerError) {
        this.elements.registerError.textContent = '密码长度至少为6位';
        this.elements.registerError.classList.remove('hidden');
      }
      return;
    }

    if (password !== passwordConfirm) {
      if (this.elements.registerError) {
        this.elements.registerError.textContent = '两次输入的密码不一致';
        this.elements.registerError.classList.remove('hidden');
      }
      return;
    }

    try {
      const response = await this.apiPost<{ user: PublicUser; message: string }>('/user/register', {
        username,
        password
      });

      if (response.success) {
        if (this.elements.registerUsername) this.elements.registerUsername.value = '';
        if (this.elements.registerPassword) this.elements.registerPassword.value = '';
        if (this.elements.registerPasswordConfirm) this.elements.registerPasswordConfirm.value = '';

        this.hideRegisterForm();
        this.showMessage('注册成功！请使用新账号登录', 'success');
        this.showLoginForm();
      } else {
        if (this.elements.registerError) {
          this.elements.registerError.textContent = response.error || '注册失败';
          this.elements.registerError.classList.remove('hidden');
        }
      }
    } catch (error) {
      const err = error as ApiError;
      if (this.elements.registerError) {
        this.elements.registerError.textContent = err.message || '网络错误，请稍后重试';
        this.elements.registerError.classList.remove('hidden');
      }
    }
  }

  private async logout(): Promise<void> {
    try {
      if (this.state.authToken) {
        await this.apiPost('/user/logout', {});
      }
    } catch (error) {
      console.error('Logout error:', error);
    }

    this.state.currentUser = null;
    this.state.authToken = null;
    this.state.isLoggedIn = false;
    this.state.isAdmin = false;

    localStorage.removeItem(this.TOKEN_STORAGE_KEY);
    localStorage.removeItem(this.USER_STORAGE_KEY);

    this.updateUserUI();
    this.showMessage('已退出登录', 'info');
  }

  private async openAdminPanel(): Promise<void> {
    if (!this.state.isAdmin) return;
    
    if (this.elements.adminPanel) this.elements.adminPanel.classList.remove('hidden');
    await this.loadAllUsers();
  }

  private closeAdminPanel(): void {
    if (this.elements.adminPanel) this.elements.adminPanel.classList.add('hidden');
  }

  private async loadAllUsers(): Promise<void> {
    if (!this.elements.usersList) return;

    this.elements.usersList.innerHTML = '<div class="loading">加载中...</div>';

    try {
      const response = await this.apiGet<PublicUser[]>('/admin/users');
      
      if (response.success && response.data) {
        this.state.allUsers = response.data;
        this.renderUsersList();
      } else {
        this.elements.usersList.innerHTML = '<div class="empty-playlist">加载失败</div>';
      }
    } catch (error) {
      console.error('Load users error:', error);
      this.elements.usersList.innerHTML = '<div class="empty-playlist">加载失败</div>';
    }
  }

  private renderUsersList(): void {
    if (!this.elements.usersList) return;

    if (this.state.allUsers.length === 0) {
      this.elements.usersList.innerHTML = '<div class="empty-playlist">暂无用户</div>';
      return;
    }

    const currentUserId = this.state.currentUser?.id;

    this.elements.usersList.innerHTML = this.state.allUsers.map((user: PublicUser) => {
      const isSelf = user.id === currentUserId;
      const badgeClass = user.isAdmin 
        ? 'badge-admin' 
        : user.isBanned 
          ? 'badge-banned' 
          : 'badge-user';
      const badgeText = user.isAdmin 
        ? '管理员' 
        : user.isBanned 
          ? '已禁用' 
          : '普通用户';
      const actionBtnClass = user.isBanned ? 'btn-unban' : 'btn-ban';
      const actionBtnText = user.isBanned ? '解禁' : '禁用';
      const actionDisabled = isSelf || user.isAdmin;

      return `
        <div class="user-card" data-user-id="${user.id}">
          <div class="user-card-info">
            <div class="user-card-name">
              ${this.escapeHtml(user.username)}
              ${isSelf ? '<span style="color:#667eea">(你)</span>' : ''}
            </div>
            <div class="user-card-details">
              <span class="user-card-badge ${badgeClass}">${badgeText}</span>
              注册时间: ${new Date(user.createdAt).toLocaleString()}
              ${user.lastLoginAt ? ` | 最后登录: ${new Date(user.lastLoginAt).toLocaleString()}` : ''}
            </div>
          </div>
          <div class="user-card-actions">
            <button class="small-btn ${actionBtnClass}" 
                    onclick="app.toggleUserBan(${user.id}, ${!user.isBanned})"
                    ${actionDisabled ? 'disabled' : ''}>
              ${actionBtnText}
            </button>
          </div>
        </div>
      `;
    }).join('');
  }

  async toggleUserBan(userId: number, isBanned: boolean): Promise<void> {
    try {
      const response = await this.apiPost<PublicUser>('/admin/user/status', {
        userId,
        isBanned
      });

      if (response.success) {
        this.showMessage(isBanned ? '用户已禁用' : '用户已解禁', 'success');
        await this.loadAllUsers();
      } else {
        this.showMessage(response.error || '操作失败', 'error');
      }
    } catch (error) {
      console.error('Toggle ban error:', error);
      this.showMessage('网络错误，请稍后重试', 'error');
    }
  }

  private handleUserBanMessage(data: UserBanMessageData): void {
    if (!this.state.currentUser) return;

    if (data.userId === this.state.currentUser.id && data.isBanned) {
      this.showMessage('您的账户已被管理员禁用', 'error');
      
      setTimeout(() => {
        this.state.currentUser = null;
        this.state.authToken = null;
        this.state.isLoggedIn = false;
        this.state.isAdmin = false;
        localStorage.removeItem(this.TOKEN_STORAGE_KEY);
        localStorage.removeItem(this.USER_STORAGE_KEY);
        this.updateUserUI();
        this.showBannedNotice();
      }, 1500);
    }
  }

  private showBannedNotice(): void {
    const existingBanner = document.querySelector('.banned-banner');
    if (existingBanner) existingBanner.remove();

    const banner = document.createElement('div');
    banner.className = 'banned-banner';
    banner.innerHTML = `
      <div class="banned-content">
        <h2>🔒 账户已被禁用</h2>
        <p>您的账户已被管理员禁用，请联系管理员处理。</p>
        <button class="btn-primary" onclick="this.parentElement.parentElement.remove()">确定</button>
      </div>
    `;
    document.body.appendChild(banner);
  }

  async connect(): Promise<void> {
    if (this.wsConnecting) return;
    this.wsConnecting = true;

    try {
      this.updateConnectionStatus('connecting');
      
      if (this.ws) {
        this.ws.close();
      }

      this.ws = new WebSocket(this.config.wsUrl);

      this.ws.onopen = () => {
        this.wsConnecting = false;
        this.onConnected();
      };

      this.ws.onclose = () => {
        this.wsConnecting = false;
        this.onDisconnected();
      };

      this.ws.onerror = (error) => {
        console.error('WebSocket error:', error);
        this.wsConnecting = false;
        this.onDisconnected();
      };

      this.ws.onmessage = (event) => {
        this.handleMessage(event.data);
      };
    } catch (error) {
      console.error('Failed to connect:', error);
      this.wsConnecting = false;
      this.onDisconnected();
    }
  }

  private onConnected(): void {
    this.state.isConnected = true;
    this.hasEverConnected = true;
    this.isFirstConnection = false;
    this.updateConnectionStatus('connected');
    this.updateButtonsBasedOnLogin();
    this.startHeartbeat();
    this.startConnectionMonitor();
    this.loadInitialData();
  }

  private onDisconnected(): void {
    this.state.isConnected = false;
    this.updateConnectionStatus('disconnected');
    this.disableUI();
    this.stopHeartbeat();
    this.stopConnectionMonitor();
    this.scheduleReconnect();
  }

  private updateConnectionStatus(status: 'connecting' | 'connected' | 'disconnected'): void {
    const { statusIndicator, statusText, disconnectedBanner, statusMessage } = this.elements;
    
    if (statusIndicator) {
      statusIndicator.className = 'status-indicator';
    }

    switch (status) {
      case 'connecting':
        if (statusText) {
          statusText.textContent = '连接中...';
        }
        if (disconnectedBanner) {
          if (this.isFirstConnection) {
            this.showBanner(disconnectedBanner, 'connecting');
            if (statusMessage) {
              statusMessage.textContent = '正在连接服务器，请稍候...';
            }
          } else {
            if (!disconnectedBanner.classList.contains('show')) {
              this.showBanner(disconnectedBanner, 'disconnected');
            }
            if (statusMessage) {
              statusMessage.textContent = '与服务器连接已断开，正在尝试重连...';
            }
          }
        }
        break;
      
      case 'connected':
        if (statusIndicator) {
          statusIndicator.classList.add('connected');
        }
        if (statusText) {
          statusText.textContent = '已连接';
        }
        if (disconnectedBanner) {
          this.hideBanner(disconnectedBanner);
        }
        break;
      
      case 'disconnected':
        if (statusText) {
          statusText.textContent = '连接中...';
        }
        if (disconnectedBanner) {
          const currentType = disconnectedBanner.classList.contains('connecting') ? 'connecting' : 'disconnected';
          const targetType = this.isFirstConnection ? 'connecting' : 'disconnected';
          
          if (!disconnectedBanner.classList.contains('show') || currentType !== targetType) {
            if (disconnectedBanner.classList.contains('show')) {
              this.hideBanner(disconnectedBanner);
              setTimeout(() => {
                this.showBanner(disconnectedBanner, targetType);
              }, 350);
            } else {
              this.showBanner(disconnectedBanner, targetType);
            }
          }
          
          if (statusMessage) {
            if (this.isFirstConnection) {
              statusMessage.textContent = '正在连接服务器，请稍候...';
            } else {
              statusMessage.textContent = '与服务器连接已断开，正在尝试重连...';
            }
          }
        }
        break;
    }
  }

  private showBanner(element: HTMLElement, type: 'connecting' | 'disconnected'): void {
    element.classList.add(type);
    element.classList.remove('hidden');
    void element.offsetWidth;
    element.classList.add('show');
  }

  private hideBanner(element: HTMLElement): void {
    element.classList.remove('show');
    setTimeout(() => {
      element.classList.add('hidden');
    }, 300);
  }

  private startHeartbeat(): void {
    this.stopHeartbeat();
    
    const sendHeartbeat = () => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({
          type: 'heartbeat',
          data: { timestamp: Date.now() }
        }));
      }
    };
    
    sendHeartbeat();
    this.heartbeatTimer = setInterval(sendHeartbeat, this.config.heartbeatInterval);
  }

  private stopHeartbeat(): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  private startConnectionMonitor(): void {
    this.stopConnectionMonitor();
    this.lastMessageTime = Date.now();
    
    const timeout = this.config.heartbeatInterval * 1.5;
    this.connectionMonitorTimer = setInterval(() => {
      const now = Date.now();
      if (now - this.lastMessageTime > timeout) {
        console.log('Connection monitor timeout, disconnecting...');
        if (this.ws) {
          this.ws.close();
        }
        this.onDisconnected();
      }
    }, this.config.heartbeatInterval);
  }

  private stopConnectionMonitor(): void {
    if (this.connectionMonitorTimer) {
      clearInterval(this.connectionMonitorTimer);
      this.connectionMonitorTimer = null;
    }
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
    }
    
    this.reconnectTimer = setTimeout(() => {
      console.log('Attempting to reconnect...');
      this.connect();
    }, this.config.reconnectInterval);
  }

  private handleMessage(data: string): void {
    this.lastMessageTime = Date.now();
    
    try {
      const message = JSON.parse(data) as WebSocketMessage;
      console.log('Received message:', message.type);
      
      switch (message.type) {
        case 'init':
          this.handleInit(message.data as InitMessageData);
          break;
        case 'heartbeat_ack':
          break;
        case 'status':
          this.handleStatusUpdate(message.data as { 
            player?: PlayerStatus; 
            playlist?: Track[]; 
            playlistCurrentIndex?: number;
            availableTracks?: Track[];
          });
          break;
        case 'play':
          this.handlePlay(message.data as PlayMessageData);
          break;
        case 'pause':
          this.handlePause(message.data as PauseMessageData);
          break;
        case 'resume':
          this.handleResume(message.data as PauseMessageData);
          break;
        case 'stop':
          this.handleStop();
          break;
        case 'progress':
          this.handleProgress(message.data as ProgressMessageData);
          break;
        case 'trackEnd':
          this.handleTrackEnd();
          break;
        case 'playlist_update':
          this.handlePlaylistUpdate(message.data as PlaylistUpdateMessageData);
          break;
        case 'user_ban':
          this.handleUserBanMessage(message.data as UserBanMessageData);
          break;
        case 'error':
          console.error('Server error:', message.data);
          break;
      }
    } catch (error) {
      console.error('Error parsing message:', error);
    }
  }

  private handleInit(data: InitMessageData): void {
    this.state.availableTracks = data.availableTracks || [];
    this.state.playlist = data.playlist || [];
    if (data.playlistCurrentIndex !== undefined) {
      this.state.playlistCurrentIndex = data.playlistCurrentIndex;
    }
    
    if (data.player) {
      this.state.isPlaying = data.player.isPlaying;
      this.state.isPaused = data.player.isPaused;
      this.state.currentTrack = data.player.currentTrack;
      this.state.currentTime = data.player.currentTime;
      this.state.duration = data.player.duration;
    }

    this.renderTracks();
    this.renderPlaylist();
    this.updatePlayerUI();
  }

  private handleStatusUpdate(data: { 
    player?: PlayerStatus; 
    playlist?: Track[]; 
    playlistCurrentIndex?: number;
    availableTracks?: Track[];
  }): void {
    if (data.player) {
      this.state.isPlaying = data.player.isPlaying;
      this.state.isPaused = data.player.isPaused;
      this.state.currentTrack = data.player.currentTrack;
      this.state.currentTime = data.player.currentTime;
      this.state.duration = data.player.duration;
    }
    
    if (data.playlist) {
      this.state.playlist = data.playlist;
    }
    
    if (data.playlistCurrentIndex !== undefined) {
      this.state.playlistCurrentIndex = data.playlistCurrentIndex;
    }
    
    if (data.availableTracks) {
      this.state.availableTracks = data.availableTracks;
    }

    this.updatePlayerUI();
    this.renderTracks();
    this.renderPlaylist();
  }

  private handlePlay(data: PlayMessageData): void {
    this.state.isPlaying = true;
    this.state.isPaused = false;
    this.state.currentTrack = data.track;
    this.state.currentTime = data.currentTime;
    this.state.duration = data.duration;
    this.updatePlayerUI();
    this.renderPlaylist();
  }

  private handlePause(data: PauseMessageData): void {
    this.state.isPlaying = false;
    this.state.isPaused = true;
    this.state.currentTime = data.currentTime;
    this.updatePlayerUI();
    this.renderPlaylist();
  }

  private handleResume(data: PauseMessageData): void {
    this.state.isPlaying = true;
    this.state.isPaused = false;
    this.state.currentTime = data.currentTime;
    this.updatePlayerUI();
    this.renderPlaylist();
  }

  private handleStop(): void {
    this.state.isPlaying = false;
    this.state.isPaused = false;
    this.state.currentTrack = null;
    this.state.currentTime = 0;
    this.state.duration = 0;
    this.updatePlayerUI();
    this.renderPlaylist();
  }

  private handleProgress(data: ProgressMessageData): void {
    this.state.currentTime = data.currentTime;
    this.state.duration = data.duration;
    this.updateProgressUI();
  }

  private handleTrackEnd(): void {
    this.state.isPlaying = false;
    this.updatePlayerUI();
    
    if (this.state.isConnected && this.state.playlist.length > 0 && this.state.isLoggedIn) {
      const nextPlaylistId = this.getNextPlaylistId();
      if (nextPlaylistId !== null) {
        this.apiPost('/player/play', { playlistId: nextPlaylistId })
          .catch(error => console.error('Failed to auto-play next track:', error));
      }
    }
  }

  private handlePlaylistUpdate(data: PlaylistUpdateMessageData): void {
    this.state.playlist = data.playlist || [];
    if (data.currentIndex !== undefined) {
      this.state.playlistCurrentIndex = data.currentIndex;
    }
    this.renderPlaylist();
  }

  private async loadInitialData(): Promise<void> {
    try {
      const [tracksResponse, playlistResponse, statusResponse] = await Promise.all([
        this.apiGet('/tracks'),
        this.apiGet('/playlist'),
        this.apiGet('/status')
      ]) as [
        ApiResponse<Track[]>,
        ApiResponse<PlaylistResponse>,
        ApiResponse<{ player?: PlayerStatus; playlistCurrentIndex?: number }>
      ];

      if (tracksResponse.success && tracksResponse.data) {
        this.state.availableTracks = tracksResponse.data;
        this.renderTracks();
      }

      if (playlistResponse.success && playlistResponse.data) {
        this.state.playlist = playlistResponse.data.tracks || playlistResponse.data as unknown as Track[];
        if (playlistResponse.data.currentIndex !== undefined) {
          this.state.playlistCurrentIndex = playlistResponse.data.currentIndex;
        }
        this.renderPlaylist();
      }

      if (statusResponse.success && statusResponse.data) {
        if (statusResponse.data.player) {
          this.state.isPlaying = statusResponse.data.player.isPlaying;
          this.state.currentTrack = statusResponse.data.player.currentTrack;
          this.state.currentTime = statusResponse.data.player.currentTime;
          this.state.duration = statusResponse.data.player.duration;
        }
        if (statusResponse.data.playlistCurrentIndex !== undefined) {
          this.state.playlistCurrentIndex = statusResponse.data.playlistCurrentIndex;
        }
        this.updatePlayerUI();
      }
    } catch (error) {
      console.error('Failed to load initial data:', error);
    }
  }

  private async apiGet<T>(endpoint: string): Promise<ApiResponse<T>> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json'
    };

    if (this.state.authToken) {
      headers['Authorization'] = `Bearer ${this.state.authToken}`;
    }

    const response = await fetch(`${this.config.apiBaseUrl}${endpoint}`, {
      method: 'GET',
      headers
    });

    const data = await response.json() as ApiResponse<T>;

    if (!response.ok && !data.success) {
      if (data.code === 'SESSION_EXPIRED' || data.code === 'UNAUTHORIZED') {
        if (this.state.isLoggedIn) {
          this.state.currentUser = null;
          this.state.authToken = null;
          this.state.isLoggedIn = false;
          this.state.isAdmin = false;
          localStorage.removeItem(this.TOKEN_STORAGE_KEY);
          localStorage.removeItem(this.USER_STORAGE_KEY);
          this.updateUserUI();
          this.showMessage('登录已过期，请重新登录', 'error');
        }
      }
      const error = new Error(data.error || 'Request failed') as ApiError;
      error.code = data.code;
      throw error;
    }

    return data;
  }

  private async apiPost<T>(endpoint: string, data: unknown = {}): Promise<ApiResponse<T>> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json'
    };

    if (this.state.authToken) {
      headers['Authorization'] = `Bearer ${this.state.authToken}`;
    }

    const response = await fetch(`${this.config.apiBaseUrl}${endpoint}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(data)
    });

    const result = await response.json() as ApiResponse<T>;

    if (!response.ok && !result.success) {
      if (result.code === 'SESSION_EXPIRED' || result.code === 'UNAUTHORIZED') {
        if (this.state.isLoggedIn && endpoint !== '/user/login' && endpoint !== '/user/register') {
          this.state.currentUser = null;
          this.state.authToken = null;
          this.state.isLoggedIn = false;
          this.state.isAdmin = false;
          localStorage.removeItem(this.TOKEN_STORAGE_KEY);
          localStorage.removeItem(this.USER_STORAGE_KEY);
          this.updateUserUI();
          this.showMessage('登录已过期，请重新登录', 'error');
        }
      }
      if (result.code === 'USER_BANNED') {
        this.state.currentUser = null;
        this.state.authToken = null;
        this.state.isLoggedIn = false;
        this.state.isAdmin = false;
        localStorage.removeItem(this.TOKEN_STORAGE_KEY);
        localStorage.removeItem(this.USER_STORAGE_KEY);
        this.updateUserUI();
        this.showBannedNotice();
      }
      const error = new Error(result.error || 'Request failed') as ApiError;
      error.code = result.code;
      throw error;
    }

    return result;
  }

  getPlaylistTrackIndex(playlistId: number): number {
    return this.state.playlist.findIndex((t: Track) => t.playlistId === playlistId);
  }

  getPlaylistTrackById(playlistId: number): Track | undefined {
    return this.state.playlist.find((t: Track) => t.playlistId === playlistId);
  }

  getCurrentPlaylistId(): number | null {
    if (!this.state.currentTrack) return null;
    
    const trackInPlaylist = this.state.playlist.find(
      (t: Track) => t.id === this.state.currentTrack!.id
    );
    return trackInPlaylist ? trackInPlaylist.playlistId ?? null : null;
  }

  getNextPlaylistId(): number | null {
    if (this.state.playlist.length === 0) return null;

    let nextIndex: number;
    if (this.state.playlistCurrentIndex === -1) {
      nextIndex = 0;
    } else if (this.state.playlistCurrentIndex < this.state.playlist.length - 1) {
      nextIndex = this.state.playlistCurrentIndex + 1;
    } else {
      nextIndex = 0;
    }

    return this.state.playlist[nextIndex]?.playlistId ?? null;
  }

  getPrevPlaylistId(): number | null {
    if (this.state.playlist.length === 0) return null;

    let prevIndex: number;
    if (this.state.playlistCurrentIndex === -1) {
      prevIndex = this.state.playlist.length - 1;
    } else if (this.state.playlistCurrentIndex > 0) {
      prevIndex = this.state.playlistCurrentIndex - 1;
    } else {
      prevIndex = this.state.playlist.length - 1;
    }

    return this.state.playlist[prevIndex]?.playlistId ?? null;
  }

  async togglePlayPause(): Promise<void> {
    if (!this.state.isConnected || !this.state.isLoggedIn) {
      if (!this.state.isLoggedIn) {
        this.showMessage('请先登录后再操作', 'error');
      }
      return;
    }

    try {
      if (this.state.isPlaying) {
        await this.apiPost('/player/pause');
      } else {
        if (this.state.isPaused) {
          await this.apiPost('/player/resume');
        } else {
          let playlistId: number | null = null;
          
          if (this.state.playlist.length === 0) {
            console.error('No tracks in playlist to play');
            return;
          }

          const currentPlaylistId = this.getCurrentPlaylistId();
          if (currentPlaylistId !== null) {
            playlistId = currentPlaylistId;
          } else {
            playlistId = this.state.playlist[0].playlistId ?? null;
          }

          if (playlistId !== null) {
            await this.apiPost('/player/play', { playlistId });
          }
        }
      }
    } catch (error) {
      console.error('Failed to toggle play/pause:', error);
      const err = error as ApiError;
      if (err.code !== 'UNAUTHORIZED' && err.code !== 'SESSION_EXPIRED') {
        this.showMessage(err.message || '操作失败', 'error');
      }
    }
  }

  async playNext(): Promise<void> {
    if (!this.state.isConnected || !this.state.isLoggedIn) {
      if (!this.state.isLoggedIn) {
        this.showMessage('请先登录后再操作', 'error');
      }
      return;
    }
    if (this.state.playlist.length === 0) return;

    try {
      const nextPlaylistId = this.getNextPlaylistId();
      if (nextPlaylistId !== null) {
        await this.apiPost('/player/play', { playlistId: nextPlaylistId });
      }
    } catch (error) {
      console.error('Failed to play next:', error);
    }
  }

  async playPrev(): Promise<void> {
    if (!this.state.isConnected || !this.state.isLoggedIn) {
      if (!this.state.isLoggedIn) {
        this.showMessage('请先登录后再操作', 'error');
      }
      return;
    }
    if (this.state.playlist.length === 0) return;

    try {
      const prevPlaylistId = this.getPrevPlaylistId();
      if (prevPlaylistId !== null) {
        await this.apiPost('/player/play', { playlistId: prevPlaylistId });
      }
    } catch (error) {
      console.error('Failed to play previous:', error);
    }
  }

  async playPlaylistTrack(playlistId: number): Promise<void> {
    if (!this.state.isConnected) return;

    if (!this.state.isLoggedIn) {
      this.showMessage('请先登录后再播放', 'error');
      return;
    }

    try {
      await this.apiPost('/player/play', { playlistId });
    } catch (error) {
      console.error('Failed to play playlist track:', error);
    }
  }

  async stop(): Promise<void> {
    if (!this.state.isConnected || !this.state.isLoggedIn) {
      if (!this.state.isLoggedIn) {
        this.showMessage('请先登录后再操作', 'error');
      }
      return;
    }

    try {
      await this.apiPost('/player/stop');
    } catch (error) {
      console.error('Failed to stop:', error);
    }
  }

  async addToPlaylist(trackId: number): Promise<void> {
    if (!this.state.isConnected) return;

    if (!this.state.isLoggedIn) {
      this.showMessage('请先登录后再点歌', 'error');
      this.showLoginForm();
      return;
    }

    try {
      const response = await this.apiPost<{ playlist?: Track[] }>('/playlist/add', { trackId });
      if (response.success && response.data?.playlist) {
        this.state.playlist = response.data.playlist;
        this.renderPlaylist();
        this.showMessage('点歌成功！', 'success');
      } else {
        console.error('Failed to add to playlist:', response.error);
        this.showMessage(response.error || '点歌失败', 'error');
      }
    } catch (error) {
      console.error('Failed to add to playlist:', error);
      const err = error as ApiError;
      if (err.code !== 'UNAUTHORIZED' && err.code !== 'SESSION_EXPIRED') {
        this.showMessage(err.message || '点歌失败', 'error');
      }
    }
  }

  async removeFromPlaylist(playlistId: number): Promise<void> {
    if (!this.state.isConnected) return;

    if (!this.state.isLoggedIn) {
      this.showMessage('请先登录后再操作', 'error');
      return;
    }

    try {
      const response = await this.apiPost<{ playlist?: Track[] }>('/playlist/remove', { playlistId });
      if (response.success && response.data?.playlist) {
        this.state.playlist = response.data.playlist;
        this.renderPlaylist();
        this.showMessage('已从播放列表移除', 'info');
      } else {
        console.error('Failed to remove from playlist:', response.error);
      }
    } catch (error) {
      console.error('Failed to remove from playlist:', error);
    }
  }

  async clearPlaylist(): Promise<void> {
    if (!this.state.isConnected) return;

    if (!this.state.isLoggedIn) {
      this.showMessage('请先登录后再操作', 'error');
      return;
    }

    try {
      await this.apiPost('/playlist/clear');
      this.state.playlist = [];
      this.renderPlaylist();
      this.showMessage('播放列表已清空', 'info');
    } catch (error) {
      console.error('Failed to clear playlist:', error);
    }
  }

  private renderTracks(): void {
    const { tracksList } = this.elements;
    const tracks = this.state.availableTracks;

    if (!tracksList) return;

    if (!tracks || tracks.length === 0) {
      tracksList.innerHTML = '<div class="empty-playlist">暂无可用曲目，请将音乐文件放入后端 music 文件夹</div>';
      return;
    }

    const playlistIds = new Set<number>(this.state.playlist.map((t: Track) => t.id));

    tracksList.innerHTML = tracks.map((track: Track) => {
      const isInPlaylist = playlistIds.has(track.id);
      const isDisabled = isInPlaylist || !this.state.isLoggedIn;
      return `
        <div class="track-item" data-track-id="${track.id}">
            <div class="track-details">
                <div class="track-title">${this.escapeHtml(track.title)}</div>
                <div class="track-filename">${this.escapeHtml(track.filename)}</div>
            </div>
            <div class="track-actions">
                <button class="action-btn add-btn" 
                        onclick="app.addToPlaylist(${track.id})"
                        ${isDisabled ? 'disabled' : ''}>
                    ${isInPlaylist ? '已添加' : '点歌'}
                </button>
            </div>
        </div>
      `;
    }).join('');
  }

  private renderPlaylist(): void {
    const { playlist } = this.elements;
    const tracks = this.state.playlist;

    if (!playlist) return;

    if (!tracks || tracks.length === 0) {
      playlist.innerHTML = '<div class="empty-playlist">播放列表为空</div>';
      return;
    }

    const currentTrackId = this.state.currentTrack?.id;

    playlist.innerHTML = tracks.map((track: Track, index: number) => {
      const isCurrent = track.id === currentTrackId && this.state.isPlaying;
      const requestedByHtml = track.requestedBy 
        ? `<div class="requested-by">${this.escapeHtml(track.requestedBy.username)}</div>`
        : '';
      
      return `
        <div class="track-item ${isCurrent ? 'current' : ''}" data-playlist-id="${track.playlistId}">
            <div class="track-details" onclick="app.playPlaylistTrack(${track.playlistId})">
                <div class="track-title">
                    ${isCurrent ? '🎵 ' : ''}${this.escapeHtml(track.title)}
                </div>
                <div class="track-filename">${this.escapeHtml(track.filename)}</div>
                ${requestedByHtml}
            </div>
            <div class="track-actions">
                <button class="action-btn remove-btn" 
                        onclick="app.removeFromPlaylist(${track.playlistId})"
                        ${!this.state.isLoggedIn ? 'disabled' : ''}>
                    移除
                </button>
            </div>
        </div>
      `;
    }).join('');
  }

  private updatePlayerUI(): void {
    const { 
      currentTrackTitle, 
      currentTrackFilename, 
      playIcon,
      pauseIcon
    } = this.elements;

    if (this.state.currentTrack) {
      if (currentTrackTitle) {
        currentTrackTitle.textContent = this.state.currentTrack.title;
      }
      if (currentTrackFilename) {
        currentTrackFilename.textContent = this.state.currentTrack.filename;
      }
    } else {
      if (currentTrackTitle) {
        currentTrackTitle.textContent = '当前无播放';
      }
      if (currentTrackFilename) {
        currentTrackFilename.textContent = '-';
      }
    }

    if (this.state.isPlaying) {
      if (playIcon) playIcon.classList.add('hidden');
      if (pauseIcon) pauseIcon.classList.remove('hidden');
    } else {
      if (playIcon) playIcon.classList.remove('hidden');
      if (pauseIcon) pauseIcon.classList.add('hidden');
    }

    this.updateProgressUI();
  }

  private updateProgressUI(): void {
    const { currentTime, duration, progressFill } = this.elements;

    if (currentTime) {
      currentTime.textContent = this.formatTime(this.state.currentTime);
    }
    if (duration) {
      duration.textContent = this.formatTime(this.state.duration);
    }

    if (progressFill) {
      const progress = this.state.duration > 0 
        ? (this.state.currentTime / this.state.duration) * 100 
        : 0;
      progressFill.style.width = `${progress}%`;
    }
  }

  private enableUI(): void {
    this.state.isUIEnabled = true;
    this.updateButtonsBasedOnLogin();
  }

  private disableUI(): void {
    this.state.isUIEnabled = false;
    this.setButtonsEnabled(false);
  }

  private setButtonsEnabled(enabled: boolean): void {
    const buttons: (HTMLButtonElement | null)[] = [
      this.elements.btnPrev,
      this.elements.btnPlayPause,
      this.elements.btnNext,
      this.elements.btnStop,
      this.elements.btnClearPlaylist
    ];

    buttons.forEach((btn: HTMLButtonElement | null) => {
      if (btn) {
        btn.disabled = !enabled;
      }
    });
  }

  private formatTime(seconds: number): string {
    if (!seconds || isNaN(seconds)) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  }

  private escapeHtml(text: string): string {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }
}

declare global {
  interface Window {
    app: MusicPlayerApp;
  }
}

window.app = new MusicPlayerApp();
