// https://nuxt.com/docs/api/configuration/nuxt-config
// 对齐 shopify-vesper/web 的结构，后端用 Supabase 内容表（构建期导出为 content/*.json）。

import { readFileSync } from 'node:fs'

const ALL_LOCALES = ['', '/de', '/es', '/fr', '/ar', '/pt']

/**
 * 构建期兜底值（Supabase 项目 URL + publishable key）。
 *
 * 这两个值本来就是公开的：NUXT_PUBLIC_* 会被序列化进客户端 bundle，任何访客
 * 都能在浏览器里看到。把它们做成「构建缺了就出 86 页薄站」的必填 secret，
 * 只会增加一个失败模式而不增加任何安全性。
 * 真正需要保密的是 secret key（sb_secret_...，替代 service_role），只在 Nitro
 * 服务端用，走运行时环境变量。环境变量存在时仍然优先，方便切换到本地 WSL 实例。
 */
const PUBLIC_SUPABASE_URL =
  process.env.NUXT_PUBLIC_SUPABASE_URL ||
  process.env.SUPABASE_URL ||
  'https://npxpxlosubxgkgsbyfnv.supabase.co'
const PUBLIC_SUPABASE_PUBLISHABLE_KEY =
  process.env.NUXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NUXT_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.SUPABASE_PUBLISHABLE_KEY ||
  ''

export default defineNuxtConfig({
  // Nuxt 4 application source lives in the repository root app/ directory.
  srcDir: 'app/',

  compatibilityDate: '2025-07-15',

  devtools: { enabled: false },

  modules: ['@nuxtjs/i18n', '@nuxtjs/color-mode', '@pinia/nuxt', '@nuxtjs/sitemap', '@nuxtjs/robots', '@nuxt/scripts', '@nuxthub/core'],

  // GTM is injected declaratively via @nuxt/scripts (replaces the old manual
  // analytics.client.ts bootstrap). Container fires GA4 + Google Ads tags.
  scripts: {
    registry: {
      googleTagManager: {
        id: 'GTM-KJ7GJ3V5',
        trigger: 'onNuxtReady',
      },
    },
  },

  colorMode: {
    preference: 'dark',
    fallback: 'dark',
    classSuffix: '',
  },

  css: [
    'ant-design-vue/dist/reset.css',
    '~/assets/styles/variables.css',
    '~/assets/styles/global.css',
  ],

  /**
   * Supabase service_role key 只出现在服务端。所有 API 调用走 Nitro
   * server/api/ 路由（见 server/utils/supabase.ts），绝不把密钥序列化到客户端。
   */
  runtimeConfig: {
    // 服务端 only（不会进客户端 bundle）
    supabaseUrl: '',
    supabaseSecretKey: '',
    // 兼容：部分部署用 service_role JWT 作为 secret（NUXT_SUPABASE_SERVICE_ROLE_KEY）
    supabaseServiceKey: '',
    // legacy service_role key（2027 年初退役），仅作兼容回退
    supabaseServiceRoleKey: '',
    // GitHub Actions 内容同步 relay（server-only，工作流触发部署用）
    githubContentSyncToken: '',
    // DirectMail（阿里云）
    directmailAccessKeyId: '',
    directmailAccessKeySecret: '',
    directmailAccount: '',
    directmailRegion: 'cn-hangzhou',
    inquiryNotifyTo: 'info@droneworld.tech',
    inquiryWebhookSecret: '',
    // 飞书
    feishuAppId: '',
    feishuAppSecret: '',
    feishuOpenId: '',
    // Lead analysis（保留原 FC 链路，迁完后可选改 Nuxt server route）
    inquiryAnalysisUrl: '',
    inquiryReplyUrl: '',
    // 百炼（AI 起草回复）
    dashscopeApiKey: '',

    public: {
      // 客户端可见
      siteUrl: 'https://www.droneworld.tech',
      // Google Search Console ownership (empty omits the meta tag).
      googleSiteVerification: '',
      // publishable key 本来就是公开值（会进浏览器 bundle），默认值避免漏配导致客户端无数据
      supabaseUrl: PUBLIC_SUPABASE_URL,
      supabasePublishableKey: PUBLIC_SUPABASE_PUBLISHABLE_KEY,
      // 兼容旧字段名（2027 年前 anon key 退役，届时可删除）
      supabaseAnonKey: PUBLIC_SUPABASE_PUBLISHABLE_KEY,
      gtmId: 'GTM-KJ7GJ3V5',
      // Ads 转化（客户端用）
      adsConversionId: '',
      adsConversionLabel: '',
      // 联系信息
      whatsapp: '',
      email: 'info@droneworld.tech',
      phone: '',
    },
  },

  app: {
    head: {
      titleTemplate: '%s | Partdro - Drone Cleaning & Delivery Solutions',
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'theme-color', content: '#101315' },
      ],
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: '/droneworld_logo.svg' },
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: 'anonymous' },
        { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Barlow:wght@300;400;500;600;700;800&display=swap' },
      ],
    },
  },

  nitro: {
    compressPublicAssets: true,
    // The U15 premium landing (app/pages/products/u15-multi-mission-drone.vue)
    // imports landing/u15/src/App.vue, whose media paths are absolute under
    // /products/u15-multi-mission-drone/. Serve that app's public/ tree there
    // so dev and Nuxt builds resolve the images and demo video. The baseURLs
    // are the media subpaths only: mounting the whole public dir on the page
    // path would shadow the Nuxt route itself.
    publicAssets: [
      {
        dir: 'landing/u15/public/images',
        baseURL: '/products/u15-multi-mission-drone/images',
        maxAge: 60 * 60 * 24,
      },
      {
        dir: 'landing/u15/public/video',
        baseURL: '/products/u15-multi-mission-drone/video',
        maxAge: 60 * 60 * 24,
      },
      // The VF50P premium landing (app/pages/products/vf50p-long-endurance-vtol-uav.vue)
      // imports landing/vf50p/src/App.vue, whose media + og image paths are absolute
      // under /products/vf50p-long-endurance-vtol-uav/. Serve that app's public/ tree
      // there so dev and Nuxt builds resolve the images, og preview and demo video.
      {
        dir: 'landing/vf50p/public/images',
        baseURL: '/products/vf50p-long-endurance-vtol-uav/images',
        maxAge: 60 * 60 * 24,
      },
      {
        dir: 'landing/vf50p/public/video',
        baseURL: '/products/vf50p-long-endurance-vtol-uav/video',
        maxAge: 60 * 60 * 24,
      },
    ],
    // All application pages are prerendered as static HTML. Only API endpoints
    // need the Pages Worker; routing every request through it makes Nitro emit
    // one exclusion per generated file, which can exceed Cloudflare's 100-char
    // per-rule limit for long product slugs.
    cloudflare: {
      pages: {
        routes: {
          include: ['/api/*'],
          exclude: [],
        },
      },
    },
    // Cloudflare Pages 部署时设 NITRO_PRESET=cloudflare_pages
    routeRules: {
      // 旧路径 redirect（保留历史 Google Ads finalUrl 和内部收藏链接）
      '/products/c500': { redirect: '/products/c500-delivery-drone', statusCode: 308 },
      '/admin/editor': { redirect: '/products/d15r', statusCode: 302 },
    },
    prerender: {
      // Cloudflare Pages serves route/index.html with a trailing slash.
      // Emit route.html so our existing no-slash canonical URLs resolve directly.
      autoSubfolderIndex: false,
      // '/' must be listed explicitly: without it Nitro only renders
      // '/index.html', which matches no Nuxt route, so the page component is
      // skipped and the static HTML ships an empty <div id="__nuxt">.
      routes: [
        '/',
        // @nuxtjs/sitemap emits /sitemap_index.xml (+ per-locale sitemaps) because
        // i18n enables multi-sitemap mode. /sitemap.xml is a 307 redirect to it.
        // Without this route the file is never prerendered and Cloudflare 404s.
        '/sitemap_index.xml',
        // 默认语言 en（无前缀）
        '/products', '/products/vf50p-long-endurance-vtol-uav', '/products/u15-multi-mission-drone', '/products/vertex-c80-facade-cleaning-drone', '/cases', '/news', '/documents', '/about', '/contact',
        // de
        '/de', '/de/products', '/de/products/vf50p-long-endurance-vtol-uav', '/de/products/u15-multi-mission-drone', '/de/products/vertex-c80-facade-cleaning-drone', '/de/cases', '/de/news', '/de/documents', '/de/about', '/de/contact',
        // es
        '/es', '/es/products', '/es/products/vf50p-long-endurance-vtol-uav', '/es/products/u15-multi-mission-drone', '/es/products/vertex-c80-facade-cleaning-drone', '/es/cases', '/es/news', '/es/documents', '/es/about', '/es/contact',
// fr
'/fr', '/fr/products', '/fr/products/vf50p-long-endurance-vtol-uav', '/fr/products/u15-multi-mission-drone', '/fr/products/vertex-c80-facade-cleaning-drone', '/fr/cases', '/fr/news', '/fr/documents', '/fr/about', '/fr/contact',
// ar
'/ar', '/ar/products', '/ar/products/vf50p-long-endurance-vtol-uav', '/ar/products/u15-multi-mission-drone', '/ar/products/vertex-c80-facade-cleaning-drone', '/ar/cases', '/ar/news', '/ar/documents', '/ar/about', '/ar/contact',
// pt
'/pt', '/pt/products', '/pt/products/vf50p-long-endurance-vtol-uav', '/pt/products/u15-multi-mission-drone', '/pt/products/vertex-c80-facade-cleaning-drone', '/pt/cases', '/pt/news', '/pt/documents', '/pt/about', '/pt/contact',
        // 3 个 solutions 预设路径（每种语言 × 3）
        '/solutions/facade-cleaning', '/solutions/solar-panel-cleaning', '/solutions/heavy-lift-logistics',
        '/de/solutions/facade-cleaning', '/de/solutions/solar-panel-cleaning', '/de/solutions/heavy-lift-logistics',
        '/es/solutions/facade-cleaning', '/es/solutions/solar-panel-cleaning', '/es/solutions/heavy-lift-logistics',
        '/fr/solutions/facade-cleaning', '/fr/solutions/solar-panel-cleaning', '/fr/solutions/heavy-lift-logistics',
        '/ar/solutions/facade-cleaning', '/ar/solutions/solar-panel-cleaning', '/ar/solutions/heavy-lift-logistics',
        '/pt/solutions/facade-cleaning', '/pt/solutions/solar-panel-cleaning', '/pt/solutions/heavy-lift-logistics',
      ],
    },
  },

  typescript: {
    strict: true,
    typeCheck: false,
  },

  i18n: {
    locales: [
      { code: 'en', language: 'en-US', name: 'English' },
      { code: 'de', language: 'de-DE', name: 'Deutsch' },
      { code: 'es', language: 'es-ES', name: 'Español' },
      { code: 'fr', language: 'fr-FR', name: 'Français' },
      { code: 'ar', language: 'ar-SA', name: 'العربية', dir: 'rtl' },
      { code: 'pt', language: 'pt-BR', name: 'Português' },
    ],
    // Load all four message bundles from one explicit config module. This
    // avoids relying on generated langDir paths in the Nuxt 4 app directory.
    restructureDir: 'app/i18n',
    vueI18n: './i18n.config.ts',
    defaultLocale: 'en',
    // If a locale bundle is missing a key at runtime, render the English value
    // instead of exposing raw keys such as "nav.contact" in the public header.
    fallbackLocale: 'en',
    strategy: 'prefix_except_default',
    // Required so useLocaleHead() emits absolute hreflang/canonical URLs.
    baseUrl: 'https://www.droneworld.tech',
    lazy: false,
    detectBrowserLanguage: {
      useCookie: true,
      cookieKey: 'i18n_redirected',
      redirectOn: 'root',
    },
  },

  // robots.txt — disallow private/utility routes, point crawlers at the sitemap.
  robots: {
    disallow: ['/api/', '/admin/'],
    sitemap: 'https://www.droneworld.tech/sitemap_index.xml',
  },

  // sitemap.xml — @nuxtjs/sitemap reads @nuxtjs/i18n locales and emits one
  // <url> per locale with xhtml:link hreflang alternates. Dynamic product/news
  // URLs come from the BFF source below.
  sitemap: {
    siteUrl: 'https://www.droneworld.tech',
    autoLastmod: true,
    sources: ['/api/sitemap/urls'],
    defaults: {
      changefreq: 'weekly',
      priority: 0.7,
    },
  },

  // 动态 prerender：在 build:before hook 里 push 动态路由到 nitro.options.prerender.routes
  hooks: {
    'nitro:build:before'(nitro) {
      // Slugs come from the exported content JSON snapshots (content/*.json).
      // The CMS is queried by the export step; the build itself consumes only this snapshot.
      // Run `npm run content:export` first (or `npm run content:sync`).
      const readSlugs = (file: string): string[] => {
        try {
          const rows = JSON.parse(readFileSync(new URL(`./content/${file}`, import.meta.url), 'utf8'))
          return [...new Set(rows.map((r: any) => r.slug).filter(Boolean))] as string[]
        } catch {
          console.warn(`[prerender] content/${file} missing — run npm run content:export`)
          return []
        }
      }

      const productSlugs = readSlugs('products.json')
      const newsSlugs = readSlugs('news.json')

      const routes = nitro.options.prerender.routes as string[]
      if (Array.isArray(routes)) {
        for (const l of ALL_LOCALES) {
          for (const slug of productSlugs) routes.push(`${l}/products/${slug}`)
          for (const slug of newsSlugs) routes.push(`${l}/news/${slug}`)
        }
        console.log(`[prerender] products: ${productSlugs.length} × 4 locales = ${productSlugs.length * 4}`)
        console.log(`[prerender] news: ${newsSlugs.length} × 4 locales = ${newsSlugs.length * 4}`)
      }
    },
  },
})
