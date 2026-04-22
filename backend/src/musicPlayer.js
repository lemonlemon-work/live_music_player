const EventEmitter = require('events');
const fs = require('fs');
const path = require('path');
const { spawn, execSync } = require('child_process');
const ffmpeg = require('fluent-ffmpeg');
const ffmpegStatic = require('ffmpeg-static');

ffmpeg.setFfmpegPath(ffmpegStatic);

class MusicPlayer extends EventEmitter {
  constructor(musicDir) {
    super();
    this.musicDir = musicDir;
    this.currentTrack = null;
    this.isPlaying = false;
    this.isPaused = false;
    this.currentTime = 0;
    this.duration = 0;
    this.progressInterval = null;
    this.audioProcess = null;
    this.ffplayPath = null;
    this.initFFplay();
  }

  initFFplay() {
    try {
      const platform = process.platform;
      let ffplayPath = null;
      
      try {
        if (platform === 'win32') {
          execSync('where ffplay', { stdio: 'ignore' });
          ffplayPath = 'ffplay';
        } else {
          execSync('which ffplay', { stdio: 'ignore' });
          ffplayPath = 'ffplay';
        }
        console.log('[MusicPlayer] Found ffplay in system PATH');
      } catch (e) {
        try {
          const ffmpegDir = path.dirname(ffmpegStatic);
          const ffplayCandidates = [
            path.join(ffmpegDir, 'ffplay.exe'),
            path.join(ffmpegDir, 'ffplay'),
            path.join(path.dirname(ffmpegDir), 'ffplay.exe'),
            path.join(path.dirname(ffmpegDir), 'ffplay')
          ];
          
          for (const candidate of ffplayCandidates) {
            if (fs.existsSync(candidate)) {
              ffplayPath = candidate;
              console.log(`[MusicPlayer] Found ffplay at: ${ffplayPath}`);
              break;
            }
          }
        } catch (e2) {
          console.log('[MusicPlayer] Could not find ffplay in ffmpeg-static directory');
        }
      }
      
      this.ffplayPath = ffplayPath;
      
      if (ffplayPath) {
        console.log('[MusicPlayer] FFplay is available - will use for audio playback');
      } else {
        console.warn('[MusicPlayer] ========================================');
        console.warn('[MusicPlayer] WARNING: ffplay not found!');
        console.warn('[MusicPlayer] ========================================');
        console.warn('[MusicPlayer] Please install full FFmpeg (including ffplay) for audio playback:');
        console.warn('[MusicPlayer] Windows: Download from https://www.gyan.dev/ffmpeg/builds/');
        console.warn('[MusicPlayer] Mac: brew install ffmpeg');
        console.warn('[MusicPlayer] Linux: sudo apt-get install ffmpeg');
        console.warn('[MusicPlayer] ========================================');
      }
    } catch (error) {
      console.error('[MusicPlayer] Error initializing ffplay:', error);
      this.ffplayPath = null;
    }
  }

  async getTrackDuration(trackPath) {
    return new Promise((resolve, reject) => {
      ffmpeg.ffprobe(trackPath, (err, metadata) => {
        if (err) {
          console.error('[MusicPlayer] ffprobe error:', err);
          resolve(180);
          return;
        }
        const duration = metadata.format.duration || 180;
        console.log(`[MusicPlayer] Track duration: ${duration}s`);
        resolve(duration);
      });
    });
  }

  async play(track) {
    if (!track) {
      console.log('[MusicPlayer] No track provided to play');
      return;
    }

    const trackPath = path.join(this.musicDir, track.filename);
    
    if (!fs.existsSync(trackPath)) {
      console.error(`[MusicPlayer] Track not found: ${trackPath}`);
      this.emit('error', 'Track not found');
      return;
    }

    if (!this.ffplayPath) {
      console.error('[MusicPlayer] Cannot play: ffplay is not available');
      this.emit('error', 'ffplay not found. Please install full FFmpeg package.');
      return;
    }

    try {
      console.log(`[MusicPlayer] ========================================`);
      console.log(`[MusicPlayer] Starting playback: ${track.filename}`);
      console.log(`[MusicPlayer] ========================================`);
      
      if (this.progressInterval) {
        clearInterval(this.progressInterval);
        this.progressInterval = null;
      }
      
      this.duration = await this.getTrackDuration(trackPath);
      
      this.currentTrack = track;
      this.currentTime = 0;
      this.isPlaying = true;
      this.isPaused = false;
      
      this.emit('play', track);
      this.emit('progress', { 
        currentTime: 0, 
        duration: this.duration, 
        track 
      });

      this.startProgressInterval();
      this.startAudioProcess(trackPath);
    } catch (error) {
      console.error('[MusicPlayer] Error playing track:', error);
      this.emit('error', error.message);
    }
  }

  startAudioProcess(trackPath) {
    if (this.audioProcess) {
      console.log('[MusicPlayer] Terminating existing audio process');
      try {
        this.audioProcess.kill();
      } catch (e) {
        console.error('[MusicPlayer] Error killing process:', e);
      }
      this.audioProcess = null;
    }

    console.log(`[MusicPlayer] Starting ffplay: ${this.ffplayPath}`);

    const args = [
      '-nodisp',
      '-autoexit',
      '-hide_banner',
      '-loglevel', 'error',
      trackPath
    ];

    console.log(`[MusicPlayer] Command: ${this.ffplayPath} ${args.join(' ')}`);

    try {
      this.audioProcess = spawn(this.ffplayPath, args, {
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe'],
        detached: false
      });

      this.audioProcess.stdout.on('data', (data) => {
        const output = data.toString().trim();
        if (output) {
          console.log(`[MusicPlayer] ffplay stdout: ${output}`);
        }
      });

      this.audioProcess.stderr.on('data', (data) => {
        const output = data.toString().trim();
        if (output && !output.includes('Last message repeated')) {
          console.log(`[MusicPlayer] ffplay stderr: ${output}`);
        }
      });

      this.audioProcess.on('error', (error) => {
        console.error('[MusicPlayer] ffplay process error:', error);
        this.emit('error', 'Audio playback error: ' + error.message);
      });

      this.audioProcess.on('exit', (code, signal) => {
        console.log(`[MusicPlayer] ffplay process exited with code: ${code}, signal: ${signal}`);
        console.log(`[MusicPlayer] isPlaying: ${this.isPlaying}, isPaused: ${this.isPaused}`);
        
        this.audioProcess = null;
        
        if (this.isPlaying && !this.isPaused) {
          const timeRemaining = this.duration - this.currentTime;
          console.log(`[MusicPlayer] Time remaining: ${timeRemaining}s`);
          
          if (timeRemaining < 5 || this.currentTime >= this.duration - 1) {
            console.log('[MusicPlayer] Track ended naturally (ffplay exit)');
            this.emit('trackEnd');
          } else {
            console.log('[MusicPlayer] Process exited but track not finished - may be stopped externally');
          }
        }
      });

      console.log('[MusicPlayer] ffplay process started successfully');
    } catch (error) {
      console.error('[MusicPlayer] Failed to start ffplay:', error);
      this.emit('error', 'Failed to start playback: ' + error.message);
    }
  }

  startProgressInterval() {
    if (this.progressInterval) {
      clearInterval(this.progressInterval);
    }

    console.log('[MusicPlayer] Starting progress interval');
    
    this.progressInterval = setInterval(() => {
      if (this.isPlaying && this.currentTrack && !this.isPaused) {
        this.currentTime += 1;
        
        if (this.currentTime % 5 === 0 || this.currentTime === 1) {
          const progressPercent = this.duration > 0 
            ? Math.round((this.currentTime / this.duration) * 100) 
            : 0;
          console.log(`[MusicPlayer] Progress: ${this.currentTime}/${this.duration}s (${progressPercent}%)`);
        }
        
        if (this.currentTime >= this.duration && this.duration > 0) {
          console.log('[MusicPlayer] ========================================');
          console.log('[MusicPlayer] Track duration reached - emitting trackEnd');
          console.log('[MusicPlayer] ========================================');
          this.stopInternal();
          this.emit('trackEnd');
        } else {
          this.emit('progress', {
            currentTime: this.currentTime,
            duration: this.duration,
            track: this.currentTrack
          });
        }
      }
    }, 1000);
  }

  pause() {
    console.log(`[MusicPlayer] pause() called. isPlaying: ${this.isPlaying}, isPaused: ${this.isPaused}`);
    
    if (this.isPlaying && !this.isPaused) {
      this.isPaused = true;
      
      if (this.progressInterval) {
        clearInterval(this.progressInterval);
        this.progressInterval = null;
      }
      
      if (this.audioProcess) {
        try {
          this.audioProcess.kill();
        } catch (e) {
          console.error('[MusicPlayer] Error killing process on pause:', e);
        }
        this.audioProcess = null;
      }
      
      console.log(`[MusicPlayer] Paused at ${this.currentTime}s`);
      console.log('[MusicPlayer] Note: ffplay does not support resume - will restart from beginning');
      this.emit('pause', {
        currentTime: this.currentTime,
        duration: this.duration,
        track: this.currentTrack
      });
    }
  }

  stopInternal() {
    this.isPlaying = false;
    this.isPaused = false;
    
    if (this.progressInterval) {
      clearInterval(this.progressInterval);
      this.progressInterval = null;
    }
    
    if (this.audioProcess) {
      try {
        this.audioProcess.kill();
      } catch (e) {
        console.error('[MusicPlayer] Error killing process on stop:', e);
      }
      this.audioProcess = null;
    }
  }

  stop() {
    console.log(`[MusicPlayer] stop() called`);
    
    this.stopInternal();
    this.currentTime = 0;
    
    console.log('[MusicPlayer] Stopped');
    this.emit('stop');
  }

  resume() {
    console.log(`[MusicPlayer] resume() called. isPlaying: ${this.isPlaying}, isPaused: ${this.isPaused}`);
    
    if (this.isPaused && this.currentTrack) {
      console.log('[MusicPlayer] Resuming - ffplay will restart from beginning');
      this.isPaused = false;
      this.currentTime = 0;
      
      this.startProgressInterval();
      this.startAudioProcess(path.join(this.musicDir, this.currentTrack.filename));
      
      console.log(`[MusicPlayer] Resumed (restarting from beginning)`);
      this.emit('resume', {
        currentTime: 0,
        duration: this.duration,
        track: this.currentTrack
      });
    }
  }

  getStatus() {
    return {
      isPlaying: this.isPlaying,
      isPaused: this.isPaused,
      currentTrack: this.currentTrack,
      currentTime: this.currentTime,
      duration: this.duration,
      ffplayAvailable: !!this.ffplayPath
    };
  }
}

module.exports = MusicPlayer;
