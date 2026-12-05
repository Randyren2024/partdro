<template>
  <div class="ps">
    <section class="ps-hero">
      <div class="lp-container ps-hero__grid">
        <div class="ps-hero__copy">
          <div class="eyebrow">{{ categoryLabel }}</div>
          <h1>{{ product.name }}</h1>
          <p v-if="product.tagline" class="ps-tagline">{{ product.tagline }}</p>
          <p v-if="heroLead" class="lead ps-hero__lead">{{ heroLead }}</p>

          <div v-if="heroStats.length" class="ps-stats">
            <div v-for="stat in heroStats" :key="stat.label" class="ps-stat">
              <strong>{{ stat.value }}</strong>
              <span>{{ stat.label }}</span>
            </div>
          </div>

          <div class="ps-actions">
            <a class="btn primary" href="#ps-specs">View specifications</a>
            <a class="btn secondary" :href="mailtoHref">Get a quote</a>
          </div>
        </div>

        <div v-if="heroImage" class="hero-card ps-hero__media">
          <img :src="heroImage" :alt="product.name" @error="$event.target.style.display='none'" @load="hideIfBroken" />
        </div>
      </div>
    </section>

    <template v-for="(block, index) in blocks" :key="`${block.__component}-${index}`">
      <section v-if="block.__component === 'sections.feature-block'" class="ps-section">
        <div class="lp-container">
          <div class="section-head">
            <div v-if="block.eyebrow" class="eyebrow">{{ block.eyebrow }}</div>
            <h2>{{ block.title }}</h2>
            <p v-if="block.description" class="lead">{{ block.description }}</p>
          </div>
          <div class="ps-split" :class="{ 'ps-split--single': !block.image }">
            <div class="ps-items" :class="{ 'ps-items--single': (block.items || []).length === 1 }">
              <article v-for="(item, i) in block.items || []" :key="i" class="ps-item">
                <h3>{{ item.title }}</h3>
                <p v-if="item.spec" class="ps-item__spec">{{ item.spec }}</p>
                <p v-if="item.description">{{ item.description }}</p>
              </article>
            </div>
            <div v-if="block.image" class="ps-media">
              <img :src="block.image.url" :alt="block.image.alternativeText || block.title" loading="lazy" @error="$event.target.style.display='none'" @load="hideIfBroken" />
            </div>
          </div>
        </div>
      </section>

      <section v-else-if="block.__component === 'sections.applications'" class="ps-section">
        <div class="lp-container">
          <div class="section-head">
            <div class="eyebrow">Applications</div>
            <h2>{{ block.title }}</h2>
            <p v-if="block.description" class="lead">{{ block.description }}</p>
          </div>
          <div class="ps-apps">
            <article v-for="(item, i) in block.items || []" :key="i" class="ps-app">
              <img v-if="item.image" :src="item.image.url" :alt="item.image.alternativeText || item.title" loading="lazy" @error="$event.target.style.display='none'" @load="hideIfBroken" />
              <div class="ps-app__body">
                <h3>{{ item.title }}</h3>
                <p v-if="item.description">{{ item.description }}</p>
              </div>
            </article>
          </div>
        </div>
      </section>

      <section v-else-if="block.__component === 'sections.specifications'" id="ps-specs" class="ps-section">
        <div class="lp-container">
          <div class="section-head">
            <div class="eyebrow">Specifications</div>
            <h2>{{ block.title }}</h2>
          </div>
          <div class="ps-spec-grid">
            <div v-for="(row, i) in block.rows || []" :key="i" class="spec">
              <span>{{ row.label }}</span>
              <strong>{{ row.value }}</strong>
            </div>
          </div>
        </div>
      </section>

      <section v-else-if="block.__component === 'sections.showcase'" id="ps-gallery" class="ps-section">
        <div class="lp-container">
          <div class="section-head">
            <div class="eyebrow">Gallery</div>
            <h2>{{ block.title }}</h2>
            <p v-if="block.description" class="lead">{{ block.description }}</p>
          </div>
          <figure v-if="block.media" class="ps-figure">
            <img :src="block.media.url" :alt="block.media.alternativeText || block.caption || block.title" loading="lazy" @error="$event.target.style.display='none'" @load="hideIfBroken" />
            <figcaption v-if="block.caption">{{ block.caption }}</figcaption>
          </figure>
          <p v-else class="ps-empty">Gallery image coming soon.</p>
        </div>
      </section>

      <section v-else-if="block.__component === 'sections.endurance'" class="ps-section">
        <div class="lp-container">
          <div class="section-head">
            <div class="eyebrow">Performance</div>
            <h2>{{ block.title }}</h2>
            <p v-if="block.description" class="lead">{{ block.description }}</p>
          </div>
          <div class="ps-endurance">
            <div class="ps-endurance__points">
              <div v-for="(point, i) in block.points || []" :key="i" class="ps-point">
                <strong>{{ point.value }}</strong>
                <span>{{ point.label }}</span>
              </div>
              <p v-if="block.note" class="ps-note">{{ block.note }}</p>
            </div>
            <div v-if="block.image" class="ps-media">
              <img :src="block.image.url" :alt="block.title" loading="lazy" @error="$event.target.style.display='none'" @load="hideIfBroken" />
            </div>
          </div>
        </div>
      </section>

      <section v-else-if="block.__component === 'sections.editions'" class="ps-section">
        <div class="lp-container">
          <div class="section-head">
            <div class="eyebrow">Comparison</div>
            <h2>{{ block.title }}</h2>
          </div>
          <div class="ps-table-wrap">
            <table class="ps-table">
              <thead>
                <tr>
                  <th />
                  <th v-for="(header, i) in block.headers || []" :key="i">{{ header }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(row, i) in block.rows || []" :key="i">
                  <td>{{ row.label }}</td>
                  <td>{{ row.drone }}</td>
                  <td>{{ row.manual }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section v-else-if="block.__component === 'sections.faq'" class="ps-section">
        <div class="lp-container">
          <div class="section-head">
            <h2>{{ block.title }}</h2>
          </div>
          <details v-for="(item, i) in block.items || []" :key="i" class="ps-faq">
            <summary>{{ item.question }}</summary>
            <p>{{ item.answer }}</p>
          </details>
        </div>
      </section>

      <!-- EAVision C500 block types (one-to-one mirror of source page) -->
      <section v-else-if="block.__component === 'sections.abilities'" class="ps-section">
        <div class="lp-container">
          <div class="section-head">
            <h2>{{ block.title }}</h2>
            <p v-if="block.description" class="lead">{{ block.description }}</p>
          </div>
          <div class="ps-items">
            <article v-for="(item, i) in block.items || []" :key="i" class="ps-item">
              <div v-if="item.image" class="ps-media">
                <img :src="item.image.url" :alt="item.image.alternativeText || item.title" loading="lazy" @error="$event.target.style.display='none'" @load="hideIfBroken" />
              </div>
              <h3>{{ item.title }}</h3>
              <p v-if="item.detail">{{ item.detail }}</p>
            </article>
          </div>
        </div>
      </section>

      <section v-else-if="block.__component === 'sections.power-metrics'" class="ps-section">
        <div class="lp-container">
          <div class="section-head">
            <h2>{{ block.title }}</h2>
          </div>
          <div class="ps-stats">
            <div v-for="(m, i) in block.items || []" :key="i" class="ps-stat">
              <strong>{{ m.value }}{{ m.unit }}</strong>
              <span>{{ m.label }}</span>
            </div>
          </div>
        </div>
      </section>

      <section v-else-if="block.__component === 'sections.gallery'" class="ps-section">
        <div class="lp-container">
          <div class="section-head">
            <h2>{{ block.title }}</h2>
          </div>
          <div class="ps-split" :class="{ 'ps-split--single': !block.image }">
            <div class="ps-items">
              <article v-for="(item, i) in block.items || []" :key="i" class="ps-item">
                <h3>{{ item.title }}</h3>
                <p v-if="item.detail">{{ item.detail }}</p>
              </article>
            </div>
            <div v-if="block.image" class="ps-media">
              <img :src="block.image.url" :alt="block.image.alternativeText || block.title" loading="lazy" @error="$event.target.style.display='none'" @load="hideIfBroken" />
            </div>
          </div>
        </div>
      </section>

      <section v-else-if="block.__component === 'sections.decisions'" class="ps-section">
        <div class="lp-container">
          <div class="section-head">
            <h2>{{ block.title }}</h2>
          </div>
          <div class="ps-items">
            <article v-for="(item, i) in block.items || []" :key="i" class="ps-item">
              <h3>{{ item.title }}</h3>
              <p v-if="item.description">{{ item.description }}</p>
            </article>
          </div>
        </div>
      </section>

      <section v-else-if="block.__component === 'sections.packages'" class="ps-section">
        <div class="lp-container">
          <div class="section-head">
            <h2>{{ block.title }}</h2>
            <p v-if="block.description" class="lead">{{ block.description }}</p>
          </div>
          <div class="ps-apps">
            <article v-for="(item, i) in block.items || []" :key="i" class="ps-app">
              <div v-if="item.image" class="ps-media">
                <img :src="item.image.url" :alt="item.image.alternativeText || item.name" loading="lazy" @error="$event.target.style.display='none'" @load="hideIfBroken" />
              </div>
              <div class="ps-app__body">
                <h3>{{ item.name }}</h3>
                <p v-if="item.variant" class="ps-item__spec">{{ item.variant }}</p>
                <p v-if="item.summary">{{ item.summary }}</p>
              </div>
            </article>
          </div>
        </div>
      </section>

      <section v-else-if="block.__component === 'sections.notes'" class="ps-section">
        <div class="lp-container">
          <div class="section-head">
            <h2>{{ block.title }}</h2>
          </div>
          <div v-if="block.intro" class="ps-intro">
            <p v-for="(t, i) in block.intro" :key="i" class="lead">{{ t }}</p>
          </div>
          <div class="ps-items">
            <article v-for="(t, i) in block.items || []" :key="i" class="ps-item">
              <p>{{ t }}</p>
            </article>
          </div>
        </div>
      </section>
    </template>

    <section class="ps-section ps-cta">
      <div class="lp-container">
        <div class="cta-box">
          <div>
            <h2>{{ ctaTitle }}</h2>
            <p>{{ ctaText }}</p>
          </div>
          <a class="btn primary" :href="mailtoHref">Contact sales</a>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { toUiCategory } from '~/composables/useContentJson'

const props = defineProps<{ product: any }>()

const { t } = useI18n()

/** Hide an image that failed to decode (0×0) instead of showing a broken icon. */
function hideIfBroken(e: Event) {
  const el = e.target as HTMLImageElement
  if (el.naturalWidth === 0 || el.naturalHeight === 0) el.style.display = 'none'
}

/** Media can be a populated object or a bare documentId string. */
function url(media: any): string {
  if (!media || typeof media === 'string') return ''
  return media.url ?? ''
}

function normalizeSection(section: any) {
  if (!section || typeof section !== 'object') return section
  const copy = { ...section }
  if (copy.image !== undefined) copy.image = url(copy.image) ? copy.image : null
  if (copy.media !== undefined) copy.media = url(copy.media) ? copy.media : null
  if (Array.isArray(copy.items)) {
    copy.items = copy.items.map((item: any) => ({
      ...item,
      image: item?.image && url(item.image) ? item.image : null,
    }))
  }
  return copy
}

const sections = computed<any[]>(() =>
  (props.product?.sections ?? []).map(normalizeSection),
)
const overview = computed(() => sections.value.find((s) => s.__component === 'sections.overview'))

const heroImage = computed(
  () => url(props.product?.heroImage) || url(overview.value?.image) || '',
)
const heroLead = computed(() => overview.value?.body || props.product?.subtitle || '')

const heroStats = computed<Array<{ label: string; value: string }>>(() => {
  const fromOverview = overview.value?.stats
  const fromProduct = props.product?.heroStats
  const rows = Array.isArray(fromOverview) && fromOverview.length ? fromOverview : fromProduct
  return (rows ?? [])
    .filter((s: any) => s?.value || s?.label)
    .slice(0, 4)
    .map((s: any) => ({ label: s.label ?? '', value: s.value ?? '' }))
})

const blocks = computed(() =>
  sections.value.filter((s) => s.__component !== 'sections.overview'),
)

const categoryLabel = computed(() => {
  const key = `products.category.${toUiCategory(props.product?.category)}`
  const label = t(key)
  return label === key ? '' : label
})

const ctaBlock = computed(() => sections.value.find((s) => s.__component === 'sections.quote-cta'))
const ctaTitle = computed(
  () => props.product?.quoteCta?.title || ctaBlock.value?.title || 'Talk to our team',
)
const ctaText = computed(
  () =>
    props.product?.quoteCta?.description ||
    ctaBlock.value?.description ||
    props.product?.tagline ||
    'Tell us about your mission and we will recommend the right configuration.',
)

const mailtoHref = computed(() => {
  const subject = encodeURIComponent(`Quote request: ${props.product?.name ?? 'Partdro drone'}`)
  return `mailto:info@droneworld.tech?subject=${subject}`
})
</script>

<style scoped>
.ps {
  color: var(--text);
}
.ps-hero {
  padding: clamp(48px, 7vw, 88px) 0 clamp(24px, 4vw, 48px);
}
.ps-hero__grid {
  display: grid;
  grid-template-columns: 1.02fr 0.98fr;
  gap: clamp(24px, 4vw, 48px);
  align-items: center;
}
.ps-hero h1 {
  margin: 14px 0 0;
  font-size: clamp(2.1rem, 4.4vw, 3.7rem);
  line-height: 1.06;
  letter-spacing: -0.02em;
}
.ps-tagline {
  margin-top: 18px;
  color: var(--accent-2);
  font-weight: 700;
  font-size: clamp(1rem, 1.6vw, 1.2rem);
}
.ps-hero__lead {
  margin-top: 18px;
}
.ps-stats {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 28px;
}
.ps-stat {
  min-width: 118px;
  padding: 12px 16px;
  border: 1px solid var(--line);
  border-radius: 14px;
  background: var(--surface);
}
.ps-stat strong {
  display: block;
  font-size: 1.05rem;
}
.ps-stat span {
  display: block;
  margin-top: 2px;
  color: var(--muted);
  font-size: 0.76rem;
}
.ps-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 30px;
}
.ps-hero__media img {
  width: 100%;
  border-radius: 18px;
  position: relative;
  z-index: 1;
}
.ps-section {
  padding: clamp(44px, 6vw, 72px) 0;
}
.ps-split {
  display: grid;
  grid-template-columns: 1.15fr 0.85fr;
  gap: clamp(20px, 3vw, 36px);
  align-items: start;
}
.ps-split--single {
  grid-template-columns: 1fr;
}
.ps-items {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.ps-items--single {
  grid-template-columns: 1fr;
}
.ps-item {
  padding: 22px;
  border: 1px solid var(--line);
  border-radius: 18px;
  background: linear-gradient(180deg, var(--surface), var(--surface-3));
}
.ps-item h3 {
  font-size: 1rem;
  line-height: 1.35;
}
.ps-item p {
  margin-top: 8px;
  color: var(--muted);
  font-size: 0.92rem;
}
.ps-item__spec {
  color: var(--accent) !important;
  font-weight: 700;
  font-size: 0.82rem !important;
}
.ps-media img {
  width: 100%;
  border: 1px solid var(--line);
  border-radius: 22px;
}
.ps-apps {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 18px;
}
.ps-app {
  overflow: hidden;
  border: 1px solid var(--line);
  border-radius: 20px;
  background: var(--card);
}
.ps-app img {
  width: 100%;
  height: 210px;
  object-fit: cover;
}
.ps-app__body {
  padding: 20px;
}
.ps-app__body h3 {
  font-size: 1rem;
}
.ps-app__body p {
  margin-top: 8px;
  color: var(--muted);
  font-size: 0.9rem;
}
.ps-spec-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  overflow: hidden;
  border: 1px solid var(--line);
  border-radius: 18px;
}
.ps-spec-grid .spec {
  border-bottom: 1px solid var(--line);
}
.ps-spec-grid .spec:nth-child(2n) {
  border-right: 0;
}
.ps-spec-grid .spec:nth-last-child(-n + 2) {
  border-bottom: 0;
}
.ps-endurance {
  display: grid;
  grid-template-columns: 1.1fr 0.9fr;
  gap: 28px;
  align-items: center;
}
.ps-endurance__points {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.ps-point {
  padding: 16px 18px;
  border: 1px solid var(--line);
  border-radius: 14px;
  background: var(--surface);
}
.ps-point strong {
  display: block;
  font-size: 1.1rem;
}
.ps-point span {
  color: var(--muted);
  font-size: 0.8rem;
}
.ps-note {
  grid-column: 1 / -1;
  color: var(--muted);
  font-size: 0.82rem;
}
.ps-figure img {
  width: 100%;
  border: 1px solid var(--line);
  border-radius: 22px;
}
.ps-figure figcaption {
  margin-top: 10px;
  color: var(--muted);
  font-size: 0.85rem;
}
.ps-empty {
  padding: 28px;
  border: 1px dashed var(--line);
  border-radius: 18px;
  color: var(--muted);
  text-align: center;
}
.ps-table-wrap {
  overflow-x: auto;
  border: 1px solid var(--line);
  border-radius: 18px;
}
.ps-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.92rem;
}
.ps-table th,
.ps-table td {
  padding: 14px 18px;
  text-align: left;
  border-bottom: 1px solid var(--line);
}
.ps-table th {
  color: var(--muted);
  font-weight: 700;
  background: var(--surface-2);
}
.ps-table tr:last-child td {
  border-bottom: 0;
}
.ps-faq {
  padding: 16px 0;
  border-bottom: 1px solid var(--line);
}
.ps-faq summary {
  cursor: pointer;
  font-weight: 700;
}
.ps-faq p {
  margin-top: 10px;
  color: var(--muted);
}
.ps-cta {
  padding-bottom: clamp(64px, 8vw, 120px);
}
@media (max-width: 960px) {
  .ps-hero__grid,
  .ps-split,
  .ps-endurance {
    grid-template-columns: 1fr;
  }
  .ps-apps {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 640px) {
  .ps-items,
  .ps-apps,
  .ps-spec-grid,
  .ps-endurance__points {
    grid-template-columns: 1fr;
  }
  .ps-spec-grid .spec {
    border-right: 0;
    border-bottom: 1px solid var(--line);
  }
  .ps-spec-grid .spec:last-child {
    border-bottom: 0;
  }
}
</style>
