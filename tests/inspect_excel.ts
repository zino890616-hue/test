import XLSX from 'xlsx';
import fs from 'fs';
import path from 'path';

const demosDir = '/Users/zsz/Desktop/demos';
const files = [
  '12.25海口龙湖天街-配送发货单PS2512220005001(1).xlsx',
  '多门店分Sheet出库单.xlsx',
  '欢乐牧场模板0430.xlsx',
  '湖南仓.xlsx',
  '门店调拨单-卡片式.xlsx'
];

for (const file of files) {
  const filePath = path.join(demosDir, file);
  if (!fs.existsSync(filePath)) {
    console.log(`File not found: ${file}`);
    continue;
  }
  
  console.log(`\n=== Inspecting: ${file} ===`);
  const workbook = XLSX.readFile(filePath);
  console.log('Sheets:', workbook.SheetNames);
  
  for (const sheetName of workbook.SheetNames.slice(0, 2)) {
    const sheet = workbook.Sheets[sheetName];
    const data = XLSX.utils.sheet_to_json<any[]>(sheet, { header: 1 });
    console.log(`Sheet "${sheetName}" rows count: ${data.length}`);
    console.log('First 10 rows:');
    data.slice(0, 10).forEach((row, idx) => {
      console.log(`  Row ${idx + 1}:`, row);
    });
  }
}
