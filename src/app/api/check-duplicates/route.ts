// API: 检查重复编码
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db/client';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { codes } = body;

    if (!codes || !Array.isArray(codes)) {
      return NextResponse.json({ success: false, error: '请提供编码列表' }, { status: 400 });
    }

    const existingOrders = await prisma.order.findMany({
      where: {
        externalCode: { in: codes.filter(Boolean) },
      },
      select: { externalCode: true, id: true },
    });

    const existingCodes = existingOrders.map(o => o.externalCode).filter(Boolean);

    return NextResponse.json({ success: true, data: { existingCodes } });
  } catch (error) {
    console.error('检查重复失败:', error);
    return NextResponse.json({ success: false, error: '检查重复失败' }, { status: 500 });
  }
}
