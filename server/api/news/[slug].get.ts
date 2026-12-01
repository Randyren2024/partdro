// GET /api/news/:slug — one published news post, Strapi-first with snapshot fallback.
import { getNewsOne } from '../../utils/dataSource'

export default defineEventHandler(async (event) => {
  const slug = String(getRouterParam(event, 'slug') || '')
  if (!slug) throw createError({ statusCode: 400, statusMessage: 'Missing slug' })

  const query = getQuery(event)
  const locale = typeof query.locale === 'string' && query.locale ? query.locale : 'en'

  const data = await getNewsOne(slug, locale)
  return { data }
})