const fs = require('fs');
const path = require('path');

class PlaylistManager {
  constructor(musicDir) {
    this.musicDir = musicDir;
    this.playlist = [];
    this.currentIndex = -1;
    this.availableTracks = [];
    this.refreshAvailableTracks();
  }

  refreshAvailableTracks() {
    try {
      const files = fs.readdirSync(this.musicDir);
      const audioExtensions = ['.mp3', '.wav', '.ogg', '.flac', '.aac', '.m4a'];
      
      this.availableTracks = files
        .filter(file => {
          const ext = path.extname(file).toLowerCase();
          return audioExtensions.includes(ext);
        })
        .map((filename, index) => ({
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

  getAvailableTracks() {
    this.refreshAvailableTracks();
    return this.availableTracks;
  }

  addToPlaylist(trackId) {
    const track = this.availableTracks.find(t => t.id === trackId);
    if (!track) {
      return { success: false, error: 'Track not found' };
    }

    const alreadyInPlaylist = this.playlist.some(t => t.id === trackId);
    if (alreadyInPlaylist) {
      return { success: false, error: 'Track already in playlist' };
    }

    this.playlist.push({ ...track, playlistId: Date.now() });
    return { success: true, playlist: this.playlist };
  }

  removeFromPlaylist(playlistId) {
    const index = this.playlist.findIndex(t => t.playlistId === playlistId);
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

  getPlaylist() {
    return this.playlist;
  }

  getNextTrack() {
    if (this.playlist.length === 0) {
      return null;
    }

    if (this.currentIndex < this.playlist.length - 1) {
      this.currentIndex++;
    } else {
      this.currentIndex = 0;
    }

    return this.playlist[this.currentIndex];
  }

  getPreviousTrack() {
    if (this.playlist.length === 0) {
      return null;
    }

    if (this.currentIndex > 0) {
      this.currentIndex--;
    } else {
      this.currentIndex = this.playlist.length - 1;
    }

    return this.playlist[this.currentIndex];
  }

  getTrackByPlaylistId(playlistId) {
    const index = this.playlist.findIndex(t => t.playlistId === playlistId);
    if (index !== -1) {
      this.currentIndex = index;
      return this.playlist[index];
    }
    return null;
  }

  getCurrentTrack() {
    if (this.currentIndex >= 0 && this.currentIndex < this.playlist.length) {
      return this.playlist[this.currentIndex];
    }
    return null;
  }

  getCurrentIndex() {
    return this.currentIndex;
  }

  setCurrentIndex(index) {
    if (index >= 0 && index < this.playlist.length) {
      this.currentIndex = index;
      return this.playlist[index];
    }
    return null;
  }

  clearPlaylist() {
    this.playlist = [];
    this.currentIndex = -1;
    return { success: true };
  }

  getStatus() {
    return {
      availableTracks: this.availableTracks,
      playlist: this.playlist,
      currentIndex: this.currentIndex,
      currentTrack: this.getCurrentTrack()
    };
  }
}

module.exports = PlaylistManager;
