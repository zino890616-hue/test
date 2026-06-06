// 导出 Excel 功能
import * as XLSX from 'xlsx';
import type { PreviewRow } from '@/types';

export function exportToExcel(rows: PreviewRow[], fileName: string = '导出数据') {
  const data = rows.map(row => ({
    '外部编码': row.externalCode || '',
    '收货门店': row.storeName || '',
    '收件人姓名': row.receiverName || '',
    '收件人电话': row.receiverPhone || '',
    '收件人地址': row.receiverAddress || '',
    'SKU物品编码': row.skuCode || '',
    'SKU物品名称': row.skuName || '',
    '发货数量': row.quantity || 0,
    '规格型号': row.spec || '',
    '备注': row.remark || '',
  }));

  const worksheet = XLSX.utils.json_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, '数据');

  // 设置列宽
  worksheet['!cols'] = [
    { wch: 20 }, // 外部编码
    { wch: 25 }, // 收货门店
    { wch: 15 }, // 收件人姓名
    { wch: 15 }, // 收件人电话
    { wch: 40 }, // 收件人地址
    { wch: 15 }, // SKU编码
    { wch: 25 }, // SKU名称
    { wch: 10 }, // 数量
    { wch: 20 }, // 规格
    { wch: 30 }, // 备注
  ];

  XLSX.writeFile(workbook, `${fileName}.xlsx`);
}
