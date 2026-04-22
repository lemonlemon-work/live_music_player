const EventEmitter = require('events');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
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
    this.useExternalPlayer = false;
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
      this.useExternalPlayer = false;
      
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

    const platform = process.platform;
    let command, args;

    console.log(`[MusicPlayer] Starting audio process on platform: ${platform}`);

    const ext = path.extname(trackPath).toLowerCase();
    const isWav = ext === '.wav';

    if (platform === 'win32') {
      if (isWav) {
        console.log('[MusicPlayer] Using SoundPlayer for WAV file');
        command = 'powershell';
        args = [
          '-NoProfile',
          '-Command',
          `$player = New-Object Media.SoundPlayer '${trackPath}'; $player.PlaySync()`
        ];
        this.useExternalPlayer = false;
      } else {
        console.log('[MusicPlayer] Using default player for non-WAV file');
        console.log('[MusicPlayer] Note: External player mode - progress will be simulated');
        this.useExternalPlayer = true;
        command = 'cmd';
        args = [
          '/c',
          `start "" "${trackPath}"`
        ];
      }
    } else if (platform === 'darwin') {
      console.log('[MusicPlayer] Using afplay on macOS');
      command = 'afplay';
      args = [trackPath];
      this.useExternalPlayer = false;
    } else {
      console.log('[MusicPlayer] Using aplay on Linux');
      command = 'aplay';
      args = [trackPath];
      this.useExternalPlayer = false;
    }

    console.log(`[MusicPlayer] Command: ${command} ${args.join(' ')}`);

    try {
      this.audioProcess = spawn(command, args, {
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe'],
        detached: false
      });

      this.audioProcess.stdout.on('data', (data) => {
        console.log(`[MusicPlayer] stdout: ${data.toString().trim()}`);
      });

      this.audioProcess.stderr.on('data', (data) => {
        console.log(`[MusicPlayer] stderr: ${data.toString().trim()}`);
      });

      this.audioProcess.on('error', (error) => {
        console.error('[MusicPlayer] Audio process error:', error);
        this.emit('error', 'Audio playback error: ' + error.message);
      });

      this.audioProcess.on('exit', (code, signal) => {
        console.log(`[MusicPlayer] Audio process exited with code: ${code}, signal: ${signal}`);
        console.log(`[MusicPlayer] isPlaying: ${this.isPlaying}, isPaused: ${this.isPaused}, useExternalPlayer: ${this.useExternalPlayer}`);
        
        this.audioProcess = null;
        
        if (this.useExternalPlayer) {
          console.log('[MusicPlayer] External player mode - ignoring process exit');
          return;
        }
        
        if (this.isPlaying && !this.isPaused) {
          const timeRemaining = this.duration - this.currentTime;
          console.log(`[MusicPlayer] Time remaining: ${timeRemaining}s`);
          
          if (timeRemaining < 5 || this.currentTime >= this.duration - 1) {
            console.log('[MusicPlayer] Track ended naturally (process exit)');
            this.emit('trackEnd');
          } else {
            console.log('[MusicPlayer] Process exited but track not finished - may be paused or stopped');
          }
        }
      });

      console.log('[MusicPlayer] Audio process started successfully');
    } catch (error) {
      console.error('[MusicPlayer] Failed to start audio process:', error);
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
      
      if (this.audioProcess && !this.useExternalPlayer) {
        try {
          this.audioProcess.kill();
        } catch (e) {
          console.error('[MusicPlayer] Error killing process on pause:', e);
        }
        this.audioProcess = null;
      }
      
      console.log(`[MusicPlayer] Paused at ${this.currentTime}s`);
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
    
    if (this.audioProcess && !this.useExternalPlayer) {
      try {
        this.audioProcess.kill();
      } catch (e) {
        console.error('[MusicPlayer] Error killing process on stop:', e);
      }
      this.audioProcess = null;
    }
    
    this.useExternalPlayer = false;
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
      this.isPaused = false;
      
      this.startProgressInterval();
      
      if (!this.useExternalPlayer) {
        this.startAudioProcess(path.join(this.musicDir, this.currentTrack.filename));
      }
      
      console.log(`[MusicPlayer] Resumed from ${this.currentTime}s`);
      this.emit('resume', {
        currentTime: this.currentTime,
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
      duration: this.duration
    };
  }
}

module.exports = MusicPlayer;
