import { getSiteUrl } from '../utils/site'

export default defineEventHandler((event) => {
  const siteUrl = getSiteUrl(event)
  setResponseHeader(event, 'Content-Type', 'text/markdown; charset=utf-8')
  return buildAgentSkillMd(siteUrl)
})
