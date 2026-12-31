/**
 * 後台路徑統一回應 X-Robots-Tag: noindex, nofollow（方案 §9.2）。
 *
 * 覆蓋 /admin 頁面與 /api/admin 接口；頁面內另有 meta robots 作為雙重保險。
 * 放在最前面執行，任何寫入／渲染錯誤的響應也帶著 noindex。
 */
export default defineEventHandler((event) => {
  const path = (event.path || '').split('?')[0] || ''
  if (
    path === '/admin' ||
    path.startsWith('/admin/') ||
    path === '/api/admin' ||
    path.startsWith('/api/admin/')
  ) {
    setResponseHeader(event, 'X-Robots-Tag', 'noindex, nofollow')
  }
})
