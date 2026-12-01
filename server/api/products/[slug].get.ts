// GET /api/products/:slug — one published product, Strapi-first with snapshot fallback.
import { getProduct } from '../../utils/dataSource'

export default defineEventHandler(async (event) => {
  const slug = String(getRouterParam(event, 'slug') || '')
  if (!slug) throw createError({ statusCode: 400, statusMessage: 'Missing slug' })

  const query = getQuery(event)
  const locale = typeof query.locale === 'string' && query.locale ? query.locale : 'en'

  const data = await getProduct(slug, locale)
  return { data }
})