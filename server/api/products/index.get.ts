// GET /api/products — published products, Strapi-first with snapshot fallback.
// The browser uses this through the storefront; Strapi stays server-side.

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const locale = typeof query.locale === 'string' && query.locale ? query.locale : 'en'
  const category = typeof query.category === 'string' && query.category ? query.category : undefined

  let data = await getProducts(locale)
  if (category) data = data.filter((p) => p.category === category)

  return { data }
})