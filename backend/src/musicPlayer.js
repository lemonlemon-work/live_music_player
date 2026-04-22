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
    this.currentTime = 0;
    this.duration = 0;
    this.progressInterval = null;
    this.audioProcess = null;
    this.currentAudioStream = null;
  }

  async getTrackDuration(trackPath) {
    return new Promise((resolve, reject) => {
      ffmpeg.ffprobe(trackPath, (err, metadata) => {
        if (err) {
          reject(err);
          return;
        }
        resolve(metadata.format.duration || 0);
      });
    });
  }

  async play(track) {
    if (!track) return;

    const trackPath = path.join(this.musicDir, track.filename);
    
    if (!fs.existsSync(trackPath)) {
      console.error(`Track not found: ${trackPath}`);
      this.emit('error', 'Track not found');
      return;
    }

    try {
      this.duration = await this.getTrackDuration(trackPath);
      this.currentTrack = track;
      this.currentTime = 0;
      this.isPlaying = true;
      this.emit('play', track);
      this.emit('progress', { currentTime: 0, duration: this.duration, track });

      this.startProgressInterval();
      this.startAudioProcess(trackPath);
    } catch (error) {
      console.error('Error playing track:', error);
      this.emit('error', error.message);
    }
  }

  startAudioProcess(trackPath) {
    if (this.audioProcess) {
      this.audioProcess.kill();
    }

    const platform = process.platform;
    let command, args;

    if (platform === 'win32') {
      command = 'powershell';
      args = [
        '-Command',
        `(New-Object Media.SoundPlayer '${trackPath}').PlaySync()`
      ];
      this.currentAudioStream = null;
    } else if (platform === 'darwin') {
      command = 'afplay';
      args = [trackPath];
      this.currentAudioStream = null;
    } else {
      command = 'aplay';
      args = [trackPath];
      this.currentAudioStream = null;
    }

    this.audioProcess = spawn(command, args);

    this.audioProcess.on('error', (error) => {
      console.error('Audio process error:', error);
      this.emit('error', 'Audio playback error');
    });

    this.audioProcess.on('exit', (code, signal) => {
      if (this.isPlaying) {
        this.emit('trackEnd');
      }
      this.audioProcess = null;
    });
  }

  startProgressInterval() {
    if (this.progressInterval) {
      clearInterval(this.progressInterval);
    }

    this.progressInterval = setInterval(() => {
      if (this.isPlaying && this.currentTrack) {
        this.currentTime += 1;
        
        if (this.currentTime >= this.duration) {
          this.stop();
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
    if (this.isPlaying) {
      this.isPlaying = false;
      if (this.progressInterval) {
        clearInterval(this.progressInterval);
        this.progressInterval = null;
      }
      if (this.audioProcess) {
        this.audioProcess.kill();
        this.audioProcess = null;
      }
      this.emit('pause', {
        currentTime: this.currentTime,
        duration: this.duration,
        track: this.currentTrack
      });
    }
  }

  stop() {
    this.isPlaying = false;
    if (this.progressInterval) {
      clearInterval(this.progressInterval);
      this.progressInterval = null;
    }
    if (this.audioProcess) {
      this.audioProcess.kill();
      this.audioProcess = null;
    }
    this.currentTime = 0;
    this.emit('stop');
  }

  resume() {
    if (!this.isPlaying && this.currentTrack) {
      this.isPlaying = true;
      this.startProgressInterval();
      this.startAudioProcess(path.join(this.musicDir, this.currentTrack.filename));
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
      currentTrack: this.currentTrack,
      currentTime: this.currentTime,
      duration: this.duration
    };
  }
}

module.exports = MusicPlayer;
