// GET /api/news — published news posts, Strapi-first with snapshot fallback.
// `limit` seeds both the /news index and the "related articles" block on detail pages.

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const locale = typeof query.locale === 'string' && query.locale ? query.locale : 'en'
  const limitRaw = Number(query.limit)
  const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? Math.min(limitRaw, 100) : 100

  const data = await getNews(locale, limit)
  return { data }
})