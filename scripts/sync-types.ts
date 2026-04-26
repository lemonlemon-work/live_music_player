import * as fs from 'fs';
import * as path from 'path';

const PROJECT_ROOT = path.join(__dirname, '..');
const SHARED_TYPES_PATH = path.join(PROJECT_ROOT, 'shared', 'types', 'index.ts');
const BACKEND_TYPES_PATH = path.join(PROJECT_ROOT, 'backend', 'src', 'types', 'index.ts');
const FRONTEND_TYPES_PATH = path.join(PROJECT_ROOT, 'frontend', 'src', 'types', 'index.ts');

const SHARED_TYPE_NAMES = [
  'PublicUser',
  'RequestedBy',
  'Track',
  'PlayerStatus',
  'AddToPlaylistRequest',
  'RemoveFromPlaylistRequest',
  'PlayRequest',
  'ApiResponse',
  'TracksResponse',
  'PlaylistResponse',
  'RegisterRequest',
  'LoginRequest',
  'LoginResponse',
  'UpdateUserStatusRequest',
  'UserBanMessageData',
  'WebSocketMessage',
  'PlayMessageData',
  'PauseMessageData',
  'ResumeMessageData',
  'ProgressMessageData',
  'PlaylistUpdateMessageData',
  'InitMessageData',
  'ErrorMessageData',
  'HeartbeatMessageData',
  'HeartbeatAckMessageData',
  'PlayMessage',
  'PauseMessage',
  'ResumeMessage',
  'StopMessage',
  'ProgressMessage',
  'TrackEndMessage',
  'PlaylistUpdateMessage',
  'InitMessage',
  'ErrorMessage',
  'HeartbeatMessage',
  'HeartbeatAckMessage',
  'FullStatusResponse'
];

interface TypeDefinition {
  name: string;
  content: string;
  startLine: number;
  endLine: number;
}

function extractTypeDefinitions(content: string): Map<string, TypeDefinition> {
  const types = new Map<string, TypeDefinition>();
  const lines = content.split('\n');
  
  for (const typeName of SHARED_TYPE_NAMES) {
    const interfacePattern = new RegExp(`^export interface ${typeName}\\b`, 'm');
    const typePattern = new RegExp(`^export type ${typeName}\\b`, 'm');
    
    let startIndex = -1;
    let isInterface = false;
    
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (interfacePattern.test(line)) {
        startIndex = i;
        isInterface = true;
        break;
      }
      if (typePattern.test(line)) {
        startIndex = i;
        isInterface = false;
        break;
      }
    }
    
    if (startIndex === -1) continue;
    
    let endIndex = startIndex;
    let braceCount = 0;
    let foundStartBrace = false;
    
    for (let i = startIndex; i < lines.length; i++) {
      const line = lines[i];
      
      for (const char of line) {
        if (char === '{') {
          braceCount++;
          foundStartBrace = true;
        }
        if (char === '}') {
          braceCount--;
        }
      }
      
      if (foundStartBrace && braceCount === 0) {
        endIndex = i;
        break;
      }
      
      if (!isInterface && line.includes(';') && !foundStartBrace) {
        endIndex = i;
        break;
      }
    }
    
    const typeContent = lines.slice(startIndex, endIndex + 1).join('\n');
    
    types.set(typeName, {
      name: typeName,
      content: typeContent,
      startLine: startIndex + 1,
      endLine: endIndex + 1
    });
  }
  
  return types;
}

function readFile(filePath: string): string {
  if (!fs.existsSync(filePath)) {
    console.error(`❌ 文件不存在: ${filePath}`);
    process.exit(1);
  }
  return fs.readFileSync(filePath, 'utf-8');
}

function writeFile(filePath: string, content: string): void {
  fs.writeFileSync(filePath, content, 'utf-8');
}

function createBackup(filePath: string): string {
  const backupPath = filePath + '.backup.' + Date.now();
  fs.copyFileSync(filePath, backupPath);
  return backupPath;
}

function syncTypes(targetName: string, targetPath: string, sharedTypes: Map<string, TypeDefinition>): number {
  console.log(`\n📦 同步 ${targetName} 类型...`);
  
  const targetContent = readFile(targetPath);
  const targetTypes = extractTypeDefinitions(targetContent);
  
  let updatedCount = 0;
  let newContent = targetContent;
  
  const typeDefinitions: Array<{ name: string; startLine: number; endLine: number; content: string }> = [];
  
  for (const [typeName, sharedType] of sharedTypes) {
    const targetType = targetTypes.get(typeName);
    
    if (targetType) {
      if (targetType.content !== sharedType.content) {
        typeDefinitions.push({
          name: typeName,
          startLine: targetType.startLine,
          endLine: targetType.endLine,
          content: sharedType.content
        });
        updatedCount++;
        console.log(`   🔄 更新: ${typeName}`);
      } else {
        console.log(`   ✅ 已一致: ${typeName}`);
      }
    } else {
      console.log(`   ⚠️  ${targetName} 中未找到 ${typeName}，需要手动添加`);
    }
  }
  
  if (updatedCount > 0) {
    const lines = newContent.split('\n');
    typeDefinitions.sort((a, b) => b.startLine - a.startLine);
    
    for (const typeDef of typeDefinitions) {
      const startIdx = typeDef.startLine - 1;
      const endIdx = typeDef.endLine - 1;
      
      lines.splice(startIdx, endIdx - startIdx + 1, typeDef.content);
    }
    
    newContent = lines.join('\n');
    
    const backupPath = createBackup(targetPath);
    console.log(`   💾 创建备份: ${backupPath}`);
    
    writeFile(targetPath, newContent);
    console.log(`   ✅ ${targetName} 类型已同步`);
  }
  
  return updatedCount;
}

function main() {
  console.log('========================================');
  console.log('  类型同步工具');
  console.log('========================================\n');
  
  if (!fs.existsSync(SHARED_TYPES_PATH)) {
    console.error(`❌ 共用类型文件不存在: ${SHARED_TYPES_PATH}`);
    console.log('\n💡 请确保 shared/types/index.ts 存在');
    process.exit(1);
  }
  
  const sharedContent = readFile(SHARED_TYPES_PATH);
  const sharedTypes = extractTypeDefinitions(sharedContent);
  
  console.log(`📊 共用类型数量: ${sharedTypes.size} 个\n`);
  console.log('📋 共用类型列表:');
  for (const typeName of SHARED_TYPE_NAMES) {
    const hasType = sharedTypes.has(typeName);
    console.log(`   ${hasType ? '✅' : '❌'} ${typeName}`);
  }
  
  let totalUpdated = 0;
  
  totalUpdated += syncTypes('后端', BACKEND_TYPES_PATH, sharedTypes);
  totalUpdated += syncTypes('前端', FRONTEND_TYPES_PATH, sharedTypes);
  
  console.log('\n========================================');
  if (totalUpdated > 0) {
    console.log(`  同步完成: 更新了 ${totalUpdated} 个类型定义`);
  } else {
    console.log('  同步完成: 所有类型已一致 ✓');
  }
  console.log('========================================');
  
  console.log('\n💡 提示:');
  console.log('   - 备份文件已创建在原文件同目录');
  console.log('   - 如需恢复，可使用备份文件覆盖原文件');
  console.log('   - 建议运行 npm run check-types 验证同步结果');
}

main();
