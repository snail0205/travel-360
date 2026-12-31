/**
 * SSR HTML 響應壓縮。
 *
 * Nitro 的 `compressPublicAssets` 只覆蓋建置期靜態資源（/_nuxt/** 等），
 * node-server 對「動態渲染」的 HTML 不做任何壓縮：首頁原始 HTML 約 230 KB，
 * 未壓縮傳輸會直接拖慢 FCP / LCP（行動網路下差距可達 1 秒以上）。
 *
 * 這裡掛 Nitro 的 `render:response` 鉤子，在回應送出前依 Accept-Encoding
 * 以 brotli（優先）或 gzip 壓縮 HTML 本體，並同步改寫 Content-Encoding / Vary。
 */
import { brotliCompressSync, gzipSync, constants as zlibConstants } from 'node:zlib'
import { getHeader } from 'h3'

/** 小於此大小的回應壓縮後反而變大，直接跳過 */
const MIN_SIZE = 1024

export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook('render:response', (response, context) => {
    const body = response.body
    if (typeof body !== 'string' || body.length < MIN_SIZE) return

    const headers = (response.headers ??= {})
    // 已被其他中間件壓縮過就不再處理
    if (Object.keys(headers).some(key => key.toLowerCase() === 'content-encoding')) return

    const acceptEncoding = getHeader(context.event, 'accept-encoding') ?? ''
    const raw = Buffer.from(body)

    if (/\bbr\b/.test(acceptEncoding)) {
      response.body = brotliCompressSync(raw, {
        params: {
          [zlibConstants.BROTLI_PARAM_QUALITY]: 4,
          [zlibConstants.BROTLI_PARAM_SIZE_HINT]: raw.length
        }
      })
      headers['content-encoding'] = 'br'
    } else if (/\bgzip\b/.test(acceptEncoding)) {
      response.body = gzipSync(raw, { level: 6 })
      headers['content-encoding'] = 'gzip'
    } else {
      return
    }

    headers.vary = 'accept-encoding'
    for (const key of Object.keys(headers)) {
      if (key.toLowerCase() === 'content-length') delete headers[key]
    }
  })
})
