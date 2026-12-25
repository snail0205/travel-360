import { getDb, type Db } from '../db/client'

/** Nuxt 服务端自动导入入口：返回进程级单例 Drizzle 实例 */
export function useDb(): Db {
  return getDb()
}

export type { Db }
