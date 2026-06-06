import { PrismaClient } from '@prisma/client'
import fs from 'fs'
import path from 'path'

// Vercel Serverless SQLite 动态复制与路径重写逻辑
if (process.env.VERCEL || process.env.NODE_ENV === 'production') {
  const destDbPath = '/tmp/dev.db';
  
  if (!fs.existsSync(destDbPath)) {
    try {
      const srcDbPath = path.join(process.cwd(), 'prisma', 'dev.db');
      if (fs.existsSync(srcDbPath)) {
        fs.copyFileSync(srcDbPath, destDbPath);
        console.log('Successfully copied SQLite DB to /tmp/dev.db');
      } else {
        console.warn('Source SQLite DB not found at:', srcDbPath);
      }
    } catch (err) {
      console.error('Failed to copy SQLite database:', err);
    }
  }

  // 动态修改进程的环境变量，使 Prisma 内部引用新的可读写 DB 文件
  process.env.DATABASE_URL = 'file:/tmp/dev.db';
}

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

export const prisma = globalForPrisma.prisma ?? new PrismaClient()

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma
