// API: 规则管理 CRUD
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db/client';

// 获取所有规则
export async function GET() {
  try {
    const rules = await prisma.parsingRule.findMany({
      orderBy: { updatedAt: 'desc' },
    });

    const parsed = rules.map(r => ({
      ...r,
      config: JSON.parse(r.config),
    }));

    return NextResponse.json({ success: true, data: parsed });
  } catch (error) {
    console.error('获取规则列表失败:', error);
    return NextResponse.json({ success: false, error: '获取规则列表失败' }, { status: 500 });
  }
}

// 创建规则
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, description, fileType, config } = body;

    if (!name) {
      return NextResponse.json({ success: false, error: '规则名称不能为空' }, { status: 400 });
    }

    const rule = await prisma.parsingRule.create({
      data: {
        name,
        description: description || '',
        fileType: fileType || 'auto',
        config: JSON.stringify(config || {}),
      },
    });

    return NextResponse.json({
      success: true,
      data: { ...rule, config: JSON.parse(rule.config) },
    });
  } catch (error) {
    console.error('创建规则失败:', error);
    return NextResponse.json({ success: false, error: '创建规则失败' }, { status: 500 });
  }
}
