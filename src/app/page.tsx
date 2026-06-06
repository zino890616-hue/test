'use client';

import { useState, useCallback, useRef } from 'react';
import { useDropzone } from 'react-dropzone';
import { toast } from 'sonner';
import {
  Upload, FileText, Settings, Play, Plus, Trash2, Copy,
  Loader2, AlertTriangle, CheckCircle, Edit
} from 'lucide-react';
import type { ParsingRule, PreviewRow } from '@/types';
import { PreviewTable } from '@/components/PreviewTable';
import { RuleEditor } from '@/components/RuleEditor';

type AppStep = 'upload' | 'rule-select' | 'rule-edit' | 'preview';

interface RuleRecord {
  id: string;
  name: string;
  description: string;
  fileType: string;
  config: ParsingRule;
  createdAt: string;
  updatedAt: string;
}

export default function ImportPage() {
  const [step, setStep] = useState<AppStep>('upload');
  const [file, setFile] = useState<File | null>(null);
  const [rules, setRules] = useState<RuleRecord[]>([]);
  const [selectedRuleId, setSelectedRuleId] = useState<string>('');
  const [currentRule, setCurrentRule] = useState<ParsingRule | null>(null);
  const [previewRows, setPreviewRows] = useState<PreviewRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingMsg, setLoadingMsg] = useState('');
  const [progress, setProgress] = useState({ percent: 0, current: 0, total: 0, message: '' });
  const [showRuleEditor, setShowRuleEditor] = useState(false);
  const [aiWarnings, setAiWarnings] = useState<string[]>([]);
  const [rulesLoaded, setRulesLoaded] = useState(false);
  const [showRuleDropdown, setShowRuleDropdown] = useState(false);
  const dropRef = useRef<HTMLDivElement>(null);

  // 加载规则列表
  const loadRules = useCallback(async () => {
    try {
      const res = await fetch('/api/rules');
      const data = await res.json();
      if (data.success) {
        setRules(data.data);
      }
    } catch {
      console.error('加载规则失败');
    }
    setRulesLoaded(true);
  }, []);

  // 文件选择
  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    if (acceptedFiles.length === 0) return;
    const f = acceptedFiles[0];
    const ext = f.name.toLowerCase().split('.').pop() || '';
    if (!['xlsx', 'xls', 'pdf', 'docx'].includes(ext)) {
      toast.error('不支持的文件格式，请上传 Excel/PDF/Word 文件');
      return;
    }
    setFile(f);
    setPreviewRows([]);
    setStep('rule-select');
    if (!rulesLoaded) {
      await loadRules();
    }
  }, [rulesLoaded, loadRules]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
      'application/vnd.ms-excel': ['.xls'],
      'application/pdf': ['.pdf'],
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
      'application/octet-stream': ['.xlsx', '.xls', '.pdf', '.docx'],
    },
    maxFiles: 1,
    multiple: false,
  });

  // AI 生成规则
  const handleGenerateRule = async () => {
    if (!file) return;
    setLoading(true);
    setLoadingMsg('AI 正在分析文件结构...');
    
    let currentPercent = 5;
    setProgress({ percent: currentPercent, current: currentPercent, total: 100, message: '正在提取文件元数据及结构...' });

    const interval = setInterval(() => {
      currentPercent += Math.floor(Math.random() * 8) + 3; // 随机增加 3-10%
      if (currentPercent > 95) {
        currentPercent = 95;
      }
      
      let message = '正在解析上传的文件结构...';
      if (currentPercent > 30 && currentPercent <= 70) {
        message = '正在向 Gemini 2.5 Flash 发送解析请求...';
      } else if (currentPercent > 70) {
        message = 'Gemini 正在智能生成解析映射规则...';
      }

      setProgress({
        percent: currentPercent,
        current: currentPercent,
        total: 100,
        message
      });
    }, 400);

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('action', 'generate-rule');

      const res = await fetch('/api/parse', { method: 'POST', body: formData });
      const data = await res.json();

      clearInterval(interval);

      if (data.success) {
        setProgress({ percent: 100, current: 100, total: 100, message: '智能规则生成完毕' });
        setCurrentRule(data.data.rule);
        setAiWarnings(data.data.warnings || []);
        setStep('rule-edit');
        setShowRuleEditor(true);
        if (data.data.warnings?.length > 0) {
          toast.warning(`AI 规则生成完成，有 ${data.data.warnings.length} 项需要确认`);
        } else {
          toast.success('AI 规则生成完成，请确认后保存');
        }
      } else {
        setProgress({ percent: 0, current: 0, total: 0, message: '' });
        toast.error(data.error || 'AI 规则生成失败');
      }
    } catch {
      clearInterval(interval);
      setProgress({ percent: 0, current: 0, total: 0, message: '' });
      toast.error('AI 规则生成失败，请检查网络连接');
    } finally {
      setLoading(false);
    }
  };

  // 选择已有规则并解析
  const handleSelectRule = async (ruleId: string) => {
    const rule = rules.find(r => r.id === ruleId);
    if (!rule || !file) return;

    setSelectedRuleId(ruleId);
    setCurrentRule(rule.config);
    setShowRuleDropdown(false);
    await executeParse(rule.config);
  };

  // 执行解析
  const executeParse = async (rule: ParsingRule) => {
    if (!file) return;
    setLoading(true);
    setLoadingMsg('正在解析文件...');
    setProgress({ percent: 0, current: 0, total: 0, message: '开始解析...' });

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('action', 'parse');
      formData.append('rule', JSON.stringify(rule));

      const res = await fetch('/api/parse', { method: 'POST', body: formData });
      const data = await res.json();

      if (data.success) {
        setPreviewRows(data.data.rows);
        setStep('preview');
        setProgress({ percent: 100, current: data.data.total, total: data.data.total, message: '解析完成' });
        toast.success(`解析完成，共 ${data.data.total} 条数据`);
      } else {
        toast.error(data.error || '解析失败');
      }
    } catch {
      toast.error('解析失败，请检查文件格式');
    } finally {
      setLoading(false);
    }
  };

  // 保存规则
  const handleSaveRule = async (rule: ParsingRule) => {
    try {
      const isNew = !rule.id;
      const url = isNew ? '/api/rules' : `/api/rules/${rule.id}`;
      const method = isNew ? 'POST' : 'PUT';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: rule.name,
          description: rule.description,
          fileType: rule.fileType,
          config: rule,
        }),
      });

      const data = await res.json();
      if (data.success) {
        toast.success('规则保存成功');
        setCurrentRule(data.data.config);
        await loadRules();
        setShowRuleEditor(false);
        // 保存后执行解析
        await executeParse(data.data.config);
      } else {
        toast.error(data.error || '保存规则失败');
      }
    } catch {
      toast.error('保存规则失败');
    }
  };

  // 新建空规则
  const handleNewRule = () => {
    const ext = file?.name.toLowerCase().split('.').pop() || '';
    setCurrentRule({
      name: `新规则 - ${file?.name || ''}`,
      description: '',
      fileType: ext === 'pdf' ? 'pdf' : ext === 'docx' ? 'word' : 'excel',
      skipRows: 0,
      headerRowIndex: 1,
      fieldMappings: [],
    });
    setAiWarnings([]);
    setStep('rule-edit');
    setShowRuleEditor(true);
  };

  // 删除规则
  const handleDeleteRule = async (id: string) => {
    if (!confirm('确定删除该规则？')) return;
    try {
      const res = await fetch(`/api/rules/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        toast.success('规则已删除');
        await loadRules();
      }
    } catch {
      toast.error('删除规则失败');
    }
  };

  // 复制规则
  const handleDuplicateRule = async (rule: RuleRecord) => {
    try {
      const res = await fetch('/api/rules', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: `${rule.name} (副本)`,
          description: rule.description,
          fileType: rule.fileType,
          config: rule.config,
        }),
      });
      const data = await res.json();
      if (data.success) {
        toast.success('规则已复制');
        await loadRules();
      }
    } catch {
      toast.error('复制规则失败');
    }
  };

  // 返回重新上传
  const handleReset = () => {
    setStep('upload');
    setFile(null);
    setPreviewRows([]);
    setCurrentRule(null);
    setSelectedRuleId('');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Loading 遮罩 */}
      {loading && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50">
          <div className="card max-w-md w-full mx-4 text-center">
            <Loader2 className="w-10 h-10 text-[#0fc6c2] animate-spin mx-auto mb-4" />
            <p className="text-[#1d2129] font-medium mb-2">{loadingMsg}</p>
            {progress.total > 0 && (
              <div className="mt-3">
                <div className="flex justify-between text-xs text-[#86909c] mb-1">
                  <span>{progress.message}</span>
                  <span>{progress.percent}%</span>
                </div>
                <div className="progress-bar">
                  <div className="progress-bar-fill" style={{ width: `${progress.percent}%` }} />
                </div>
                <p className="text-xs text-[#86909c] mt-1">{progress.current} / {progress.total}</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 步骤指示器 */}
      <div className="flex items-center justify-center gap-2 mb-8">
        {[
          { key: 'upload', label: '上传文件' },
          { key: 'rule-select', label: '选择规则' },
          { key: 'preview', label: '预览编辑' },
        ].map((s, i) => (
          <div key={s.key} className="flex items-center gap-2">
            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
              step === s.key || (step === 'rule-edit' && s.key === 'rule-select')
                ? 'bg-[#0fc6c2] text-white'
                : 'bg-[#f2f3f5] text-[#86909c]'
            }`}>
              {i + 1}
            </div>
            <span className={`text-sm ${
              step === s.key || (step === 'rule-edit' && s.key === 'rule-select')
                ? 'text-[#0fc6c2] font-medium'
                : 'text-[#86909c]'
            }`}>
              {s.label}
            </span>
            {i < 2 && <div className="w-12 h-px bg-[#e5e6eb]" />}
          </div>
        ))}
      </div>

      {/* Step 1: 上传文件 */}
      {step === 'upload' && (
        <div className="animate-fade-in">
          <div className="card max-w-2xl mx-auto">
            <h2 className="text-lg font-semibold text-[#1d2129] mb-6 text-center">上传文件</h2>
            <div
              {...getRootProps({ ref: dropRef })}
              className={`border-2 border-dashed rounded-xl p-12 text-center cursor-pointer transition-all ${
                isDragActive
                  ? 'border-[#0fc6c2] bg-[#e8fafa]'
                  : 'border-[#e5e6eb] hover:border-[#0fc6c2] hover:bg-[#fafbfc]'
              }`}
            >
              <input {...getInputProps()} />
              <Upload className="w-12 h-12 text-[#86909c] mx-auto mb-4" />
              <p className="text-[#1d2129] font-medium mb-2">
                {isDragActive ? '松开鼠标上传文件' : '拖拽文件到此处，或点击选择文件'}
              </p>
              <p className="text-sm text-[#86909c]">
                支持 Excel (.xlsx/.xls)、PDF、Word (.docx) 格式
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Step 2: 选择/新建规则 */}
      {step === 'rule-select' && file && (
        <div className="animate-fade-in">
          <div className="card max-w-2xl mx-auto">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-semibold text-[#1d2129]">选择解析规则</h2>
              <button onClick={handleReset} className="text-sm text-[#86909c] hover:text-[#0fc6c2]">
                重新上传
              </button>
            </div>

            {/* 文件信息 */}
            <div className="flex items-center gap-3 bg-[#f7f8fa] rounded-lg p-3 mb-6">
              <FileText className="w-5 h-5 text-[#0fc6c2]" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-[#1d2129] truncate">{file.name}</p>
                <p className="text-xs text-[#86909c]">{(file.size / 1024).toFixed(1)} KB</p>
              </div>
            </div>

            {/* AI 生成规则 */}
            <div className="bg-gradient-to-r from-[#e8fafa] to-[#f0fafa] rounded-lg p-4 mb-6 border border-[#d0e8e8]">
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-[#0fc6c2] flex items-center justify-center flex-shrink-0 mt-0.5">
                  <span className="text-white text-sm font-bold">AI</span>
                </div>
                <div className="flex-1">
                  <h3 className="text-sm font-semibold text-[#0b6e6e] mb-1">AI 智能分析生成规则</h3>
                  <p className="text-xs text-[#4e5969] mb-3">
                    让 AI 分析文件结构，自动生成解析规则，然后你可以微调确认
                  </p>
                  <button onClick={handleGenerateRule} disabled={loading} className="btn-primary text-sm">
                    <Play className="w-4 h-4 mr-1 inline" />
                    AI 分析并生成规则
                  </button>
                </div>
              </div>
            </div>

            {/* 已有规则列表 */}
            <div className="mb-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-semibold text-[#1d2129]">或使用已有规则</h3>
                <button onClick={handleNewRule} className="text-sm text-[#0fc6c2] hover:underline flex items-center gap-1">
                  <Plus className="w-4 h-4" /> 新建规则
                </button>
              </div>

              {rules.length === 0 ? (
                <div className="empty-state py-8">
                  <Settings className="w-10 h-10 mx-auto mb-2" />
                  <p className="text-sm">暂无解析规则</p>
                  <p className="text-xs text-[#86909c]">使用 AI 生成或手动创建</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {rules.map(rule => (
                    <div
                      key={rule.id}
                      className="flex items-center gap-3 p-3 rounded-lg border border-[#e5e6eb] hover:border-[#0fc6c2] transition-colors cursor-pointer group"
                      onClick={() => handleSelectRule(rule.id)}
                    >
                      <div className="w-8 h-8 rounded-lg bg-[#e8fafa] flex items-center justify-center flex-shrink-0">
                        <FileText className="w-4 h-4 text-[#0fc6c2]" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-[#1d2129] truncate">{rule.name}</p>
                        <p className="text-xs text-[#86909c] truncate">{rule.description || '无描述'}</p>
                      </div>
                      <span className="tag tag-primary text-xs flex-shrink-0">{rule.fileType}</span>
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={(e) => { e.stopPropagation(); handleDuplicateRule(rule); }}
                          className="p-1.5 rounded hover:bg-[#f2f3f5] text-[#86909c]"
                          title="复制"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setCurrentRule(rule.config);
                            setCurrentRule(prev => prev ? { ...prev, id: rule.id } : null);
                            setStep('rule-edit');
                            setShowRuleEditor(true);
                          }}
                          className="p-1.5 rounded hover:bg-[#f2f3f5] text-[#86909c]"
                          title="编辑"
                        >
                          <Edit className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); handleDeleteRule(rule.id); }}
                          className="p-1.5 rounded hover:bg-[#fff1f0] text-[#cf1322]"
                          title="删除"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 规则编辑弹窗 */}
      {showRuleEditor && currentRule && (
        <RuleEditor
          rule={currentRule}
          warnings={aiWarnings}
          onSave={handleSaveRule}
          onClose={() => { setShowRuleEditor(false); if (step === 'rule-edit') setStep('rule-select'); }}
          onTestParse={async () => {
            if (currentRule && file) {
              await executeParse(currentRule);
            }
          }}
        />
      )}

      {/* Step 3: 预览编辑 */}
      {step === 'preview' && previewRows.length > 0 && (
        <div className="animate-fade-in">
          <PreviewTable
            rows={previewRows}
            onRowsChange={setPreviewRows}
            fileName={file?.name || ''}
            onBack={handleReset}
            onSubmitSuccess={() => {
              toast.success('提交成功！');
              handleReset();
            }}
          />
        </div>
      )}
    </div>
  );
}
