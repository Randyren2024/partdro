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

/** Content source the dispatch should export from. */
const CONTENT_SOURCES = new Set(['production', 'local'])
const DEFAULT_CONTENT_SOURCE = 'production'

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
  const secretsMatch = constantTimeEqual(suppliedSecret, expectedSecret)

  if (!secretsMatch) {
    // Deliberately log only booleans. Never log either secret or its length.
    console.warn('[strapi-content-webhook] Authentication rejected', {
      expectedSecretConfigured: Boolean(expectedSecret),
      suppliedHeaderPresent: Boolean(suppliedSecret),
      secretsMatch,
    })
    throw createError({ statusCode: 401, statusMessage: 'Unauthorized webhook' })
  }

  const body = await readBody<Record<string, unknown>>(event)
  const eventName = getHeader(event, 'x-strapi-event') || String(body?.event || '')
  const uid = typeof body?.uid === 'string' ? body.uid : ''

  // The CMS that sent the webhook selects which Strapi the workflow exports
  // from. The local CMS sets `x-partdro-source: local`; anything else (including
  // the cloud CMS, which omits the header) falls back to production.
  const requestedSource = (getHeader(event, 'x-partdro-source') || '').toLowerCase()
  const source = CONTENT_SOURCES.has(requestedSource) ? requestedSource : DEFAULT_CONTENT_SOURCE

  const isContentEvent = ENTRY_EVENTS.has(eventName) && CONTENT_TYPES.has(uid)
  const isMediaEvent = MEDIA_EVENTS.has(eventName)

  console.info('[strapi-content-webhook] Event received', {
    event: eventName || 'unknown',
    uid: uid || 'unknown',
    source,
    authenticated: true,
    contentEventMatched: isContentEvent,
    mediaEventMatched: isMediaEvent,
  })

  if (!isContentEvent && !isMediaEvent) {
    console.info('[strapi-content-webhook] Event ignored', {
      event: eventName || 'unknown',
      uid: uid || 'unknown',
      reason: 'outside_sync_scope',
    })
    return { accepted: true, ignored: true, reason: 'Event is outside the published-content sync scope' }
  }

  const githubToken = String(config.githubContentSyncToken || '')
  if (!githubToken) {
    console.error('[strapi-content-webhook] GitHub dispatch not configured', {
      event: eventName,
      uid: uid || 'media',
      githubTokenConfigured: false,
    })
    throw createError({ statusCode: 503, statusMessage: 'Content sync dispatch is not configured' })
  }

  console.info('[strapi-content-webhook] GitHub dispatch started', {
    event: eventName,
    uid: uid || 'media',
    source,
    githubTokenConfigured: true,
  })

  let response: Response
  try {
    response = await fetch(
      'https://api.github.com/repos/Randyren2024/partdro/actions/workflows/strapi-content-sync.yml/dispatches',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${githubToken}`,
          Accept: 'application/vnd.github+json',
          'Content-Type': 'application/json',
          'User-Agent': 'partdro-content-sync',
          'X-GitHub-Api-Version': '2022-11-28',
        },
        body: JSON.stringify({
          ref: 'main',
          inputs: {
            source,
            source_event: eventName,
            source_uid: uid || 'media',
          },
        }),
      },
    )
  } catch (error) {
    console.error('[strapi-content-webhook] GitHub dispatch request errored', {
      event: eventName,
      uid: uid || 'media',
      source,
      errorName: error instanceof Error ? error.name : 'UnknownError',
    })
    throw createError({
      statusCode: 502,
      statusMessage: 'GitHub dispatch request failed',
    })
  }

  if (!response.ok) {
    // Do not log response bodies: upstream error details are not needed here.
    console.error('[strapi-content-webhook] GitHub dispatch rejected', {
      event: eventName,
      uid: uid || 'media',
      source,
      githubStatus: response.status,
    })
    throw createError({
      statusCode: 502,
      statusMessage: 'GitHub did not accept the content-sync dispatch',
    })
  }

  console.info('[strapi-content-webhook] GitHub dispatch accepted', {
    event: eventName,
    uid: uid || 'media',
    source,
    githubStatus: response.status,
  })

  setResponseStatus(event, 202)
  return {
    accepted: true,
    workflow: 'strapi-content-sync',
    source,
    event: eventName,
    contentType: uid || 'media',
  }
})
