import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';

const PROJECT_ROOT = path.join(__dirname, '..');

const FILES_TO_COMPARE = [
  {
    name: '共用类型定义',
    path: path.join(PROJECT_ROOT, 'shared', 'types', 'index.ts'),
    shortPath: 'shared/types/index.ts'
  },
  {
    name: '后端共用类型',
    path: path.join(PROJECT_ROOT, 'backend', 'src', 'types', 'shared.ts'),
    shortPath: 'backend/src/types/shared.ts'
  },
  {
    name: '前端共用类型',
    path: path.join(PROJECT_ROOT, 'frontend', 'src', 'types', 'shared.ts'),
    shortPath: 'frontend/src/types/shared.ts'
  }
];

function normalizeContent(content: string): string {
  return content
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .trim();
}

function getFileHash(content: string): string {
  return crypto.createHash('md5').update(content).digest('hex');
}

function findFirstDifference(content1: string, content2: string): { line: number; char: number } | null {
  const lines1 = content1.split('\n');
  const lines2 = content2.split('\n');
  
  const maxLines = Math.max(lines1.length, lines2.length);
  
  for (let i = 0; i < maxLines; i++) {
    const line1 = lines1[i] || '';
    const line2 = lines2[i] || '';
    
    if (line1 !== line2) {
      const minLen = Math.min(line1.length, line2.length);
      let charPos = 0;
      for (let j = 0; j < minLen; j++) {
        if (line1[j] !== line2[j]) {
          charPos = j;
          break;
        }
        charPos = j + 1;
      }
      return { line: i + 1, char: charPos + 1 };
    }
  }
  
  return null;
}

function main() {
  console.log('========================================');
  console.log('  类型一致性检查');
  console.log('========================================\n');
  
  console.log('📋 检查文件列表:');
  for (const file of FILES_TO_COMPARE) {
    console.log(`   ${file.shortPath}`);
  }
  console.log('');
  
  for (const file of FILES_TO_COMPARE) {
    if (!fs.existsSync(file.path)) {
      console.error(`❌ 文件不存在: ${file.shortPath}`);
      process.exit(1);
    }
  }
  
  const fileContents: Array<{ name: string; shortPath: string; content: string; hash: string }> = [];
  
  for (const file of FILES_TO_COMPARE) {
    const rawContent = fs.readFileSync(file.path, 'utf-8');
    const normalizedContent = normalizeContent(rawContent);
    const hash = getFileHash(normalizedContent);
    
    fileContents.push({
      name: file.name,
      shortPath: file.shortPath,
      content: normalizedContent,
      hash: hash
    });
  }
  
  console.log('📊 文件信息:');
  for (const file of fileContents) {
    const lineCount = file.content.split('\n').length;
    console.log(`   ${file.shortPath}: ${lineCount} 行, MD5: ${file.hash}`);
  }
  console.log('');
  
  const reference = fileContents[0];
  const errors: string[] = [];
  
  for (let i = 1; i < fileContents.length; i++) {
    const current = fileContents[i];
    
    if (current.hash !== reference.hash) {
      errors.push(`❌ ${current.shortPath} 与 ${reference.shortPath} 不一致`);
      
      const diff = findFirstDifference(reference.content, current.content);
      if (diff) {
        errors.push(`   第一个差异位置: 第 ${diff.line} 行, 第 ${diff.char} 个字符`);
        
        const refLines = reference.content.split('\n');
        const currLines = current.content.split('\n');
        
        if (diff.line <= refLines.length) {
          const refLine = refLines[diff.line - 1];
          const currLine = currLines[diff.line - 1] || '';
          
          errors.push(`   参考文件: "${refLine}"`);
          errors.push(`   当前文件: "${currLine}"`);
        }
      }
    }
  }
  
  if (errors.length > 0) {
    console.log('❌ 检查发现不一致:');
    for (const error of errors) {
      console.log(error);
    }
    console.log('');
    console.log('========================================');
    console.log(`  检查失败: 发现 ${errors.length} 个不一致`);
    console.log('========================================');
    console.log('\n💡 建议:');
    console.log('   1. 确定哪个文件是正确的（建议以 shared/types/index.ts 为准）');
    console.log('   2. 手动修改其他两个文件使其内容一致');
    console.log('   3. 注意：不要直接复制整个文件，因为格式可能有细微差异');
    console.log('   4. 修改完成后重新运行 npm run check-types 验证');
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
