// API: 订单管理
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db/client';

// 获取订单列表
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const pageSize = parseInt(searchParams.get('pageSize') || '20');
    const search = searchParams.get('search') || '';
    const externalCode = searchParams.get('externalCode') || '';
    const receiverName = searchParams.get('receiverName') || '';

    const where: Record<string, unknown> = {};

    if (search) {
      where.OR = [
        { externalCode: { contains: search } },
        { receiverName: { contains: search } },
        { storeName: { contains: search } },
      ];
    }
    if (externalCode) {
      where.externalCode = { contains: externalCode };
    }
    if (receiverName) {
      where.receiverName = { contains: receiverName };
    }

    const [orders, total] = await Promise.all([
      prisma.order.findMany({
        where,
        include: { items: true },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.order.count({ where }),
    ]);

    return NextResponse.json({
      success: true,
      data: {
        items: orders,
        total,
        page,
        pageSize,
        totalPages: Math.ceil(total / pageSize),
      },
    });
  } catch (error) {
    console.error('获取订单列表失败:', error);
    return NextResponse.json({ success: false, error: '获取订单列表失败' }, { status: 500 });
  }
}

// 提交订单
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { rows } = body;

    if (!rows || !Array.isArray(rows) || rows.length === 0) {
      return NextResponse.json({ success: false, error: '没有可提交的数据' }, { status: 400 });
    }

    // 按外部编码聚合
    const orderMap = new Map<string, typeof rows>();
    for (const row of rows) {
      const key = row.externalCode || `no-code-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      if (!orderMap.has(key)) {
        orderMap.set(key, []);
      }
      orderMap.get(key)!.push(row);
    }

    let successCount = 0;
    let failCount = 0;

    for (const [code, orderRows] of orderMap) {
      try {
        const firstRow = orderRows[0];
        await prisma.order.create({
          data: {
            externalCode: code.startsWith('no-code-') ? null : code,
            storeName: firstRow.storeName || null,
            receiverName: firstRow.receiverName || null,
            receiverPhone: firstRow.receiverPhone || null,
            receiverAddress: firstRow.receiverAddress || null,
            remark: firstRow.remark || null,
            items: {
              create: orderRows.map(r => ({
                skuCode: r.skuCode,
                skuName: r.skuName,
                quantity: r.quantity,
                spec: r.spec || null,
                remark: r.remark || null,
              })),
            },
          },
        });
        successCount += orderRows.length;
      } catch {
        failCount += orderRows.length;
      }
    }

    return NextResponse.json({
      success: true,
      data: { successCount, failCount, totalOrders: orderMap.size },
    });
  } catch (error) {
    console.error('提交订单失败:', error);
    return NextResponse.json({ success: false, error: '提交订单失败' }, { status: 500 });
  }
}
