import mysql from 'mysql2/promise'
import { drizzle, type MySql2Database } from 'drizzle-orm/mysql2'
import * as schema from './schema'

export type Db = MySql2Database<typeof schema>

declare global {
  // eslint-disable-next-line no-var
  var __t360Db: Db | undefined
}

/**
 * 取得进程级单例 Drizzle 实例（mysql2 连接池）。
 * 放到 globalThis 上，避免 Nitro 开发模式热重载时反复建连接池。
 */
export function getDb(): Db {
  if (!globalThis.__t360Db) {
    const url = process.env.DATABASE_URL
    if (!url) {
      throw new Error('DATABASE_URL 未配置，请检查 .env')
    }
    const pool = mysql.createPool({
      uri: url,
      connectionLimit: 10,
      charset: 'utf8mb4',
      timezone: 'Z',
      // MySQL 8.4 默认使用 caching_sha2_password：非 TLS 连接需允许向服务端请求 RSA 公钥完成认证，
      // 否则 mysql2 会抛 PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED（本地开发库未启用 TLS）
      allowPublicKeyRetrieval: true
    })
    globalThis.__t360Db = drizzle(pool, { schema, mode: 'default' })
  }
  return globalThis.__t360Db
}

/** 关闭连接池（脚本收尾 / 优雅退出用） */
export async function closeDb(): Promise<void> {
  const db = globalThis.__t360Db
  if (!db) return
  globalThis.__t360Db = undefined
  // $client（底层 mysql2 连接池）在 drizzle 的返回类型重载里，单例类型别名未带上，这里显式断言
  const client = (db as unknown as { $client: { end: () => Promise<void> } }).$client
  await client.end()
}
