import fs from 'fs';
import path from 'path';
import { parseFile } from '../src/lib/parser/rule-engine';
import type { ParsingRule, PreviewRow } from '../src/types';

const demosDir = '/Users/zsz/Desktop/demos';

// 针对 6 种特殊文件的精确解析规则定义
export const rules: Record<string, ParsingRule> = {
  '12.25海口龙湖天街-配送发货单PS2512220005001(1).xlsx': {
    name: '黎明屯样式',
    description: '散落尾部测试',
    fileType: 'excel',
    skipRows: 3,
    headerRowIndex: 4,
    fieldMappings: [
      { source: '物品编码', target: 'skuCode' },
      { source: '物品名称', target: 'skuName' },
      { source: '发货数量', target: 'quantity' },
    ],
    footerExtraction: {
      enabled: true,
      patterns: [
        { field: 'receiverName', pattern: '收货人\\s*[:：]\\s*(.*)' },
        { field: 'receiverPhone', pattern: '(收货电话|联系电话)\\s*[:：]?\\s*(.*)' },
        { field: 'receiverAddress', pattern: '收货地址\\s*[:：]\\s*(.*)' }
      ]
    }
  },
  '湖南仓.xlsx': {
    name: '湖南仓',
    description: '跨行聚合测试',
    fileType: 'excel',
    skipRows: 1,
    headerRowIndex: 2,
    fieldMappings: [
      { source: '配送单号', target: 'externalCode' },
      { source: '物品编码', target: 'skuCode' },
      { source: '物品名称', target: 'skuName' },
      { source: '发货数量', target: 'quantity' },
      { source: '收货人', target: 'receiverName' },
      { source: '收货电话', target: 'receiverPhone' },
      { source: '收货地址', target: 'receiverAddress' },
    ],
    aggregation: {
      enabled: true,
      groupByField: 'externalCode',
      sharedFields: ['receiverName', 'receiverPhone', 'receiverAddress']
    }
  },
  '欢乐牧场模板0430.xlsx': {
    name: '欢乐牧场',
    description: '矩阵转置测试',
    fileType: 'excel',
    skipRows: 0,
    headerRowIndex: 2,
    fieldMappings: [
      { source: 'SKU条码', target: 'skuCode' },
      { source: 'SKU名称', target: 'skuName' },
      { source: '规格', target: 'spec' }
    ],
    matrixTranspose: {
      enabled: true,
      headerRow: 1,
      keyColumns: ['skuCode', 'skuName'],
      valueField: 'quantity'
    }
  },
  '多门店分Sheet出库单.xlsx': {
    name: '多门店分Sheet',
    description: '多Sheet提取测试',
    fileType: 'excel',
    skipRows: 0,
    headerRowIndex: 4,
    fieldMappings: [
      { source: '物品编码', target: 'skuCode' },
      { source: '物品名称', target: 'skuName' },
      { source: '出库数量', target: 'quantity' },
      { source: 'sheetName', target: 'storeName' }
    ],
    multiSheet: {
      enabled: true,
      sheetNames: []
    }
  },
  '门店调拨单-卡片式.xlsx': {
    name: '卡片式',
    description: '卡片边界解析测试',
    fileType: 'excel',
    skipRows: 0,
    headerRowIndex: 1,
    fieldMappings: [
      { source: '物品编码', target: 'skuCode' },
      { source: '名称', target: 'skuName' },
      { source: '数量', target: 'quantity' }
    ],
    cardParsing: {
      enabled: true,
      boundaryPattern: '▶ 调拨记录'
    }
  },
  '黔寨寨贵州烙锅（鞍山店）常温.pdf': {
    name: 'PDF解析',
    description: '纯文本正则提取测试',
    fileType: 'pdf',
    skipRows: 0,
    headerRowIndex: 1,
    fieldMappings: [
      { source: 'skuCode', target: 'skuCode' },
      { source: 'skuName', target: 'skuName' },
      { source: 'quantity', target: 'quantity' }
    ],
    textParsing: {
      enabled: true,
      recordSeparator: '\\n',
      fieldPatterns: [
        { field: 'skuCode', pattern: '(ZBWP\\d{4})' },
        { field: 'skuName', pattern: 'ZBWP\\d{4}\\s+([^\\s]+)' },
        { field: 'quantity', pattern: '\\s+(\\d+)\\s*$' }
      ]
    },
    footerExtraction: {
      enabled: true,
      patterns: [
        { field: 'storeName', pattern: '收货机构\\s*[:：]\\s*([^\\s]+)' },
        { field: 'receiverName', pattern: '收货人\\s*[:：]\\s*([^\\s]+)' },
        { field: 'receiverPhone', pattern: '收货电话\\s*[:：]\\s*([^\\s]+)' },
        { field: 'receiverAddress', pattern: '收货地址\\s*[:：]\\s*(.*)' }
      ]
    }
  }
};

async function verifyFiles() {
  const files = Object.keys(rules);
  let allPassed = true;

  for (const fileName of files) {
    const filePath = path.join(demosDir, fileName);
    if (!fs.existsSync(filePath)) {
      console.log(`[跳过] 找不到文件: ${fileName}`);
      continue;
    }
    
    const buffer = fs.readFileSync(filePath);
    const rule = rules[fileName];
    
    console.log(`\n[测试] 解析文件: ${fileName}`);
    try {
      const rows = await parseFile(buffer, rule, fileName);
      console.log(`  ✓ 成功解析出 ${rows.length} 行数据`);
      
      if (rows.length === 0) {
        console.error(`  ✗ 错误：未提取到任何数据`);
        allPassed = false;
        continue;
      }
      
      // 验证第一行数据是否提取了正确的字段
      const firstRow = rows[0];
      console.log(`  示例数据: SKU=${firstRow.skuCode}, Name=${firstRow.skuName}, Qty=${firstRow.quantity}`);
      
      if (!firstRow.skuCode && !firstRow.skuName && !firstRow.quantity) {
         console.error(`  ✗ 错误：核心字段未正确提取`);
         console.log('  原始行：', firstRow);
         allPassed = false;
      }

      // 执行业务数据多层次校验
      const { validateRows } = require('../src/lib/validation');
      const validatedRows = validateRows(rows);
      let rowErrorCount = 0;
      validatedRows.forEach((row: any) => {
        if (row._errors && row._errors.length > 0) {
          rowErrorCount += row._errors.length;
        }
      });

      if (rowErrorCount > 0) {
        console.error(`  ✗ 校验失败：发现 ${rowErrorCount} 个数据验证错误`);
        allPassed = false;
      } else {
        console.log(`  ✓ 校验成功：0 数据验证错误`);
      }
      
    } catch (e) {
      console.error(`  ✗ 异常:`, e);
      allPassed = false;
    }
  }
  
  if (allPassed) {
    console.log('\n✅ 所有文件解析验证通过！核心提取引擎完美运作！');
  } else {
    console.log('\n❌ 存在解析失败的文件，需修复 bugs');
  }
}

verifyFiles().catch(console.error);
