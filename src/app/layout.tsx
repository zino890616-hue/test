import type { Metadata } from "next";
import "./globals.css";
import { Toaster } from 'sonner';
import Link from 'next/link';

export const metadata: Metadata = {
  title: "万能导入系统 V2 - 智能多格式批量下单",
  description: "AI 驱动的智能多格式文件解析与批量下单系统",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        {/* 顶部导航 */}
        <header className="bg-white border-b border-[#e5e6eb] sticky top-0 z-50">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between h-14">
              <div className="flex items-center gap-8">
                <Link href="/" className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-[#0fc6c2] flex items-center justify-center">
                    <span className="text-white font-bold text-sm">U</span>
                  </div>
                  <span className="font-semibold text-[#1d2129]">万能导入系统</span>
                </Link>
                <nav className="flex items-center gap-1">
                  <Link
                    href="/"
                    className="px-3 py-1.5 rounded-md text-sm font-medium text-[#4e5969] hover:text-[#0fc6c2] hover:bg-[#e8fafa] transition-colors"
                  >
                    文件导入
                  </Link>
                  <Link
                    href="/orders"
                    className="px-3 py-1.5 rounded-md text-sm font-medium text-[#4e5969] hover:text-[#0fc6c2] hover:bg-[#e8fafa] transition-colors"
                  >
                    已导入运单
                  </Link>
                </nav>
              </div>
              <div className="text-xs text-[#86909c]">
                智能多格式批量下单系统
              </div>
            </div>
          </div>
        </header>

        {/* 主内容 */}
        <main className="flex-1">
          {children}
        </main>

        {/* Toast 通知 */}
        <Toaster
          position="top-center"
          toastOptions={{
            style: {
              background: '#fff',
              border: '1px solid #e5e6eb',
              borderRadius: '8px',
            },
          }}
        />
      </body>
    </html>
  );
}
