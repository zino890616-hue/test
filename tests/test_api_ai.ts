import fs from 'fs';
import path from 'path';

const API_BASE = 'http://localhost:3000/api';

async function run() {
  console.log('=== 测试 API 路由 AI 生成规则接口 ===');
  const filePath = '/Users/zsz/Desktop/demos/黔寨寨贵州烙锅（鞍山店）常温.pdf';
  
  try {
    const buffer = fs.readFileSync(filePath);
    const blob = new Blob([buffer], { type: 'application/pdf' });
    
    const formData = new FormData();
    formData.append('file', blob, '黔寨寨贵州烙锅（鞍山店）常温.pdf');
    formData.append('action', 'generate-rule');
    
    console.log('正在向 API 发送请求...');
    const res = await fetch(`${API_BASE}/parse`, {
      method: 'POST',
      body: formData
    });
    
    console.log('API 返回状态码:', res.status);
    const data = await res.json();
    if (data.success) {
      console.log('✓ API 调用成功！');
      console.log('生成的规则名称:', data.data.rule.name);
      console.log('生成的规则详情:', JSON.stringify(data.data.rule, null, 2));
    } else {
      console.error('✗ API 返回失败:', data.error);
    }
  } catch (e) {
    console.error('✗ API 调用异常:', e);
  }
}

run();
