/**
 * 内容读取（构建期 + 客户端同源）。
 *
 * 数据源已从 Supabase PostgREST 切到本地 JSON（`content/*.json`），由
 * `scripts/export-strapi-content.mjs` 从 Strapi 导出。这样：
 *   - 构建期完全离线，不依赖任何数据库
 *   - Cloudflare 部署读的是打进产物的静态数据
 *   - Strapi 只在本地跑，改完内容跑一次导出再 build
 *
 * 导出函数签名与旧实现一致，页面无需改动。
 */
import { useContentJson } from './useContentJson'
import type { Lang, Post, Product } from '~/types'

export function useContentApi() {
  const json = useContentJson()

  /** 单篇文章。文章 slug 全局唯一，语言差异放在同一文档的 locale 行里。 */
  async function fetchPost(slug: string, locale: Lang): Promise<Post | null> {
    return json.fetchPost(slug, locale)
  }

  /** 文章列表（按发布时间倒序）。 */
  async function fetchPosts(
    locale: Lang,
    options: { limit?: number; category?: string } = {},
  ): Promise<Post[]> {
    return json.fetchPosts(locale, options)
  }

  /** 同分类相关文章：只取标题/摘要/封面，供文章页内链。 */
  async function fetchRelatedPosts(
    category: string,
    excludeSlug: string,
    locale: Lang,
    limit = 4,
  ): Promise<Post[]> {
    return json.fetchRelatedPosts(category, excludeSlug, locale, limit)
  }

  /** 按 slug 批量取产品（用于文章页「相关产品」区块）。 */
  async function fetchProductsBySlugs(slugs: string[], locale: Lang): Promise<Product[]> {
    return json.fetchProductsBySlugs(slugs, locale)
  }

  return { fetchPost, fetchPosts, fetchRelatedPosts, fetchProductsBySlugs }
}