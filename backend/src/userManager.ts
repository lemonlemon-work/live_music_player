import * as crypto from 'crypto';
import type { User, PublicUser, UserSession } from './types';

export interface RegisterResult {
  success: boolean;
  user?: PublicUser;
  error?: string;
}

export interface LoginResult {
  success: boolean;
  user?: PublicUser;
  token?: string;
  error?: string;
}

export class UserManager {
  private users: Map<number, User>;
  private sessions: Map<string, UserSession>;
  private nextUserId: number;
  private nextSessionId: number;
  private readonly SESSION_EXPIRES_MS: number = 24 * 60 * 60 * 1000;

  constructor() {
    this.users = new Map();
    this.sessions = new Map();
    this.nextUserId = 1;
    this.nextSessionId = 1;
    this.createDefaultAdmin();
  }

  private createDefaultAdmin(): void {
    const adminUser: User = {
      id: this.nextUserId++,
      username: 'admin',
      password: this.hashPassword('admin123'),
      isAdmin: true,
      isBanned: false,
      createdAt: Date.now()
    };
    this.users.set(adminUser.id, adminUser);
    console.log('[UserManager] Default admin user created: admin/admin123');
  }

  private hashPassword(password: string): string {
    return crypto
      .createHash('sha256')
      .update(password + 'live_music_player_salt_2026')
      .digest('hex');
  }

  private verifyPassword(password: string, hashedPassword: string): boolean {
    return this.hashPassword(password) === hashedPassword;
  }

  private generateToken(): string {
    return crypto.randomBytes(32).toString('hex');
  }

  private toPublicUser(user: User): PublicUser {
    return {
      id: user.id,
      username: user.username,
      isAdmin: user.isAdmin,
      isBanned: user.isBanned,
      createdAt: user.createdAt,
      lastLoginAt: user.lastLoginAt
    };
  }

  register(username: string, password: string): RegisterResult {
    if (!username || username.trim().length === 0) {
      return { success: false, error: '用户名不能为空' };
    }
    
    if (!password || password.length < 6) {
      return { success: false, error: '密码长度至少为6位' };
    }

    const usernameLower = username.toLowerCase();
    for (const user of this.users.values()) {
      if (user.username.toLowerCase() === usernameLower) {
        return { success: false, error: '用户名已存在' };
      }
    }

    const user: User = {
      id: this.nextUserId++,
      username: username.trim(),
      password: this.hashPassword(password),
      isAdmin: false,
      isBanned: false,
      createdAt: Date.now()
    };

    this.users.set(user.id, user);
    console.log(`[UserManager] User registered: ${user.username} (ID: ${user.id})`);

    return {
      success: true,
      user: this.toPublicUser(user)
    };
  }

  login(username: string, password: string, ip: string): LoginResult {
    if (!username || !password) {
      return { success: false, error: '用户名和密码不能为空' };
    }

    const usernameLower = username.toLowerCase();
    let foundUser: User | undefined;
    
    for (const user of this.users.values()) {
      if (user.username.toLowerCase() === usernameLower) {
        foundUser = user;
        break;
      }
    }

    if (!foundUser) {
      return { success: false, error: '用户名或密码错误' };
    }

    if (!this.verifyPassword(password, foundUser.password)) {
      return { success: false, error: '用户名或密码错误' };
    }

    if (foundUser.isBanned) {
      return { success: false, error: '您的账户已被禁用，请联系管理员' };
    }

    foundUser.lastLoginAt = Date.now();

    const token = this.generateToken();
    const session: UserSession = {
      userId: foundUser.id,
      username: foundUser.username,
      isAdmin: foundUser.isAdmin,
      isBanned: foundUser.isBanned,
      ip,
      token,
      createdAt: Date.now(),
      expiresAt: Date.now() + this.SESSION_EXPIRES_MS
    };

    this.sessions.set(token, session);
    console.log(`[UserManager] User logged in: ${foundUser.username} (IP: ${ip})`);

    return {
      success: true,
      user: this.toPublicUser(foundUser),
      token
    };
  }

  logout(token: string): boolean {
    const session = this.sessions.get(token);
    if (session) {
      console.log(`[UserManager] User logged out: ${session.username}`);
      this.sessions.delete(token);
      return true;
    }
    return false;
  }

  getSession(token: string): UserSession | null {
    const session = this.sessions.get(token);
    if (!session) {
      return null;
    }

    if (Date.now() > session.expiresAt) {
      console.log(`[UserManager] Session expired for user: ${session.username}`);
      this.sessions.delete(token);
      return null;
    }

    const user = this.users.get(session.userId);
    if (user) {
      session.isBanned = user.isBanned;
      session.isAdmin = user.isAdmin;
    }

    return session;
  }

  getUserById(userId: number): PublicUser | null {
    const user = this.users.get(userId);
    return user ? this.toPublicUser(user) : null;
  }

  getUserByUsername(username: string): PublicUser | null {
    const usernameLower = username.toLowerCase();
    for (const user of this.users.values()) {
      if (user.username.toLowerCase() === usernameLower) {
        return this.toPublicUser(user);
      }
    }
    return null;
  }

  getAllUsers(): PublicUser[] {
    return Array.from(this.users.values()).map(user => this.toPublicUser(user));
  }

  setUserBanStatus(userId: number, isBanned: boolean): { success: boolean; user?: PublicUser; error?: string } {
    const user = this.users.get(userId);
    
    if (!user) {
      return { success: false, error: '用户不存在' };
    }

    if (user.isAdmin && isBanned) {
      return { success: false, error: '不能禁用管理员账户' };
    }

    user.isBanned = isBanned;
    console.log(`[UserManager] User ${user.username} ban status changed to: ${isBanned}`);

    for (const [token, session] of this.sessions.entries()) {
      if (session.userId === userId) {
        session.isBanned = isBanned;
        if (isBanned) {
          this.sessions.delete(token);
          console.log(`[UserManager] Session revoked for banned user: ${user.username}`);
        }
      }
    }

    return {
      success: true,
      user: this.toPublicUser(user)
    };
  }

  deleteUser(userId: number): { success: boolean; error?: string } {
    const user = this.users.get(userId);
    
    if (!user) {
      return { success: false, error: '用户不存在' };
    }

    if (user.isAdmin) {
      return { success: false, error: '不能删除管理员账户' };
    }

    this.users.delete(userId);
    
    for (const [token, session] of this.sessions.entries()) {
      if (session.userId === userId) {
        this.sessions.delete(token);
      }
    }

    console.log(`[UserManager] User deleted: ${user.username}`);
    return { success: true };
  }

  cleanupExpiredSessions(): number {
    let cleanedCount = 0;
    const now = Date.now();
    
    for (const [token, session] of this.sessions.entries()) {
      if (now > session.expiresAt) {
        this.sessions.delete(token);
        cleanedCount++;
      }
    }

    if (cleanedCount > 0) {
      console.log(`[UserManager] Cleaned up ${cleanedCount} expired sessions`);
    }
    
    return cleanedCount;
  }

  getOnlineUsers(): PublicUser[] {
    const onlineUserIds = new Set<number>();
    const now = Date.now();
    
    for (const session of this.sessions.values()) {
      if (now <= session.expiresAt) {
        onlineUserIds.add(session.userId);
      }
    }

    const onlineUsers: PublicUser[] = [];
    for (const userId of onlineUserIds) {
      const user = this.getUserById(userId);
      if (user) {
        onlineUsers.push(user);
      }
    }

    return onlineUsers;
  }
}

export default UserManager;
