/**
 * Client-side analytics bootstrap for the Nuxt application.
 *
 * GTM is injected declaratively via `@nuxt/scripts` (see nuxt.config
 * `scripts.registry.googleTagManager`). This plugin only captures first/last
 * campaign attribution and wires the single WhatsApp click-tracking path.
 */
import { captureAttribution } from '../composables/useAttribution'
import { trackEvent } from '../composables/useTracking'

// Hosts that count as a WhatsApp conversation hand-off. `wa.me` is what the
// site currently links to; the other two are kept so a future short link does
// not silently drop out of reporting.
const WHATSAPP_HOSTS = new Set(['wa.me', 'api.whatsapp.com', 'web.whatsapp.com'])

/**
 * Resolve the clicked element to a trackable WhatsApp entry point.
 *
 * Landing pages under `landing/*` mount their own Vue apps, so their links
 * never pass through this plugin's component tree. Delegating on `document`
 * keeps a single tracking path for every entry point, including ones added
 * later. Non-anchor CTAs opt in with `data-wa-location`.
 */
function resolveWhatsAppTarget(event: Event): HTMLElement | null {
  const target = event.target
  if (!(target instanceof Element)) return null

  const marked = target.closest<HTMLElement>('[data-wa-location]')
  if (marked) return marked

  const anchor = target.closest<HTMLAnchorElement>('a[href]')
  if (!anchor) return null

  try {
    const host = new URL(anchor.href, window.location.href).hostname.replace(/^www\./, '')
    return WHATSAPP_HOSTS.has(host) ? anchor : null
  } catch {
    return null
  }
}

function resolveWhatsAppLocation(el: HTMLElement): string {
  if (el.dataset.waLocation) return el.dataset.waLocation
  if (el.closest('.site-footer, footer')) return 'footer'
  if (el.closest('.site-header, header')) return 'header'
  if (el.classList.contains('whatsapp-fab')) return 'floating_button'
  return window.location.pathname
}

export default defineNuxtPlugin(() => {
  if (typeof window === 'undefined') return

  // Capture the initial landing page, referrer, UTM values and Google click ID.
  // Re-capture after client-side navigation in case a campaign URL is opened
  // without a full page reload.
  captureAttribution()
  const router = useRouter()
  router.afterEach(() => {
    captureAttribution()
  })

  // Single tracking path for every WhatsApp entry point. Capture phase runs
  // before the click opens a new tab, so the event is queued even when the
  // page unloads immediately afterwards.
  const trackedWindow = window as Window & { __partdroWhatsAppTracking?: boolean }
  if (!trackedWindow.__partdroWhatsAppTracking) {
    trackedWindow.__partdroWhatsAppTracking = true
    document.addEventListener(
      'click',
      (event) => {
        const el = resolveWhatsAppTarget(event)
        if (!el) return
        trackEvent('whatsapp_chat_initiated', {
          channel: 'whatsapp',
          method: el.dataset.waMethod || 'link_click',
          location: resolveWhatsAppLocation(el),
          page_path: window.location.pathname,
        })
      },
      true
    )
  }

})
