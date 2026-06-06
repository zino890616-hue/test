import fs from 'fs';
import { getFileStructure } from '../src/lib/parser/rule-engine';
import { generateRuleFromAI } from '../src/lib/ai/rule-generator';

async function test() {
  const fileBuffer = fs.readFileSync('/Users/zsz/Desktop/demos/黔寨寨贵州烙锅（鞍山店）常温.pdf');
  // Mock File object
  const file = new File([fileBuffer], '黔寨寨贵州烙锅（鞍山店）常温.pdf', { type: 'application/pdf' });
  const structure = await getFileStructure(file, file.name);
  
  const apiKey = 'AIzaSyBYqiEiJlVzR6RuvWo-fdIL-iVLT0iTCjs';
  const baseUrl = 'https://generativelanguage.googleapis.com/v1beta/openai';
  const model = 'gemini-2.5-flash';
  
  const endpoint = `${baseUrl}/chat/completions`;
  const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: `你是一个专业的数据解析规则生成助手。你的任务是分析文件结构，并生成一套解析规则配置（JSON格式），用于将各种格式的出库单/配送单文件解析为结构化的运单数据。

你需要分析的字段映射目标：
- externalCode: 外部编码
- storeName: 收货门店名称
- receiverName: 收件人姓名
- receiverPhone: 收件人电话
- receiverAddress: 收件人地址
- skuCode: SKU物品编码
- skuName: SKU物品名称
- quantity: 发货数量
- spec: 规格型号
- remark: 备注

规则配置格式说明：
1. skipRows: 跳过的干扰行数
2. headerRowIndex: 表头所在行号
3. fieldMappings: 字段映射数组，每项包含 source（源列名）和 target（目标字段名）
4. textParsing: 纯文本解析（Word/PDF无表格时使用）

请仅返回 JSON 格式的规则配置，不要返回其他内容。` },
          {
            role: 'user',
            content: `文件名: ${file.name}\n\n文件结构分析结果:\n${structure}\n\n请分析以上文件结构，生成解析规则配置（JSON格式）。`,
          },
        ],
        temperature: 0.1,
      }),
    });
    
  const data = await res.json();
  console.log('AI Response:', data.choices[0].message.content);
}
test();
