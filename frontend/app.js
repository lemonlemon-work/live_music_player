class MusicPlayerApp {
    constructor() {
        this.config = {
            apiBaseUrl: 'http://localhost:3000/api',
            wsUrl: 'ws://localhost:3000',
            reconnectInterval: 5000,
            heartbeatInterval: 25000
        };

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
            isUIEnabled: true
        };

        this.ws = null;
        this.heartbeatTimer = null;
        this.reconnectTimer = null;
        this.wsConnecting = false;

        this.initElements();
        this.initEventListeners();
        this.connect();
    }

    initElements() {
        this.elements = {
            connectionStatus: document.getElementById('connection-status'),
            statusIndicator: document.querySelector('.status-indicator'),
            statusText: document.querySelector('.status-text'),
            disconnectedBanner: document.getElementById('disconnected-banner'),
            
            currentTrackTitle: document.getElementById('current-track-title'),
            currentTrackFilename: document.getElementById('current-track-filename'),
            currentTime: document.getElementById('current-time'),
            duration: document.getElementById('duration'),
            progressFill: document.getElementById('progress-fill'),
            
            btnPrev: document.getElementById('btn-prev'),
            btnPlayPause: document.getElementById('btn-play-pause'),
            btnNext: document.getElementById('btn-next'),
            btnStop: document.getElementById('btn-stop'),
            btnClearPlaylist: document.getElementById('btn-clear-playlist'),
            
            playIcon: document.getElementById('play-icon'),
            pauseIcon: document.getElementById('pause-icon'),
            
            tracksList: document.getElementById('tracks-list'),
            playlist: document.getElementById('playlist')
        };
    }

    initEventListeners() {
        this.elements.btnPlayPause.addEventListener('click', () => this.togglePlayPause());
        this.elements.btnNext.addEventListener('click', () => this.playNext());
        this.elements.btnPrev.addEventListener('click', () => this.playPrev());
        this.elements.btnStop.addEventListener('click', () => this.stop());
        this.elements.btnClearPlaylist.addEventListener('click', () => this.clearPlaylist());

        window.addEventListener('beforeunload', () => {
            if (this.ws) {
                this.ws.close();
            }
        });
    }

    async connect() {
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

    onConnected() {
        this.state.isConnected = true;
        this.updateConnectionStatus('connected');
        this.enableUI();
        this.startHeartbeat();
        this.loadInitialData();
    }

    onDisconnected() {
        this.state.isConnected = false;
        this.updateConnectionStatus('disconnected');
        this.disableUI();
        this.stopHeartbeat();
        this.scheduleReconnect();
    }

    updateConnectionStatus(status) {
        const { statusIndicator, statusText, disconnectedBanner } = this.elements;
        
        statusIndicator.className = 'status-indicator';

        switch (status) {
            case 'connecting':
                statusIndicator.classList.add('status-indicator');
                statusText.textContent = '连接中...';
                disconnectedBanner.classList.add('hidden');
                break;
            
            case 'connected':
                statusIndicator.classList.add('connected');
                statusText.textContent = '已连接';
                disconnectedBanner.classList.add('hidden');
                break;
            
            case 'disconnected':
                statusIndicator.classList.add('disconnected');
                statusText.textContent = '已断开';
                disconnectedBanner.classList.remove('hidden');
                break;
        }
    }

    startHeartbeat() {
        this.stopHeartbeat();
        this.heartbeatTimer = setInterval(() => {
            if (this.ws && this.ws.readyState === WebSocket.OPEN) {
                this.ws.send(JSON.stringify({
                    type: 'heartbeat',
                    data: { timestamp: Date.now() }
                }));
            }
        }, this.config.heartbeatInterval);
    }

    stopHeartbeat() {
        if (this.heartbeatTimer) {
            clearInterval(this.heartbeatTimer);
            this.heartbeatTimer = null;
        }
    }

    scheduleReconnect() {
        if (this.reconnectTimer) {
            clearTimeout(this.reconnectTimer);
        }
        
        this.reconnectTimer = setTimeout(() => {
            console.log('Attempting to reconnect...');
            this.connect();
        }, this.config.reconnectInterval);
    }

    handleMessage(data) {
        try {
            const message = JSON.parse(data);
            console.log('Received message:', message.type);
            
            switch (message.type) {
                case 'init':
                    this.handleInit(message.data);
                    break;
                case 'heartbeat_ack':
                    break;
                case 'status':
                    this.handleStatusUpdate(message.data);
                    break;
                case 'play':
                    this.handlePlay(message.data);
                    break;
                case 'pause':
                    this.handlePause(message.data);
                    break;
                case 'resume':
                    this.handleResume(message.data);
                    break;
                case 'stop':
                    this.handleStop();
                    break;
                case 'progress':
                    this.handleProgress(message.data);
                    break;
                case 'trackEnd':
                    this.handleTrackEnd();
                    break;
                case 'playlist_update':
                    this.handlePlaylistUpdate(message.data);
                    break;
                case 'error':
                    console.error('Server error:', message.data);
                    break;
            }
        } catch (error) {
            console.error('Error parsing message:', error);
        }
    }

    handleInit(data) {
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

    handleStatusUpdate(data) {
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

    handlePlay(data) {
        this.state.isPlaying = true;
        this.state.isPaused = false;
        this.state.currentTrack = data.track;
        this.state.currentTime = data.currentTime;
        this.state.duration = data.duration;
        this.updatePlayerUI();
        this.renderPlaylist();
    }

    handlePause(data) {
        this.state.isPlaying = false;
        this.state.isPaused = true;
        this.state.currentTime = data.currentTime;
        this.updatePlayerUI();
        this.renderPlaylist();
    }

    handleResume(data) {
        this.state.isPlaying = true;
        this.state.isPaused = false;
        this.state.currentTime = data.currentTime;
        this.updatePlayerUI();
        this.renderPlaylist();
    }

    handleStop() {
        this.state.isPlaying = false;
        this.state.isPaused = false;
        this.state.currentTrack = null;
        this.state.currentTime = 0;
        this.state.duration = 0;
        this.updatePlayerUI();
        this.renderPlaylist();
    }

    handleProgress(data) {
        this.state.currentTime = data.currentTime;
        this.state.duration = data.duration;
        this.updateProgressUI();
    }

    handleTrackEnd() {
        this.state.isPlaying = false;
        this.updatePlayerUI();
        
        if (this.state.isConnected && this.state.playlist.length > 0) {
            const nextPlaylistId = this.getNextPlaylistId();
            if (nextPlaylistId) {
                this.apiPost('/player/play', { playlistId: nextPlaylistId })
                    .catch(error => console.error('Failed to auto-play next track:', error));
            }
        }
    }

    handlePlaylistUpdate(data) {
        this.state.playlist = data.playlist || [];
        if (data.currentIndex !== undefined) {
            this.state.playlistCurrentIndex = data.currentIndex;
        }
        this.renderPlaylist();
    }

    async loadInitialData() {
        try {
            const [tracksResponse, playlistResponse, statusResponse] = await Promise.all([
                this.apiGet('/tracks'),
                this.apiGet('/playlist'),
                this.apiGet('/status')
            ]);

            if (tracksResponse.success) {
                this.state.availableTracks = tracksResponse.data;
                this.renderTracks();
            }

            if (playlistResponse.success) {
                this.state.playlist = playlistResponse.data.tracks || playlistResponse.data;
                if (playlistResponse.data.currentIndex !== undefined) {
                    this.state.playlistCurrentIndex = playlistResponse.data.currentIndex;
                }
                this.renderPlaylist();
            }

            if (statusResponse.success) {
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

    async apiGet(endpoint) {
        const response = await fetch(`${this.config.apiBaseUrl}${endpoint}`, {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json'
            }
        });
        return response.json();
    }

    async apiPost(endpoint, data = {}) {
        const response = await fetch(`${this.config.apiBaseUrl}${endpoint}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(data)
        });
        return response.json();
    }

    getPlaylistTrackIndex(playlistId) {
        return this.state.playlist.findIndex(t => t.playlistId === playlistId);
    }

    getPlaylistTrackById(playlistId) {
        return this.state.playlist.find(t => t.playlistId === playlistId);
    }

    getCurrentPlaylistId() {
        if (!this.state.currentTrack) return null;
        
        const trackInPlaylist = this.state.playlist.find(t => t.id === this.state.currentTrack.id);
        return trackInPlaylist ? trackInPlaylist.playlistId : null;
    }

    getNextPlaylistId() {
        if (this.state.playlist.length === 0) return null;

        let nextIndex;
        if (this.state.playlistCurrentIndex === -1) {
            nextIndex = 0;
        } else if (this.state.playlistCurrentIndex < this.state.playlist.length - 1) {
            nextIndex = this.state.playlistCurrentIndex + 1;
        } else {
            nextIndex = 0;
        }

        return this.state.playlist[nextIndex]?.playlistId;
    }

    getPrevPlaylistId() {
        if (this.state.playlist.length === 0) return null;

        let prevIndex;
        if (this.state.playlistCurrentIndex === -1) {
            prevIndex = this.state.playlist.length - 1;
        } else if (this.state.playlistCurrentIndex > 0) {
            prevIndex = this.state.playlistCurrentIndex - 1;
        } else {
            prevIndex = this.state.playlist.length - 1;
        }

        return this.state.playlist[prevIndex]?.playlistId;
    }

    async togglePlayPause() {
        if (!this.state.isConnected) return;

        try {
            if (this.state.isPlaying) {
                await this.apiPost('/player/pause');
            } else {
                if (this.state.isPaused) {
                    await this.apiPost('/player/resume');
                } else {
                    let playlistId = null;
                    
                    if (this.state.playlist.length === 0) {
                        console.error('No tracks in playlist to play');
                        return;
                    }

                    const currentPlaylistId = this.getCurrentPlaylistId();
                    if (currentPlaylistId) {
                        playlistId = currentPlaylistId;
                    } else {
                        playlistId = this.state.playlist[0].playlistId;
                    }

                    if (playlistId) {
                        await this.apiPost('/player/play', { playlistId });
                    }
                }
            }
        } catch (error) {
            console.error('Failed to toggle play/pause:', error);
        }
    }

    async playNext() {
        if (!this.state.isConnected) return;
        if (this.state.playlist.length === 0) return;

        try {
            const nextPlaylistId = this.getNextPlaylistId();
            if (nextPlaylistId) {
                await this.apiPost('/player/play', { playlistId: nextPlaylistId });
            }
        } catch (error) {
            console.error('Failed to play next:', error);
        }
    }

    async playPrev() {
        if (!this.state.isConnected) return;
        if (this.state.playlist.length === 0) return;

        try {
            const prevPlaylistId = this.getPrevPlaylistId();
            if (prevPlaylistId) {
                await this.apiPost('/player/play', { playlistId: prevPlaylistId });
            }
        } catch (error) {
            console.error('Failed to play previous:', error);
        }
    }

    async playPlaylistTrack(playlistId) {
        if (!this.state.isConnected) return;

        try {
            await this.apiPost('/player/play', { playlistId });
        } catch (error) {
            console.error('Failed to play playlist track:', error);
        }
    }

    async stop() {
        if (!this.state.isConnected) return;

        try {
            await this.apiPost('/player/stop');
        } catch (error) {
            console.error('Failed to stop:', error);
        }
    }

    async addToPlaylist(trackId) {
        if (!this.state.isConnected) return;

        try {
            const response = await this.apiPost('/playlist/add', { trackId });
            if (response.success) {
                this.state.playlist = response.playlist;
                this.renderPlaylist();
            } else {
                console.error('Failed to add to playlist:', response.error);
            }
        } catch (error) {
            console.error('Failed to add to playlist:', error);
        }
    }

    async removeFromPlaylist(playlistId) {
        if (!this.state.isConnected) return;

        try {
            const response = await this.apiPost('/playlist/remove', { playlistId });
            if (response.success) {
                this.state.playlist = response.playlist;
                this.renderPlaylist();
            } else {
                console.error('Failed to remove from playlist:', response.error);
            }
        } catch (error) {
            console.error('Failed to remove from playlist:', error);
        }
    }

    async clearPlaylist() {
        if (!this.state.isConnected) return;

        try {
            await this.apiPost('/playlist/clear');
            this.state.playlist = [];
            this.renderPlaylist();
        } catch (error) {
            console.error('Failed to clear playlist:', error);
        }
    }

    renderTracks() {
        const { tracksList } = this.elements;
        const tracks = this.state.availableTracks;

        if (!tracks || tracks.length === 0) {
            tracksList.innerHTML = '<div class="empty-playlist">暂无可用曲目，请将音乐文件放入后端 music 文件夹</div>';
            return;
        }

        const playlistIds = new Set(this.state.playlist.map(t => t.id));

        tracksList.innerHTML = tracks.map(track => {
            const isInPlaylist = playlistIds.has(track.id);
            return `
                <div class="track-item" data-track-id="${track.id}">
                    <div class="track-details">
                        <div class="track-title">${this.escapeHtml(track.title)}</div>
                        <div class="track-filename">${this.escapeHtml(track.filename)}</div>
                    </div>
                    <div class="track-actions">
                        <button class="action-btn add-btn" 
                                onclick="app.addToPlaylist(${track.id})"
                                ${isInPlaylist ? 'disabled' : ''}>
                            ${isInPlaylist ? '已添加' : '添加'}
                        </button>
                    </div>
                </div>
            `;
        }).join('');
    }

    renderPlaylist() {
        const { playlist } = this.elements;
        const tracks = this.state.playlist;

        if (!tracks || tracks.length === 0) {
            playlist.innerHTML = '<div class="empty-playlist">播放列表为空</div>';
            return;
        }

        const currentTrackId = this.state.currentTrack?.id;

        playlist.innerHTML = tracks.map((track, index) => {
            const isCurrent = track.id === currentTrackId && this.state.isPlaying;
            return `
                <div class="track-item ${isCurrent ? 'current' : ''}" data-playlist-id="${track.playlistId}">
                    <div class="track-details" onclick="app.playPlaylistTrack(${track.playlistId})">
                        <div class="track-title">
                            ${isCurrent ? '🎵 ' : ''}${this.escapeHtml(track.title)}
                        </div>
                        <div class="track-filename">${this.escapeHtml(track.filename)}</div>
                    </div>
                    <div class="track-actions">
                        <button class="action-btn remove-btn" 
                                onclick="app.removeFromPlaylist(${track.playlistId})">
                            移除
                        </button>
                    </div>
                </div>
            `;
        }).join('');
    }

    updatePlayerUI() {
        const { 
            currentTrackTitle, 
            currentTrackFilename, 
            playIcon,
            pauseIcon
        } = this.elements;

        if (this.state.currentTrack) {
            currentTrackTitle.textContent = this.state.currentTrack.title;
            currentTrackFilename.textContent = this.state.currentTrack.filename;
        } else {
            currentTrackTitle.textContent = '当前无播放';
            currentTrackFilename.textContent = '-';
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

    updateProgressUI() {
        const { currentTime, duration, progressFill } = this.elements;

        currentTime.textContent = this.formatTime(this.state.currentTime);
        duration.textContent = this.formatTime(this.state.duration);

        const progress = this.state.duration > 0 
            ? (this.state.currentTime / this.state.duration) * 100 
            : 0;
        progressFill.style.width = `${progress}%`;
    }

    enableUI() {
        this.state.isUIEnabled = true;
        this.setButtonsEnabled(true);
    }

    disableUI() {
        this.state.isUIEnabled = false;
        this.setButtonsEnabled(false);
    }

    setButtonsEnabled(enabled) {
        const buttons = [
            this.elements.btnPrev,
            this.elements.btnPlayPause,
            this.elements.btnNext,
            this.elements.btnStop,
            this.elements.btnClearPlaylist
        ];

        buttons.forEach(btn => {
            if (btn) {
                btn.disabled = !enabled;
            }
        });
    }

    formatTime(seconds) {
        if (!seconds || isNaN(seconds)) return '0:00';
        const mins = Math.floor(seconds / 60);
        const secs = Math.floor(seconds % 60);
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
}

const app = new MusicPlayerApp();
