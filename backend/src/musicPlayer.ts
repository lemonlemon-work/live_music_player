import { EventEmitter } from 'events';
import * as fs from 'fs';
import * as path from 'path';
import { ChildProcess, spawn, execSync } from 'child_process';
import ffmpeg from 'fluent-ffmpeg';
import ffmpegStatic from 'ffmpeg-static';
import type { Track, PlayerStatus } from './types';

if (ffmpegStatic) {
  ffmpeg.setFfmpegPath(ffmpegStatic);
}

declare module 'events' {
  interface EventEmitter {
    emit(event: 'play', track: Track): boolean;
    emit(event: 'pause', data: { currentTime: number; duration: number; track: Track | null }): boolean;
    emit(event: 'resume', data: { currentTime: number; duration: number; track: Track | null }): boolean;
    emit(event: 'stop'): boolean;
    emit(event: 'progress', data: { currentTime: number; duration: number; track: Track | null }): boolean;
    emit(event: 'trackEnd'): boolean;
    emit(event: 'error', message: string): boolean;
    on(event: 'play', listener: (track: Track) => void): this;
    on(event: 'pause', listener: (data: { currentTime: number; duration: number; track: Track | null }) => void): this;
    on(event: 'resume', listener: (data: { currentTime: number; duration: number; track: Track | null }) => void): this;
    on(event: 'stop', listener: () => void): this;
    on(event: 'progress', listener: (data: { currentTime: number; duration: number; track: Track | null }) => void): this;
    on(event: 'trackEnd', listener: () => void): this;
    on(event: 'error', listener: (message: string) => void): this;
  }
}

export class MusicPlayer extends EventEmitter {
  private musicDir: string;
  private currentTrack: Track | null;
  private isPlaying: boolean;
  private isPaused: boolean;
  private currentTime: number;
  private duration: number;
  private progressInterval: ReturnType<typeof setInterval> | null;
  private audioProcess: ChildProcess | null;
  private ffplayPath: string | null;
  private playId: number;

  constructor(musicDir: string) {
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
    this.playId = 0;
    this.initFFplay();
  }

  private initFFplay(): void {
    try {
      const platform = process.platform;
      let ffplayPath: string | null = null;
      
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
        if (ffmpegStatic) {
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

  private async forceKillProcess(processObj: ChildProcess): Promise<void> {
    const pid = processObj.pid;
    console.log(`[MusicPlayer] Force killing process PID: ${pid}`);
    
    try {
      if (process.platform === 'win32') {
        execSync(`taskkill /F /T /PID ${pid}`, { stdio: 'ignore' });
        console.log(`[MusicPlayer] Used taskkill to force terminate process ${pid}`);
      } else {
        processObj.kill('SIGKILL');
        console.log(`[MusicPlayer] Used SIGKILL to terminate process ${pid}`);
      }
    } catch (e) {
      console.log(`[MusicPlayer] Force kill failed, trying regular kill: ${(e as Error).message}`);
      try {
        processObj.kill();
      } catch (e2) {
        console.log(`[MusicPlayer] Regular kill also failed: ${(e2 as Error).message}`);
      }
    }
  }

  private async stopCurrentPlayback(): Promise<void> {
    console.log('[MusicPlayer] Stopping current playback...');
    
    if (this.progressInterval) {
      clearInterval(this.progressInterval);
      this.progressInterval = null;
    }
    
    if (this.audioProcess) {
      console.log(`[MusicPlayer] Audio process exists, PID: ${this.audioProcess.pid}`);
      
      try {
        const pid = this.audioProcess.pid;
        await this.forceKillProcess(this.audioProcess);
        
        this.audioProcess = null;
        
        console.log(`[MusicPlayer] Waiting 200ms for process to terminate...`);
        await new Promise<void>(resolve => setTimeout(resolve, 200));
        
        console.log(`[MusicPlayer] Process ${pid} should be terminated now`);
      } catch (error) {
        console.error('[MusicPlayer] Error stopping playback:', error);
      }
    } else {
      console.log('[MusicPlayer] No audio process to stop');
    }
    
    this.isPlaying = false;
    this.isPaused = false;
  }

  private getTrackDuration(trackPath: string): Promise<number> {
    return new Promise((resolve) => {
      ffmpeg.ffprobe(trackPath, (err, metadata) => {
        if (err) {
          console.error('[MusicPlayer] ffprobe error:', err);
          resolve(180);
          return;
        }
        const duration = metadata.format.duration ?? 180;
        console.log(`[MusicPlayer] Track duration: ${duration}s`);
        resolve(duration);
      });
    });
  }

  async play(track: Track, startTime: number = 0): Promise<void> {
    this.playId++;
    const currentPlayId = this.playId;
    
    console.log(`[MusicPlayer] ========================================`);
    console.log(`[MusicPlayer] play() called with playId: ${currentPlayId}, startTime: ${startTime}s`);
    console.log(`[MusicPlayer] Track: ${track ? track.filename : 'null'}`);
    console.log(`[MusicPlayer] ========================================`);
    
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
      console.log(`[MusicPlayer] [playId ${currentPlayId}] ========================================`);
      console.log(`[MusicPlayer] [playId ${currentPlayId}] Starting playback: ${track.filename} from ${startTime}s`);
      console.log(`[MusicPlayer] [playId ${currentPlayId}] ========================================`);
      
      console.log(`[MusicPlayer] [playId ${currentPlayId}] Current isPlaying before stop: ${this.isPlaying}`);
      console.log(`[MusicPlayer] [playId ${currentPlayId}] Current audioProcess: ${this.audioProcess ? 'exists' : 'null'}`);
      
      await this.stopCurrentPlayback();
      
      if (this.playId !== currentPlayId) {
        console.log(`[MusicPlayer] [playId ${currentPlayId}] New play request detected (current playId: ${this.playId}), aborting this request`);
        return;
      }
      
      console.log(`[MusicPlayer] [playId ${currentPlayId}] After stopCurrentPlayback, isPlaying: ${this.isPlaying}`);
      console.log(`[MusicPlayer] [playId ${currentPlayId}] After stopCurrentPlayback, audioProcess: ${this.audioProcess ? 'exists' : 'null'}`);
      
      this.duration = await this.getTrackDuration(trackPath);
      
      if (this.playId !== currentPlayId) {
        console.log(`[MusicPlayer] [playId ${currentPlayId}] New play request detected during getTrackDuration, aborting`);
        return;
      }
      
      this.currentTrack = track;
      this.currentTime = startTime;
      this.isPlaying = true;
      this.isPaused = false;
      
      this.emit('play', track);
      this.emit('progress', { 
        currentTime: startTime, 
        duration: this.duration, 
        track 
      });

      this.startProgressInterval(currentPlayId);
      this.startAudioProcess(trackPath, currentPlayId, startTime);
      
      console.log(`[MusicPlayer] [playId ${currentPlayId}] Playback started successfully from ${startTime}s`);
    } catch (error) {
      console.error('[MusicPlayer] Error playing track:', error);
      this.emit('error', (error as Error).message);
    }
  }

  private startAudioProcess(trackPath: string, currentPlayId: number, startTime: number = 0): void {
    console.log(`[MusicPlayer] [playId ${currentPlayId}] startAudioProcess called, startTime: ${startTime}s`);
    console.log(`[MusicPlayer] [playId ${currentPlayId}] this.audioProcess before: ${this.audioProcess ? 'exists' : 'null'}`);
    
    if (this.audioProcess) {
      console.log('[MusicPlayer] Audio process still exists in startAudioProcess - this should not happen!');
      console.log('[MusicPlayer] Force killing it now...');
      this.forceKillProcess(this.audioProcess);
      this.audioProcess = null;
    }

    console.log(`[MusicPlayer] Starting ffplay: ${this.ffplayPath}`);

    const args: string[] = [
      '-nodisp',
      '-autoexit',
      '-hide_banner',
      '-loglevel', 'error'
    ];

    if (startTime > 0) {
      args.push('-ss', startTime.toString());
      console.log(`[MusicPlayer] Adding -ss parameter to start from ${startTime}s`);
    }

    args.push(trackPath);

    console.log(`[MusicPlayer] Command: ${this.ffplayPath} ${args.join(' ')}`);

    try {
      if (!this.ffplayPath) {
        throw new Error('ffplayPath is null');
      }

      const process = spawn(this.ffplayPath, args, {
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe'],
        detached: false
      });
      
      this.audioProcess = process;
      
      const newPid = process.pid;
      console.log(`[MusicPlayer] [playId ${currentPlayId}] New audio process started with PID: ${newPid}`);

      process.stdout.on('data', (data: Buffer) => {
        const output = data.toString().trim();
        if (output) {
          console.log(`[MusicPlayer] ffplay stdout: ${output}`);
        }
      });

      process.stderr.on('data', (data: Buffer) => {
        const output = data.toString().trim();
        if (output && !output.includes('Last message repeated')) {
          console.log(`[MusicPlayer] ffplay stderr: ${output}`);
        }
      });

      process.on('error', (error: Error) => {
        console.error('[MusicPlayer] ffplay process error:', error);
        this.emit('error', 'Audio playback error: ' + error.message);
      });

      process.on('exit', (code: number | null, signal: string | null) => {
        console.log(`[MusicPlayer] ffplay process exited. PID: ${newPid}, code: ${code}, signal: ${signal}`);
        console.log(`[MusicPlayer] this.audioProcess: ${this.audioProcess ? 'exists' : 'null'}`);
        console.log(`[MusicPlayer] currentPlayId: ${currentPlayId}, this.playId: ${this.playId}`);
        
        if (currentPlayId !== this.playId) {
          console.log(`[MusicPlayer] This is an old play request (playId ${currentPlayId} vs current ${this.playId}) - ignoring exit event`);
          return;
        }
        
        if (this.audioProcess && this.audioProcess.pid === newPid) {
          console.log('[MusicPlayer] This is the current audio process exiting');
          this.audioProcess = null;
        } else {
          console.log('[MusicPlayer] This is an old/previous process exiting - ignoring');
          return;
        }
        
        console.log(`[MusicPlayer] isPlaying: ${this.isPlaying}, isPaused: ${this.isPaused}`);
        
        if (this.isPlaying && !this.isPaused) {
          const timeRemaining = this.duration - this.currentTime;
          console.log(`[MusicPlayer] Time remaining: ${timeRemaining}s`);
          
          if (timeRemaining < 5 || this.currentTime >= this.duration - 1) {
            console.log('[MusicPlayer] Track ended naturally (ffplay exit)');
            this.isPlaying = false;
            this.emit('trackEnd');
          } else {
            console.log('[MusicPlayer] Process exited but track not finished - may be stopped externally');
          }
        }
      });

      console.log('[MusicPlayer] Audio process started successfully');
    } catch (error) {
      console.error('[MusicPlayer] Failed to start ffplay:', error);
      this.emit('error', 'Failed to start playback: ' + (error as Error).message);
    }
  }

  private startProgressInterval(currentPlayId: number): void {
    if (this.progressInterval) {
      clearInterval(this.progressInterval);
    }

    console.log('[MusicPlayer] Starting progress interval');
    
    this.progressInterval = setInterval(() => {
      if (currentPlayId !== this.playId) {
        console.log(`[MusicPlayer] Progress interval for old playId ${currentPlayId} detected, clearing interval`);
        if (this.progressInterval) {
          clearInterval(this.progressInterval);
          this.progressInterval = null;
        }
        return;
      }
      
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

  pause(): void {
    console.log(`[MusicPlayer] pause() called. isPlaying: ${this.isPlaying}, isPaused: ${this.isPaused}`);
    
    if (this.isPlaying && !this.isPaused) {
      this.isPaused = true;
      
      if (this.progressInterval) {
        clearInterval(this.progressInterval);
        this.progressInterval = null;
      }
      
      if (this.audioProcess) {
        console.log(`[MusicPlayer] Pausing - killing ffplay process, currentTime: ${this.currentTime}s`);
        this.forceKillProcess(this.audioProcess);
        this.audioProcess = null;
      }
      
      console.log(`[MusicPlayer] Paused at ${this.currentTime}s - will resume from here`);
      this.emit('pause', {
        currentTime: this.currentTime,
        duration: this.duration,
        track: this.currentTrack
      });
    }
  }

  private stopInternal(): void {
    console.log('[MusicPlayer] stopInternal() called');
    this.isPlaying = false;
    this.isPaused = false;
    
    if (this.progressInterval) {
      clearInterval(this.progressInterval);
      this.progressInterval = null;
    }
    
    if (this.audioProcess) {
      console.log('[MusicPlayer] Stopping audio process in stopInternal');
      this.forceKillProcess(this.audioProcess);
      this.audioProcess = null;
    }
  }

  stop(): void {
    console.log(`[MusicPlayer] stop() called`);
    
    this.stopInternal();
    this.currentTime = 0;
    
    console.log('[MusicPlayer] Stopped');
    this.emit('stop');
  }

  resume(): void {
    console.log(`[MusicPlayer] resume() called. isPlaying: ${this.isPlaying}, isPaused: ${this.isPaused}`);
    
    if (this.isPaused && this.currentTrack) {
      console.log(`[MusicPlayer] Resuming from ${this.currentTime}s using -ss parameter`);
      this.isPaused = false;
      
      this.play(this.currentTrack, this.currentTime);
      
      console.log(`[MusicPlayer] Resumed from ${this.currentTime}s`);
    }
  }

  getStatus(): PlayerStatus {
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

export default MusicPlayer;
