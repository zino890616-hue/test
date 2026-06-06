// 规则引擎核心 - 通用解析器
import type { ParsingRule, PreviewRow, FieldMapping, Order, OrderItem, RowError } from '@/types';
import * as XLSX from 'xlsx';
import mammoth from 'mammoth';
import { parsePdfContent } from './pdf-parser';

// 主解析入口
export async function parseFile(
  file: File | Buffer,
  rule: ParsingRule,
  fileName: string,
  onProgress?: (p: { percent: number; current: number; total: number; message: string }) => void
): Promise<PreviewRow[]> {
  const ext = fileName.toLowerCase().split('.').pop() || '';

  onProgress?.({ percent: 5, current: 0, total: 100, message: '正在读取文件...' });

  let rawData: Record<string, unknown>[][] = [];
  let rawText = '';

  if (['xlsx', 'xls'].includes(ext)) {
    rawData = await parseExcel(file, rule);
  } else if (ext === 'pdf') {
    rawText = await parsePdfContent(file);
    rawData = await parseTextToRows(rawText, rule);
  } else if (ext === 'docx') {
    rawText = await parseWord(file);
    rawData = await parseTextToRows(rawText, rule);
  } else {
    throw new Error(`不支持的文件格式: ${ext}`);
  }

  onProgress?.({ percent: 30, current: 0, total: rawData.length, message: '正在应用解析规则...' });

  let rows: PreviewRow[] = [];

  // 处理矩阵转置
  if (rule.matrixTranspose?.enabled) {
    rows = applyMatrixTranspose(rawData, rule);
  }
  // 处理卡片式解析（需要原始行数据）
  else if (rule.cardParsing?.enabled) {
    rows = applyCardParsing(rawData, rule);
  }
  // 标准行解析
  else {
    rows = applyStandardParsing(rawData, rule);
  }

  onProgress?.({ percent: 70, current: 0, total: rows.length, message: '正在校验数据...' });

  // 处理跨行聚合
  if (rule.aggregation?.enabled) {
    rows = applyAggregation(rows, rule);
  }

  // 处理复合单元格
  if (rule.compoundCell?.enabled) {
    rows = applyCompoundCell(rows, rule);
  }

  // 过滤掉无效的空行（即没有商品编码也没有商品名称的行）
  rows = rows.filter(r => (r.skuCode && r.skuCode.trim() !== '') || (r.skuName && r.skuName.trim() !== ''));

  // 添加行索引
  rows = rows.map((r, i) => ({ ...r, _rowIndex: i + 1, _errors: [] as RowError[] }));

  onProgress?.({ percent: 90, current: rows.length, total: rows.length, message: '解析完成' });

  return rows;
}

// ============ Excel 解析 ============
async function parseExcel(file: File | Buffer, rule: ParsingRule): Promise<Record<string, unknown>[][]> {
  let buffer: ArrayBuffer;
  if (file instanceof File) {
    buffer = await file.arrayBuffer();
  } else {
    buffer = file.buffer as ArrayBuffer;
  }

  const workbook = XLSX.read(buffer, { type: 'array', cellDates: true });
  const allResults: Record<string, unknown>[][] = [];

  const sheetNames = rule.multiSheet?.enabled
    ? (rule.multiSheet.sheetNames?.length ? rule.multiSheet.sheetNames : workbook.SheetNames)
    : [workbook.SheetNames[0]];

  for (const sheetName of sheetNames) {
    const sheet = workbook.Sheets[sheetName];
    if (!sheet) continue;

    const jsonData = XLSX.utils.sheet_to_json(sheet, {
      header: 1,
      defval: '',
      raw: false,
    }) as unknown as unknown[][];

    if (jsonData.length === 0) continue;

    // 卡片式解析：直接传递原始行数据，不做 header 映射
    if (rule.cardParsing?.enabled) {
      const rawRows: Record<string, unknown>[] = jsonData.map((row, i) => ({
        __rowArray: row,
        __allRows: jsonData,
        __sheetName: sheetName,
        __rowIndex: i,
      }));
      allResults.push(rawRows);
      continue;
    }

    // 标准解析：应用跳过行和 header 映射
    const skipRows = rule.skipRows || 0;
    const headerIdx = rule.headerRowIndex !== undefined ? rule.headerRowIndex - 1 : skipRows;

    if (headerIdx >= jsonData.length) continue;

    const headers = (jsonData[headerIdx] as unknown[]).map(h => String(h || '').trim());
    const dataRows = jsonData.slice(headerIdx + 1);

    // 过滤空行、合计行和底部元信息行
    const metadataKeywords = [
      '合计', '小计', '总计', '单据号', '上游单据', '创建日期', '创建人', 
      '收货人', '收货电话', '备用联系人', '备用联系电话', '发货操作时间', 
      '单据状态', '收货门店', '联系人', '联系电话', '收货地址', '制单人', 
      '审核人', '签字'
    ];
    const filtered = dataRows.filter(row => {
      if (!Array.isArray(row)) return false;
      
      // 检查任何单元格是否包含元数据/尾部特征词
      const hasMetadata = row.some(cell => {
        const s = String(cell || '').trim();
        return metadataKeywords.some(kw => s.startsWith(kw));
      });
      if (hasMetadata) return false;
      
      // 跳过空行
      if (!row.some(cell => cell !== '' && cell != null)) return false;
      return true;
    });

    const result = filtered.map(row => {
      const obj: Record<string, unknown> = {};
      headers.forEach((h, i) => {
        obj[h] = (row as unknown[])[i] ?? '';
      });
      obj['__rowArray'] = row;
      obj['__allRows'] = jsonData;
      obj['__sheetName'] = sheetName;
      return obj;
    });

    allResults.push(result);
  }

  return allResults;
}

// ============ Word 解析 ============
async function parseWord(file: File | Buffer): Promise<string> {
  let buffer: ArrayBuffer;
  if (file instanceof File) {
    buffer = await file.arrayBuffer();
  } else {
    buffer = file.buffer as ArrayBuffer;
  }

  const result = await mammoth.extractRawText({ arrayBuffer: buffer });
  return result.value;
}

// ============ 文本转行数据 ============
async function parseTextToRows(text: string, rule: ParsingRule): Promise<Record<string, unknown>[][]> {
  if (!rule.textParsing?.enabled) {
    // 简单按行分割
    const lines = text.split('\n').filter(l => l.trim());
    return [lines.map(l => ({ __text: l }))];
  }

  const separator = new RegExp(rule.textParsing.recordSeparator);
  const records = text.split(separator).filter(r => r.trim());

  const result: Record<string, unknown>[] = [];

  for (const record of records) {
    const obj: Record<string, unknown> = { __text: record };

    for (const fp of rule.textParsing.fieldPatterns) {
      const regex = new RegExp(fp.pattern);
      const match = record.match(regex);
      if (match) {
        obj[fp.field] = match[fp.group || 1] || match[0];
      }
    }

    result.push(obj);
  }

  return [result];
}

// ============ 标准行解析 ============
function applyStandardParsing(data: Record<string, unknown>[][], rule: ParsingRule): PreviewRow[] {
  const rows: PreviewRow[] = [];

  for (const sheetData of data) {
    // 提取尾部信息
    let footerInfo: Record<string, string> = {};
    if (rule.footerExtraction?.enabled && sheetData.length > 0) {
      const firstRow = sheetData[0];
      const allRows = firstRow['__allRows'] as unknown[][] | undefined;

      if (allRows) {
        for (const p of rule.footerExtraction.patterns) {
          const regex = new RegExp(p.pattern);
          const keyRegexStr = p.pattern.replace(/\\s.*$/, '');
          const keyRegex = new RegExp(keyRegexStr);

          for (let i = 0; i < allRows.length; i++) {
            const row = allRows[i] as unknown[];
            let foundValue = '';

            // 1. 尝试对每一个非空单元格进行精准匹配与关联匹配（适配合并单元格）
            for (let j = 0; j < row.length; j++) {
              const cellText = String(row[j] || '').trim();
              if (!cellText) continue;

              // 检查单个单元格内是否完整匹配（如 "收货电话：185..."）
              const cellMatch = cellText.match(regex);
              if (cellMatch) {
                const captured = (cellMatch[1] || cellMatch[0]).trim();
                const isOnlyKey = new RegExp(`^${keyRegexStr}[:：]?$`).test(captured);
                if (captured && !isOnlyKey) {
                  foundValue = captured;
                  break;
                }
              }

              // 检查是否仅匹配了 key，如果是，则寻找右侧第一个非空单元格作为 value
              if (keyRegex.test(cellText)) {
                let val = '';
                for (let k = j + 1; k < row.length; k++) {
                  const candidate = String(row[k] || '').trim();
                  if (candidate) {
                    val = candidate;
                    break;
                  }
                }
                if (val) {
                  foundValue = val;
                  break;
                }
              }
            }

            if (foundValue) {
              footerInfo[p.field] = foundValue;
              continue;
            }

            // 2. 整行文本匹配兜底
            const rowText = row.map(c => String(c || '').trim()).filter(Boolean).join(' | ');
            const fullMatch = rowText.match(regex);
            if (fullMatch) {
              let captured = '';
              if (fullMatch.length > 2) {
                captured = fullMatch[2] || fullMatch[1];
              } else {
                captured = fullMatch[1] || fullMatch[0];
              }
              if (captured.includes(' | ')) {
                captured = captured.split(' | ')[0];
              }
              captured = captured.trim();
              
              const isOnlyKey = new RegExp(`^${keyRegexStr}[:：]?$`).test(captured);
              if (captured && !isOnlyKey) {
                footerInfo[p.field] = captured;
              }
            }
          }
        }
      } else {
        // PDF/Word 文本提取：使用全部文本行来进行全局正则匹配
        const textLines = sheetData.map(r => String(r.__text || '')).filter(Boolean);
        for (const p of rule.footerExtraction.patterns) {
          const regex = new RegExp(p.pattern);
          for (const line of textLines) {
            const match = line.match(regex);
            if (match) {
              const val = (match[1] || match[0]).trim();
              if (val) {
                footerInfo[p.field] = val;
                break;
              }
            }
          }
        }
      }
    }

    for (const rowData of sheetData) {
      const row: PreviewRow = {
        _rowIndex: 0,
        _errors: [],
        skuCode: '',
        skuName: '',
        quantity: 0,
      };

      // 应用字段映射
      for (const mapping of rule.fieldMappings) {
        const value = resolveFieldValue(rowData, mapping);
        setRowField(row, mapping.target, value);
      }

      // 合并尾部信息
      for (const [key, val] of Object.entries(footerInfo)) {
        if (!getRowField(row, key)) {
          setRowField(row, key, val);
        }
      }

      // 处理数量转换
      if (typeof row.quantity === 'string') {
        const num = parseFloat(String(row.quantity).replace(/[^\d.-]/g, ''));
        row.quantity = isNaN(num) ? 0 : num;
      }

      rows.push(row);
    }
  }

  return rows;
}

// ============ 矩阵转置 ============
function applyMatrixTranspose(data: Record<string, unknown>[][], rule: ParsingRule): PreviewRow[] {
  const rows: PreviewRow[] = [];
  const mt = rule.matrixTranspose!;

  for (const sheetData of data) {
    if (sheetData.length === 0) continue;

    const firstRow = sheetData[0];
    const allRows = (firstRow['__allRows'] as unknown[][]) || [];
    const skipRows = rule.skipRows || 0;
    const headerIdx = mt.headerRow - 1;

    if (headerIdx >= allRows.length) continue;

    const headers = (allRows[headerIdx] as unknown[]).map(h => String(h || '').trim());

    // 找出关键列和转置列
    const keyColIndexes: number[] = [];
    const transposeColIndexes: number[] = [];

    headers.forEach((h, i) => {
      // 检查是否是关键列：
      // 1. 在 fieldMappings 中定义为核心字段
      // 2. 或者在 mt.keyColumns 中列出
      // 3. 或者是一些通用的非门店列（如仓库、货主、状态、合计等）
      const isKeyField = rule.fieldMappings.some(m => {
        const cleanM = m.source.replace(/[*＊\s]/g, '');
        const cleanH = h.replace(/[*＊\s]/g, '');
        return cleanM === cleanH && ['skuCode', 'skuName', 'spec'].includes(m.target);
      });

      const isConfiguredKey = mt.keyColumns?.some(k => {
        const cleanK = k.replace(/[*＊\s]/g, '');
        const cleanH = h.replace(/[*＊\s]/g, '');
        return cleanK === cleanH;
      });

      const cleanH = h.replace(/[*＊\s]/g, '');
      const isMetadataColumn = [
        '仓库', '货主', '状态', '单位', '编码', '合计', '小计', '总计', '总和', '结余', '日期', '时间', '序号', '条码', '备注', '规格', '名称'
      ].some(keyword => cleanH.includes(keyword));

      if (isKeyField || isConfiguredKey || isMetadataColumn) {
        keyColIndexes.push(i);
      } else if (h && !['', '合计', '小计', '备注'].includes(h)) {
        transposeColIndexes.push(i);
      }
    });

    // 遍历数据行
    for (let rowIdx = headerIdx + 1; rowIdx < allRows.length; rowIdx++) {
      const rowData = allRows[rowIdx] as unknown[];
      const firstCell = String(rowData[0] || '').trim();
      if (firstCell.includes('合计') || firstCell.includes('小计')) continue;
      if (!rowData.some(c => c !== '' && c != null)) continue;

      // 对每个转置列生成一行
      for (const colIdx of transposeColIndexes) {
        const cellValue = String(rowData[colIdx] || '').trim();
        if (!cellValue || cellValue === '0') continue;

        const row: PreviewRow = {
          _rowIndex: 0,
          _errors: [],
          skuCode: '',
          skuName: '',
          quantity: 0,
          storeName: headers[colIdx],
        };

        // 设置关键列
        for (const kIdx of keyColIndexes) {
          const mapping = rule.fieldMappings.find(m => m.source === headers[kIdx]);
          if (mapping) {
            setRowField(row, mapping.target, String(rowData[kIdx] || ''));
          }
        }

        // 设置数量
        if (mt.valueField === 'quantity') {
          // 处理复合单元格
          if (cellValue.includes('\n') || cellValue.includes('；') || cellValue.includes(';')) {
            const items = cellValue.split(/[\n；;]/);
            for (const item of items) {
              const trimmed = item.trim();
              if (!trimmed) continue;
              const compoundRow = { ...row };
              parseCompoundItem(trimmed, compoundRow, rule);
              rows.push({ ...compoundRow, _rowIndex: 0, _errors: [] });
            }
            continue;
          }
          const num = parseFloat(cellValue.replace(/[^\d.-]/g, ''));
          row.quantity = isNaN(num) ? 0 : num;
        }

        // 应用其他字段映射
        for (const mapping of rule.fieldMappings) {
          if (mapping.defaultValue) {
            setRowField(row, mapping.target, mapping.defaultValue);
          }
        }

        rows.push(row);
      }
    }
  }

  return rows;
}

// ============ 卡片式解析 ============
function applyCardParsing(data: Record<string, unknown>[][], rule: ParsingRule): PreviewRow[] {
  const rows: PreviewRow[] = [];
  const cp = rule.cardParsing!;
  const boundaryRegex = new RegExp(cp.boundaryPattern);

  for (const sheetData of data) {
    if (sheetData.length === 0) continue;

    // 获取原始行数据
    const allRows = (sheetData[0]['__allRows'] as unknown[][]) || [];

    // 找到卡片边界行索引
    const boundaries: number[] = [];
    for (let i = 0; i < allRows.length; i++) {
      const row = allRows[i] as unknown[];
      const firstCell = String(row[0] || '');
      if (boundaryRegex.test(firstCell)) {
        boundaries.push(i);
      }
    }

    if (boundaries.length === 0) continue;

    // 解析每个卡片
    for (let b = 0; b < boundaries.length; b++) {
      const start = boundaries[b];
      const end = b + 1 < boundaries.length ? boundaries[b + 1] : allRows.length;
      const cardRows = allRows.slice(start, end);

      if (cardRows.length < 3) continue;

      // 提取卡片信息（key-value 对）
      const cardInfo: Record<string, string> = {};

      // 遍历卡片内的信息行（边界行之后，表头之前）
      for (let i = 1; i < cardRows.length; i++) {
        const infoRow = cardRows[i] as unknown[];
        const firstCell = String(infoRow[0] || '').trim();

        // 如果遇到表头行或下一个边界，停止
        if (firstCell.includes('物品编码') || firstCell.includes('编码') || firstCell.includes('名称')) {
          break;
        }

        // 解析 key-value 对：每行可能是 "key1 | value1 | key2 | value2 | ..."
        // 例如: ["调入门店", "尹三顺自助烤肉（银泰店）", "收货人", "王店长", "电话", "13900001111"]
        for (let j = 0; j < infoRow.length - 1; j += 2) {
          const key = String(infoRow[j] || '').trim();
          const value = String(infoRow[j + 1] || '').trim();
          if (!key || !value) continue;

          // 映射到目标字段
          if (key.includes('调入门店') || key.includes('门店')) {
            cardInfo['storeName'] = value;
          } else if (key.includes('收货人')) {
            cardInfo['receiverName'] = value;
          } else if (key.includes('电话') || key.includes('手机')) {
            cardInfo['receiverPhone'] = value;
          } else if (key.includes('收货地址') || key.includes('地址')) {
            cardInfo['receiverAddress'] = value;
          }
        }
      }

      // 找到表头行
      let cardHeaderIdx = -1;
      for (let i = 1; i < cardRows.length; i++) {
        const row = cardRows[i] as unknown[];
        const hasHeaders = row.some(c => {
          const s = String(c || '');
          return s.includes('物品编码') || s.includes('编码') || s.includes('名称') || s.includes('数量') || s.includes('规格');
        });
        if (hasHeaders) {
          cardHeaderIdx = i;
          break;
        }
      }

      if (cardHeaderIdx === -1) continue;

      const cardHeaders = (cardRows[cardHeaderIdx] as unknown[]).map(h => String(h || '').trim());

      // 解析卡片数据行（表头之后）
      for (let i = cardHeaderIdx + 1; i < cardRows.length; i++) {
        const rowData = cardRows[i] as unknown[];
        const firstCell = String(rowData[0] || '').trim();

        // 跳过空行、合计行、小计行
        if (!firstCell && !rowData.some(c => c !== '' && c != null)) continue;
        if (firstCell.includes('合计') || firstCell.includes('小计') || firstCell.includes('总计')) continue;

        // 跳过只有边界标记的行
        if (boundaryRegex.test(firstCell)) continue;

        const row: PreviewRow = {
          _rowIndex: 0,
          _errors: [],
          skuCode: '',
          skuName: '',
          quantity: 0,
        };

        // 应用字段映射（基于表头列名）
        for (const mapping of rule.fieldMappings) {
          if (mapping.source.startsWith('info:')) continue;

          // 按表头列名查找（支持精确和模糊子串匹配）
          let colIdx = cardHeaders.indexOf(mapping.source);
          if (colIdx === -1) {
            const cleanSource = mapping.source.replace(/[*＊\s]/g, '');
            colIdx = cardHeaders.findIndex(h => {
              const cleanH = h.replace(/[*＊\s]/g, '');
              return cleanH === cleanSource || cleanH.includes(cleanSource) || cleanSource.includes(cleanH);
            });
          }

          if (colIdx >= 0 && colIdx < rowData.length) {
            setRowField(row, mapping.target, String(rowData[colIdx] || ''));
          }
          // 按列索引查找
          else if (mapping.source.startsWith('col:')) {
            const idx = parseInt(mapping.source.replace('col:', ''));
            if (idx < rowData.length) {
              setRowField(row, mapping.target, String(rowData[idx] || ''));
            }
          }
        }

        // 合并卡片信息（收件人、地址等）
        for (const [key, val] of Object.entries(cardInfo)) {
          if (!getRowField(row, key)) {
            setRowField(row, key, val);
          }
        }

        // 处理数量转换
        if (typeof row.quantity === 'string') {
          const num = parseFloat(String(row.quantity).replace(/[^\d.-]/g, ''));
          row.quantity = isNaN(num) ? 0 : num;
        }

        rows.push(row);
      }
    }
  }

  return rows;
}

// ============ 跨行聚合 ============
function applyAggregation(rows: PreviewRow[], rule: ParsingRule): PreviewRow[] {
  const agg = rule.aggregation!;
  const groups = new Map<string, PreviewRow[]>();

  for (const row of rows) {
    const key = String(getRowField(row, agg.groupByField) || '');
    if (!groups.has(key)) {
      groups.set(key, []);
    }
    groups.get(key)!.push(row);
  }

  const result: PreviewRow[] = [];
  for (const [, groupRows] of groups) {
    // 从第一行获取共享字段
    const sharedInfo: Record<string, string> = {};
    for (const field of agg.sharedFields) {
      for (const r of groupRows) {
        const val = getRowField(r, field);
        if (val) {
          sharedInfo[field] = String(val);
          break;
        }
      }
    }

    // 应用共享字段到所有行
    for (const r of groupRows) {
      for (const [field, val] of Object.entries(sharedInfo)) {
        if (!getRowField(r, field)) {
          setRowField(r, field, val);
        }
      }
      result.push(r);
    }
  }

  return result;
}

// ============ 复合单元格拆分 ============
function applyCompoundCell(rows: PreviewRow[], rule: ParsingRule): PreviewRow[] {
  const cc = rule.compoundCell!;
  const result: PreviewRow[] = [];

  for (const row of rows) {
    const skuNameStr = String(row.skuName || '');
    if (!skuNameStr.includes(cc.separator) && !skuNameStr.includes('\n')) {
      result.push(row);
      continue;
    }

    const items = skuNameStr.split(new RegExp(cc.separator === '\\n' ? '\n' : cc.separator));
    for (const item of items) {
      const trimmed = item.trim();
      if (!trimmed) continue;

      const newRow = { ...row };
      parseCompoundItem(trimmed, newRow, rule);
      result.push(newRow);
    }
  }

  return result;
}

function parseCompoundItem(text: string, row: PreviewRow, rule: ParsingRule) {
  // 尝试解析 "名称x数量" 或 "名称*数量" 格式
  const match = text.match(/^(.+?)\s*[xX×*]\s*(\d+(?:\.\d+)?)\s*$/);
  if (match) {
    row.skuName = match[1].trim();
    row.quantity = parseFloat(match[2]);
  } else {
    row.skuName = text;
  }
}

// ============ 辅助函数 ============
function resolveFieldValue(rowData: Record<string, unknown>, mapping: FieldMapping): string {
  if (mapping.source.startsWith('col:')) {
    const idx = parseInt(mapping.source.replace('col:', ''));
    const arr = rowData['__rowArray'] as unknown[];
    return String(arr?.[idx] ?? mapping.defaultValue ?? '');
  }

  if (mapping.source.startsWith('const:')) {
    return mapping.source.replace('const:', '');
  }

  if (mapping.source.startsWith('sheetName')) {
    return String(rowData['__sheetName'] ?? '');
  }

  let val = rowData[mapping.source];
  if (val !== undefined && val !== '' && val !== null) {
    return String(val);
  }

  // 模糊查找（去除首尾空白和 * 号，并支持子串匹配）
  const cleanSource = mapping.source.replace(/[*＊\s]/g, '');
  const foundKey = Object.keys(rowData).find(k => {
    const cleanKey = k.replace(/[*＊\s]/g, '');
    return cleanKey === cleanSource || cleanKey.includes(cleanSource) || cleanSource.includes(cleanKey);
  });

  if (foundKey) {
    val = rowData[foundKey];
    if (val !== undefined && val !== '' && val !== null) {
      return String(val);
    }
  }

  return mapping.defaultValue || '';
}

function setRowField(row: PreviewRow, field: string, value: string) {
  switch (field) {
    case 'externalCode': row.externalCode = value; break;
    case 'storeName': row.storeName = value; break;
    case 'receiverName': row.receiverName = value; break;
    case 'receiverPhone': row.receiverPhone = value; break;
    case 'receiverAddress': row.receiverAddress = value; break;
    case 'skuCode': row.skuCode = value; break;
    case 'skuName': row.skuName = value; break;
    case 'quantity':
      const num = parseFloat(String(value).replace(/[^\d.-]/g, ''));
      row.quantity = isNaN(num) ? 0 : num;
      break;
    case 'spec': row.spec = value; break;
    case 'remark': row.remark = value; break;
  }
}

function getRowField(row: PreviewRow, field: string): string | number | undefined {
  switch (field) {
    case 'externalCode': return row.externalCode;
    case 'storeName': return row.storeName;
    case 'receiverName': return row.receiverName;
    case 'receiverPhone': return row.receiverPhone;
    case 'receiverAddress': return row.receiverAddress;
    case 'skuCode': return row.skuCode;
    case 'skuName': return row.skuName;
    case 'quantity': return row.quantity;
    case 'spec': return row.spec;
    case 'remark': return row.remark;
    default: return undefined;
  }
}

// 获取文件结构摘要（用于 AI 分析）
export async function getFileStructure(file: File | Buffer, fileName: string): Promise<string> {
  const ext = fileName.toLowerCase().split('.').pop() || '';

  if (['xlsx', 'xls'].includes(ext)) {
    return getExcelStructure(file, fileName);
  } else if (ext === 'pdf') {
    const text = await parsePdfContent(file);
    return `PDF 文件内容（前2000字符）:\n${text.substring(0, 2000)}`;
  } else if (ext === 'docx') {
    const text = await parseWord(file);
    return `Word 文件内容（前2000字符）:\n${text.substring(0, 2000)}`;
  }

  return '未知格式';
}

async function getExcelStructure(file: File | Buffer, _fileName: string): Promise<string> {
  let buffer: ArrayBuffer;
  if (file instanceof File) {
    buffer = await file.arrayBuffer();
  } else {
    buffer = file.buffer as ArrayBuffer;
  }

  const workbook = XLSX.read(buffer, { type: 'array', cellDates: true });
  let result = `工作表数量: ${workbook.SheetNames.length}\n`;
  result += `工作表名称: ${workbook.SheetNames.join(', ')}\n\n`;

  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    const data = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '', raw: false }) as unknown[][];

    result += `--- 工作表: ${sheetName} ---\n`;
    result += `总行数: ${data.length}\n`;
    result += `列数: ${data[0]?.length || 0}\n\n`;

    // 显示前 15 行
    const showRows = Math.min(15, data.length);
    for (let i = 0; i < showRows; i++) {
      const row = data[i] as unknown[];
      const cells = row.map(c => String(c || '').trim()).filter(c => c);
      result += `行${i + 1}: ${cells.join(' | ')}\n`;
    }
    result += '\n';
  }

  return result;
}
