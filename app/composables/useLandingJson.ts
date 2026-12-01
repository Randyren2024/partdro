/**
 * Build-time landing page content: local JSON exported from Strapi.
 *
 * Replaces the old `landing_content` Supabase reads. `content/landing-pages.json`
 * is produced by `scripts/export-strapi-content.mjs`; each row is one document
 * per locale with typed `sections` plus `layoutOrder`.
 *
 * The legacy storefront expects a per-namespace override tree:
 *   { ...textBySection, __images, __videos, __layout }
 * so `sections` is converted back into that shape here. That keeps every
 * component and the admin editor working unchanged.
 */
import landingRows from '../../content/landing-pages.json'
import type { Lang } from '~/types'

export type SectionLayoutItem = { id: string; visible: boolean }

type Media = { url: string; alternativeText?: string | null }
type Block = { __component: string; [k: string]: any }
type LandingRow = {
  slug: string
  name?: string | null
  layoutOrder?: SectionLayoutItem[] | null
  sections?: Block[]
  __locale: Lang
}

const IMAGES_KEY = '__images'
const VIDEOS_KEY = '__videos'
const LAYOUT_KEY = '__layout'

/** Legacy block id -> Strapi component (the 10 landing blocks). */
const BLOCK_TO_ID: Record<string, string> = {
  'landing.hero': 'hero',
  'landing.strip': 'strip',
  'landing.card-grid': 'why', // refined per-block below via `idHint`
  'landing.spec-list': 'specs',
  'landing.output': 'output',
  'landing.compare': 'compare',
  'landing.video': 'video',
  'landing.spray': 'spray',
  'landing.cta': 'cta',
  'landing.scenario-list': 'scenarios',
}

/** card-grid covers why/safety/designed/intelligence/multiangle; recover the id
 *  from the section title when it matches a known block name. */
const CARD_GRID_IDS = ['why', 'safety', 'designed', 'intelligence', 'multiangle']

function cardGridId(block: Block, fallbackIndex: number): string {
  const title = String(block.title ?? '').toLowerCase()
  const hit = CARD_GRID_IDS.find((id) => title.includes(id))
  if (hit) return hit
  // Stable fallback so repeated card-grids still get distinct ids.
  return CARD_GRID_IDS[fallbackIndex] ?? `cardgrid${fallbackIndex}`
}

/** Convert one Strapi block into the legacy `{ id: {...fields} }` shape. */
function blockToEntry(block: Block, cardGridSeen: { n: number }): { id: string; value: any } | null {
  const type = block.__component
  if (type === 'landing.video') {
    return { id: 'video', value: { url: block.url ?? '' } }
  }
  if (type === 'landing.card-grid') {
    const id = cardGridId(block, cardGridSeen.n++)
    const cards = block.cards ?? []
    const value: Record<string, any> = {
      title: block.title ?? '',
      eyebrow: block.eyebrow ?? '',
      lead: block.lead ?? '',
    }
    cards.forEach((c: any, i: number) => {
      value[String(i)] = { title: c.title ?? '', desc: c.desc ?? '' }
    })
    return { id, value }
  }
  if (type === 'landing.hero') {
    const stats: Record<string, string> = {}
    ;(block.stats ?? []).forEach((s: any, i: number) => { stats[String(i)] = s.value ?? '' })
    return {
      id: 'hero',
      value: {
        kicker: block.kicker ?? '',
        title1: block.title1 ?? '',
        title2: block.title2 ?? '',
        lead: block.lead ?? '',
        badgeTitle: block.badgeTitle ?? '',
        badgeText: block.badgeText ?? '',
        ctaPrimary: block.ctaPrimary ?? '',
        ctaSecondary: block.ctaSecondary ?? '',
        stats,
      },
    }
  }
  if (type === 'landing.strip') {
    const value: Record<string, any> = {}
    ;(block.items ?? []).forEach((s: any, i: number) => {
      value[String(i)] = { label: s.label ?? '', value: s.value ?? '' }
    })
    return { id: 'strip', value }
  }
  if (type === 'landing.spec-list') {
    const items: Record<string, any> = {}
    ;(block.rows ?? []).forEach((r: any, i: number) => {
      items[String(i)] = { label: r.label ?? '', value: r.value ?? '' }
    })
    return { id: 'specs', value: { title: block.title ?? '', eyebrow: block.eyebrow ?? '', lead: block.lead ?? '', items } }
  }
  if (type === 'landing.output') {
    const rows: Record<string, any> = {}
    ;(block.rows ?? []).forEach((r: any, i: number) => {
      rows[String(i)] = { label: r.label ?? '', value: r.value ?? '' }
    })
    return {
      id: 'output',
      value: {
        title: block.title ?? '', eyebrow: block.eyebrow ?? '',
        bigNumber: block.bigNumber ?? '', unitTitle: block.unitTitle ?? '', note: block.note ?? '',
        rows,
      },
    }
  }
  if (type === 'landing.compare') {
    const rows: Record<string, any> = {}
    ;(block.rows ?? []).forEach((r: any, i: number) => {
      rows[String(i)] = { label: r.label ?? '', d15r: r.left ?? '', manual: r.right ?? '' }
    })
    return {
      id: 'compare',
      value: {
        title: block.title ?? '', eyebrow: block.eyebrow ?? '',
        colD15r: block.colLeft ?? '', colManual: block.colRight ?? '', rows,
      },
    }
  }
  if (type === 'landing.spray') {
    const nozzles: Record<string, any> = {}
    ;(block.nozzles ?? []).forEach((n: any, i: number) => {
      nozzles[String(i)] = { label: n.label ?? '', value: n.value ?? '', desc: n.desc ?? '' }
    })
    return {
      id: 'spray',
      value: { title: block.title ?? '', eyebrow: block.eyebrow ?? '', lead: block.lead ?? '', nozzles },
    }
  }
  if (type === 'landing.scenario-list') {
    const value: Record<string, any> = { title: block.title ?? '', eyebrow: block.eyebrow ?? '', lead: block.lead ?? '' }
    ;(block.items ?? []).forEach((it: any, i: number) => {
      value[String(i)] = { title: it.title ?? '', desc: it.desc ?? '' }
    })
    return { id: 'scenarios', value }
  }
  if (type === 'landing.cta') {
    return {
      id: 'cta',
      value: {
        title: block.title ?? '', eyebrow: block.eyebrow ?? '',
        text: block.text ?? '', visit: block.visit ?? '',
      },
    }
  }
  return null
}

const rows = landingRows as unknown as LandingRow[]

/** Group by slug so locales of one page stay together. */
const bySlug = new Map<string, LandingRow[]>()
for (const row of rows) {
  if (!bySlug.has(row.slug)) bySlug.set(row.slug, [])
  bySlug.get(row.slug)!.push(row)
}

/** Cache of converted override trees, keyed `${slug}::${locale}`. */
const cache = new Map<string, any>()

/**
 * Build the legacy override tree for one namespace + locale:
 *   { ...textBySection, __images, __videos, __layout }
 * Returns null when the page does not exist in the export.
 */
export function getLandingOverride(slug: string, locale: Lang): any | null {
  const key = `${slug}::${locale}`
  if (cache.has(key)) return cache.get(key)

  const all = bySlug.get(slug)
  if (!all?.length) return null

  const row = all.find((r) => r.__locale === locale) ?? all.find((r) => r.__locale === 'en') ?? all[0]

  const tree: Record<string, any> = {}
  const cardGridSeen = { n: 0 }
  for (const block of row.sections ?? []) {
    const entry = blockToEntry(block, cardGridSeen)
    if (!entry) continue
    tree[entry.id] = entry.value
  }

  // Media + layout are language-independent in the legacy store; take them from
  // the English row so every locale resolves the same images.
  const enRow = all.find((r) => r.__locale === 'en') ?? row
  const images: Record<string, string> = {}
  const videos: Record<string, string> = {}
  for (const block of enRow.sections ?? []) {
    const id = block.__component === 'landing.card-grid' ? null : BLOCK_TO_ID[block.__component]
    if (block.image?.url) images[`${slug}.${id ?? 'card'}.img`] = block.image.url
    if (block.__component === 'landing.video' && block.url) videos[`${slug}.video.url`] = block.url
    for (const c of block.cards ?? []) {
      if (c.image?.url) images[`${slug}.${id ?? 'card'}.${c.title}.img`] = c.image.url
    }
  }
  tree[IMAGES_KEY] = images
  tree[VIDEOS_KEY] = videos
  tree[LAYOUT_KEY] = (enRow.layoutOrder ?? []).map((l) => ({ id: l.id, visible: l.visible }))

  cache.set(key, tree)
  return tree
}

/** All namespaces present in the export (used to seed the editor list). */
export function getLandingSlugs(): string[] {
  return [...bySlug.keys()]
}