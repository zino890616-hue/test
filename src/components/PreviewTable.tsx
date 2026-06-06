'use client';

import { useState, useCallback, useRef, useMemo } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { toast } from 'sonner';
import {
  Plus, Trash2, Download, Send, ArrowLeft, AlertCircle, CheckCircle2, Loader2
} from 'lucide-react';
import type { PreviewRow, RowError } from '@/types';
import { validateRows, hasErrors, getErrorCount, getValidRows } from '@/lib/validation';
import { exportToExcel } from '@/lib/export/excel';

const COLUMNS = [
  { key: 'externalCode', label: '外部编码', width: 140 },
  { key: 'storeName', label: '收货门店', width: 160 },
  { key: 'receiverName', label: '收件人姓名', width: 120 },
  { key: 'receiverPhone', label: '收件人电话', width: 130 },
  { key: 'receiverAddress', label: '收件人地址', width: 200 },
  { key: 'skuCode', label: 'SKU编码', width: 120 },
  { key: 'skuName', label: 'SKU名称', width: 160 },
  { key: 'quantity', label: '数量', width: 80 },
  { key: 'spec', label: '规格型号', width: 120 },
  { key: 'remark', label: '备注', width: 150 },
];

interface PreviewTableProps {
  rows: PreviewRow[];
  onRowsChange: (rows: PreviewRow[]) => void;
  fileName: string;
  onBack: () => void;
  onSubmitSuccess: () => void;
}

export function PreviewTable({ rows, onRowsChange, fileName, onBack, onSubmitSuccess }: PreviewTableProps) {
  const [editingCell, setEditingCell] = useState<{ row: number; col: string } | null>(null);
  const [editValue, setEditValue] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitProgress, setSubmitProgress] = useState({ percent: 0, message: '' });
  const [existingCodes, setExistingCodes] = useState<string[]>([]);
  const parentRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // 校验数据
  const validatedRows = useMemo(() => validateRows(rows, existingCodes), [rows, existingCodes]);
  const errorCount = useMemo(() => getErrorCount(validatedRows), [validatedRows]);
  const hasAnyError = useMemo(() => hasErrors(validatedRows), [validatedRows]);

  // 虚拟列表
  const virtualizer = useVirtualizer({
    count: validatedRows.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 40,
    overscan: 10,
  });

  // 检查重复编码
  const checkDuplicates = useCallback(async () => {
    const codes = validatedRows.map(r => r.externalCode).filter(Boolean);
    if (codes.length === 0) return;

    try {
      const res = await fetch('/api/check-duplicates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ codes: [...new Set(codes)] }),
      });
      const data = await res.json();
      if (data.success) {
        setExistingCodes(data.data.existingCodes);
      }
    } catch {
      console.error('检查重复失败');
    }
  }, [validatedRows]);

  // 首次加载检查重复
  useState(() => { checkDuplicates(); });

  // 单元格编辑
  const startEdit = (rowIdx: number, colKey: string) => {
    const row = validatedRows[rowIdx];
    const val = (row as unknown as Record<string, unknown>)[colKey];
    setEditValue(String(val ?? ''));
    setEditingCell({ row: rowIdx, col: colKey });
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  const commitEdit = () => {
    if (!editingCell) return;
    const newRows = [...validatedRows];
    const row = { ...newRows[editingCell.row] };
    (row as Record<string, unknown>)[editingCell.col] =
      editingCell.col === 'quantity' ? parseFloat(editValue) || 0 : editValue;
    newRows[editingCell.row] = row;
    onRowsChange(newRows);
    setEditingCell(null);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      commitEdit();
      // 跳到下一行同列
      if (editingCell && editingCell.row < validatedRows.length - 1) {
        startEdit(editingCell.row + 1, editingCell.col);
      }
    } else if (e.key === 'Tab') {
      e.preventDefault();
      commitEdit();
      // 跳到同行下一列
      if (editingCell) {
        const colIdx = COLUMNS.findIndex(c => c.key === editingCell.col);
        if (colIdx < COLUMNS.length - 1) {
          startEdit(editingCell.row, COLUMNS[colIdx + 1].key);
        }
      }
    } else if (e.key === 'Escape') {
      setEditingCell(null);
    }
  };

  // 新增行
  const addRow = () => {
    const newRow: PreviewRow = {
      _rowIndex: validatedRows.length + 1,
      _errors: [],
      externalCode: '',
      storeName: '',
      receiverName: '',
      receiverPhone: '',
      receiverAddress: '',
      skuCode: '',
      skuName: '',
      quantity: 0,
      spec: '',
      remark: '',
    };
    onRowsChange([...validatedRows, newRow]);
  };

  // 删除行
  const deleteRow = (idx: number) => {
    const newRows = validatedRows.filter((_, i) => i !== idx).map((r, i) => ({ ...r, _rowIndex: i + 1 }));
    onRowsChange(newRows);
  };

  // 导出
  const handleExport = () => {
    exportToExcel(validatedRows, fileName.replace(/\.[^.]+$/, ''));
    toast.success('导出成功');
  };

  // 提交
  const handleSubmit = async () => {
    if (hasAnyError) {
      toast.error(`有 ${errorCount} 个错误需要修正后才能提交`);
      return;
    }

    setSubmitting(true);
    setSubmitProgress({ percent: 0, message: '正在提交...' });

    try {
      const validRows = validatedRows.map(r => ({
        externalCode: r.externalCode,
        storeName: r.storeName,
        receiverName: r.receiverName,
        receiverPhone: r.receiverPhone,
        receiverAddress: r.receiverAddress,
        skuCode: r.skuCode,
        skuName: r.skuName,
        quantity: r.quantity,
        spec: r.spec,
        remark: r.remark,
      }));

      setSubmitProgress({ percent: 50, message: '正在保存到数据库...' });

      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rows: validRows }),
      });

      const data = await res.json();
      if (data.success) {
        setSubmitProgress({ percent: 100, message: '提交完成' });
        toast.success(`提交成功！成功 ${data.data.successCount} 条${data.data.failCount > 0 ? `，失败 ${data.data.failCount} 条` : ''}`);
        onSubmitSuccess();
      } else {
        toast.error(data.error || '提交失败');
      }
    } catch {
      toast.error('提交失败，请检查网络连接');
    } finally {
      setSubmitting(false);
    }
  };

  // 获取单元格错误
  const getCellError = (row: PreviewRow, field: string): RowError | undefined => {
    return row._errors.find(e => e.field === field);
  };

  return (
    <div className="space-y-4">
      {/* 工具栏 */}
      <div className="card !p-4">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <button onClick={onBack} className="btn-secondary text-sm flex items-center gap-1">
              <ArrowLeft className="w-4 h-4" /> 返回
            </button>
            <div className="text-sm text-[#4e5969]">
              共 <strong className="text-[#1d2129]">{validatedRows.length}</strong> 条数据
              {errorCount > 0 && (
                <span className="ml-2 text-[#cf1322]">
                  <AlertCircle className="w-4 h-4 inline -mt-0.5" /> {errorCount} 个错误
                </span>
              )}
              {errorCount === 0 && validatedRows.length > 0 && (
                <span className="ml-2 text-[#0fc6c2]">
                  <CheckCircle2 className="w-4 h-4 inline -mt-0.5" /> 校验通过
                </span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={addRow} className="btn-secondary text-sm flex items-center gap-1">
              <Plus className="w-4 h-4" /> 新增行
            </button>
            <button onClick={handleExport} className="btn-secondary text-sm flex items-center gap-1">
              <Download className="w-4 h-4" /> 导出 Excel
            </button>
            <button
              onClick={handleSubmit}
              disabled={hasAnyError || submitting || validatedRows.length === 0}
              className="btn-primary text-sm flex items-center gap-1"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              提交下单
            </button>
          </div>
        </div>

        {/* 提交进度 */}
        {submitting && (
          <div className="mt-3">
            <div className="progress-bar">
              <div className="progress-bar-fill" style={{ width: `${submitProgress.percent}%` }} />
            </div>
            <p className="text-xs text-[#86909c] mt-1">{submitProgress.message}</p>
          </div>
        )}
      </div>

      {/* 错误汇总 */}
      {errorCount > 0 && (
        <div className="card !p-4 bg-[#fff1f0] border border-[#ffccc7]">
          <h3 className="text-sm font-semibold text-[#cf1322] mb-2">
            <AlertCircle className="w-4 h-4 inline -mt-0.5 mr-1" />
            校验错误 ({errorCount})
          </h3>
          <div className="max-h-32 overflow-y-auto text-xs text-[#4e5969] space-y-1">
            {validatedRows.map((row) =>
              row._errors.map((err, i) => (
                <div key={`${row._rowIndex}-${i}`} className="flex items-center gap-2">
                  <span className="tag tag-error">第 {row._rowIndex} 行</span>
                  <span className="font-medium">{COLUMNS.find(c => c.key === err.field)?.label || err.field}</span>
                  <span>：{err.message}</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* 数据表格 */}
      <div className="card !p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <div ref={parentRef} className="h-[calc(100vh-380px)] min-h-[400px] overflow-auto">
            <table className="data-table" style={{ minWidth: COLUMNS.reduce((s, c) => s + c.width, 60) }}>
              <thead>
                <tr>
                  <th style={{ width: 50 }} className="text-center">#</th>
                  {COLUMNS.map(col => (
                    <th key={col.key} style={{ minWidth: col.width }}>{col.label}</th>
                  ))}
                  <th style={{ width: 50 }} className="text-center">操作</th>
                </tr>
              </thead>
              <tbody>
                {virtualizer.getVirtualItems().length > 0 && virtualizer.getVirtualItems()[0].start > 0 && (
                  <tr>
                    <td colSpan={COLUMNS.length + 2} style={{ height: `${virtualizer.getVirtualItems()[0].start}px`, padding: 0, border: 0 }}></td>
                  </tr>
                )}
                {virtualizer.getVirtualItems().map(virtualRow => {
                  const row = validatedRows[virtualRow.index];
                  if (!row) return null;

                  return (
                    <tr
                      key={row._rowIndex}
                      style={{ height: `${virtualRow.size}px` }}
                    >
                      <td className="text-center text-xs text-[#86909c]">{row._rowIndex}</td>
                      {COLUMNS.map(col => {
                        const isEditing = editingCell?.row === virtualRow.index && editingCell?.col === col.key;
                        const cellError = getCellError(row, col.key);
                        const value = (row as unknown as Record<string, unknown>)[col.key];

                        return (
                          <td
                            key={col.key}
                            className={`cursor-pointer relative ${cellError ? 'cell-error' : ''}`}
                            onClick={() => !isEditing && startEdit(virtualRow.index, col.key)}
                          >
                            {isEditing ? (
                              <input
                                ref={inputRef}
                                type={col.key === 'quantity' ? 'number' : 'text'}
                                className="input !py-1 !px-2 !text-sm w-full"
                                value={editValue}
                                onChange={(e) => setEditValue(e.target.value)}
                                onBlur={commitEdit}
                                onKeyDown={handleKeyDown}
                                step={col.key === 'quantity' ? '0.01' : undefined}
                              />
                            ) : (
                              <span className={`text-sm ${!value && cellError ? 'text-[#cf1322]' : ''}`}>
                                {col.key === 'quantity' ? String(value || '-') : String(value || '')}
                              </span>
                            )}
                            {cellError && !isEditing && (
                              <div className="absolute bottom-0 left-0 right-0 text-[10px] text-[#cf1322] bg-[#fff1f0] px-1 py-0.5 z-10 truncate">
                                {cellError.message}
                              </div>
                            )}
                          </td>
                        );
                      })}
                      <td className="text-center">
                        <button
                          onClick={() => deleteRow(virtualRow.index)}
                          className="p-1 rounded hover:bg-[#fff1f0] text-[#86909c] hover:text-[#cf1322]"
                          title="删除行"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {virtualizer.getVirtualItems().length > 0 && virtualizer.getTotalSize() - virtualizer.getVirtualItems()[virtualizer.getVirtualItems().length - 1].end > 0 && (
                  <tr>
                    <td colSpan={COLUMNS.length + 2} style={{ height: `${virtualizer.getTotalSize() - virtualizer.getVirtualItems()[virtualizer.getVirtualItems().length - 1].end}px`, padding: 0, border: 0 }}></td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
