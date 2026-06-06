// API: 文件解析 + AI 规则生成
import { NextRequest, NextResponse } from 'next/server';
import { parseFile, getFileStructure } from '@/lib/parser/rule-engine';
import { generateRuleFromAI } from '@/lib/ai/rule-generator';
import type { ParsingRule } from '@/types';

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;
    const action = formData.get('action') as string; // 'parse' | 'generate-rule'
    const ruleJson = formData.get('rule') as string;
    const apiKey = formData.get('apiKey') as string;

    if (!file) {
      return NextResponse.json({ success: false, error: '请选择要上传的文件' }, { status: 400 });
    }

    const fileName = file.name;
    const ext = fileName.toLowerCase().split('.').pop() || '';
    const allowedExts = ['xlsx', 'xls', 'pdf', 'docx'];

    if (!allowedExts.includes(ext)) {
      return NextResponse.json(
        { success: false, error: `不支持的文件格式: .${ext}，支持 Excel/PDF/Word` },
        { status: 400 }
      );
    }

    // AI 规则生成
    if (action === 'generate-rule') {
      const structure = await getFileStructure(file, fileName);
      const { rule, warnings } = await generateRuleFromAI(structure, fileName, apiKey);
      return NextResponse.json({
        success: true,
        data: { rule, warnings, fileStructure: structure.substring(0, 3000) },
      });
    }

    // 文件解析
    if (action === 'parse') {
      if (!ruleJson) {
        return NextResponse.json({ success: false, error: '请选择解析规则' }, { status: 400 });
      }

      const rule: ParsingRule = JSON.parse(ruleJson);
      const rows = await parseFile(file, rule, fileName);

      return NextResponse.json({
        success: true,
        data: { rows, total: rows.length },
      });
    }

    return NextResponse.json({ success: false, error: '未知的操作类型' }, { status: 400 });
  } catch (error) {
    console.error('解析失败:', error);
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : '解析失败，请检查文件格式' },
      { status: 500 }
    );
  }
}
