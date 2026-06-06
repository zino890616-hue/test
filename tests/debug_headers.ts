import fs from 'fs';
import path from 'path';
import * as XLSX from 'xlsx';

const demosDir = '/Users/zsz/Desktop/demos';

const files = fs.readdirSync(demosDir).filter(f => f.endsWith('.xlsx'));
for (const fileName of files) {
  const filePath = path.join(demosDir, fileName);
  const workbook = XLSX.readFile(filePath, { type: 'file', cellDates: true });
  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    const data = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '', raw: false }) as unknown[][];
    console.log(`[${fileName}] - [${sheetName}]`);
    for(let i=0; i<Math.min(5, data.length); i++) {
        console.log(` Row ${i}: `, data[i]?.slice(0, 10));
    }
    console.log('');
  }
}
