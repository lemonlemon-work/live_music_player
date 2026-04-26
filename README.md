# 🎵 直播间点歌系统

一个前后端协同的音乐播放器系统，为直播间提供点歌服务。

## ✨ 功能特性

- 📚 **曲目库**：自动读取本地指定文件夹下的音乐文件
- 🎶 **播放列表**：用户可从曲目库添加歌曲到播放列表
- ▶️ **播放控制**：播放、暂停、恢复、停止、上一首、下一首
- 📊 **实时同步**：WebSocket 长连接实时同步播放状态和进度
- ❤️ **心跳机制**：自动检测连接状态，断开时禁用操作
- 🔄 **自动重连**：连接断开后自动尝试重连
- 🔧 **TypeScript**：完整的类型定义和类型安全
- 👤 **用户模块**：用户注册、登录、登出
- 🔐 **权限控制**：普通用户和管理员权限分离
- 🚫 **用户禁用**：管理员可禁用特定用户
- 📋 **操作日志**：记录所有用户操作并持久化
- 🎤 **点歌记录**：播放列表显示点歌用户信息

## 📁 项目结构

```
live_music_player/
├── backend/                    # 后端服务
│   ├── dist/                   # 编译输出目录
│   ├── music/                  # 音乐文件存放目录
│   ├── src/                    # 源代码
│   │   ├── types/              # 类型定义
│   │   │   └── index.ts
│   │   ├── routes/             # API 路由
│   │   │   └── api.ts
│   │   ├── server.ts           # 服务器入口
│   │   ├── musicPlayer.ts      # 音乐播放器核心
│   │   ├── playlistManager.ts  # 播放列表管理
│   │   └── websocketHandler.ts # WebSocket 处理
│   ├── package.json
│   └── tsconfig.json
├── frontend/                   # 前端界面
│   ├── dist/                   # 编译输出目录
│   ├── src/                    # 源代码
│   │   ├── types/              # 类型定义
│   │   │   └── index.ts
│   │   └── app.ts              # 前端应用
│   ├── index.html
│   ├── style.css
│   ├── package.json
│   └── tsconfig.json
├── .gitignore
└── README.md
```

## 🚀 快速开始

### 前置要求

- Node.js 18+
- npm 或 yarn
- **FFmpeg（包含 ffplay）**：用于音频播放

#### 安装 FFmpeg

**Windows**：
1. 从 https://www.gyan.dev/ffmpeg/builds/ 下载 "full" 版本
2. 解压后将 `bin` 目录添加到系统 PATH
3. 验证安装：在命令行运行 `ffplay -version`

**Mac**：
```bash
brew install ffmpeg
```

**Linux**：
```bash
sudo apt-get install ffmpeg
```

### 安装依赖

#### 后端

```bash
cd backend
npm install
```

#### 前端

```bash
cd frontend
npm install
```

### 添加音乐文件

将音乐文件放入 `backend/music/` 目录。

支持的音频格式：
- MP3 (`.mp3`)
- WAV (`.wav`)
- OGG (`.ogg`)
- FLAC (`.flac`)
- AAC (`.aac`)
- M4A (`.m4a`)

### 构建项目

#### 构建后端

```bash
cd backend
npm run build
```

编译输出到 `backend/dist/` 目录。

#### 构建前端

```bash
cd frontend
npm run build
```

编译输出到 `frontend/dist/` 目录。

### 启动服务

#### 启动后端

```bash
cd backend
npm start
```

后端服务运行在 `http://localhost:3000`

#### 启动前端

在 `frontend` 目录下启动静态服务器：

```bash
cd frontend
python -m http.server 8080
```

或使用其他静态服务器，如 `http-server`、`live-server` 等。

然后在浏览器中访问 `http://localhost:8080`

### 默认管理员账户

系统首次启动时会自动创建默认管理员账户：

- **用户名**：`admin`
- **密码**：`admin123`

> ⚠️ 安全提示：首次登录后请及时修改密码或创建新的管理员账户。

### 用户角色说明

- **普通用户**：可以注册、登录、点歌、播放控制
- **管理员**：拥有普通用户权限，额外可以：
  - 查看所有用户列表
  - 禁用/解禁用户
  - 删除用户
  - 查看操作日志
  - 查看系统统计

## 📡 API 接口

### 认证说明

需要登录的接口需要在请求头中携带 Bearer Token：

```
Authorization: Bearer <token>
```

### 用户相关 API

| 方法 | 路径 | 描述 | 权限 |
|------|------|------|------|
| POST | `/api/user/register` | 用户注册 | 公开 |
| POST | `/api/user/login` | 用户登录 | 公开 |
| POST | `/api/user/logout` | 用户登出 | 需登录 |
| GET | `/api/user/me` | 获取当前用户信息 | 需登录 |

### 管理员 API

| 方法 | 路径 | 描述 | 权限 |
|------|------|------|------|
| GET | `/api/admin/users` | 获取所有用户列表 | 管理员 |
| POST | `/api/admin/user/status` | 修改用户禁用状态 | 管理员 |
| DELETE | `/api/admin/user/:userId` | 删除用户 | 管理员 |
| GET | `/api/admin/logs` | 获取操作日志 | 管理员 |
| GET | `/api/admin/stats` | 获取系统统计 | 管理员 |

### 播放控制 API

| 方法 | 路径 | 描述 | 权限 |
|------|------|------|------|
| GET | `/api/tracks` | 获取所有可用曲目 | 公开 |
| GET | `/api/playlist` | 获取播放列表 | 公开 |
| POST | `/api/playlist/add` | 添加曲目到播放列表 | 需登录 |
| POST | `/api/playlist/remove` | 从播放列表移除曲目 | 需登录 |
| POST | `/api/playlist/clear` | 清空播放列表 | 需登录 |
| GET | `/api/player/status` | 获取播放器状态 | 公开 |
| POST | `/api/player/play` | 播放指定歌曲 | 需登录 |
| POST | `/api/player/pause` | 暂停播放 | 需登录 |
| POST | `/api/player/resume` | 恢复播放 | 需登录 |
| POST | `/api/player/stop` | 停止播放 | 需登录 |
| GET | `/api/status` | 获取完整状态 | 公开 |
| GET | `/health` | 健康检查 | 公开 |

#### 请求示例

**播放指定歌曲**：
```json
POST /api/player/play
Content-Type: application/json

{
  "playlistId": 1234567890
}
```

**从指定位置播放**：
```json
POST /api/player/play
Content-Type: application/json

{
  "playlistId": 1234567890,
  "startTime": 30
}
```

**添加到播放列表**：
```json
POST /api/playlist/add
Content-Type: application/json

{
  "trackId": 1
}
```

### WebSocket 消息

| 消息类型 | 方向 | 描述 |
|----------|------|------|
| `init` | 服务器→客户端 | 初始状态同步 |
| `heartbeat` | 客户端→服务器 | 心跳包 |
| `heartbeat_ack` | 服务器→客户端 | 心跳确认 |
| `play` | 服务器→客户端 | 播放开始通知 |
| `pause` | 服务器→客户端 | 暂停通知 |
| `resume` | 服务器→客户端 | 恢复播放通知 |
| `stop` | 服务器→客户端 | 停止播放通知 |
| `progress` | 服务器→客户端 | 播放进度更新 |
| `trackEnd` | 服务器→客户端 | 曲目播放结束 |
| `playlist_update` | 服务器→客户端 | 播放列表更新 |
| `error` | 服务器→客户端 | 错误通知 |

## 🎯 核心类型定义

### Track（曲目）

```typescript
interface Track {
  id: number;           // 曲目库中的唯一 ID
  filename: string;     // 文件名
  title: string;        // 标题（不带扩展名）
  duration: number;     // 时长（秒）
  playlistId?: number;  // 播放列表中的 ID（仅在播放列表中）
}
```

### PlayerStatus（播放器状态）

```typescript
interface PlayerStatus {
  isPlaying: boolean;
  isPaused: boolean;
  currentTrack: Track | null;
  currentTime: number;
  duration: number;
  ffplayAvailable: boolean;
}
```

## 🔧 开发模式

### 后端开发

```bash
cd backend
npm run build:watch
```

在另一个终端运行：
```bash
npm start
```

或安装 `nodemon` 后使用：
```bash
npm run dev
```

### 前端开发

```bash
cd frontend
npm run build:watch
```

然后刷新浏览器页面或使用自动刷新工具。

## 📝 注意事项

1. **ffplay 依赖**：音乐播放依赖 ffplay，请确保已安装完整的 FFmpeg
2. **音频格式**：ffplay 支持多种音频格式，建议使用 MP3 或 WAV
3. **音乐目录**：音乐文件必须放在 `backend/music/` 目录下
4. **TypeScript**：修改源代码后需要重新构建才能生效

## 🐛 常见问题

### Q1: 运行 `npm run build` 报错 "找不到 tsconfig.json"

**原因**：`tsconfig.json` 应该放在项目根目录，不是 `src/` 目录。

**解决方案**：确保 `tsconfig.json` 在以下位置：
- 后端：`backend/tsconfig.json`
- 前端：`frontend/tsconfig.json`

### Q2: 运行时提示 "ffplay not found"

**原因**：系统中没有安装 FFmpeg 或 ffplay 不在 PATH 中。

**解决方案**：安装完整的 FFmpeg 并确保 ffplay 在系统 PATH 中。

### Q3: 播放按钮点击没有反应

**可能原因**：
1. 前端未连接到后端
2. 播放列表为空
3. 音乐文件格式不支持

**解决方案**：
1. 检查浏览器控制台是否有连接错误
2. 确保播放列表中有歌曲
3. 尝试使用 MP3 或 WAV 格式的音乐文件

### Q4: 暂停后恢复播放从头开始

**原因**：ffplay 不支持暂停后继续播放，而是使用 `-ss` 参数从指定位置重新开始播放。

**注意**：这是预期行为，系统会记住暂停位置并从该位置重新开始播放。

## 📄 许可证

MIT License

## 👥 作者

Live Music Player Team
