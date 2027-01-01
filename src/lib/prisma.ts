// src/lib/prisma.ts
import { PrismaClient } from '@prisma/client'

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

/**
 * Lets one server run a few queries at once. With the pooler's suggested limit
 * of 1, pages loaded ahead would hold up the one being opened. Keep it small:
 * the pooler takes 200 connections in all, and every server holds on to its own.
 */
function databaseUrl(): string | undefined {
  const value = process.env.DATABASE_URL
  if (!value?.includes('connection_limit=1')) return value
  const url = new URL(value)
  if (url.searchParams.get('connection_limit') === '1') url.searchParams.set('connection_limit', '3')
  return url.toString()
}

export const prisma = globalForPrisma.prisma ?? new PrismaClient({
  datasourceUrl: databaseUrl(),
  log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
})

// Pages and API routes are bundled apart and would each open their own connections.
globalForPrisma.prisma = prisma
export default prisma;
