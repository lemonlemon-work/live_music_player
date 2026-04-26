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
}

function extractTypeDefinitions(content: string): Map<string, TypeDefinition> {
  const types = new Map<string, TypeDefinition>();
  const lines = content.split('\n');
  
  const interfaceRegex = /^export interface (\w+)/;
  const typeRegex = /^export type (\w+)/;
  
  let currentType: TypeDefinition | null = null;
  let braceCount = 0;
  let inMultilineComment = false;
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmedLine = line.trim();
    
    if (trimmedLine.startsWith('/*')) {
      inMultilineComment = true;
    }
    if (trimmedLine.endsWith('*/') || trimmedLine.includes('*/')) {
      inMultilineComment = false;
    }
    if (inMultilineComment) continue;
    
    if (trimmedLine.startsWith('//') || trimmedLine === '') continue;
    
    const interfaceMatch = trimmedLine.match(interfaceRegex);
    const typeMatch = trimmedLine.match(typeRegex);
    
    if (interfaceMatch || typeMatch) {
      if (currentType && braceCount === 0) {
        types.set(currentType.name, currentType);
      }
      
      const typeName = interfaceMatch ? interfaceMatch[1] : typeMatch![1];
      currentType = {
        name: typeName,
        content: '',
        startLine: i + 1
      };
      braceCount = 0;
    }
    
    if (currentType) {
      currentType.content += line + '\n';
      
      for (const char of line) {
        if (char === '{') braceCount++;
        if (char === '}') braceCount--;
      }
      
      if (braceCount === 0 && !line.includes('{')) {
        if (trimmedLine.startsWith('}') || trimmedLine === '' || 
            trimmedLine.startsWith('export interface') || trimmedLine.startsWith('export type')) {
          types.set(currentType.name, currentType);
          currentType = null;
        }
      }
    }
  }
  
  if (currentType) {
    types.set(currentType.name, currentType);
  }
  
  return types;
}

function normalizeTypeContent(content: string): string {
  return content
    .replace(/\s+/g, ' ')
    .replace(/\s*([{}:;,])\s*/g, '$1')
    .replace(/;}/g, '}')
    .trim();
}

function compareTypes(
  sharedTypes: Map<string, TypeDefinition>,
  targetTypes: Map<string, TypeDefinition>,
  targetName: string
): { errors: string[]; warnings: string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];
  
  for (const typeName of SHARED_TYPE_NAMES) {
    const sharedType = sharedTypes.get(typeName);
    const targetType = targetTypes.get(typeName);
    
    if (!sharedType) {
      warnings.push(`⚠️ 共用类型定义中未找到 ${typeName}`);
      continue;
    }
    
    if (!targetType) {
      errors.push(`❌ ${targetName} 中缺少共用类型: ${typeName}`);
      continue;
    }
    
    const sharedNormalized = normalizeTypeContent(sharedType.content);
    const targetNormalized = normalizeTypeContent(targetType.content);
    
    if (sharedNormalized !== targetNormalized) {
      errors.push(`❌ ${targetName} 中类型 ${typeName} 与共用定义不一致`);
      errors.push(`   共用定义 (行 ${sharedType.startLine}):`);
      errors.push(`   ${sharedType.content.trim().split('\n').slice(0, 3).join('\n   ')}${sharedType.content.trim().split('\n').length > 3 ? '\n   ...' : ''}`);
      errors.push(`   ${targetName} 定义 (行 ${targetType.startLine}):`);
      errors.push(`   ${targetType.content.trim().split('\n').slice(0, 3).join('\n   ')}${targetType.content.trim().split('\n').length > 3 ? '\n   ...' : ''}`);
    }
  }
  
  return { errors, warnings };
}

function main() {
  console.log('========================================');
  console.log('  类型一致性检查');
  console.log('========================================\n');
  
  if (!fs.existsSync(SHARED_TYPES_PATH)) {
    console.error(`❌ 共用类型文件不存在: ${SHARED_TYPES_PATH}`);
    process.exit(1);
  }
  
  if (!fs.existsSync(BACKEND_TYPES_PATH)) {
    console.error(`❌ 后端类型文件不存在: ${BACKEND_TYPES_PATH}`);
    process.exit(1);
  }
  
  if (!fs.existsSync(FRONTEND_TYPES_PATH)) {
    console.error(`❌ 前端类型文件不存在: ${FRONTEND_TYPES_PATH}`);
    process.exit(1);
  }
  
  const sharedContent = fs.readFileSync(SHARED_TYPES_PATH, 'utf-8');
  const backendContent = fs.readFileSync(BACKEND_TYPES_PATH, 'utf-8');
  const frontendContent = fs.readFileSync(FRONTEND_TYPES_PATH, 'utf-8');
  
  const sharedTypes = extractTypeDefinitions(sharedContent);
  const backendTypes = extractTypeDefinitions(backendContent);
  const frontendTypes = extractTypeDefinitions(frontendContent);
  
  console.log(`📊 解析结果:`);
  console.log(`   共用类型: ${sharedTypes.size} 个`);
  console.log(`   后端类型: ${backendTypes.size} 个`);
  console.log(`   前端类型: ${frontendTypes.size} 个\n`);
  
  const backendResult = compareTypes(sharedTypes, backendTypes, '后端');
  const frontendResult = compareTypes(sharedTypes, frontendTypes, '前端');
  
  const allErrors = [...backendResult.errors, ...frontendResult.errors];
  const allWarnings = [...backendResult.warnings, ...frontendResult.warnings];
  
  if (allWarnings.length > 0) {
    console.log('⚠️ 警告信息:');
    for (const warning of allWarnings) {
      console.log(warning);
    }
    console.log('');
  }
  
  if (allErrors.length > 0) {
    console.log('❌ 类型不一致错误:');
    for (const error of allErrors) {
      console.log(error);
    }
    console.log('');
    console.log('========================================');
    console.log(`  检查失败: 发现 ${allErrors.length} 个错误`);
    console.log('========================================');
    console.log('\n💡 建议:');
    console.log('   1. 修改 shared/types/index.ts 中的共用类型定义');
    console.log('   2. 运行 npm run sync-types 同步到前后端');
    console.log('   3. 或手动修改前后端类型文件使其一致');
    process.exit(1);
  } else {
    console.log('✅ 所有共用类型定义一致！');
    console.log('');
    console.log('========================================');
    console.log('  检查通过 ✓');
    console.log('========================================');
    process.exit(0);
  }
}

main();
