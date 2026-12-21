import { getSiteUrl } from '../utils/site'

export default defineEventHandler((event) => {
  const siteUrl = getSiteUrl(event)
  setResponseHeader(event, 'Content-Type', 'application/xml; charset=utf-8')
  return buildSitemapXml(siteUrl)
})
