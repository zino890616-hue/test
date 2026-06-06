import fs from 'fs';
import { getFileStructure } from '../src/lib/parser/rule-engine';

const AI_SYSTEM_PROMPT = `你是一个专业的数据解析规则生成助手。你的任务是分析文件结构，并生成一套解析规则配置（JSON格式），用于将各种格式的出库单/配送单文件解析为结构化的运单数据。

你需要分析的字段映射目标：
- externalCode: 外部编码（如配送单号、配送单编号）
- storeName: 收货门店名称
- receiverName: 收件人姓名
- receiverPhone: 收件人电话
- receiverAddress: 收件人地址
- skuCode: SKU物品编码
- skuName: SKU物品名称
- quantity: 发货数量（必须为正数）
- spec: 规格型号
- remark: 备注

规则配置格式说明：
1. skipRows: 跳过的干扰行数（从顶部开始）
2. headerRowIndex: 表头所在行号（从1开始）
3. fieldMappings: 字段映射数组，每项包含 source（源列名）和 target（目标字段名）
4. footerExtraction: 尾部信息提取（当收货人信息在数据区下方时使用）
5. aggregation: 跨行聚合（当同一单号多行共享收货人信息时使用）
6. matrixTranspose: 矩阵转置（当门店/日期作为列头横向排列时使用）
7. cardParsing: 卡片式解析（当数据是卡片式堆叠时使用）
8. multiSheet: 多Sheet合并
9. textParsing: 纯文本解析（Word/PDF无表格时使用）
10. compoundCell: 复合单元格拆分

请根据文件结构分析，生成最合适的规则配置。对于不确定的映射，请设置 confidence 字段（0-1之间的小数）表示你的置信度。

请仅返回 JSON 格式的规则配置，不要返回其他内容。`;

async function test() {
  const fileBuffer = fs.readFileSync('/Users/zsz/Desktop/demos/黔寨寨贵州烙锅（鞍山店）常温.pdf');
  const file = new File([fileBuffer], '黔寨寨贵州烙锅（鞍山店）常温.pdf', { type: 'application/pdf' });
  const structure = await getFileStructure(file, file.name);
  
  const apiKey = 'AIzaSyBYqiEiJlVzR6RuvWo-fdIL-iVLT0iTCjs';
  const baseUrl = 'https://generativelanguage.googleapis.com/v1beta/openai';
  const model = 'gemini-2.5-flash';
  
  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: AI_SYSTEM_PROMPT },
        { role: 'user', content: `分析此文件结构并生成 JSON 解析规则：\n${structure}` }
      ]
    })
  });
  
  const data = await res.json();
  const rawContent = data.choices[0].message.content;
  fs.writeFileSync('tests/raw_ai_out.txt', rawContent);
  console.log('Written raw output with real prompt to tests/raw_ai_out.txt. Length:', rawContent.length);
}
test();
