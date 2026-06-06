// API: 单个规则 更新/删除
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db/client';

// 更新规则
export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { name, description, fileType, config } = body;

    const rule = await prisma.parsingRule.update({
      where: { id },
      data: {
        name,
        description,
        fileType,
        config: JSON.stringify(config || {}),
      },
    });

    return NextResponse.json({
      success: true,
      data: { ...rule, config: JSON.parse(rule.config) },
    });
  } catch (error) {
    console.error('更新规则失败:', error);
    return NextResponse.json({ success: false, error: '更新规则失败' }, { status: 500 });
  }
}

// 删除规则
export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    await prisma.parsingRule.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('删除规则失败:', error);
    return NextResponse.json({ success: false, error: '删除规则失败' }, { status: 500 });
  }
}
