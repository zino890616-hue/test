import fs from 'fs';
import { getFileStructure } from '../src/lib/parser/rule-engine';
import { generateRuleFromAI } from '../src/lib/ai/rule-generator';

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
        { role: 'system', content: `你是一个专业的数据解析规则生成助手。你的任务是分析文件结构，并生成一套解析规则配置（JSON格式）。请仅返回 JSON 格式，不要返回其他。` },
        { role: 'user', content: `分析此文件结构：\n${structure}` }
      ],
      max_tokens: 4000
    })
  });
  
  const data = await res.json();
  const content = data.choices[0].message.content;
  console.log('Content Length:', content.length);
  console.log('Finish Reason:', data.choices[0].finish_reason);
  
  const jsonMatch = content.match(/```json\s*([\s\S]*?)\s*```/) || content.match(/(\{[\s\S]*\})/);
  if (jsonMatch) {
    console.log('Match Length:', jsonMatch[1].length);
    // Write match to file
    fs.writeFileSync('tests/match_out.txt', jsonMatch[1]);
  } else {
    console.log('No match found!');
  }
}
test();
