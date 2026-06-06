'use client';

import { useState } from 'react';
import { X, Plus, Trash2, AlertTriangle, Play, Save, ChevronDown, ChevronUp } from 'lucide-react';
import type { ParsingRule, FieldMapping } from '@/types';

const TARGET_FIELDS = [
  { key: 'externalCode', label: '外部编码' },
  { key: 'storeName', label: '收货门店' },
  { key: 'receiverName', label: '收件人姓名' },
  { key: 'receiverPhone', label: '收件人电话' },
  { key: 'receiverAddress', label: '收件人地址' },
  { key: 'skuCode', label: 'SKU物品编码' },
  { key: 'skuName', label: 'SKU物品名称' },
  { key: 'quantity', label: '发货数量' },
  { key: 'spec', label: '规格型号' },
  { key: 'remark', label: '备注' },
];

interface RuleEditorProps {
  rule: ParsingRule;
  warnings: string[];
  onSave: (rule: ParsingRule) => void;
  onClose: () => void;
  onTestParse: () => void;
}

export function RuleEditor({ rule, warnings, onSave, onClose, onTestParse }: RuleEditorProps) {
  const [editRule, setEditRule] = useState<ParsingRule>({ ...rule });
  const [showAdvanced, setShowAdvanced] = useState(false);

  const updateField = (key: keyof ParsingRule, value: unknown) => {
    setEditRule(prev => ({ ...prev, [key]: value }));
  };

  // 字段映射操作
  const addMapping = () => {
    setEditRule(prev => ({
      ...prev,
      fieldMappings: [...prev.fieldMappings, { source: '', target: 'skuCode' }],
    }));
  };

  const updateMapping = (idx: number, field: keyof FieldMapping, value: string | number) => {
    setEditRule(prev => ({
      ...prev,
      fieldMappings: prev.fieldMappings.map((m, i) => i === idx ? { ...m, [field]: value } : m),
    }));
  };

  const removeMapping = (idx: number) => {
    setEditRule(prev => ({
      ...prev,
      fieldMappings: prev.fieldMappings.filter((_, i) => i !== idx),
    }));
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-start justify-center z-50 p-4 overflow-y-auto">
      <div className="card max-w-3xl w-full my-8 relative">
        {/* 头部 */}
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-semibold text-[#1d2129]">
            {rule.id ? '编辑规则' : '新建规则'}
          </h2>
          <button onClick={onClose} className="p-1 rounded hover:bg-[#f2f3f5] text-[#86909c]">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* AI 警告 */}
        {warnings.length > 0 && (
          <div className="bg-[#fff7e8] border border-[#ffe4ba] rounded-lg p-3 mb-4">
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-[#d97b00] mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-sm font-medium text-[#d97b00] mb-1">AI 生成提示</p>
                <ul className="text-xs text-[#4e5969] space-y-1">
                  {warnings.map((w, i) => <li key={i}>• {w}</li>)}
                </ul>
              </div>
            </div>
          </div>
        )}

        {/* 基本信息 */}
        <div className="grid grid-cols-2 gap-4 mb-6">
          <div>
            <label className="text-sm font-medium text-[#1d2129] mb-1 block">规则名称 *</label>
            <input
              className="input"
              value={editRule.name}
              onChange={(e) => updateField('name', e.target.value)}
              placeholder="输入规则名称"
            />
          </div>
          <div>
            <label className="text-sm font-medium text-[#1d2129] mb-1 block">文件类型</label>
            <select
              className="input"
              value={editRule.fileType}
              onChange={(e) => updateField('fileType', e.target.value)}
            >
              <option value="auto">自动检测</option>
              <option value="excel">Excel</option>
              <option value="pdf">PDF</option>
              <option value="word">Word</option>
            </select>
          </div>
          <div className="col-span-2">
            <label className="text-sm font-medium text-[#1d2129] mb-1 block">描述</label>
            <input
              className="input"
              value={editRule.description}
              onChange={(e) => updateField('description', e.target.value)}
              placeholder="规则描述（可选）"
            />
          </div>
        </div>

        {/* 基础配置 */}
        <div className="grid grid-cols-2 gap-4 mb-6 p-4 bg-[#f7f8fa] rounded-lg">
          <div>
            <label className="text-sm font-medium text-[#1d2129] mb-1 block">跳过行数（顶部干扰行）</label>
            <input
              type="number"
              className="input"
              value={editRule.skipRows ?? 0}
              onChange={(e) => updateField('skipRows', parseInt(e.target.value) || 0)}
              min={0}
            />
          </div>
          <div>
            <label className="text-sm font-medium text-[#1d2129] mb-1 block">表头行号（从1开始）</label>
            <input
              type="number"
              className="input"
              value={editRule.headerRowIndex ?? 1}
              onChange={(e) => updateField('headerRowIndex', parseInt(e.target.value) || 1)}
              min={1}
            />
          </div>
        </div>

        {/* 字段映射 */}
        <div className="mb-6">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-[#1d2129]">字段映射</h3>
            <button onClick={addMapping} className="text-sm text-[#0fc6c2] hover:underline flex items-center gap-1">
              <Plus className="w-4 h-4" /> 添加映射
            </button>
          </div>

          <div className="space-y-2">
            {editRule.fieldMappings.map((mapping, idx) => (
              <div key={idx} className="flex items-center gap-2 bg-[#f7f8fa] rounded-lg p-2">
                <input
                  className="input flex-1 !text-sm"
                  value={mapping.source}
                  onChange={(e) => updateMapping(idx, 'source', e.target.value)}
                  placeholder="源列名（如：列名 或 col:0）"
                />
                <span className="text-[#86909c]">→</span>
                <select
                  className="input flex-1 !text-sm"
                  value={mapping.target}
                  onChange={(e) => updateMapping(idx, 'target', e.target.value)}
                >
                  {TARGET_FIELDS.map(f => (
                    <option key={f.key} value={f.key}>{f.label}</option>
                  ))}
                </select>
                {mapping.confidence !== undefined && (
                  <span className={`tag text-xs ${mapping.confidence < 0.7 ? 'tag-warning' : 'tag-primary'}`}>
                    {(mapping.confidence * 100).toFixed(0)}%
                  </span>
                )}
                <button
                  onClick={() => removeMapping(idx)}
                  className="p-1 rounded hover:bg-[#fff1f0] text-[#86909c] hover:text-[#cf1322]"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}

            {editRule.fieldMappings.length === 0 && (
              <div className="text-center py-4 text-sm text-[#86909c]">
                暂无字段映射，点击上方按钮添加
              </div>
            )}
          </div>
        </div>

        {/* 高级配置 */}
        <div className="mb-6">
          <button
            onClick={() => setShowAdvanced(!showAdvanced)}
            className="flex items-center gap-1 text-sm font-medium text-[#4e5969] hover:text-[#0fc6c2]"
          >
            {showAdvanced ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            高级配置
          </button>

          {showAdvanced && (
            <div className="mt-3 space-y-4 p-4 bg-[#f7f8fa] rounded-lg">
              {/* 跨行聚合 */}
              <div>
                <label className="flex items-center gap-2 text-sm font-medium mb-2">
                  <input
                    type="checkbox"
                    checked={editRule.aggregation?.enabled || false}
                    onChange={(e) => updateField('aggregation', {
                      enabled: e.target.checked,
                      groupByField: editRule.aggregation?.groupByField || 'externalCode',
                      sharedFields: editRule.aggregation?.sharedFields || ['receiverName', 'receiverPhone', 'receiverAddress'],
                    })}
                  />
                  启用跨行聚合
                </label>
                {editRule.aggregation?.enabled && (
                  <div className="grid grid-cols-2 gap-2 ml-6">
                    <div>
                      <label className="text-xs text-[#86909c]">聚合字段</label>
                      <input
                        className="input !text-sm"
                        value={editRule.aggregation.groupByField}
                        onChange={(e) => updateField('aggregation', { ...editRule.aggregation!, groupByField: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="text-xs text-[#86909c]">共享字段（逗号分隔）</label>
                      <input
                        className="input !text-sm"
                        value={editRule.aggregation.sharedFields.join(',')}
                        onChange={(e) => updateField('aggregation', { ...editRule.aggregation!, sharedFields: e.target.value.split(',') })}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* 矩阵转置 */}
              <div>
                <label className="flex items-center gap-2 text-sm font-medium mb-2">
                  <input
                    type="checkbox"
                    checked={editRule.matrixTranspose?.enabled || false}
                    onChange={(e) => updateField('matrixTranspose', {
                      enabled: e.target.checked,
                      headerRow: editRule.matrixTranspose?.headerRow || 1,
                      keyColumns: editRule.matrixTranspose?.keyColumns || [],
                      valueField: 'quantity',
                      transposeType: 'stores',
                    })}
                  />
                  启用矩阵转置
                </label>
                {editRule.matrixTranspose?.enabled && (
                  <div className="grid grid-cols-2 gap-2 ml-6">
                    <div>
                      <label className="text-xs text-[#86909c]">矩阵头行号</label>
                      <input
                        type="number"
                        className="input !text-sm"
                        value={editRule.matrixTranspose.headerRow}
                        onChange={(e) => updateField('matrixTranspose', { ...editRule.matrixTranspose!, headerRow: parseInt(e.target.value) || 1 })}
                        min={1}
                      />
                    </div>
                    <div>
                      <label className="text-xs text-[#86909c]">转置类型</label>
                      <select
                        className="input !text-sm"
                        value={editRule.matrixTranspose.transposeType}
                        onChange={(e) => updateField('matrixTranspose', { ...editRule.matrixTranspose!, transposeType: e.target.value as 'stores' | 'dates' | 'custom' })}
                      >
                        <option value="stores">门店转置</option>
                        <option value="dates">日期转置</option>
                        <option value="custom">自定义</option>
                      </select>
                    </div>
                  </div>
                )}
              </div>

              {/* 卡片解析 */}
              <div>
                <label className="flex items-center gap-2 text-sm font-medium mb-2">
                  <input
                    type="checkbox"
                    checked={editRule.cardParsing?.enabled || false}
                    onChange={(e) => updateField('cardParsing', {
                      enabled: e.target.checked,
                      boundaryPattern: editRule.cardParsing?.boundaryPattern || '',
                      cardStructure: editRule.cardParsing?.cardStructure || { infoRows: 2, tableStartRow: 3 },
                    })}
                  />
                  启用卡片式解析
                </label>
                {editRule.cardParsing?.enabled && (
                  <div className="ml-6">
                    <label className="text-xs text-[#86909c]">边界正则表达式</label>
                    <input
                      className="input !text-sm"
                      value={editRule.cardParsing.boundaryPattern}
                      onChange={(e) => updateField('cardParsing', { ...editRule.cardParsing!, boundaryPattern: e.target.value })}
                      placeholder="如：调拨记录 #\\d+"
                    />
                  </div>
                )}
              </div>

              {/* 多Sheet */}
              <div>
                <label className="flex items-center gap-2 text-sm font-medium">
                  <input
                    type="checkbox"
                    checked={editRule.multiSheet?.enabled || false}
                    onChange={(e) => updateField('multiSheet', { enabled: e.target.checked })}
                  />
                  启用多 Sheet 合并
                </label>
              </div>

              {/* 文本解析 */}
              <div>
                <label className="flex items-center gap-2 text-sm font-medium mb-2">
                  <input
                    type="checkbox"
                    checked={editRule.textParsing?.enabled || false}
                    onChange={(e) => updateField('textParsing', {
                      enabled: e.target.checked,
                      recordSeparator: editRule.textParsing?.recordSeparator || '',
                      fieldPatterns: editRule.textParsing?.fieldPatterns || [],
                    })}
                  />
                  启用纯文本解析
                </label>
                {editRule.textParsing?.enabled && (
                  <div className="ml-6">
                    <label className="text-xs text-[#86909c]">记录分隔符（正则）</label>
                    <input
                      className="input !text-sm"
                      value={editRule.textParsing.recordSeparator}
                      onChange={(e) => updateField('textParsing', { ...editRule.textParsing!, recordSeparator: e.target.value })}
                      placeholder="如：━+|---+"
                    />
                  </div>
                )}
              </div>

              {/* 尾部提取 */}
              <div>
                <label className="flex items-center gap-2 text-sm font-medium">
                  <input
                    type="checkbox"
                    checked={editRule.footerExtraction?.enabled || false}
                    onChange={(e) => updateField('footerExtraction', {
                      enabled: e.target.checked,
                      patterns: editRule.footerExtraction?.patterns || [],
                    })}
                  />
                  启用尾部信息提取
                </label>
              </div>

              {/* 复合单元格 */}
              <div>
                <label className="flex items-center gap-2 text-sm font-medium mb-2">
                  <input
                    type="checkbox"
                    checked={editRule.compoundCell?.enabled || false}
                    onChange={(e) => updateField('compoundCell', {
                      enabled: e.target.checked,
                      separator: editRule.compoundCell?.separator || '\\n',
                      itemPattern: editRule.compoundCell?.itemPattern || '',
                    })}
                  />
                  启用复合单元格拆分
                </label>
                {editRule.compoundCell?.enabled && (
                  <div className="ml-6">
                    <label className="text-xs text-[#86909c]">分隔符</label>
                    <input
                      className="input !text-sm"
                      value={editRule.compoundCell.separator}
                      onChange={(e) => updateField('compoundCell', { ...editRule.compoundCell!, separator: e.target.value })}
                      placeholder="如：\\n 或 ；"
                    />
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* 操作按钮 */}
        <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#e5e6eb]">
          <button onClick={onClose} className="btn-secondary text-sm">取消</button>
          <button onClick={onTestParse} className="btn-secondary text-sm flex items-center gap-1">
            <Play className="w-4 h-4" /> 试解析
          </button>
          <button
            onClick={() => onSave(editRule)}
            disabled={!editRule.name.trim()}
            className="btn-primary text-sm flex items-center gap-1"
          >
            <Save className="w-4 h-4" /> 保存并解析
          </button>
        </div>
      </div>
    </div>
  );
}
