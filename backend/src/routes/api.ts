import { Router, Request, Response } from 'express';
import type { PlaylistManager } from '../playlistManager';
import type { MusicPlayer } from '../musicPlayer';
import type { WebSocketHandler } from '../websocketHandler';
import type { UserManager } from '../userManager';
import type { OperationLogger } from '../operationLogger';
import { createAuthMiddleware, getClientIp } from '../authMiddleware';
import type { 
  Track, 
  PlayerStatus,
  ApiResponse,
  TracksResponse,
  PlaylistResponse,
  PlayRequest,
  PublicUser,
  UserSession,
  RequestedBy,
  OperationLog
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

interface RegisterRequest extends Request {
  body: {
    username: string;
    password: string;
  };
}

interface LoginRequest extends Request {
  body: {
    username: string;
    password: string;
  };
}

interface UpdateUserStatusRequest extends Request {
  body: {
    userId: number;
    isBanned: boolean;
  };
}

interface GetLogsRequest extends Request {
  query: {
    userId?: string;
    username?: string;
    action?: string;
    limit?: string;
  };
}

export default function createApiRouter(
  playlistManager: PlaylistManager,
  musicPlayer: MusicPlayer,
  wsHandler: WebSocketHandler,
  userManager: UserManager,
  operationLogger: OperationLogger
): Router {
  const router = Router();
  const auth = createAuthMiddleware(userManager);

  router.post('/user/register', (req: RegisterRequest, res: Response) => {
    try {
      const { username, password } = req.body;
      
      if (!username || !password) {
        return res.status(400).json({ 
          success: false, 
          error: '用户名和密码不能为空' 
        });
      }

      const ip = getClientIp(req);
      const result = userManager.register(username, password);
      
      if (result.success) {
        operationLogger.log(null, 'register', 'user', result.user?.id, { 
          username: result.user?.username,
          ip 
        });
        res.json({
          success: true,
          data: {
            message: '注册成功，请登录',
            user: result.user
          }
        });
      } else {
        res.status(400).json({
          success: false,
          error: result.error
        });
      }
    } catch (error) {
      res.status(500).json({ 
        success: false, 
        error: (error as Error).message 
      });
    }
  });

  router.post('/user/login', (req: LoginRequest, res: Response) => {
    try {
      const { username, password } = req.body;
      
      if (!username || !password) {
        return res.status(400).json({ 
          success: false, 
          error: '用户名和密码不能为空' 
        });
      }

      const ip = getClientIp(req);
      const result = userManager.login(username, password, ip);
      
      if (result.success && result.user && result.token) {
        operationLogger.log({
          userId: result.user.id,
          username: result.user.username,
          ip,
          isAdmin: result.user.isAdmin,
          isBanned: result.user.isBanned,
          token: result.token,
          createdAt: Date.now(),
          expiresAt: Date.now() + 24 * 60 * 60 * 1000
        }, 'login', 'user', result.user.id);
        
        res.json({
          success: true,
          data: {
            user: result.user,
            token: result.token
          }
        });
      } else {
        res.status(401).json({
          success: false,
          error: result.error
        });
      }
    } catch (error) {
      res.status(500).json({ 
        success: false, 
        error: (error as Error).message 
      });
    }
  });

  router.post('/user/logout', auth({ requireLogin: true }), (req: Request, res: Response) => {
    try {
      const authHeader = req.headers.authorization;
      const token = authHeader?.startsWith('Bearer ') 
        ? authHeader.substring(7) 
        : '';
      
      const session = req.userSession;
      if (session) {
        operationLogger.log(session, 'logout', 'user', session.userId);
      }
      
      userManager.logout(token);
      res.json({ success: true, data: { message: '已登出' } });
    } catch (error) {
      res.status(500).json({ 
        success: false, 
        error: (error as Error).message 
      });
    }
  });

  router.get('/user/me', auth({ requireLogin: true }), (req: Request, res: Response) => {
    try {
      const session = req.userSession;
      if (!session) {
        return res.status(401).json({ 
          success: false, 
          error: '未登录' 
        });
      }

      const user = userManager.getUserById(session.userId);
      res.json({
        success: true,
        data: user
      });
    } catch (error) {
      res.status(500).json({ 
        success: false, 
        error: (error as Error).message 
      });
    }
  });

  router.get('/admin/users', auth({ requireLogin: true, requireAdmin: true }), (req: Request, res: Response) => {
    try {
      const users = userManager.getAllUsers();
      operationLogger.log(req.userSession!, 'view_users', 'admin');
      
      res.json({
        success: true,
        data: users
      });
    } catch (error) {
      res.status(500).json({ 
        success: false, 
        error: (error as Error).message 
      });
    }
  });

  router.post('/admin/user/status', auth({ requireLogin: true, requireAdmin: true }), (req: UpdateUserStatusRequest, res: Response) => {
    try {
      const { userId, isBanned } = req.body;
      
      if (userId === undefined || isBanned === undefined) {
        return res.status(400).json({ 
          success: false, 
          error: 'userId 和 isBanned 都是必填项' 
        });
      }

      const result = userManager.setUserBanStatus(userId, isBanned);
      
      if (result.success && result.user) {
        operationLogger.log(req.userSession!, isBanned ? 'ban_user' : 'unban_user', 'user', userId, {
          targetUsername: result.user.username
        });
        
        wsHandler.broadcastUserBanStatus(result.user.id, result.user.username, isBanned);
        
        res.json({
          success: true,
          data: result.user
        });
      } else {
        res.status(400).json({
          success: false,
          error: result.error
        });
      }
    } catch (error) {
      res.status(500).json({ 
        success: false, 
        error: (error as Error).message 
      });
    }
  });

  router.delete('/admin/user/:userId', auth({ requireLogin: true, requireAdmin: true }), (req: Request, res: Response) => {
    try {
      const userId = parseInt(req.params.userId, 10);
      
      if (isNaN(userId)) {
        return res.status(400).json({ 
          success: false, 
          error: '无效的用户ID' 
        });
      }

      const user = userManager.getUserById(userId);
      const result = userManager.deleteUser(userId);
      
      if (result.success) {
        operationLogger.log(req.userSession!, 'delete_user', 'user', userId, {
          targetUsername: user?.username
        });
        
        res.json({
          success: true,
          data: { message: '用户已删除' }
        });
      } else {
        res.status(400).json({
          success: false,
          error: result.error
        });
      }
    } catch (error) {
      res.status(500).json({ 
        success: false, 
        error: (error as Error).message 
      });
    }
  });

  router.get('/admin/logs', auth({ requireLogin: true, requireAdmin: true }), (req: GetLogsRequest, res: Response) => {
    try {
      const { userId, username, action, limit } = req.query;
      
      const logs = operationLogger.getLogs({
        userId: userId ? parseInt(userId, 10) : undefined,
        username,
        action,
        limit: limit ? parseInt(limit, 10) : 200
      });
      
      operationLogger.log(req.userSession!, 'view_logs', 'admin');
      
      res.json({
        success: true,
        data: logs
      });
    } catch (error) {
      res.status(500).json({ 
        success: false, 
        error: (error as Error).message 
      });
    }
  });

  router.get('/admin/stats', auth({ requireLogin: true, requireAdmin: true }), (req: Request, res: Response) => {
    try {
      const stats = operationLogger.getStatistics();
      const onlineUsers = userManager.getOnlineUsers();
      
      operationLogger.log(req.userSession!, 'view_stats', 'admin');
      
      res.json({
        success: true,
        data: {
          ...stats,
          onlineUsers
        }
      });
    } catch (error) {
      res.status(500).json({ 
        success: false, 
        error: (error as Error).message 
      });
    }
  });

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

  router.post('/playlist/add', auth({ requireLogin: true }), (req: AddToPlaylistRequest, res: Response) => {
    try {
      const { trackId } = req.body;
      const session = req.userSession!;
      
      if (!trackId) {
        return res.status(400).json({ success: false, error: 'Track ID is required' });
      }

      const requestedBy: RequestedBy = {
        userId: session.userId,
        username: session.username,
        ip: session.ip,
        timestamp: Date.now()
      };

      const result = playlistManager.addToPlaylist(trackId, requestedBy);
      
      if (result.success) {
        operationLogger.log(session, 'add_to_playlist', 'track', trackId);
        wsHandler.broadcastPlaylistUpdate();
        res.json(result);
      } else {
        res.status(400).json(result);
      }
    } catch (error) {
      res.status(500).json({ success: false, error: (error as Error).message });
    }
  });

  router.post('/playlist/remove', auth({ requireLogin: true }), (req: RemoveFromPlaylistRequest, res: Response) => {
    try {
      const { playlistId } = req.body;
      const session = req.userSession!;
      
      if (!playlistId) {
        return res.status(400).json({ success: false, error: 'Playlist ID is required' });
      }

      const result = playlistManager.removeFromPlaylist(playlistId);
      
      if (result.success) {
        operationLogger.log(session, 'remove_from_playlist', 'playlist_track', playlistId);
        wsHandler.broadcastPlaylistUpdate();
        res.json(result);
      } else {
        res.status(400).json(result);
      }
    } catch (error) {
      res.status(500).json({ success: false, error: (error as Error).message });
    }
  });

  router.post('/playlist/clear', auth({ requireLogin: true }), (req: Request, res: Response) => {
    try {
      const session = req.userSession!;
      const result = playlistManager.clearPlaylist();
      
      operationLogger.log(session, 'clear_playlist');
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

  router.post('/player/play', auth({ requireLogin: true }), (req: PlayRequestTyped, res: Response) => {
    try {
      const { playlistId, startTime } = req.body;
      const session = req.userSession!;
      
      if (!playlistId) {
        return res.status(400).json({ success: false, error: 'playlistId is required' });
      }
      
      const track = playlistManager.getTrackByPlaylistId(playlistId);
      if (!track) {
        return res.status(404).json({ success: false, error: 'Playlist track not found' });
      }

      const actualStartTime = startTime && startTime > 0 ? startTime : 0;
      musicPlayer.play(track, actualStartTime);
      
      operationLogger.log(session, 'play_track', 'playlist_track', playlistId, {
        trackTitle: track.title,
        startTime: actualStartTime
      });
      
      wsHandler.broadcastPlaylistUpdate();
      res.json({ success: true, data: { track, startTime: actualStartTime } });
    } catch (error) {
      res.status(500).json({ success: false, error: (error as Error).message });
    }
  });

  router.post('/player/pause', auth({ requireLogin: true }), (req: Request, res: Response) => {
    try {
      const session = req.userSession!;
      musicPlayer.pause();
      operationLogger.log(session, 'pause_track');
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ success: false, error: (error as Error).message });
    }
  });

  router.post('/player/resume', auth({ requireLogin: true }), (req: Request, res: Response) => {
    try {
      const session = req.userSession!;
      musicPlayer.resume();
      operationLogger.log(session, 'resume_track');
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ success: false, error: (error as Error).message });
    }
  });

  router.post('/player/stop', auth({ requireLogin: true }), (req: Request, res: Response) => {
    try {
      const session = req.userSession!;
      musicPlayer.stop();
      operationLogger.log(session, 'stop_track');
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
