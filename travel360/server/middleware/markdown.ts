export default defineEventHandler(async (event) => {
  if (event.method !== 'GET' && event.method !== 'HEAD') return

  const rawPath = (event.path || '/').split('?')[0] || '/'
  if (
    rawPath.startsWith('/_nuxt') ||
    rawPath.startsWith('/_ipx') ||
    rawPath.startsWith('/images/') ||
    rawPath.startsWith('/media/') ||
    rawPath.startsWith('/api/') ||
    rawPath.startsWith('/.well-known/')
  ) return

  const siteUrl = getSiteUrl(event)

  // 1) 直接存取 .md 鏡像
  if (rawPath.endsWith('.md')) {
    const query = getQuery(event)
    const cat = typeof query.cat === 'string' ? query.cat : undefined
    const markdown = await renderMarkdownMirror(siteUrl, rawPath, cat)
    if (markdown === null) {
      // 非鏡像路徑（或無效團號）交回正常 404 流程
      if (
        rawPath === '/index.md' ||
        rawPath === '/category/index.md' ||
        rawPath === '/faq/index.md' ||
        rawPath === '/destination/index.md' ||
        /^\/tour\/[^/]+\/index\.md$/.test(rawPath) ||
        /^\/guide\/[^/]+\/index\.md$/.test(rawPath) ||
        /^\/destination\/[^/]+\/index\.md$/.test(rawPath)
      ) {
        throw createError({ statusCode: 404, statusMessage: 'Not Found' })
      }
      return
    }
    return sendMarkdown(event, markdown)
  }

  // 2) Accept: text/markdown 內容協商
  const accept = getHeader(event, 'accept') || ''
  if (!accept.toLowerCase().includes('text/markdown')) return

  const mirrorPath = mirrorPathFromPagePath(rawPath)
  if (!mirrorPath) return

  const query = getQuery(event)
  const cat = typeof query.cat === 'string' ? query.cat : undefined
  const markdown = await renderMarkdownMirror(siteUrl, mirrorPath, cat)
  if (markdown === null) return
  return sendMarkdown(event, markdown)
})
