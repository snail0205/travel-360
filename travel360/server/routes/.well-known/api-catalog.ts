import { getSiteUrl } from '../../utils/site'

export default defineEventHandler((event) => {
  const siteUrl = getSiteUrl(event)
  setResponseHeader(event, 'Content-Type', 'application/linkset+json; charset=utf-8')
  return buildApiCatalog(siteUrl)
})
