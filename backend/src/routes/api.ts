import { Router, Request, Response } from 'express';
import type { PlaylistManager } from '../playlistManager';
import type { MusicPlayer } from '../musicPlayer';
import type { WebSocketHandler } from '../websocketHandler';
import type { 
  Track, 
  PlayerStatus,
  ApiResponse,
  TracksResponse,
  PlaylistResponse,
  PlayRequest
} from '../types';

interface AddToPlaylistRequest extends Request {
  body: {
    trackId: number;
  };
}

interface RemoveFromPlaylistRequest extends Request {
  body: {
    playlistId: number;
  };
}

interface PlayRequestTyped extends Request {
  body: PlayRequest;
}

export default function createApiRouter(
  playlistManager: PlaylistManager,
  musicPlayer: MusicPlayer,
  wsHandler: WebSocketHandler
): Router {
  const router = Router();

  router.get('/tracks', (req: Request, res: Response<ApiResponse<Track[]>>) => {
    try {
      const tracks = playlistManager.getAvailableTracks();
      res.json({ success: true, data: tracks });
    } catch (error) {
      res.status(500).json({ success: false, error: (error as Error).message });
    }
  });

  router.get('/playlist', (req: Request, res: Response<ApiResponse<PlaylistResponse>>) => {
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
      res.status(500).json({ success: false, error: (error as Error).message });
    }
  });

  router.post('/playlist/add', (req: AddToPlaylistRequest, res: Response) => {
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
      res.status(500).json({ success: false, error: (error as Error).message });
    }
  });

  router.post('/playlist/remove', (req: RemoveFromPlaylistRequest, res: Response) => {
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
      res.status(500).json({ success: false, error: (error as Error).message });
    }
  });

  router.post('/playlist/clear', (req: Request, res: Response) => {
    try {
      const result = playlistManager.clearPlaylist();
      wsHandler.broadcastPlaylistUpdate();
      res.json(result);
    } catch (error) {
      res.status(500).json({ success: false, error: (error as Error).message });
    }
  });

  router.get('/player/status', (req: Request, res: Response<ApiResponse<PlayerStatus>>) => {
    try {
      const status = musicPlayer.getStatus();
      res.json({ success: true, data: status });
    } catch (error) {
      res.status(500).json({ success: false, error: (error as Error).message });
    }
  });

  router.post('/player/play', (req: PlayRequestTyped, res: Response) => {
    try {
      const { playlistId, startTime } = req.body;
      
      if (!playlistId) {
        return res.status(400).json({ success: false, error: 'playlistId is required' });
      }
      
      const track = playlistManager.getTrackByPlaylistId(playlistId);
      if (!track) {
        return res.status(404).json({ success: false, error: 'Playlist track not found' });
      }

      const actualStartTime = startTime && startTime > 0 ? startTime : 0;
      musicPlayer.play(track, actualStartTime);
      wsHandler.broadcastPlaylistUpdate();
      res.json({ success: true, data: { track, startTime: actualStartTime } });
    } catch (error) {
      res.status(500).json({ success: false, error: (error as Error).message });
    }
  });

  router.post('/player/pause', (req: Request, res: Response) => {
    try {
      musicPlayer.pause();
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ success: false, error: (error as Error).message });
    }
  });

  router.post('/player/resume', (req: Request, res: Response) => {
    try {
      musicPlayer.resume();
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ success: false, error: (error as Error).message });
    }
  });

  router.post('/player/stop', (req: Request, res: Response) => {
    try {
      musicPlayer.stop();
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ success: false, error: (error as Error).message });
    }
  });

  router.get('/status', (req: Request, res: Response) => {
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
      res.status(500).json({ success: false, error: (error as Error).message });
    }
  });

  return router;
}
