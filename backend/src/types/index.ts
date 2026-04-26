export * from './shared';

export interface User {
  id: number;
  username: string;
  password: string;
  isAdmin: boolean;
  isBanned: boolean;
  createdAt: number;
  lastLoginAt?: number;
}

export interface UserSession {
  userId: number;
  username: string;
  isAdmin: boolean;
  isBanned: boolean;
  ip: string;
  token: string;
  createdAt: number;
  expiresAt: number;
}

export interface OperationLog {
  id: number;
  userId: number;
  username: string;
  ip: string;
  action: string;
  targetType?: string;
  targetId?: number;
  details?: Record<string, unknown>;
  timestamp: number;
}

export interface UserBanMessage {
  type: 'user_ban';
  data: UserBanMessageData;
}
