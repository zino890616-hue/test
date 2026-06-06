// 数据校验模块
import type { PreviewRow, RowError } from '@/types';

export function validateRows(rows: PreviewRow[], existingCodes: string[] = []): PreviewRow[] {
  return rows.map((row, _index) => {
    const errors: RowError[] = [];

    // A组/B组校验：至少填一组
    const hasStoreName = !!row.storeName?.trim();
    const hasReceiverInfo = !!row.receiverName?.trim() && !!row.receiverPhone?.trim() && !!row.receiverAddress?.trim();

    if (!hasStoreName && !hasReceiverInfo) {
      if (!row.storeName?.trim()) {
        errors.push({ field: 'storeName', message: '收货门店与收件人信息至少填写一组', type: 'required' });
      }
      if (!row.receiverName?.trim()) {
        errors.push({ field: 'receiverName', message: '收件人信息不完整（需姓名+电话+地址）', type: 'required' });
      }
      if (!row.receiverPhone?.trim()) {
        errors.push({ field: 'receiverPhone', message: '收件人信息不完整（需姓名+电话+地址）', type: 'required' });
      }
      if (!row.receiverAddress?.trim()) {
        errors.push({ field: 'receiverAddress', message: '收件人信息不完整（需姓名+电话+地址）', type: 'required' });
      }
    }

    // SKU 必填字段
    if (!row.skuCode?.trim()) {
      errors.push({ field: 'skuCode', message: 'SKU物品编码不能为空', type: 'required' });
    }
    if (!row.skuName?.trim()) {
      errors.push({ field: 'skuName', message: 'SKU物品名称不能为空', type: 'required' });
    }

    // 数量校验
    if (row.quantity <= 0 || isNaN(row.quantity)) {
      errors.push({ field: 'quantity', message: '发货数量必须为正数', type: 'range' });
    }

    // 电话格式校验
    if (row.receiverPhone?.trim()) {
      const phone = row.receiverPhone.trim();
      if (!/^1[3-9]\d{9}$/.test(phone) && !/^0\d{2,3}-?\d{7,8}$/.test(phone)) {
        errors.push({ field: 'receiverPhone', message: '电话号码格式不正确', type: 'format' });
      }
    }

    // 外部编码重复检测 - 批次内
    if (row.externalCode?.trim()) {
      const duplicates = rows.filter(
        (r, i) => i !== _index && 
          r.externalCode === row.externalCode && 
          r.skuCode === row.skuCode &&
          r.externalCode?.trim() && 
          r.skuCode?.trim()
      );
      if (duplicates.length > 0) {
        errors.push({
          field: 'externalCode',
          message: `与第 ${duplicates[0]._rowIndex} 行外部编码及商品编码重复`,
          type: 'duplicate',
        });
      }

      // 与已有数据重复
      if (existingCodes.includes(row.externalCode.trim())) {
        errors.push({
          field: 'externalCode',
          message: '该外部编码已存在于系统中',
          type: 'duplicate',
        });
      }
    }

    return { ...row, _errors: errors };
  });
}

export function hasErrors(rows: PreviewRow[]): boolean {
  return rows.some(row => row._errors.length > 0);
}

export function getErrorCount(rows: PreviewRow[]): number {
  return rows.reduce((sum, row) => sum + row._errors.length, 0);
}

export function getValidRows(rows: PreviewRow[]): PreviewRow[] {
  return rows.filter(row => row._errors.length === 0);
}
