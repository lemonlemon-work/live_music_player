import { Request, Response, NextFunction } from 'express';
import type { UserSession } from './types';
import type { UserManager } from './userManager';

declare module 'express' {
  interface Request {
    userSession?: UserSession;
  }
}

export interface AuthOptions {
  requireLogin?: boolean;
  requireAdmin?: boolean;
}

export function createAuthMiddleware(userManager: UserManager) {
  return function authMiddleware(options: AuthOptions = {}) {
    const { requireLogin = true, requireAdmin = false } = options;

    return (req: Request, res: Response, next: NextFunction): void => {
      const authHeader = req.headers.authorization;
      const token = authHeader?.startsWith('Bearer ') 
        ? authHeader.substring(7) 
        : (req.query.token as string) || (req.body.token as string);

      if (!token) {
        if (requireLogin) {
          res.status(401).json({ 
            success: false, 
            error: '需要登录才能执行此操作',
            code: 'UNAUTHORIZED'
          });
          return;
        }
        next();
        return;
      }

      const session = userManager.getSession(token);
      
      if (!session) {
        if (requireLogin) {
          res.status(401).json({ 
            success: false, 
            error: '登录已过期，请重新登录',
            code: 'SESSION_EXPIRED'
          });
          return;
        }
        next();
        return;
      }

      if (session.isBanned) {
        res.status(403).json({ 
          success: false, 
          error: '您的账户已被禁用，请联系管理员',
          code: 'USER_BANNED'
        });
        return;
      }

      if (requireAdmin && !session.isAdmin) {
        res.status(403).json({ 
          success: false, 
          error: '需要管理员权限',
          code: 'ADMIN_REQUIRED'
        });
        return;
      }

      req.userSession = session;
      next();
    };
  };
}

export function getClientIp(req: Request): string {
  const forwardedFor = req.headers['x-forwarded-for'];
  const realIp = req.headers['x-real-ip'];
  
  if (forwardedFor) {
    const ips = (forwardedFor as string).split(',');
    return ips[0].trim();
  }
  
  if (realIp) {
    return realIp as string;
  }
  
  return req.ip || req.socket.remoteAddress || 'unknown';
}

export default createAuthMiddleware;
