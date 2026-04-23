const express = require('express');
const router = express.Router();

module.exports = (playlistManager, musicPlayer, wsHandler) => {
  router.get('/tracks', (req, res) => {
    try {
      const tracks = playlistManager.getAvailableTracks();
      res.json({ success: true, data: tracks });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  router.get('/playlist', (req, res) => {
    try {
      const playlist = playlistManager.getPlaylist();
      const currentIndex = playlistManager.getCurrentIndex();
      res.json({ 
        success: true, 
        data: {
          tracks: playlist,
          currentIndex: currentIndex
        }
      });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  router.post('/playlist/add', (req, res) => {
    try {
      const { trackId } = req.body;
      
      if (!trackId) {
        return res.status(400).json({ success: false, error: 'Track ID is required' });
      }

      const result = playlistManager.addToPlaylist(trackId);
      
      if (result.success) {
        wsHandler.broadcastPlaylistUpdate();
        res.json(result);
      } else {
        res.status(400).json(result);
      }
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  router.post('/playlist/remove', (req, res) => {
    try {
      const { playlistId } = req.body;
      
      if (!playlistId) {
        return res.status(400).json({ success: false, error: 'Playlist ID is required' });
      }

      const result = playlistManager.removeFromPlaylist(playlistId);
      
      if (result.success) {
        wsHandler.broadcastPlaylistUpdate();
        res.json(result);
      } else {
        res.status(400).json(result);
      }
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  router.post('/playlist/clear', (req, res) => {
    try {
      const result = playlistManager.clearPlaylist();
      wsHandler.broadcastPlaylistUpdate();
      res.json(result);
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  router.get('/player/status', (req, res) => {
    try {
      const status = musicPlayer.getStatus();
      res.json({ success: true, data: status });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  router.post('/player/play', (req, res) => {
    try {
      const { trackId, playlistId, startTime } = req.body;
      
      let track;
      
      if (playlistId) {
        track = playlistManager.getTrackByPlaylistId(playlistId);
        if (!track) {
          return res.status(404).json({ success: false, error: 'Playlist track not found' });
        }
      } else if (trackId) {
        track = playlistManager.getAvailableTracks().find(t => t.id === trackId);
        if (!track) {
          return res.status(404).json({ success: false, error: 'Track not found' });
        }
      } else {
        const currentTrack = playlistManager.getCurrentTrack();
        if (currentTrack) {
          track = currentTrack;
        } else {
          track = playlistManager.getNextTrack();
        }
      }

      if (!track) {
        return res.status(400).json({ success: false, error: 'No track to play' });
      }

      const actualStartTime = startTime && startTime > 0 ? startTime : 0;
      musicPlayer.play(track, actualStartTime);
      wsHandler.broadcastPlaylistUpdate();
      res.json({ success: true, data: { track, startTime: actualStartTime } });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  router.post('/player/pause', (req, res) => {
    try {
      musicPlayer.pause();
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  router.post('/player/resume', (req, res) => {
    try {
      musicPlayer.resume();
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  router.post('/player/stop', (req, res) => {
    try {
      musicPlayer.stop();
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  router.get('/status', (req, res) => {
    try {
      const status = {
        player: musicPlayer.getStatus(),
        playlist: playlistManager.getPlaylist(),
        playlistCurrentIndex: playlistManager.getCurrentIndex(),
        availableTracks: playlistManager.getAvailableTracks(),
        connectedClients: wsHandler.getClientCount()
      };
      res.json({ success: true, data: status });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  return router;
};
