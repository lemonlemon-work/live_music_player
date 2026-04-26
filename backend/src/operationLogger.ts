import type { OperationLog, UserSession } from './types';
import * as fs from 'fs';
import * as path from 'path';

export interface LogAction {
  action: string;
  targetType?: string;
  targetId?: number;
  details?: Record<string, unknown>;
}

export class OperationLogger {
  private logs: Map<number, OperationLog>;
  private nextLogId: number;
  private logFilePath: string;
  private readonly MAX_LOGS_IN_MEMORY: number = 10000;

  constructor(logDir?: string) {
    this.logs = new Map();
    this.nextLogId = 1;
    
    if (logDir) {
      if (!fs.existsSync(logDir)) {
        fs.mkdirSync(logDir, { recursive: true });
      }
      this.logFilePath = path.join(logDir, 'operations.log');
    } else {
      this.logFilePath = '';
    }
  }

  log(
    session: UserSession | null,
    action: string,
    targetType?: string,
    targetId?: number,
    details?: Record<string, unknown>
  ): OperationLog {
    const log: OperationLog = {
      id: this.nextLogId++,
      userId: session?.userId ?? 0,
      username: session?.username ?? 'anonymous',
      ip: session?.ip ?? 'unknown',
      action,
      targetType,
      targetId,
      details,
      timestamp: Date.now()
    };

    this.logs.set(log.id, log);

    if (this.logs.size > this.MAX_LOGS_IN_MEMORY) {
      const oldestId = Math.min(...this.logs.keys());
      this.logs.delete(oldestId);
    }

    this.writeToFile(log);

    console.log(`[OperationLogger] [${log.username}@${log.ip}] ${action}` + 
      (targetType ? ` - ${targetType}:${targetId}` : '') +
      (details ? ` - ${JSON.stringify(details)}` : ''));

    return log;
  }

  private writeToFile(log: OperationLog): void {
    if (!this.logFilePath) return;

    try {
      const logLine = JSON.stringify({
        id: log.id,
        userId: log.userId,
        username: log.username,
        ip: log.ip,
        action: log.action,
        targetType: log.targetType,
        targetId: log.targetId,
        details: log.details,
        timestamp: log.timestamp,
        timestampFormatted: new Date(log.timestamp).toISOString()
      }) + '\n';

      fs.appendFileSync(this.logFilePath, logLine, 'utf8');
    } catch (error) {
      console.error('[OperationLogger] Failed to write log to file:', error);
    }
  }

  getLogs(options?: {
    userId?: number;
    username?: string;
    action?: string;
    targetType?: string;
    startTime?: number;
    endTime?: number;
    limit?: number;
  }): OperationLog[] {
    let result = Array.from(this.logs.values());

    if (options) {
      if (options.userId !== undefined) {
        result = result.filter(log => log.userId === options.userId);
      }
      
      if (options.username) {
        result = result.filter(log => 
          log.username.toLowerCase().includes(options.username!.toLowerCase())
        );
      }
      
      if (options.action) {
        result = result.filter(log => 
          log.action.toLowerCase().includes(options.action!.toLowerCase())
        );
      }
      
      if (options.targetType) {
        result = result.filter(log => log.targetType === options.targetType);
      }
      
      if (options.startTime !== undefined) {
        result = result.filter(log => log.timestamp >= options.startTime!);
      }
      
      if (options.endTime !== undefined) {
        result = result.filter(log => log.timestamp <= options.endTime!);
      }
    }

    result.sort((a, b) => b.timestamp - a.timestamp);

    if (options?.limit && options.limit > 0) {
      result = result.slice(0, options.limit);
    }

    return result;
  }

  getRecentLogs(limit: number = 100): OperationLog[] {
    return this.getLogs({ limit });
  }

  getLogsByUser(userId: number, limit?: number): OperationLog[] {
    return this.getLogs({ userId, limit });
  }

  getLogsByAction(action: string, limit?: number): OperationLog[] {
    return this.getLogs({ action, limit });
  }

  getStatistics(startTime?: number, endTime?: number): {
    totalLogs: number;
    uniqueUsers: number;
    actionCounts: Record<string, number>;
    topUsers: Array<{ username: string; count: number }>;
  } {
    const logs = this.getLogs({ startTime, endTime });
    
    const uniqueUsers = new Set<number>();
    const actionCounts: Record<string, number> = {};
    const userCounts: Record<string, number> = {};

    for (const log of logs) {
      uniqueUsers.add(log.userId);
      
      actionCounts[log.action] = (actionCounts[log.action] || 0) + 1;
      
      userCounts[log.username] = (userCounts[log.username] || 0) + 1;
    }

    const topUsers = Object.entries(userCounts)
      .map(([username, count]) => ({ username, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    return {
      totalLogs: logs.length,
      uniqueUsers: uniqueUsers.size,
      actionCounts,
      topUsers
    };
  }

  clearLogs(): void {
    this.logs.clear();
    console.log('[OperationLogger] All logs cleared from memory');
  }
}

export default OperationLogger;
