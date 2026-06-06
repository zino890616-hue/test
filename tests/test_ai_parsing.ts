import fs from 'fs';
import { getFileStructure } from '../src/lib/parser/rule-engine';
import { generateRuleFromAI } from '../src/lib/ai/rule-generator';

async function test() {
  console.log('--- Testing AI Rule Generation for PDF ---');
  const fileBuffer = fs.readFileSync('/Users/zsz/Desktop/demos/黔寨寨贵州烙锅（鞍山店）常温.pdf');
  const file = new File([fileBuffer], '黔寨寨贵州烙锅（鞍山店）常温.pdf', { type: 'application/pdf' });
  const structure = await getFileStructure(file, file.name);
  
  // Use our real API configuration (which is now in .env)
  const { rule, warnings } = await generateRuleFromAI(structure, file.name);
  console.log('Warnings:', warnings);
  console.log('Generated Rule:', JSON.stringify(rule, null, 2));
}

test().catch(console.error);
