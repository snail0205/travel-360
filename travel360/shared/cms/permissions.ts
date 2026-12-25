/**
 * 后台角色与权限点矩阵（前后端共用，单一事实来源）。
 *
 * 结构：
 * - ROLES          四个角色
 * - PERMISSIONS    十四个权限点
 * - PERMISSION_MATRIX  角色 → 权限点
 *
 * 后端在 server/middleware/admin-auth.ts 校验登录态，具体接口再用
 * requirePermission(event, 'xxx') 校验权限点；前端只用它来决定按钮/菜单是否显示，
 * 不能当作安全边界（真正的拦截永远在服务端）。
 */

export const ROLES = ['super_admin', 'ops_admin', 'editor', 'viewer'] as const
export type Role = (typeof ROLES)[number]

export const ROLE_LABELS: Record<Role, string> = {
  super_admin: '超級管理員',
  ops_admin: '運營管理員',
  editor: '編輯',
  viewer: '只讀'
}

export const PERMISSIONS = [
  'content.view',
  'content.edit',
  'media.upload',
  'media.edit',
  'media.delete',
  'content.publish',
  'content.retract',
  'sync.view',
  'sync.trigger',
  'sync.csv',
  'settings.manage',
  'redirect.manage',
  'user.manage',
  'logs.view'
] as const
export type Permission = (typeof PERMISSIONS)[number]

export const PERMISSION_LABELS: Record<Permission, string> = {
  'content.view': '查看內容',
  'content.edit': '編輯草稿（保存、預覽）',
  'media.upload': '上傳素材',
  'media.edit': '編輯素材資料',
  'media.delete': '刪除素材',
  'content.publish': '發佈內容',
  'content.retract': '撤回已發佈內容',
  'sync.view': '查看同步記錄',
  'sync.trigger': '觸發同步',
  'sync.csv': 'CSV 導入',
  'settings.manage': '系統設定',
  'redirect.manage': '重定向管理',
  'user.manage': '帳號管理',
  'logs.view': '查看操作日誌'
}

/** 角色 → 权限点（与 docs/CMS技术方案.md §5.1 保持一致） */
export const PERMISSION_MATRIX: Record<Role, readonly Permission[]> = {
  super_admin: PERMISSIONS,
  ops_admin: [
    'content.view',
    'content.edit',
    'media.upload',
    'media.edit',
    'media.delete',
    'content.publish',
    'content.retract',
    'sync.view',
    'sync.trigger',
    'sync.csv',
    'redirect.manage',
    'logs.view'
  ],
  editor: ['content.view', 'content.edit', 'media.upload', 'media.edit', 'sync.view'],
  viewer: ['content.view', 'sync.view', 'logs.view']
}

/** 登录后返回给前端的最小用户信息（不含密码、锁定状态等敏感字段） */
export interface AdminUserInfo {
  id: string
  username: string
  displayName: string | null
  role: Role
}

export function isRole(value: string): value is Role {
  return (ROLES as readonly string[]).includes(value)
}

export function permissionsOf(role: Role): Permission[] {
  return [...PERMISSION_MATRIX[role]]
}

export function hasPermission(role: Role, permission: Permission): boolean {
  return PERMISSION_MATRIX[role].includes(permission)
}
