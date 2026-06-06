import fs from 'fs';
import path from 'path';

const demosDir = '/Users/zsz/Desktop/demos';
const API_BASE = 'http://localhost:3000/api';

const rules = [
  {
    name: '多门店分Sheet出库单解析',
    fileType: 'excel',
    config: {
      skipRows: 0,
      headerRowIndex: 4,
      fieldMappings: [
        { source: '物品编码', target: 'skuCode' },
        { source: '物品名称', target: 'skuName' },
        { source: '出库数量', target: 'quantity' },
        { source: 'sheetName', target: 'storeName' }
      ],
      multiSheet: { enabled: true, sheetNames: [] }
    }
  }
];

async function runApiTests() {
  console.log('=== 开始端到端 API 集成测试 ===\n');

  // 1. 测试创建规则 API
  console.log('[1] 测试 POST /api/rules - 创建规则');
  let ruleId = '';
  try {
    const res = await fetch(`${API_BASE}/rules`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(rules[0])
    });
    const data = await res.json();
    if (data.success && data.data.id) {
      ruleId = data.data.id;
      console.log(`  ✓ 规则创建成功，ID: ${ruleId}`);
    } else {
      throw new Error(data.error);
    }
  } catch (e) {
    console.error('  ✗ 规则创建失败:', e);
    return;
  }

  // 2. 测试解析 API
  console.log('\n[2] 测试 POST /api/parse - 文件上传并解析');
  const testFileName = '多门店分Sheet出库单.xlsx';
  const filePath = path.join(demosDir, testFileName);
  let parsedRows = [];
  try {
    const buffer = fs.readFileSync(filePath);
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    
    const formData = new FormData();
    formData.append('file', blob, testFileName);
    formData.append('action', 'parse');
    formData.append('rule', JSON.stringify(rules[0].config));

    const res = await fetch(`${API_BASE}/parse`, {
      method: 'POST',
      body: formData
    });
    
    const data = await res.json();
    if (data.success && data.data.rows) {
      parsedRows = data.data.rows;
      console.log(`  ✓ 文件解析成功，共解析出 ${data.data.total} 行数据`);
    } else {
      throw new Error(data.error);
    }
  } catch (e) {
    console.error('  ✗ 文件解析失败:', e);
    return;
  }

  // 3. 测试落库 API
  console.log('\n[3] 测试 POST /api/orders - 提交订单入库');
  try {
    const res = await fetch(`${API_BASE}/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rows: parsedRows })
    });
    const data = await res.json();
    if (data.success) {
      console.log(`  ✓ 订单提交入库成功: 成功 ${data.data.successCount} 条, 失败 ${data.data.failCount} 条，生成 ${data.data.totalOrders} 个运单记录`);
    } else {
      throw new Error(data.error);
    }
  } catch (e) {
    console.error('  ✗ 订单入库失败:', e);
  }

  // 4. 测试列表接口
  console.log('\n[4] 测试 GET /api/orders - 获取订单列表');
  try {
    const res = await fetch(`${API_BASE}/orders?page=1&pageSize=10`);
    const data = await res.json();
    if (data.success) {
      console.log(`  ✓ 订单查询成功，数据库中共有 ${data.data.total} 个运单`);
    } else {
      throw new Error(data.error);
    }
  } catch (e) {
    console.error('  ✗ 订单查询失败:', e);
  }

  console.log('\n=== API 集成测试圆满完成 ===');
}

runApiTests();
