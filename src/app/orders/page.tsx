'use client';

import { useState, useEffect, useCallback } from 'react';
import { Search, ChevronLeft, ChevronRight, Package, Loader2 } from 'lucide-react';

interface OrderItem {
  id: string;
  skuCode: string;
  skuName: string;
  quantity: number;
  spec?: string;
}

interface Order {
  id: string;
  externalCode?: string;
  storeName?: string;
  receiverName?: string;
  receiverPhone?: string;
  receiverAddress?: string;
  remark?: string;
  items: OrderItem[];
  createdAt: string;
}

interface PaginatedData {
  items: Order[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export default function OrdersPage() {
  const [data, setData] = useState<PaginatedData | null>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [expandedOrder, setExpandedOrder] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: '20',
        search,
      });
      const res = await fetch(`/api/orders?${params}`);
      const result = await res.json();
      if (result.success) {
        setData(result.data);
      }
    } catch {
      console.error('加载订单失败');
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const handleSearch = () => {
    setSearch(searchInput);
    setPage(1);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-6">
        <h1 className="text-xl font-semibold text-[#1d2129]">已导入运单</h1>
        <p className="text-sm text-[#86909c] mt-1">查看所有历史导入的运单记录</p>
      </div>

      {/* 搜索栏 */}
      <div className="card !p-4 mb-4">
        <div className="flex items-center gap-3">
          <div className="flex-1 relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#86909c]" />
            <input
              className="input !pl-9"
              placeholder="搜索外部编码、收件人姓名、门店名称..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            />
          </div>
          <button onClick={handleSearch} className="btn-primary text-sm">搜索</button>
        </div>
      </div>

      {/* 订单列表 */}
      {loading ? (
        <div className="card text-center py-16">
          <Loader2 className="w-8 h-8 text-[#0fc6c2] animate-spin mx-auto mb-3" />
          <p className="text-sm text-[#86909c]">加载中...</p>
        </div>
      ) : !data || data.items.length === 0 ? (
        <div className="card empty-state">
          <Package className="w-12 h-12 mx-auto mb-3 text-[#86909c] opacity-40" />
          <p className="text-[#4e5969]">暂无运单记录</p>
          <p className="text-sm text-[#86909c] mt-1">导入文件并提交后，运单将显示在此处</p>
        </div>
      ) : (
        <div className="space-y-3">
          {data.items.map(order => (
            <div key={order.id} className="card !p-0 overflow-hidden">
              {/* 订单头部 */}
              <div
                className="p-4 cursor-pointer hover:bg-[#fafbfc] transition-colors flex items-center gap-4"
                onClick={() => setExpandedOrder(expandedOrder === order.id ? null : order.id)}
              >
                <div className="w-10 h-10 rounded-lg bg-[#e8fafa] flex items-center justify-center flex-shrink-0">
                  <Package className="w-5 h-5 text-[#0fc6c2]" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className="text-sm font-medium text-[#1d2129]">
                      {order.externalCode || '无外部编码'}
                    </span>
                    <span className="tag tag-primary">{order.items.length} 件</span>
                  </div>
                  <div className="text-xs text-[#86909c] flex items-center gap-3 flex-wrap">
                    {order.storeName && <span>门店: {order.storeName}</span>}
                    {order.receiverName && <span>收件人: {order.receiverName}</span>}
                    {order.receiverPhone && <span>电话: {order.receiverPhone}</span>}
                  </div>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="text-xs text-[#86909c]">
                    {new Date(order.createdAt).toLocaleString('zh-CN')}
                  </p>
                </div>
                <ChevronRight className={`w-4 h-4 text-[#86909c] transition-transform ${expandedOrder === order.id ? 'rotate-90' : ''}`} />
              </div>

              {/* 展开的物品列表 */}
              {expandedOrder === order.id && (
                <div className="border-t border-[#e5e6eb]">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>SKU编码</th>
                        <th>SKU名称</th>
                        <th>数量</th>
                        <th>规格</th>
                      </tr>
                    </thead>
                    <tbody>
                      {order.items.map(item => (
                        <tr key={item.id}>
                          <td>{item.skuCode}</td>
                          <td>{item.skuName}</td>
                          <td>{item.quantity}</td>
                          <td>{item.spec || '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {order.receiverAddress && (
                    <div className="px-4 py-2 bg-[#f7f8fa] text-xs text-[#4e5969]">
                      地址: {order.receiverAddress}
                    </div>
                  )}
                  {order.remark && (
                    <div className="px-4 py-2 bg-[#f7f8fa] text-xs text-[#4e5969]">
                      备注: {order.remark}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* 分页 */}
      {data && data.totalPages > 1 && (
        <div className="flex items-center justify-between mt-6">
          <p className="text-sm text-[#86909c]">
            共 {data.total} 条记录，第 {data.page}/{data.totalPages} 页
          </p>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="btn-secondary text-sm flex items-center gap-1"
            >
              <ChevronLeft className="w-4 h-4" /> 上一页
            </button>
            <button
              onClick={() => setPage(p => Math.min(data.totalPages, p + 1))}
              disabled={page >= data.totalPages}
              className="btn-secondary text-sm flex items-center gap-1"
            >
              下一页 <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
