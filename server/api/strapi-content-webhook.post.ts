/**
 * Receives Strapi content lifecycle webhooks and securely dispatches the
 * production content-sync workflow. Secrets are private Nuxt runtime config:
 * NUXT_STRAPI_WEBHOOK_SECRET and NUXT_GITHUB_CONTENT_SYNC_TOKEN.
 */
const CONTENT_TYPES = new Set([
  'api::news-post.news-post',
  'api::product.product',
  'api::landing-page.landing-page',
])

const ENTRY_EVENTS = new Set([
  'entry.publish',
  'entry.unpublish',
  'entry.delete',
])

const MEDIA_EVENTS = new Set([
  'media.update',
  'media.delete',
])

function constantTimeEqual(left: string, right: string): boolean {
  if (!left || !right || left.length !== right.length) return false
  let mismatch = 0
  for (let i = 0; i < left.length; i++) {
    mismatch |= left.charCodeAt(i) ^ right.charCodeAt(i)
  }
  return mismatch === 0
}

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig(event)
  const expectedSecret = String(config.strapiWebhookSecret || '')
  const suppliedSecret = getHeader(event, 'x-partdro-webhook-secret') || ''

  if (!constantTimeEqual(suppliedSecret, expectedSecret)) {
    throw createError({ statusCode: 401, statusMessage: 'Unauthorized webhook' })
  }

  const body = await readBody<Record<string, unknown>>(event)
  const eventName = getHeader(event, 'x-strapi-event') || String(body?.event || '')
  const uid = typeof body?.uid === 'string' ? body.uid : ''

  const isContentEvent = ENTRY_EVENTS.has(eventName) && CONTENT_TYPES.has(uid)
  const isMediaEvent = MEDIA_EVENTS.has(eventName)

  if (!isContentEvent && !isMediaEvent) {
    return { accepted: true, ignored: true, reason: 'Event is outside the published-content sync scope' }
  }

  const githubToken = String(config.githubContentSyncToken || '')
  if (!githubToken) {
    throw createError({ statusCode: 503, statusMessage: 'Content sync dispatch is not configured' })
  }

  const response = await fetch(
    'https://api.github.com/repos/Randyren2024/partdro/actions/workflows/strapi-content-sync.yml/dispatches',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${githubToken}`,
        Accept: 'application/vnd.github+json',
        'Content-Type': 'application/json',
        'X-GitHub-Api-Version': '2022-11-28',
      },
      body: JSON.stringify({
        ref: 'main',
        inputs: {
          source_event: eventName,
          source_uid: uid || 'media',
        },
      }),
    },
  )

  if (!response.ok) {
    const detail = (await response.text()).slice(0, 400)
    console.error('[strapi-content-webhook] GitHub dispatch failed', response.status, detail)
    throw createError({
      statusCode: 502,
      statusMessage: 'GitHub did not accept the content-sync dispatch',
    })
  }

  setResponseStatus(event, 202)
  return {
    accepted: true,
    workflow: 'strapi-content-sync',
    event: eventName,
    contentType: uid || 'media',
  }
})
