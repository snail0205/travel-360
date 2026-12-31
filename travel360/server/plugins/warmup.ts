/**
 * 啟動暖機：預熱首頁所依賴的公開資料接口。
 *
 * 這些接口以 defineCachedEventHandler 快取，冷啟動時第一次請求才計算
 * （含 MySQL 連線池建立與多張表的查詢），會讓第一個訪客的 TTFB 多出 400~600ms。
 * 這裡在伺服器啟動後立即以 localFetch 並行預熱，讓首位訪客也能命中暖快取。
 */
const WARMUP_PATHS = [
  '/api/public/home',
  '/api/public/global',
  '/api/public/menu',
  '/api/public/footer',
  '/api/public/faq?scope=all',
  '/api/public/guides',
  '/api/public/tours'
]

export default defineNitroPlugin((nitroApp) => {
  // dev 模式不預熱：避免與 Vite 首次編譯互相干擾
  if (import.meta.dev) return

  setTimeout(() => {
    for (const path of WARMUP_PATHS) {
      // 預熱成敗不影響服務本身，失敗直接忽略（屆時由第一次請求自行計算）
      nitroApp.localFetch(path, { headers: { accept: 'application/json' } }).catch(() => {})
    }
  }, 0)
})
