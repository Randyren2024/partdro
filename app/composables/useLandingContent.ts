import { watch, reactive } from 'vue'
import { useI18n } from 'vue-i18n'
import i18nInstance, { setI18nInstance } from '../i18n'
import { getLandingOverride } from './useLandingJson'
import { defaultLandingTemplate } from '../i18n/landingTemplate'

// Minimal STATIC fallback — real translations come from @nuxtjs/i18n runtime.
// This is only used for getSectionLayout() which reads top-level namespace keys
// to determine which sections are available.
const STATIC: Record<string, any> = {
  en: {}, de: {}, es: {}, fr: {}, ar: {}, pt: {},
}
import {
  defaultSectionLayout,
  fullSectionLayout,
  normalizeSectionLayout,
  SECTION_IDS,
  type SectionLayoutItem,
} from '../components/product/sectionIds'

const IMAGES_KEY = '__images'
const VIDEOS_KEY = '__videos'
const LAYOUT_KEY = '__layout'
// cache key: `${ns}::${lang}`
const cache = new Map<string, any>()

// 所有可编辑的静态顶层命名空间
export const EDITABLE_NAMESPACES = [
  'nav', 'hero', 'stats', 'products', 'cases', 'news', 'contact',
  'about', 'documents', 'footer', 'topBar', 'd15r', 'c15', 'd50r',
]

// 新产品动态命名空间（/admin/products 创建后注册，i18n 基底来自 defaultLandingTemplate）
const dynamicNamespaces = new Set<string>()
const allNamespaces = () => [...EDITABLE_NAMESPACES, ...dynamicNamespaces]

// 图片/视频覆盖：按 lang 分组的 reactive 对象，组件直接读写
export const imgOverridesByLang = reactive<Record<string, Record<string, string>>>({})
export const videoOverridesByLang = reactive<Record<string, Record<string, string>>>({})
// 区块布局（顺序 + 显隐）：按 ns 存储，语言无关（保存时写入所有已保存 lang 的 content）
export const layoutByNs = reactive<Record<string, SectionLayoutItem[]>>({})

export function getSectionLayout(ns: string): SectionLayoutItem[] {
  const stored = layoutByNs[ns]
  if (stored) return stored
  const staticNsContent = (STATIC.en as Record<string, any>)?.[ns]
  // legacy 产品页（d15r）未存布局时仍显示全部区块
  if (ns === 'd15r') return fullSectionLayout()
  // 静态编写了内容的产品命名空间（如 fp800）：只显示 en.json 里已编写的区块，
  // 避免数据未加载时渲染空白或原始 key；DB 的 __layout 加载后按其覆盖
  if (staticNsContent) {
    return SECTION_IDS.filter((id) => staticNsContent[id] !== undefined).map((id) => ({
      id,
      visible: true,
    }))
  }
  // 其余新产品默认空白（由 /admin/editor 排版后保存 __layout）
  return defaultSectionLayout()
}

function isPlainObject(v: any): v is Record<string, any> {
  return v !== null && typeof v === 'object' && !Array.isArray(v)
}
function deepMerge(base: any, override: any): any {
  if (!isPlainObject(override)) return override
  const out: any = isPlainObject(base) ? { ...base } : {}
  for (const k of Object.keys(override)) {
    out[k] = k in out ? deepMerge(out[k], override[k]) : override[k]
  }
  return out
}
function applyNamespaceOverrides(lang: string, ns: string, overrideTree: any) {
  const images = overrideTree?.[IMAGES_KEY]
  const videos = overrideTree?.[VIDEOS_KEY]
  const layout = normalizeSectionLayout(overrideTree?.[LAYOUT_KEY])
  const textOverrides = { ...overrideTree }
  delete textOverrides[IMAGES_KEY]
  delete textOverrides[VIDEOS_KEY]
  delete textOverrides[LAYOUT_KEY]

  const msgs = i18nInstance.global.getLocaleMessage(lang) as any
  const base = JSON.parse(JSON.stringify(msgs?.[ns] ?? {}))
  const merged = deepMerge(base, textOverrides)
  i18nInstance.global.setLocaleMessage(lang, { ...msgs, [ns]: merged })

  // 图片/视频覆盖合并进全局（所有 namespace 的 __images/__videos 都按 lang 汇总）
  if (images && typeof images === 'object') {
    imgOverridesByLang[lang] = { ...(imgOverridesByLang[lang] || {}), ...images }
  }
  if (videos && typeof videos === 'object') {
    videoOverridesByLang[lang] = { ...(videoOverridesByLang[lang] || {}), ...videos }
  }
  // 布局语言无关：任一 lang 带有非空 __layout 都覆盖当前 ns 的布局。
  // 空数组是合法值（空白页），但内容库"未排版"的翻译行也会导出成 []，
  // 若直接采用会让该语言渲染空白；这里跳过空数组，交给 en 行兜底。
  if (layout && layout.length > 0) {
    layoutByNs[ns] = layout
  }
}

function loadAndMerge(lang: string) {
  // 清空本语言的图片/视频覆盖，重新合并
  imgOverridesByLang[lang] = {}
  videoOverridesByLang[lang] = {}

  // 同步读本地 JSON（Supabase 导出），无需请求
  for (const ns of allNamespaces()) {
    const cacheKey = `${ns}::${lang}`
    let content = cache.get(cacheKey)
    if (!content) {
      content = getLandingOverride(ns, lang)
      if (content) cache.set(cacheKey, content)
    }
    if (content) applyNamespaceOverrides(lang, ns, content)
  }

  // 布局语言无关：当前语言没有 __layout 的 ns，从 en 行补
  ensureLayoutFromEn(lang)
  // 图片/视频覆盖：当前语言缺键时从 en 行按键级补齐（当前语言已覆盖的键优先）
  ensureMediaFromEn(lang)
  // 产品页命名空间：en 也无 __layout 时，d15r / 静态编写的产品 ns 回退其静态布局，
  // 其余新产品保持空白。注意不能写入空数组：[] 是 truthy，会让 ensureLayoutFromEn
  // 误判为"已有布局"而跳过 en 兜底，最终渲染空白页。
  const productNs = ['d15r', ...dynamicNamespaces]
  for (const ns of productNs) {
    if (layoutByNs[ns]?.length) continue
    if (ns === 'd15r' || (STATIC.en as Record<string, any>)?.[ns]) {
      layoutByNs[ns] = getSectionLayout(ns)
    }
  }
}

/** 为缺少布局的命名空间从 en 的导出数据补 __layout。 */
function ensureLayoutFromEn(lang: string) {
  if (lang === 'en') return
  for (const ns of allNamespaces()) {
    if (layoutByNs[ns]) continue
    const content = getEnContent(ns)
    const layout = normalizeSectionLayout(content?.[LAYOUT_KEY])
    if (layout) layoutByNs[ns] = layout
  }
}

/** 取某个命名空间的 en 覆盖数据（带缓存），供媒体回退使用。 */
function getEnContent(ns: string): any {
  const cacheKey = `${ns}::en`
  const cached = cache.get(cacheKey)
  if (cached) return cached
  const content = getLandingOverride(ns, 'en')
  if (content) cache.set(cacheKey, content)
  return content
}

/**
 * 图片/视频覆盖语言回退：__images/__videos 不走 vue-i18n fallbackLocale，
 * 非 en 语言没有对应数据（或行内缺键）时，从 en 按键级补齐。
 * 当前语言已覆盖的键优先。
 */
function ensureMediaFromEn(lang: string) {
  if (lang === 'en') return
  for (const ns of allNamespaces()) {
    const content = getEnContent(ns)
    if (!content) continue
    const images = content[IMAGES_KEY]
    const videos = content[VIDEOS_KEY]
    if (isPlainObject(images)) {
      for (const [k, v] of Object.entries(images as Record<string, string>)) {
        if (!(k in imgOverridesByLang[lang])) imgOverridesByLang[lang][k] = v
      }
    }
    if (isPlainObject(videos)) {
      for (const [k, v] of Object.entries(videos as Record<string, string>)) {
        if (!(k in videoOverridesByLang[lang])) videoOverridesByLang[lang][k] = v
      }
    }
  }
}

/**
 * Merge one namespace's landing override for a locale into i18n and media
 * overrides. Used by product pages that render content `sections` directly:
 * they only need the namespace registered (for image/video overrides), not a
 * full landing reload.
 */
export function loadLandingForLocale(ns: string, locale: string) {
  const cacheKey = `${ns}::${locale}`
  let content = cache.get(cacheKey)
  if (!content) {
    content = getLandingOverride(ns, locale as any)
    if (content) cache.set(cacheKey, content)
  }
  if (content) applyNamespaceOverrides(locale, ns, content)
}

/**
 * 注册一个新产品落地页命名空间：
 * 把默认模板写入 en messages（fallbackLocale 让其他语言回退到它），并拉取其覆盖数据。
 * 由 ProductDetailView 在 ns 变化时调用；对静态命名空间（如 d15r）是空操作。
 */
export function registerProductNamespace(ns: string) {
  if (!dynamicNamespaces.has(ns) && !EDITABLE_NAMESPACES.includes(ns)) {
    dynamicNamespaces.add(ns)
    const enMsgs = i18nInstance.global.getLocaleMessage('en') as any
    if (!enMsgs[ns]) {
      i18nInstance.global.setLocaleMessage('en', { ...enMsgs, [ns]: defaultLandingTemplate() })
    }

    // Data now comes from a local JSON import, so it is safe (and necessary)
    // during prerender: the generated HTML must contain the real copy.
    const current = typeof i18nInstance.global.locale === 'string'
      ? i18nInstance.global.locale
      : (i18nInstance.global.locale as any).value
    loadAndMerge(current)
  }
}

/**
 * 公开访客侧：监听 locale 变化，自动把落地页覆盖项深合并进 i18n。
 * 登录与否都能看到已发布内容。
 */
export function useLandingContent() {
  const i18n = useI18n()

  // Seed the module-level i18n bridge in both SSR and the browser. Product
  // detail pages register their dynamic namespace immediately during setup.
  setI18nInstance(i18n)

  // Data comes from a local JSON import, so merging during SSR/prerender is
  // both safe and required: the static HTML needs the published copy.
  const { locale } = i18n
  loadAndMerge(typeof locale === 'string' ? locale : (locale as any).value)
  watch(locale, (l) => loadAndMerge(l), { immediate: true, flush: 'pre' })
}
