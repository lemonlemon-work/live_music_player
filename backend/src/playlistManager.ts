import * as fs from 'fs';
import * as path from 'path';
import type { Track, RequestedBy } from './types';

export interface AddToPlaylistResult {
  success: boolean;
  playlist?: Track[];
  error?: string;
}

export interface RemoveFromPlaylistResult {
  success: boolean;
  playlist?: Track[];
  error?: string;
}

export interface ClearPlaylistResult {
  success: boolean;
}

export interface PlaylistManagerStatus {
  availableTracks: Track[];
  playlist: Track[];
  currentIndex: number;
  currentTrack: Track | null;
}

export class PlaylistManager {
  private musicDir: string;
  private playlist: Track[];
  private currentIndex: number;
  private availableTracks: Track[];

  constructor(musicDir: string) {
    this.musicDir = musicDir;
    this.playlist = [];
    this.currentIndex = -1;
    this.availableTracks = [];
    this.refreshAvailableTracks();
  }

  refreshAvailableTracks(): void {
    try {
      const files = fs.readdirSync(this.musicDir);
      const audioExtensions = ['.mp3', '.wav', '.ogg', '.flac', '.aac', '.m4a'];
      
      this.availableTracks = files
        .filter((file: string) => {
          const ext = path.extname(file).toLowerCase();
          return audioExtensions.includes(ext);
        })
        .map((filename: string, index: number) => ({
          id: index + 1,
          filename: filename,
          title: path.basename(filename, path.extname(filename)),
          duration: 0
        }));
      
      console.log(`Found ${this.availableTracks.length} tracks in music directory`);
    } catch (error) {
      console.error('Error refreshing available tracks:', error);
      this.availableTracks = [];
    }
  }

  getAvailableTracks(): Track[] {
    this.refreshAvailableTracks();
    return this.availableTracks;
  }

  addToPlaylist(trackId: number, requestedBy?: RequestedBy): AddToPlaylistResult {
    const track = this.availableTracks.find((t: Track) => t.id === trackId);
    if (!track) {
      return { success: false, error: 'Track not found' };
    }

    const alreadyInPlaylist = this.playlist.some((t: Track) => t.id === trackId);
    if (alreadyInPlaylist) {
      return { success: false, error: 'Track already in playlist' };
    }

    const playlistTrack: Track = {
      ...track,
      playlistId: Date.now()
    };

    if (requestedBy) {
      playlistTrack.requestedBy = requestedBy;
    }

    this.playlist.push(playlistTrack);
    return { success: true, playlist: this.playlist };
  }

  removeFromPlaylist(playlistId: number): RemoveFromPlaylistResult {
    const index = this.playlist.findIndex((t: Track) => t.playlistId === playlistId);
    if (index === -1) {
      return { success: false, error: 'Track not found in playlist' };
    }

    if (index < this.currentIndex) {
      this.currentIndex--;
    } else if (index === this.currentIndex) {
      this.currentIndex = -1;
    }

    this.playlist.splice(index, 1);
    return { success: true, playlist: this.playlist };
  }

  getPlaylist(): Track[] {
    return this.playlist;
  }

  getTrackByPlaylistId(playlistId: number): Track | null {
    const index = this.playlist.findIndex((t: Track) => t.playlistId === playlistId);
    if (index !== -1) {
      this.currentIndex = index;
      return this.playlist[index];
    }
    return null;
  }

  getNextPlaylistId(): number | null {
    if (this.playlist.length === 0) {
      return null;
    }

    let nextIndex: number;
    if (this.currentIndex === -1) {
      nextIndex = 0;
    } else if (this.currentIndex < this.playlist.length - 1) {
      nextIndex = this.currentIndex + 1;
    } else {
      nextIndex = 0;
    }

    return this.playlist[nextIndex]?.playlistId ?? null;
  }

  getCurrentTrack(): Track | null {
    if (this.currentIndex >= 0 && this.currentIndex < this.playlist.length) {
      return this.playlist[this.currentIndex];
    }
    return null;
  }

  getCurrentIndex(): number {
    return this.currentIndex;
  }

  setCurrentIndex(index: number): Track | null {
    if (index >= 0 && index < this.playlist.length) {
      this.currentIndex = index;
      return this.playlist[index];
    }
    return null;
  }

  clearPlaylist(): ClearPlaylistResult {
    this.playlist = [];
    this.currentIndex = -1;
    return { success: true };
  }

  getStatus(): PlaylistManagerStatus {
    return {
      availableTracks: this.availableTracks,
      playlist: this.playlist,
      currentIndex: this.currentIndex,
      currentTrack: this.getCurrentTrack()
    };
  }
}

export default PlaylistManager;
