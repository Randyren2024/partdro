<template>
  <div class="d15r-landing" :class="`theme-${theme}`">
    <button
      class="theme-toggle"
      type="button"
      :aria-label="theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'"
      @click="toggleTheme"
    >
      <span class="theme-toggle__icon" aria-hidden="true">{{ theme === 'dark' ? '☀' : '☾' }}</span>
      <span>{{ theme === 'dark' ? 'Light' : 'Dark' }}</span>
    </button>

    <main id="top">
    <ProductSections
      v-if="useBlockSections && !isC500"
      :product="productRow"
    />
    <C500Sections v-if="useBlockSections && isC500" :product="productRow" />
      <template v-else v-for="item in legacyLayout" :key="item.id">
        <component
          :is="SECTION_COMPONENTS[item.id]"
          v-if="item.visible && SECTION_COMPONENTS[item.id]"
        />
      </template>
    </main>

    <!-- Lightbox -->
    <div class="lightbox" :class="{ open: !!lightboxSrc }" @click.self="closeLightbox">
      <div class="lightbox-inner">
        <button class="close" aria-label="Close" @click="closeLightbox">×</button>
        <img v-if="lightboxSrc" :src="lightboxSrc" :alt="lightboxAlt" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, provide, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import { buildBreadcrumbLd, buildProductLd } from '~/utils/structuredData'
import { productSeo } from '~/utils/productMeta'
import {
  imgOverridesByLang,
  videoOverridesByLang,
  registerProductNamespace,
  useLandingContent,
  getSectionLayout,
  loadLandingForLocale,
} from '~/composables/useLandingContent'
import { useContentJson } from '~/composables/useContentJson'
import { trackEvent } from '~/composables/useTracking'
import { parseVideoUrl } from '~/composables/useVideo'
import { landingSectionKey } from '~/components/product/sectionContext'
import { SECTION_COMPONENTS } from '~/components/product/sectionRegistry'
import ProductSections from '~/components/product/ProductSections.vue'
import C500Sections from '~/components/product/C500Sections.vue'
import '~/components/product/landing.css'

import storefrontProductExclusions from '../../../config/storefront-product-exclusions.json'

const route = useRoute()
const { t, locale } = useI18n()
const excludedProductSlugs = new Set(
  (storefrontProductExclusions.products ?? []).map((product) => product.slug),
)
if (excludedProductSlugs.has(String(route.params.slug ?? ''))) {
  throw createError({ statusCode: 404, statusMessage: 'Product not found' })
}
// Initialize the module-level i18n bridge before registering dynamic product namespaces.
useLandingContent()
const { fetchProductRow } = useContentJson()

// ====== 主题（深色 / 浅色） ======
type Theme = 'dark' | 'light'
const colorMode = useColorMode()
// Product detail pages use the same site-wide color preference as the shared header.
// The theme-* class remains for the legacy landing-page stylesheet.
const theme = computed<Theme>(() => colorMode.value === 'dark' ? 'dark' : 'light')
function toggleTheme() {
  colorMode.preference = theme.value === 'dark' ? 'light' : 'dark'
}

// 编辑模式已移除（admin 模块重建中）：恒为 false，保留给各区块组件使用
const editMode = computed(() => false)

// ====== 按路由 slug 参数化：i18n namespace + 图片目录 ======
const ns = computed(() => (route.params.slug as string) || 'd15r')
const tt = (p: string) => t(`${ns.value}.${p}`)

watch(ns, (v) => registerProductNamespace(v), { immediate: true })

  // Product content from content/*.json. Products that carry
  // sections render through ProductSections; the hand-authored namespaces
  // (d15r / c15 / c500 / sl80 / y160 / yp800) keep the section registry.
  // Everything else uses the block renderer so a content entry never renders blank.
const LEGACY_NAMESPACES = new Set([
  'd15r',
  'c15',
  'sl80-delivery-drone',
  'y160-delivery-drone',
  'yp800-delivery-drone',
])
const productRow = computed<any>(() => fetchProductRow(ns.value, locale.value as any))
const productBlocks = computed<any[]>(() => productRow.value?.sections ?? [])
// C500 uses the EAVision C-500 layout (full-bleed gallery sections) instead of the
// generic block renderer.
const isC500 = computed(() => ns.value === 'c500-delivery-drone')

// Legacy hand-authored namespaces only carry English i18n copy (d15r is the
// exception — it is fully translated). For every other locale, prefer the
  // content sections (which fall back to the English row) so a translated page is
// never blank and never prints raw i18n keys.
const LEGACY_ALL_LOCALES = new Set(['d15r'])
const legacyLayout = computed(() => getSectionLayout(ns.value))
const useBlockSections = computed(() => {
  if (productBlocks.value.length === 0) return false
  if (!LEGACY_NAMESPACES.has(ns.value)) return true
  if (locale.value === 'en') return false
  if (LEGACY_ALL_LOCALES.has(ns.value)) return legacyLayout.value.length === 0
  return true
})

// Merge this product's landing override (image/video keys) for the locale so
// `imgEdit()` resolves CMS media even without a landing-pages row.
watch(
  [ns, locale],
  ([n, l]) => loadLandingForLocale(n as string, l as string),
  { immediate: true },
)

const IMG_BASE = computed(() => (ns.value === 'd15r' ? '/d15r/images/' : `/images/${ns.value}/`))
const img = (name: string) => IMG_BASE.value + name

const PLACEHOLDER = '/images/placeholder.svg'
const D15R_IMAGE_SETS = {
  nozzles: ['page005_img001.png', 'page005_img002.png', 'page005_img003.png', 'page005_img004.png'],
  cases: ['page010_img002.png', 'page011_img002.png', 'page012_img002.png', 'page013_img002.png', 'page009_img001.png', 'page011_img001.png'],
  scenarios: ['page014_img002.png', 'page014_img001.png', 'page014_img004.png', 'page014_img003.png'],
}
const PLACEHOLDER_SETS = {
  nozzles: Array(4).fill(PLACEHOLDER) as string[],
  cases: Array(6).fill(PLACEHOLDER) as string[],
  scenarios: Array(4).fill(PLACEHOLDER) as string[],
}
const images = computed(() => (ns.value === 'd15r' ? D15R_IMAGE_SETS : PLACEHOLDER_SETS))
const nozzleImages = computed(() => images.value.nozzles)
const caseImages = computed(() => images.value.cases)
const scenarioImages = computed(() => images.value.scenarios)

// 图片 alt：各产品共用同一套区块组件，但清理机的文案（cleaning boom / facade）
// 不能套到 C500 运载机或 FP800 农业机上。这里按产品给每类图片配描述，
// 未覆盖的产品回退到中性文案；传入的不是已知 key 时（如安全卡片标题）原样使用。
const PRODUCT_ALT_NAME: Record<string, string> = {
  d15r: 'D15R cleaning drone',
  c15: 'C15 cleaning drone',
  d50r: 'D50R solar panel cleaning drone',
  'c500-delivery-drone': 'C500 heavy-lift cargo drone',
  'sl80-delivery-drone': 'SL80 cargo drone',
  'y160-delivery-drone': 'Y160 cargo drone',
  'yp800-delivery-drone': 'YP800 cargo drone',
  'fp800-agricultural-drone': 'FP800 agricultural drone',
}
const GENERIC_ALT: Record<string, string> = {
  hero: 'in operation',
  designed: 'side view',
  intelligence: 'route planning control interface',
  kit: 'standard package contents',
  multiangle: 'in operation',
  spray1: 'modular payload',
  spray2: 'payload configuration',
}
const PRODUCT_ALT: Record<string, Record<string, string>> = {
  d15r: {
    hero: 'multi-functional, tethered',
    designed: 'side view with extended cleaning boom',
    multiangle: 'cleaning a building facade at height',
    spray1: 'modular side view',
    spray2: 'dual swinging spray boom configuration',
  },
  c15: {
    hero: 'with 120 m high-pressure hose',
    designed: 'side view',
    multiangle: 'cleaning a glass facade at height',
  },
  d50r: {
    hero: 'on a photovoltaic array',
    designed: 'side view',
    multiangle: 'cleaning solar panels',
  },
  'c500-delivery-drone': {
    hero: 'with 240 kg payload',
    designed: 'side view',
    multiangle: 'in logistics operation',
  },
  'sl80-delivery-drone': {
    hero: 'with 80 kg payload and long endurance',
    designed: 'side view',
    multiangle: 'in remote resupply operation',
  },
  'y160-delivery-drone': {
    hero: 'with 165 kg lifting capacity',
    designed: 'side view',
    multiangle: 'lifting a payload',
  },
  'yp800-delivery-drone': {
    hero: 'low-altitude transport configuration',
    designed: 'side view',
    multiangle: 'in transport operation',
  },
  'fp800-agricultural-drone': {
    hero: 'spraying and seeding',
    designed: 'side view',
    multiangle: 'spraying a field',
    spray1: 'spray tank configuration',
    spray2: 'spreader configuration',
  },
}
const altBase = computed(() => PRODUCT_ALT_NAME[ns.value] ?? 'Partdro product')
const alt = (key: string) => {
  const text = PRODUCT_ALT[ns.value]?.[key] ?? GENERIC_ALT[key] ?? key
  return `${altBase.value} ${text}`
}
const mailtoHref = computed(() => {
  const subject = ns.value === 'd15r' ? 'D15R Cleaning Drone Inquiry' : `${ns.value} drone inquiry`
  return `mailto:info@droneworld.tech?subject=${encodeURIComponent(subject)}`
})

const currentImgOverrides = computed(() => imgOverridesByLang[locale.value as string] ?? {})

function imgEdit(name: string, key?: string): string {
  if (key && currentImgOverrides.value[key]) {
    const v = currentImgOverrides.value[key]
    if (v.startsWith('http') || v.startsWith('/')) return v
    return img(v)
  }
  const row = productRow.value
  const rowHero = row?.heroImage && typeof row.heroImage === 'object' ? row.heroImage.url : ''
  const flat = rowHero || row?.sections?.find?.((s: any) => s?.image?.url)?.image?.url
  if (flat) return flat
  // Legacy hand-authored pages ship their images under /images/<ns>/; if the
  // default file is missing there, use the neutral placeholder instead of a 404.
  const local = img(name)
  if (name === 'page001_img001.png') return PLACEHOLDER
  return local
}

// SEO: 按产品命名空间更新 title / description / og 标签
// 依赖 t() 的返回值作为 watch 源：landing_content 异步合并后标题会随之更新
const SITE_URL = 'https://www.droneworld.tech'
const LOCALES = ['en', 'de', 'es', 'fr', 'ar', 'pt'] as const
// 产品名：slug → 标题文案（型号段 y160/sl80/yp800/d15r 全大写）
const productLabel = computed(() =>
  ns.value
    .split('-')
    .map((w) => (/^[a-z]+\d+[a-z]*$/.test(w) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' '),
)

watch([ns, locale, () => t(`${ns.value}.hero.title1`), () => t(`${ns.value}.hero.lead`)], () => {
  const titleKey = `${ns.value}.hero.title1`
  const title1 = t(titleKey)
  const row = productRow.value
  const cmsTitle1 = row?.tagline || row?.subtitle || ''
  if (title1 === titleKey && !cmsTitle1) return
  const name = productLabel.value
  const lead = t(`${ns.value}.hero.lead`)
  const leadText = lead === `${ns.value}.hero.lead` ? (row?.subtitle || '') : lead
  // 标题/描述走搜索意图映射（英语手写商业关键词；其他语言沿用本地化文案并规范化）
  const seo = productSeo(ns.value, locale.value, `${name} - ${title1 === titleKey ? cmsTitle1 : title1}`, `${name} - ${leadText}`)
  const trimmed = seo.description
  // The CMS `seo.metaTitle` / `productSeo()` may already carry a `| Partdro`
  // brand suffix. Strip it so `titleTemplate` in nuxt.config.ts adds the brand
  // exactly once (`%s | Partdro - Drone Cleaning & Delivery Solutions`).
  function stripBrandSuffix(title: string): string {
    return title.replace(/\s*\|\s*Partdro(\s*-\s*.*)?$/u, '').trim()
  }
  const cmsTitle = (row?.seo?.metaTitle || '').trim()
  const headTitle = stripBrandSuffix(cmsTitle || seo.title)
  const heroImg = row?.heroImage && typeof row.heroImage === 'object' && row.heroImage.url
    ? (row.heroImage.url.startsWith('http') ? row.heroImage.url : SITE_URL + row.heroImage.url)
    : SITE_URL + imgEdit('page001_img001.png', `${ns.value}.hero.mainImg`)
  const url = `${SITE_URL}${route.path}`

  // useHead (not document.title) so the tags are baked into the prerendered HTML.
  const headDescription = row?.seo?.metaDescription || trimmed
  const faqSection = productRow.value?.sections?.find((s: any) => s?.__component === 'sections.faq')
  const segs = route.path.split('/').filter(Boolean)
  const prefix = locale.value ? `/${locale.value}` : ''
  const alternates = [
    { rel: 'alternate', hreflang: 'x-default', href: `${SITE_URL}${route.path}` },
    ...LOCALES.map((l) => ({
      rel: 'alternate',
      hreflang: l,
      href: `${SITE_URL}${l === 'en' ? '' : `/${l}`}${route.path}`,
    })),
  ]
  useHead({
    title: headTitle,
    htmlAttrs: { dir: locale.value === 'ar' ? 'rtl' : 'ltr' },
    meta: [
      { name: 'description', content: headDescription },
      { name: 'robots', content: row?.seo?.metaRobots ?? 'index, follow, max-image-preview:large' },
      { property: 'og:title', content: headTitle },
      { property: 'og:description', content: headDescription },
      { property: 'og:url', content: url },
      { property: 'og:image', content: heroImg },
      { name: 'twitter:title', content: headTitle },
      { name: 'twitter:description', content: headDescription },
      { name: 'twitter:image', content: heroImg },
    ],
    link: [
      { rel: 'canonical', href: `${SITE_URL}${route.path}` },
      ...alternates,
    ],
    script: [
      {
        type: 'application/ld+json',
        innerHTML: JSON.stringify(buildProductLd({
          // schema 的 name 用完整产品名（型号 + 用途），比裸型号更利于实体识别
          name: headTitle.replace(/\s*\|\s*Partdro$/u, ''),
          description: headDescription,
          images: [heroImg],
          url: `${SITE_URL}${route.path}`,
          sku: name.split(' ')[0],
          category: 'Drone',
        })),
      },
      {
        type: 'application/ld+json',
        innerHTML: JSON.stringify(buildBreadcrumbLd([
          { name: 'Home', url: `${SITE_URL}${prefix || '/'}` },
          { name: 'Products', url: `${SITE_URL}${prefix}/products` },
          { name, url: `${SITE_URL}${route.path}` },
        ])),
      },
      ...(faqSection ? [{
        type: 'application/ld+json',
        innerHTML: JSON.stringify({
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: faqSection.items.map((item: any) => ({
            '@type': 'Question',
            name: item.question,
            acceptedAnswer: { '@type': 'Answer', text: item.answer },
          })),
        }),
      }] : []),
    ],
  })
}, { immediate: true })

// ====== 视频模块 ======
const currentVideoOverrides = computed(() => videoOverridesByLang[locale.value as string] ?? {})
const videoUrl = computed(() => {
  const k = `${ns.value}.video.url`
  const override = currentVideoOverrides.value[k]
  if (override) return override
  const def = t(k)
  return def === k ? '' : (def as string)
})
const videoPoster = computed(() => currentImgOverrides.value[`${ns.value}.video.poster`] || undefined)
const parsedVideo = computed(() => parseVideoUrl(videoUrl.value))
const videoResolved = computed(() => !!parsedVideo.value)
// 附加视频（url2/url3）：CMS __videos 优先，i18n 兜底；标题取 video.title2/title3
const extraVideos = computed(() => {
  const out: { parsed: { type: string; url: string }; title: string }[] = []
  for (const i of [2, 3]) {
    const key = `${ns.value}.video.url${i}`
    const override = currentVideoOverrides.value[key]
    const def = t(key)
    const raw = override || (def === key ? '' : (def as string))
    const parsed = parseVideoUrl(raw)
    if (parsed) out.push({ parsed: { type: parsed.type, url: parsed.url }, title: tt(`video.title${i}`) })
  }
  return out
})

const lightboxSrc = ref('')
const lightboxAlt = ref('')

function openLightbox(name: string, altText?: string) {
  lightboxSrc.value = img(name)
  lightboxAlt.value = altText || `${altBase.value} application image`
}

function closeLightbox() {
  lightboxSrc.value = ''
}

// ====== 区块布局（读取已保存顺序 / 显隐） ======
// 定义见文件上方（legacyLayout），此处保留 provide 上下文。

// ====== 向子区块提供共享上下文 ======
provide(landingSectionKey, {
  ns,
  tt,
  imgEdit,
  alt,
  editMode,
  mailtoHref,
  trackEvent,
  openLightbox,
  nozzleImages,
  caseImages,
  scenarioImages,
  videoResolved,
  parsedVideo,
  videoPoster,
  extraVideos,
})



</script>
