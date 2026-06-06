import fs from 'fs';
import path from 'path';
import { parseFile, getFileStructure } from '../src/lib/parser/rule-engine';
import { generateRuleFromAI } from '../src/lib/ai/rule-generator';
import type { ParsingRule } from '../src/types';

const demosDir = '/Users/zsz/Desktop/demos';

async function runTests() {
  const files = fs.readdirSync(demosDir).filter(f => !f.startsWith('.'));
  console.log(`找到 ${files.length} 个演示文件，开始进行核心解析器集成测试...\n`);

  let passed = 0;

  for (const fileName of files) {
    const filePath = path.join(demosDir, fileName);
    const buffer = fs.readFileSync(filePath);
    
    console.log(`[测试] 正在处理: ${fileName}`);
    try {
      // 步骤 1：测试文件结构提取
      const structure = await getFileStructure(buffer, fileName);
      if (!structure || structure.length === 0) {
        throw new Error('无法提取文件结构');
      }
      console.log(`  ✓ 文件结构提取成功 (前30个字符: ${structure.substring(0, 30).replace(/\n/g, ' ')}...)`);

      // 步骤 2：测试 AI 规则生成 (由于没有配置真实的 API KEY，将返回 Fallback 规则)
      const { rule, warnings } = await generateRuleFromAI(structure, fileName);
      console.log(`  ✓ 规则生成成功 (包含 ${warnings.length} 条警告)`);

      // 步骤 3：应用规则测试解析引擎
      // 因为是 Fallback 规则，解析出来的数据可能不是最终的，但这能验证执行流和兼容性没有抛出异常
      const rows = await parseFile(buffer, rule, fileName);
      console.log(`  ✓ 文件解析执行流正常，解析出 ${rows.length} 行数据。`);

      passed++;
    } catch (error) {
      console.error(`  ✗ 测试失败:`, error);
    }
    console.log('-'.repeat(50));
  }

  console.log(`\n测试完成: 成功 ${passed}/${files.length}`);
}

runTests().catch(console.error);
