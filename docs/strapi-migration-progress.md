# Strapi CMS 迁移进度（legacy_partdro）

> 目标：为 legacy_partdro（Nuxt4 + Cloudflare Pages）接入 Strapi 5 CMS（i18n + SEO 插件），
> 内容存 Supabase（沿用当前项目 `npxpxlosubxgkgsbyfnv`，Strapi 用 `cms_` 前缀表，零冲突）。
> 生产：Contabo Ubuntu（Docker + Caddy），`cms.droneworld.tech`。

图例：✅ 完成 · 🔄 进行中 · ⬜ 待办 · ⚠️ 风险/注意

## Phase 0 — Strapi 基础（完成）
- ✅ 复制参考 Strapi 配置到 `cms/`（Strapi 5.63 + SEO 插件 + i18n）
- ✅ 内容类型表名改 `cms_` 前缀（products/news_posts/inquiries），旧表零冲突
- ✅ 媒体桶 `product-media`（公开）已建；上传走 Supabase Storage
- ✅ `Dockerfile` / `docker-compose.yml` / `Caddyfile`（Contabo 部署）
- ✅ 本地启动成功，建表 `cms_products`/`cms_news_posts`/`cms_inquiries`
- ✅ 生成只读 API token，REST 200；管理员账号已创建

## Phase 1 — Nuxt 接入（完成）
- ✅ `server/utils/strapi.ts`（BFF 封装 + productPopulate）
- ✅ `server/api/products/index.get.ts`、`[slug].get.ts`、`sitemap/urls.get.ts`（均 200）
- ✅ `composables/useSeo.ts` + `useStrapiAsset.ts`
- ✅ `nuxt.config.ts`：sitemap + robots 模块、runtimeConfig、`i18n.baseUrl`、robots/sitemap
- ✅ 端到端验证：BFF 列表/详情/站点地图返回种子产品；线上站未受影响

## 后台可用性修复（2026-11-26，已完成）

### 现象
`/admin` 登录后进入 Content Manager 一直停在 "Loading content."，左侧内容类型菜单不出现，
浏览器只请求 `/content-manager/init` 与 `/content-manager/content-types-settings`，
**从不请求** `/content-manager/content-types/:uid/configuration` 和列表数据。

### 排查证据
| 检查 | 结果 |
|---|---|
| 所有后台 API 耗时 | 2–80 ms（已迁到本地 PostgreSQL） |
| 浏览器 JS 异常 | 无 |
| `@strapi/admin` 安装版本 | **5.64.0**（hoisted） |
| `@strapi/strapi/node_modules/@strapi/admin` | **5.63.0**（嵌套） |
| `@strapi/core/node_modules/@strapi/admin` | **5.63.0**（嵌套） |
| 参考项目（后台正常） | 全部 5.63.0，无分叉 |
| 构建产物 | `strapi-*.js` 与 `index-BK9E6iEm-*.js` 各含一份 `reducerPath:"adminApi"` |
| 控制台 | `There is a mismatch between slice and middleware for the reducerPath "adminApi"` |

结论：`^5.x` 范围把 `@strapi/admin` 拉到了 5.64.0，而 `@strapi/strapi` / `@strapi/core`
锁 5.63.0，node_modules 里出现两份 admin。后台被打进两个 RTK Query `adminApi` 实例，
Content Manager 初始化里的 `dispatch(setInitialData)` 永远不落地，
`Layout` 的 `isLoading` 恒为 true，于是停在 `Page.Loading`，后续请求全部不会发出。

### 修复
- `cms/package.json` 增加 `overrides`，把 `@strapi/*` 全部锁到 **5.63.0**
- `npm install`：移除 72 个重复包，`@strapi/admin` 只剩一份
- `npm run build` 重新构建后台

### 验证（Playwright 实测）
- 表格渲染 **9 行**产品，`Loading content.` 消失，控制台无 error / 无 mismatch 警告
- `/content-manager/content-types/api::product.product/configuration` → 200
- `/content-manager/collection-types/api::product.product?...` → 200

### 迁移脚本踩到的两个坑（已修，供后续脚本复用）
1. **dynamiczone 的 `__component` 必须是第一个键**。Strapi 5 校验按顺序读 `__component`，
   从 API 读回的对象该键在末尾，直接 PUT 会报 `Invalid key __component at sections`。
   解决：用 `dz(component, attrs)` 重新构造对象，而不是展开原对象。
2. **`/upload` 只认管理员 JWT**，Content API token 调 `/upload/files` 返回 401。
   解决：脚本先用管理员账号登录拿 JWT 上传，内容读写仍用只读 token。
3. `sections` 是 dynamiczone，不能用 `fields[...]` 选择，要用 `populate[sections][populate]=*`。
4. **改 `src/**/*.json` schema 后必须 `npm run build`**。`npm run start` 跑的是 `dist/`，
   只改 `src` 不生效；而且 Strapi 会把枚举缓存进 `strapi_core_store_settings`
   （key `strapi_content_types_schema`），启动时按 `dist` 重建，所以旧枚举会一直回来。
   脚本 `cms/scripts/sync-product-enum.mjs` 可在构建后把缓存与文件对齐。

## Phase 2 — 全量内容迁移 + 切换数据源（进行中）
### 2.1 Product（9 条已发布）
- ✅ 迁移脚本 `cms/scripts/migrate-products.mjs`（Supabase → Strapi，幂等，specs→specifications，features→feature-block）
- ✅ 运行迁移：**9/9 已发布产品全部写入 Strapi（en）**，idempotent（POST/PUT）
- ✅ 翻译：新增 `cms/scripts/migrate-product-locales.mjs`；在 Strapi 建 de/es/fr 语言；**27 条本地化写入完成**
      （en 10 条含测试产品 C80；de/es/fr 各 9 条正式产品）
- ✅ 媒体：新增 `cms/scripts/migrate-product-media.mjs`；**9/9 heroImage + 29 个 showcase 条目**已写入，
      文件上传到 Supabase Storage `product-media` 桶（公开可读，实测 200）
- ⬜ 分类枚举：site 的 cleaning/EVTOL 暂映射为 other（后续给 Strapi 枚举加 cleaning 等再回标）

### 2.2 News（posts）
- ✅ 迁移脚本 `cms/scripts/migrate-news.mjs`（Supabase posts+post_langs → cms_news_posts）
- ✅ **97/97 文章迁移完成**（en 97 + de/es/fr 各 5），0 个缺封面
- ✅ 分类分布与源库一致：Agriculture 83、Logistics 5、Industry News 3、Cleaning Drone 3、Cargo Drone 1、Company News 1、Cleaning 1
- ✅ 封面图 97 张全部上传（本地 `/images/news/` 96 张 + Supabase Storage 1 张远程下载后重传）
### 2.3 Cases
- ⏭️ 用户确认不需要

### 2.4 Documents
- ⏭️ 用户确认不需要

### 2.5 landing_content → Strapi 标准格式（完成）
- ✅ 新建 `landing-page` 集合类型（i18n + draftAndPublish），`sections` dynamiczone 覆盖 10 种区块
- ✅ 新增组件：`landing.hero` / `strip` / `card-grid` / `spec-list` / `output` / `compare` / `video` / `spray` / `cta` / `scenario-list`
      以及子组件 `landing.card` / `compare-row` / `nozzle` / `scenario`
- ✅ 迁移脚本 `cms/scripts/migrate-landing-pages.mjs`：**7 个页面 × 4 locale** 写入完成
      （c15 / c500 / sl80 / y160 / yp800 / d15r + 站点 hero）
- ✅ `__layout` → `layoutOrder`（JSON），`__images` → 各区块/卡片/场景的 media 字段，`__videos` → video 区块
- ✅ 清理脚本 `prune-empty-landing-pages.mjs` 删除 2 个无区块的空页面（en/fr 的 `hero`）
- ⚠️ 组件目录只能两层：Strapi 的 loader glob 是 `*/*.*(js|json)`，`landing/blocks/hero.json` 三层不会被注册
      （表现为 dynamiczone 引用缺失组件 → `getDeepPopulate` 读 `attributes` 报 500）

### 2.6 切换数据源（Strapi 优先 + refresh-snapshot 回退）（已完成，架构已调整）

> **最终架构（按用户约束）**：Strapi 只在本地跑，不部署服务器。
> 构建期读本地 JSON（由 Strapi 导出），Cloudflare 部署后零运行时依赖。

- ✅ `scripts/export-strapi-content.mjs`：Strapi → `content/{products,news,landing-pages}.json`
- ✅ `app/composables/useContentJson.ts`：读 JSON，输出与旧 Supabase 模型兼容
- ✅ `useContentApi.ts` / `useSupabase.ts`（products/posts 部分）改读 JSON
- ✅ `app/composables/useLandingJson.ts`：Strapi sections → 旧 `__layout`/`__images`/`__videos` 覆盖树
- ✅ `useLandingContent.ts` 改读 JSON，并**去掉 `import.meta.server` 早退**（构建期现在真写入内容）
- ✅ 一键命令：`npm run content:export`（仅导出）、`npm run content:sync`（导出 + 构建）
- ✅ 快照机制（`web_snapshot` + `dataSource.ts` + `refresh-snapshot.mjs`）保留但**当前未接入页面**，
      作为将来 Strapi 上服务器后的热回退管道
- ⚠️ 两个已修的坑：
      1. `withSnapshot` 的 `isEmpty` 参数语义反转（传了 `notEmptyArray`），导致永远走"空"分支不写快照
      2. `server/utils/dataSource.ts` 未显式 import `snapshot.ts`，Nitro 下 `writeSnapshot` 为 undefined 且静默失败
- ⚠️ 构建期数据源切换后，`useSupabase.ts` 里 cases/documents 仍读 Supabase（Strapi 无这两类）

## Phase 3 — 收尾
- ⬜ C80/U15/VF50P/C500 自包含页并入 Strapi 统一管理
- ⬜ 旧表保留作回滚（不删）
- ✅ 生产部署（Contabo + Cloudflare 变量 `NUXT_PUBLIC_STRAPI_URL`）

### 3.x 远程 CMS（2026-11-28，已完成）
- ✅ DNS：`cms.droneworld.tech` A 记录 → `169.58.136.188`（阿里云 DNS，RecordId 2126556149951711232）
- ✅ VPS：Docker 29 + Compose v5.8，`/opt/partdro-cms`
- ✅ 拓扑：Caddy（host 网络，80/443）+ Strapi（bridge，加入 `supabase_default` 网络）
- ✅ 数据库：复用 VPS 上自建 Supabase 的 `partdro_cms` 库（`supabase-db:5432`）
- ✅ 数据：本地 `pg_dump -Fc` → `pg_restore --no-owner --no-privileges`，行数一致
- ✅ 验证：`https://cms.droneworld.tech/admin/init` 200；products 9 / news 98 / landing 6 / de 5
- ✅ 临时账号 `verify@local.test` 已从本地与远程删除
- ⚠️ 关键坑：
      1. 宿主 5432 是 **Supavisor pooler**，非 PG，报 `(ENOIDENTIFIER) no tenant identifier`；
         必须加入 `supabase_default` 网络直连 `supabase-db`。
      2. `network_mode: host` 下 Caddy 无法解析容器名 `strapi`；改回 bridge + 端口映射。
      3. **API token 哈希依赖 `API_TOKEN_SALT`**；远程生成了新 salt 导致恢复后的 token 全部 401，
         需同步本地 salt。
      4. `npm run dev` 会清空 `dist/`，之后 `npm run start` 的 `/admin` 404 ENOENT。

## 环境备注
- 本机内存吃紧：Strapi 启动约 3–12 分钟、构建易 OOM；生产用 Contabo（4 核 + swap）。
- **本地开发用本地 PostgreSQL 17 集群**（`cms/.pgdata`，端口 55432，trust），已从 Supabase 复制 80 张非旧表；
  原因是 Supabase us-east-1 RTT ≈ 230 ms × 每次后台 26–44 次串行查询，后台不可用。
  原 Supabase 连接串备份在 `cms/.env.supabase.bak`，Supabase 数据未改动。
- 本机 Strapi 端口 **1338**（1337 被参考项目占用）；站点：http://localhost:3000
- 临时验证账号 `verify@local.test` 仅存在于本地库，Phase 2 结束前删除
- 关键文件：`cms/`（CMS）、`server/utils/strapi.ts`、`server/api/products/*`、`app/composables/useSeo.ts`

## 变更日志
- 2026-11-26：后台 "Loading content." 根因定位为 `@strapi/admin` 版本分叉（5.64.0 vs 5.63.0）；
  用 `overrides` 统一到 5.63.0 + 重新构建，实测列表页正常渲染 9 条产品。
- 2026-11-26：产品翻译 27 条（de/es/fr）写入完成；产品媒体 9 hero + 29 showcase 迁移完成。
- 2026-11-26：2.1 Product 全部完成（分类枚举补 cleaning/evtol 并回标，4 locale × 9 产品，38 媒体全可达）。
- 2026-11-26：2.2 News 完成，97 篇文章 + 112 条翻译 + 97 张封面全部迁移。
- 2026-11-27：2.5 landing_content 改造为 Strapi `landing-page` 标准格式（7 页面 × 4 locale，10 种区块组件）。
- 2026-11-27：2.6 快照回退机制落地（web_snapshot + dataSource + refresh-snapshot + strapiDisabled）。