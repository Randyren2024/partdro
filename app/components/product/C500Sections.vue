<template>
  <div class="c5">
    <!-- 产品内锚点导航（参考页 product-nav） -->
    <nav class="c5-nav" aria-label="C500 sections">
      <div class="c5-nav__inner">
        <span class="c5-nav__name">{{ modelName }}</span>
        <div class="c5-nav__links">
          <a href="#c5-overview">{{ ui.overview }}</a>
          <a href="#c5-specs">{{ ui.specs }}</a>
        </div>
      </div>
    </nav>

    <!-- Hero：满屏机型图 + 左侧文案 -->
    <header class="c5-hero">
      <div class="c5-hero__media">
        <img v-if="heroImage" :src="heroImage" :alt="product?.name || 'C500 heavy-lift flying robot'" fetchpriority="high" />
      </div>
      <div class="c5-hero__shade" aria-hidden="true" />
      <div class="c5-hero__inner">
        <p class="c5-hero__eyebrow gradient-text">{{ eyebrow }}</p>
        <h1>{{ heroTitle }}</h1>
        <p v-if="summary" class="c5-hero__summary">{{ summary }}</p>
        <div class="c5-hero__actions">
          <a class="c5-outline-btn c5-outline-btn--solid" href="#c5-quote" @click.prevent="scrollToQuote">{{ ui.quote }}</a>
          <button class="c5-outline-btn c5-outline-btn--play" type="button" @click="openVideo">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M8 5.5v13l11-6.5z" />
            </svg>
            {{ ui.watch }}
          </button>
        </div>
      </div>
    </header>

    <!-- 概览：居中导语 + 技术底座长图 + 能力拼贴 -->
    <section id="c5-overview" class="c5-overview">
      <div class="c5-inner">
        <p v-for="(para, i) in overviewParagraphs" :key="`p${i}`" class="c5-overview__desc">{{ para }}</p>
        <img v-if="techImage" class="c5-overview__tech" :src="techImage" alt="Five-layer technology foundation of the C500" loading="lazy" />
        <div v-if="abilities.length" class="c5-abilities">
          <article
            v-for="(item, i) in abilities"
            :key="`ab${i}`"
            class="c5-ability"
            :class="`c5-ability--${i}`"
          >
            <div class="c5-ability__media">
              <img v-if="abilityImage(i, item)" :src="abilityImage(i, item)" :alt="item.title" loading="lazy" />
            </div>
            <div class="c5-ability__copy">
              <h3>{{ item.title }}</h3>
              <p v-if="item.detail">{{ item.detail }}</p>
            </div>
          </article>
        </div>
      </div>
    </section>

    <!-- 章节间的满屏影像带 -->
    <section class="c5-band" aria-hidden="true">
      <img :src="`${IMG_DIR}${BAND_IMAGES[0]}`" alt="" loading="lazy" />
      <div class="c5-band__shade" />
    </section>

    <template v-for="(g, gi) in galleries" :key="`g${gi}`">
      <section class="c5-story">
        <div class="c5-wide">
          <h2 class="c5-heading">{{ g.title }}</h2>

          <!-- 动力：指标条 + 幻灯片 + 下方说明 -->
          <template v-if="galleryLayout(gi).kind === 'slides'">
            <div v-if="galleryLayout(gi).metrics && metrics.length" class="c5-metrics">
              <div v-for="(m, mi) in metrics" :key="`m${mi}`" class="c5-metric">
                <p class="c5-metric__value">
                  {{ m.value }}<span v-if="m.unit" class="c5-metric__unit">{{ m.unit }}</span>
                </p>
                <p class="c5-metric__label">{{ m.label }}</p>
              </div>
            </div>
            <div class="c5-window">
              <div
                v-for="(item, i) in g.items || []"
                :key="`s${i}`"
                class="c5-slide"
                :class="{ 'is-active': activeOf(gi) === i }"
              >
                <img :src="mediaFor(gi, i, g, item)" :alt="item.title || g.title" loading="lazy" />
              </div>
            </div>
            <div class="c5-controls">
              <div class="c5-progress" role="tablist">
                <button
                  v-for="(item, i) in g.items || []"
                  :key="`d${i}`"
                  type="button"
                  :class="{ 'is-active': activeOf(gi) === i }"
                  :aria-label="item.title || `Slide ${i + 1}`"
                  @click="setActive(gi, i)"
                />
              </div>
              <div class="c5-arrows">
                <button type="button" :aria-label="ui.prev" @click="step(gi, -1)">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M15 5l-7 7 7 7" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
                  </svg>
                </button>
                <button type="button" :aria-label="ui.next" @click="step(gi, 1)">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M9 5l7 7-7 7" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
                  </svg>
                </button>
              </div>
            </div>
            <div class="c5-caption">
              <h3>{{ activeItem(g, gi)?.title }}</h3>
              <p v-if="activeItem(g, gi)?.detail">{{ activeItem(g, gi)?.detail }}</p>
            </div>
          </template>

          <!-- 能源 / 感知：图片 + 叠加说明 + 胶囊页签 -->
          <template v-else-if="galleryLayout(gi).kind === 'tabs'">
            <div class="c5-window">
              <div
                v-for="(item, i) in g.items || []"
                :key="`t${i}`"
                class="c5-panel"
                :class="{ 'is-active': activeOf(gi) === i }"
              >
                <img :src="mediaFor(gi, i, g, item)" :alt="item.title || g.title" loading="lazy" />
                <div class="c5-panel__shade" />
                <div class="c5-panel__copy">
                  <h3>{{ item.title }}</h3>
                  <p v-if="item.detail">{{ item.detail }}</p>
                </div>
              </div>
            </div>
            <div class="c5-tabs" role="tablist" :aria-label="g.title">
              <button
                v-for="(item, i) in g.items || []"
                :key="`tb${i}`"
                type="button"
                role="tab"
                :aria-selected="activeOf(gi) === i"
                :class="{ 'is-active': activeOf(gi) === i }"
                @click="setActive(gi, i)"
              >
                {{ item.title }}
              </button>
            </div>
          </template>

          <!-- 集群：满幅幻灯片 + 图上说明 -->
          <template v-else-if="galleryLayout(gi).kind === 'slides-overlay'">
            <div class="c5-window">
              <div
                v-for="(item, i) in g.items || []"
                :key="`o${i}`"
                class="c5-slide"
                :class="{ 'is-active': activeOf(gi) === i }"
              >
                <img :src="mediaFor(gi, i, g, item)" :alt="item.title || g.title" loading="lazy" />
                <div class="c5-slide__shade" />
                <div class="c5-slide__copy">
                  <h3>{{ item.title }}</h3>
                  <p v-if="item.detail">{{ item.detail }}</p>
                </div>
              </div>
            </div>
            <div class="c5-controls">
              <div class="c5-progress" role="tablist">
                <button
                  v-for="(item, i) in g.items || []"
                  :key="`od${i}`"
                  type="button"
                  :class="{ 'is-active': activeOf(gi) === i }"
                  :aria-label="item.title || `Slide ${i + 1}`"
                  @click="setActive(gi, i)"
                />
              </div>
              <div class="c5-arrows">
                <button type="button" :aria-label="ui.prev" @click="step(gi, -1)">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M15 5l-7 7 7 7" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
                  </svg>
                </button>
                <button type="button" :aria-label="ui.next" @click="step(gi, 1)">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M9 5l7 7-7 7" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
                  </svg>
                </button>
              </div>
            </div>
          </template>

          <!-- 配置：横向卡片轨道 -->
          <template v-else>
            <div class="c5-cards">
              <div class="c5-cards__track" :style="{ '--i': activeOf(gi) }">
                <article v-for="(item, i) in g.items || []" :key="`c${i}`" class="c5-config-card">
                  <img :src="mediaFor(gi, i, g, item)" :alt="item.title || g.title" loading="lazy" />
                  <div class="c5-config-card__body">
                    <h3>{{ item.title }}</h3>
                    <p v-if="item.detail">{{ item.detail }}</p>
                  </div>
                </article>
              </div>
            </div>
            <div class="c5-controls">
              <div class="c5-progress" role="tablist">
                <button
                  v-for="(item, i) in g.items || []"
                  :key="`cd${i}`"
                  type="button"
                  :class="{ 'is-active': activeOf(gi) === i }"
                  :aria-label="item.title || `Card ${i + 1}`"
                  @click="setActive(gi, i)"
                />
              </div>
              <div class="c5-arrows">
                <button type="button" :aria-label="ui.prev" @click="step(gi, -1)">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M15 5l-7 7 7 7" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
                  </svg>
                </button>
                <button type="button" :aria-label="ui.next" @click="step(gi, 1)">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M9 5l7 7-7 7" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
                  </svg>
                </button>
              </div>
            </div>
          </template>
        </div>
      </section>

      <!-- 第 3 个画廊（感知）之后插入决策章节，与参考页顺序一致 -->
      <section v-if="gi === 2 && decisions.length" class="c5-decision">
        <div class="c5-wide c5-decision__inner">
          <div class="c5-decision__visual">
            <img :src="`${IMG_DIR}${DECISION_IMAGE}`" :alt="decisions[0]?.title || 'C500 autonomous decision system'" loading="lazy" />
          </div>
          <div class="c5-decision__list">
            <div
              v-for="(item, i) in decisions"
              :key="`de${i}`"
              class="c5-decision-item"
              :class="{ 'is-active': decisionOpen === i }"
            >
              <button type="button" :aria-expanded="decisionOpen === i" @click="decisionOpen = decisionOpen === i ? -1 : i">
                <span>{{ item.title }}</span>
                <span class="c5-decision-item__icon" aria-hidden="true">{{ decisionOpen === i ? '−' : '+' }}</span>
              </button>
              <p v-if="decisionOpen === i && item.description" class="c5-decision-item__detail">{{ item.description }}</p>
            </div>
          </div>
        </div>
      </section>
    </template>

    <!-- 应用场景 -->
    <section v-if="applications?.items?.length" class="c5-apps">
      <div class="c5-inner">
        <h2 class="c5-heading c5-heading--center gradient-text">{{ applications.title }}</h2>
        <div class="c5-apps__grid">
          <article v-for="(item, i) in applications.items" :key="`ap${i}`" class="c5-app">
            <img v-if="item.image?.url" :src="item.image.url" :alt="item.image.alternativeText || item.title" loading="lazy" />
            <h3>{{ item.title }}</h3>
          </article>
        </div>
      </div>
    </section>

    <!-- 套装 -->
    <section v-if="packages?.items?.length" class="c5-packages">
      <div class="c5-inner">
        <h2 class="c5-heading c5-heading--center gradient-text">{{ packages.title }}</h2>
        <div class="c5-packages__grid">
          <div v-for="(item, i) in packages.items" :key="`pk${i}`" class="c5-package">
            <img
              v-if="item.image?.url"
              :src="item.image.url"
              :alt="`${item.name}${item.variant ? ' — ' + item.variant : ''}`"
              loading="lazy"
            />
          </div>
        </div>
      </div>
    </section>

    <!-- 参数表 -->
    <section v-if="specs?.rows?.length" id="c5-specs" class="c5-specs">
      <div class="c5-inner">
        <h2 class="c5-specs__title">{{ specs.title }}</h2>
        <table class="c5-specs__table">
          <tbody>
            <tr v-for="(row, i) in specs.rows" :key="`sp${i}`">
              <th scope="row">{{ row.label }}</th>
              <td>{{ row.value }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <!-- 使用说明 -->
    <section v-if="notes" class="c5-notes">
      <div class="c5-inner">
        <p v-for="(line, i) in notes.intro || []" :key="`ni${i}`">{{ line }}</p>
        <div v-for="(line, i) in notes.items || []" :key="`nn${i}`" class="c5-notes__item">
          <p>{{ line }}</p>
        </div>
      </div>
    </section>

    <!-- FAQ -->
    <section v-if="faq?.items?.length" class="c5-faq">
      <div class="c5-inner">
        <h2 class="c5-heading gradient-text">{{ faq.title }}</h2>
        <details v-for="(item, i) in faq.items" :key="`f${i}`" class="c5-faq__item">
          <summary>
            <span>{{ item.question }}</span>
            <span class="c5-faq__icon" aria-hidden="true">+</span>
          </summary>
          <p>{{ item.answer }}</p>
        </details>
      </div>
    </section>

    <!-- 询价（对齐 U15 落地页：左文案 + 右表单） -->
    <section id="c5-quote" class="c5-quote">
      <div class="c5-inner c5-quote__inner">
        <div class="c5-quote__copy">
          <p class="c5-quote__eyebrow gradient-text">{{ quote.eyebrow }}</p>
          <h2>{{ quote.title }}</h2>
          <p class="c5-quote__lead">{{ quote.lead }}</p>
          <ul class="c5-quote__points">
            <li v-for="(point, i) in quote.points" :key="`qp${i}`">{{ point }}</li>
          </ul>
        </div>

        <div class="c5-quote__form-wrap">
          <div v-if="submitted" ref="successPanel" class="c5-quote__success" role="status" tabindex="-1">
            <p>{{ quote.form.success }}</p>
            <a :href="mailtoHref">{{ CONTACT_EMAIL }}</a>
          </div>

          <form v-else class="c5-quote__form" :aria-busy="submitting" @submit.prevent="submitQuote">
            <div class="c5-quote__row">
              <label>
                {{ quote.form.name }}
                <input v-model.trim="quoteForm.name" type="text" name="name" autocomplete="name" maxlength="120" required />
              </label>
              <label>
                {{ quote.form.email }}
                <input v-model.trim="quoteForm.email" type="email" name="email" autocomplete="email" maxlength="254" required />
              </label>
            </div>

            <div class="c5-quote__row">
              <label>
                {{ quote.form.phone }}
                <input v-model.trim="quoteForm.phone" type="tel" name="phone" autocomplete="tel" maxlength="40" />
              </label>
              <label>
                {{ quote.form.company }}
                <input v-model.trim="quoteForm.company" type="text" name="company" autocomplete="organization" maxlength="160" />
              </label>
            </div>

            <div class="c5-quote__row">
              <label>
                {{ quote.form.region }}
                <input v-model.trim="quoteForm.region" type="text" name="region" autocomplete="country-name" maxlength="120" required />
              </label>
              <label>
                {{ quote.form.configuration }}
                <input v-model.trim="quoteForm.configuration" type="text" name="configuration" maxlength="160" :placeholder="quote.form.configurationPlaceholder" />
              </label>
            </div>

            <label>
              {{ quote.form.message }}
              <textarea
                v-model.trim="quoteForm.message"
                name="message"
                rows="4"
                maxlength="2000"
                :placeholder="quote.form.messagePlaceholder"
              ></textarea>
            </label>

            <label class="c5-quote__hp" aria-hidden="true">
              {{ quote.form.honeypot }}
              <input v-model="quoteForm.website" type="text" name="website" tabindex="-1" autocomplete="off" />
            </label>

            <p class="c5-quote__privacy">{{ quote.form.privacy }}</p>

            <button type="submit" class="c5-quote__submit" :disabled="submitting">
              {{ submitting ? quote.form.submitting : quote.form.submit }}
            </button>

            <p v-if="quoteError" class="c5-quote__status c5-quote__status--error" role="alert">
              {{ quote.form.error }}
              <a :href="mailtoHref">{{ quote.form.fallbackLink }}</a>
            </p>
          </form>
        </div>
      </div>
    </section>

    <!-- 视频弹窗 + 右下角 WhatsApp：teleport 到 body，避免被页面容器裁剪 -->
    <Teleport to="body">
      <div v-if="videoOpen" class="c5-video" role="dialog" aria-modal="true" :aria-label="ui.watch" @click.self="closeVideo">
        <div class="c5-video__box">
          <button class="c5-video__close" type="button" :aria-label="ui.close" @click="closeVideo">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
            </svg>
          </button>
          <div class="c5-video__frame">
            <iframe
              :src="videoEmbed"
              title="EAVision C500 heavy-lift flying robot"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowfullscreen
            />
          </div>
          <a class="c5-video__link" :href="VIDEO_URL" target="_blank" rel="noopener">{{ ui.openYoutube }}</a>
        </div>
      </div>

      <a
        class="whatsapp-fab"
        :href="whatsappHref"
        target="_blank"
        rel="noopener"
        :aria-label="ui.whatsapp"
      >
        <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true">
          <path
            d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.46 1.32 4.97L2 22l5.25-1.38c1.45.79 3.08 1.21 4.79 1.21 5.46 0 9.91-4.45 9.91-9.91S17.5 2 12.04 2zm0 18.15c-1.48 0-2.93-.4-4.2-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.26 8.26 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.25-8.24 4.54 0 8.24 3.7 8.24 8.24 0 4.55-3.7 8.24-8.24 8.24zm4.52-6.16c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.13-.17.25-.64.81-.78.97-.14.17-.29.19-.54.06-.25-.12-1.06-.39-2.02-1.25-.75-.67-1.25-1.49-1.4-1.74-.14-.25-.02-.39.11-.51.11-.11.25-.29.37-.43.12-.14.17-.25.25-.41.08-.17.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.4-.42-.56-.43h-.48c-.17 0-.43.06-.66.31-.23.25-.86.85-.86 2.07 0 1.22.89 2.4 1.01 2.56.12.17 1.75 2.67 4.23 3.74.59.25 1.05.4 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.68-1.18.21-.58.21-1.07.15-1.18-.06-.1-.23-.16-.48-.28z"
          />
        </svg>
        <span class="whatsapp-fab__label">WhatsApp</span>
      </a>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import { attributionFields } from '../../composables/useAttribution'
import { trackEvent } from '../../composables/useTracking'

const props = defineProps<{ product: any }>()

const { locale } = useI18n()
const route = useRoute()

const IMG_DIR = '/images/c500-delivery-drone/'

const VIDEO_URL = 'https://www.youtube.com/watch?v=SXnInhaaUQ4&t=3s'
const VIDEO_EMBED = 'https://www.youtube-nocookie.com/embed/SXnInhaaUQ4?autoplay=1&rel=0&start=3'
const WHATSAPP_NUMBER = '8616788684420'
const CONTACT_EMAIL = 'info@droneworld.tech'
const PRODUCT_SLUG = 'c500-delivery-drone'

/** 询价表单文案：对齐 U15 落地页 quote 区块的结构（含 configuration 字段）。 */
const QUOTE_TEXT: Record<string, any> = {
  en: {
    eyebrow: 'Global pricing, tailored to you',
    title: 'Request a quote',
    lead: 'C500 pricing depends on configuration, region and deployment scale. Tell us what the aircraft has to lift, and our team will come back with a tailored offer.',
    points: [
      'Package and payload matched to your mission',
      'Regional pricing, lead time and shipping',
      'Support with permits, training and after-sales planning',
    ],
    form: {
      name: 'Full name',
      email: 'Work email',
      phone: 'Phone / WhatsApp (optional)',
      company: 'Company',
      region: 'Country / region',
      configuration: 'Configuration of interest',
      configurationPlaceholder: 'e.g. standard lifting, charger version',
      message: 'Message',
      messagePlaceholder: 'Payload, site conditions, altitude, timeline…',
      submit: 'Request a quote',
      submitting: 'Sending…',
      success: 'Thank you — your request has reached Partdro. We will reply within one business day.',
      error: 'Something went wrong. Please try again or email us.',
      fallbackLink: `Email ${CONTACT_EMAIL}`,
      privacy: 'We use these details only to respond to this inquiry.',
      honeypot: 'Website',
    },
  },
  de: {
    eyebrow: 'Weltweite Preise – passend zu Ihrem Bedarf',
    title: 'Angebot anfordern',
    lead: 'Der Preis des C500 hängt von der Konfiguration, der Region und dem Umfang des Einsatzes ab. Beschreiben Sie uns Ihre Last – unser Team erstellt ein passendes Angebot.',
    points: [
      'Paket und Nutzlast passend zu Ihrer Mission',
      'Regionale Preise, Lieferzeiten und Versand',
      'Unterstützung bei Genehmigungen, Schulung und Kundendienstplanung',
    ],
    form: {
      name: 'Vollständiger Name',
      email: 'Geschäftliche E-Mail-Adresse',
      phone: 'Telefon / WhatsApp (optional)',
      company: 'Unternehmen',
      region: 'Land / Region',
      configuration: 'Gewünschte Konfiguration',
      configurationPlaceholder: 'z. B. Standard-Hebeset, Ladegerät-Version',
      message: 'Nachricht',
      messagePlaceholder: 'Nutzlast, Standortbedingungen, Höhe, Zeitplan …',
      submit: 'Angebot anfordern',
      submitting: 'Wird gesendet …',
      success: 'Vielen Dank! Ihre Anfrage ist bei Partdro eingegangen. Wir antworten innerhalb eines Werktags.',
      error: 'Leider ist ein Fehler aufgetreten. Bitte versuchen Sie es erneut oder schreiben Sie uns eine E-Mail.',
      fallbackLink: `E-Mail an ${CONTACT_EMAIL}`,
      privacy: 'Wir verwenden diese Angaben ausschließlich zur Beantwortung Ihrer Anfrage.',
      honeypot: 'Website',
    },
  },
  es: {
    eyebrow: 'Precios globales, adaptados a usted',
    title: 'Solicitar presupuesto',
    lead: 'El precio del C500 depende de la configuración, la región y la escala de despliegue. Cuéntenos qué debe transportar y nuestro equipo le enviará una oferta a medida.',
    points: [
      'Paquete y carga adaptados a su misión',
      'Precios regionales, plazos de entrega y envío',
      'Apoyo con permisos, formación y planificación posventa',
    ],
    form: {
      name: 'Nombre completo',
      email: 'Correo de trabajo',
      phone: 'Teléfono / WhatsApp (opcional)',
      company: 'Empresa',
      region: 'País / región',
      configuration: 'Configuración de interés',
      configurationPlaceholder: 'p. ej. elevación estándar, versión con cargador',
      message: 'Mensaje',
      messagePlaceholder: 'Carga, condiciones del emplazamiento, altitud, plazos…',
      submit: 'Solicitar presupuesto',
      submitting: 'Enviando…',
      success: 'Gracias: su solicitud ha llegado a Partdro. Le responderemos en un día laborable.',
      error: 'Algo ha ido mal. Inténtelo de nuevo o escríbanos.',
      fallbackLink: `Escribir a ${CONTACT_EMAIL}`,
      privacy: 'Usamos estos datos solo para responder a esta consulta.',
      honeypot: 'Sitio web',
    },
  },
  fr: {
    eyebrow: 'Tarifs mondiaux, adaptés à votre besoin',
    title: 'Demander un devis',
    lead: 'Le prix du C500 dépend de la configuration, de la région et de l’ampleur du déploiement. Décrivez-nous la charge à transporter et notre équipe vous proposera une offre adaptée.',
    points: [
      'Ensemble et charge adaptés à votre mission',
      'Tarifs régionaux, délais et livraison',
      'Accompagnement pour les autorisations, la formation et le SAV',
    ],
    form: {
      name: 'Nom complet',
      email: 'E-mail professionnel',
      phone: 'Téléphone / WhatsApp (facultatif)',
      company: 'Entreprise',
      region: 'Pays / région',
      configuration: 'Configuration souhaitée',
      configurationPlaceholder: 'ex. levage standard, version chargeur',
      message: 'Message',
      messagePlaceholder: 'Charge, conditions du site, altitude, calendrier…',
      submit: 'Demander un devis',
      submitting: 'Envoi…',
      success: 'Merci : votre demande est parvenue à Partdro. Nous répondrons sous un jour ouvré.',
      error: 'Un problème est survenu. Réessayez ou écrivez-nous.',
      fallbackLink: `Écrire à ${CONTACT_EMAIL}`,
      privacy: 'Ces informations servent uniquement à répondre à cette demande.',
      honeypot: 'Site web',
    },
  },
}

/** 参考页的图片带 / 决策区 / 各画廊分镜（本地素材一一对应）。 */
const BAND_IMAGES = ['powerFront-a7623fd9.webp']
const DECISION_IMAGE = 'og-c500.jpg'
const TECH_IMAGE = 'technology-a30a97ea.webp'

/**
 * 每个画廊的排版形态与分镜图。参考页为「幻灯片 / 胶囊页签 / 卡片轨道」三种，
 * 顺序与 EAVision C-500 页面一致（第 2 个画廊之后插入决策章节）。
 */
const GALLERY_STYLE: Array<{
  kind: 'slides' | 'tabs' | 'slides-overlay' | 'cards'
  metrics?: boolean
  images: string[]
}> = [
  { kind: 'slides', metrics: true, images: ['powerStructure-a9b44675.webp', 'performance-119bc92c.webp'] },
  { kind: 'tabs', images: ['abilityBattery-94ae6ccf.webp', 'app-timber.png', 'energy-altitude.png'] },
  {
    kind: 'tabs',
    images: [
      'functionsBackground-a061d209.webp',
      'tech-alt.jpg',
      'hero-3cc167f8.webp',
      'safety-smart-carry.jpg',
    ],
  },
  { kind: 'slides-overlay', images: ['cluster-quad.png'] },
  {
    kind: 'cards',
    images: [
      'functionsBackground-a061d209.webp',
      'safety-awareness.jpg',
      'safety-smart-carry.jpg',
      'safety-parachute.jpg',
      'app-steel.png',
    ],
  },
]

/** 能力拼贴卡（参考页 8 宫格）的分镜图。 */
const ABILITY_IMAGES = [
  'safety-awareness.jpg',
  'abilitySpeed-ac560183.webp',
  'powerStructure-a9b44675.webp',
  'functionsBackground-a061d209.webp',
  'hero-3cc167f8.webp',
  'abilityBattery-94ae6ccf.webp',
  'abilityCluster-f2280ccd.webp',
  'abilityApplications-915072b7.webp',
]

const UI_TEXT: Record<string, Record<string, string>> = {
  en: {
    overview: 'Overview',
    specs: 'Specifications',
    prev: 'Previous',
    next: 'Next',
    quote: 'Request a quote',
    watch: 'Watch video',
    close: 'Close video',
    openYoutube: 'Open on YouTube',
    whatsapp: 'Chat with us on WhatsApp',
  },
  de: {
    overview: 'Überblick',
    specs: 'Technische Daten',
    prev: 'Zurück',
    next: 'Weiter',
    quote: 'Angebot anfragen',
    watch: 'Video ansehen',
    close: 'Video schließen',
    openYoutube: 'Auf YouTube öffnen',
    whatsapp: 'Per WhatsApp chatten',
  },
  es: {
    overview: 'Descripción',
    specs: 'Ficha técnica',
    prev: 'Anterior',
    next: 'Siguiente',
    quote: 'Solicitar presupuesto',
    watch: 'Ver vídeo',
    close: 'Cerrar vídeo',
    openYoutube: 'Abrir en YouTube',
    whatsapp: 'Chatear por WhatsApp',
  },
  fr: {
    overview: 'Présentation',
    specs: 'Caractéristiques',
    prev: 'Précédent',
    next: 'Suivant',
    quote: 'Demander un devis',
    watch: 'Voir la vidéo',
    close: 'Fermer la vidéo',
    openYoutube: 'Ouvrir sur YouTube',
    whatsapp: 'Discuter sur WhatsApp',
  },
}

const ui = computed(() => UI_TEXT[String(locale.value)] ?? UI_TEXT.en)

const sections = computed<any[]>(() => props.product?.sections ?? [])
const sectionOf = (name: string) => sections.value.find((s) => s.__component === `sections.${name}`)

const heroImage = computed<string>(() => props.product?.heroImage?.url || sectionOf('overview')?.image?.url || '')
const overview = computed(() => sectionOf('overview'))
const techImage = computed(() => `${IMG_DIR}${TECH_IMAGE}`)

const overviewParagraphs = computed<string[]>(() => {
  const body = String(overview.value?.body || props.product?.subtitle || '')
  return body
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
})

/** 能力拼贴项来自 abilities 区块；参考页把它们排成 8 宫格。 */
const abilities = computed<any[]>(() => sectionOf('abilities')?.items ?? [])

const metrics = computed<any[]>(() => sectionOf('power-metrics')?.items ?? [])
const galleries = computed<any[]>(() => sections.value.filter((s) => s.__component === 'sections.gallery'))
const decisions = computed<any[]>(() => sectionOf('decisions')?.items ?? [])
const applications = computed(() => sectionOf('applications'))
const packages = computed(() => sectionOf('packages'))
const specs = computed(() => sectionOf('specifications'))
const notes = computed(() => sectionOf('notes'))
const faq = computed(() => sectionOf('faq'))
const quote = computed(() => QUOTE_TEXT[String(locale.value)] ?? QUOTE_TEXT.en)

const modelName = computed(() => {
  const name = String(props.product?.name || 'C500')
  const match = name.match(/C-?500/i)
  return match ? 'C-500' : name
})
const heroTitle = computed(() => {
  const name = String(props.product?.name || 'C500 Heavy-Lift Cargo Drone')
  // 参考页 h1 只保留型号与品类，品牌名交给 eyebrow / 全局头部
  return name.replace(/EAVision\s*/gi, '').trim() || name
})
const eyebrow = computed(() => props.product?.heroEyebrow || props.product?.eyebrow || 'Heavy-lift redefined, intelligence in full')
const summary = computed(() => {
  const tagline = String(props.product?.tagline || '').trim()
  if (!tagline) return ''
  return tagline
    .split('|')
    .map((part) => part.trim())
    .filter(Boolean)
    .join(' ｜ ')
})

const mailtoHref = computed(() => {
  const subject = encodeURIComponent(`Quote request: ${props.product?.name ?? 'C500'}`)
  return `mailto:info@droneworld.tech?subject=${subject}`
})

const whatsappHref = computed(() => {
  const message = 'Hello! I would like to know more about the EAVision C500 heavy-lift flying robot.'
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`
})

// 视频弹窗：打开时锁定页面滚动并监听 Esc
const videoOpen = ref(false)
const videoEmbed = VIDEO_EMBED

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') closeVideo()
}
function openVideo() {
  videoOpen.value = true
}
function closeVideo() {
  videoOpen.value = false
}

watch(videoOpen, (open) => {
  if (typeof document === 'undefined') return
  document.body.style.overflow = open ? 'hidden' : ''
  if (open) window.addEventListener('keydown', onKeydown)
  else window.removeEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => {
  if (typeof document === 'undefined') return
  document.body.style.overflow = ''
  window.removeEventListener('keydown', onKeydown)
})

// 询价表单：字段与提交逻辑对齐 U15 落地页（写入同一 /api/inquiry 接口）
const quoteForm = reactive({
  name: '',
  email: '',
  phone: '',
  company: '',
  region: '',
  configuration: '',
  message: '',
  website: '',
})
const submitting = ref(false)
const submitted = ref(false)
const quoteError = ref(false)
const successPanel = ref<any>(null)

/**
 * hero 的 Request a quote：滚动到表单，落点避开固定头部 + 子导航。
 * 字体替换会带来约 200px 的文本重排，因此字体就绪后再校正一次落点。
 */
function scrollToQuote() {
  if (typeof window === 'undefined') return

  const jump = () => {
    const el = document.getElementById('c5-quote')
    if (!el) return
    const navBottom = document.querySelector('.c5-nav')?.getBoundingClientRect().bottom ?? 130
    const top = el.getBoundingClientRect().top + window.scrollY - Math.round(navBottom)
    window.scrollTo({ top, behavior: 'smooth' })
  }

  jump()
  history.replaceState(null, '', '#c5-quote')

  const fonts = (document as Document & { fonts?: FontFaceSet }).fonts
  if (fonts && fonts.status !== 'loaded') fonts.ready.then(jump)
}

async function submitQuote() {
  if (submitting.value || submitted.value) return

  submitting.value = true
  quoteError.value = false

  try {
    const lines = [
      `Package: ${quoteForm.configuration || 'Not specified'}`,
      `Company: ${quoteForm.company || '-'}`,
      `Country / region: ${quoteForm.region}`,
      quoteForm.message || '',
      `Page: ${route.path}`,
    ].filter(Boolean)

    const result = await $fetch<{ ok: boolean; spam?: boolean }>('/api/inquiry', {
      method: 'POST',
      body: {
        name: quoteForm.name,
        email: quoteForm.email,
        phone: quoteForm.phone || null,
        company: quoteForm.company || null,
        country: quoteForm.region || null,
        type: 'contact',
        message: lines.join('\n'),
        ...attributionFields(route.path, PRODUCT_SLUG),
        website: quoteForm.website || '',
      },
    })

    if (!result.ok) {
      quoteError.value = true
      return
    }

    submitted.value = true
    if (!result.spam) trackEvent('contact_form_submission', { form_type: 'contact' })
    nextTick(() => successPanel.value?.focus())
  } catch (error: any) {
    quoteError.value = true
    // 不打印表单内容：其中包含线索的个人信息
    console.warn('[c500] inquiry submit failed', error?.message || 'unknown_error')
  } finally {
    submitting.value = false
  }
}

// 交互状态
const activeIndex = reactive<Record<number, number>>({})
const decisionOpen = ref(0)

const activeOf = (gi: number) => activeIndex[gi] ?? 0
function setActive(gi: number, i: number) {
  activeIndex[gi] = i
}
function step(gi: number, delta: number) {
  const total = galleries.value[gi]?.items?.length ?? 0
  if (!total) return
  activeIndex[gi] = (activeOf(gi) + delta + total) % total
}

function activeItem(block: any, gi: number) {
  return (block?.items ?? [])[activeOf(gi)]
}

const galleryLayout = (gi: number) => GALLERY_STYLE[gi] ?? { kind: 'slides' as const, images: [] }

function abilityImage(i: number, item: any): string {
  const mapped = ABILITY_IMAGES[i]
  if (mapped) return `${IMG_DIR}${mapped}`
  return item?.image?.url || ''
}

function mediaFor(gi: number, i: number, block: any, item: any): string {
  const mapped = galleryLayout(gi).images?.[i]
  if (mapped) return `${IMG_DIR}${mapped}`
  return item?.image?.url || block?.image?.url || ''
}
</script>

<style scoped>
.c5 {
  --c5-ink: #ffffff;
  --c5-body: #cccccc;
  --c5-muted: #b4b4b5;
  --c5-line: rgba(255, 255, 255, 0.14);
  --c5-surface: #111111;
  --c5-radius: 8px;
  position: relative;
  background: #000;
  color: var(--c5-ink);
  /* 74px fixed site header + 55px product sub-nav */
  padding-top: 129px;
  font-family: var(--pd-font), system-ui, -apple-system, 'Segoe UI', sans-serif;
  /* `clip` keeps the full-bleed media from creating a scroll container. */
  overflow-x: clip;
}
.c5 h1,
.c5 h2,
.c5 h3 {
  margin: 0;
  font-weight: 500;
  line-height: 1.2;
}
.c5 p {
  margin: 0;
}
.c5 img {
  display: block;
  max-width: 100%;
}
.c5 a {
  color: inherit;
  text-decoration: none;
}

.gradient-text {
  background: linear-gradient(105deg, #7f93e0 0%, #a9b8ef 38%, #dfe6fb 68%, #ffffff 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}

/* ---------- 产品锚点导航 ---------- */
.c5-nav {
  position: fixed;
  top: 75px;
  left: 0;
  right: 0;
  z-index: 40;
  background: rgba(45, 45, 45, 0.93);
  backdrop-filter: blur(12px);
}
.c5-nav__inner {
  width: 100%;
  max-width: 1248px;
  margin: 0 auto;
  padding: 0 24px;
  height: 55px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.c5-nav__name {
  font-size: 20px;
  font-weight: 600;
  color: #eeeeee;
}
.c5-nav__links {
  display: flex;
  gap: 28px;
  font-size: 14px;
}
.c5-nav__links a {
  color: rgba(255, 255, 255, 0.82);
  transition: color 0.2s ease;
}
.c5-nav__links a:hover {
  color: #fff;
}

/* ---------- Hero ---------- */
.c5-hero {
  position: relative;
  height: 680px;
  background: #090909;
  overflow: hidden;
}
.c5-hero__media img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: 74% center;
}
.c5-hero__shade {
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, rgba(0, 0, 0, 0.78) 0%, rgba(0, 0, 0, 0.42) 42%, rgba(0, 0, 0, 0) 76%);
}
.c5-hero__inner {
  position: relative;
  z-index: 1;
  width: 100%;
  max-width: 1248px;
  height: 100%;
  margin: 0 auto;
  padding: 0 24px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: flex-start;
}
.c5-hero__eyebrow {
  font-size: clamp(1.1rem, 2.2vw, 2rem);
  font-weight: 500;
  line-height: 1.4;
}
.c5-hero h1 {
  margin-top: 14px;
  font-size: clamp(2.2rem, 4.16vw, 3.75rem);
  font-weight: 600;
  line-height: 1.12;
  letter-spacing: -0.02em;
  max-width: 760px;
}
.c5-hero__summary {
  margin-top: 16px;
  font-size: clamp(0.9rem, 1.11vw, 1rem);
  color: rgba(255, 255, 255, 0.9);
  letter-spacing: 0.01em;
}
.c5-hero__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 14px;
  margin-top: 48px;
}
.c5-outline-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 52px;
  padding: 0 22px;
  border-radius: 28px;
  font-size: 16px;
  font-family: inherit;
  color: #fff;
  border: 1px solid transparent;
  background:
    linear-gradient(#050505, #050505) padding-box,
    linear-gradient(110deg, #5b72d9, #8d9fe0 45%, #cdd6f2) border-box;
  transition: transform 0.2s ease, filter 0.2s ease;
  cursor: pointer;
}
.c5-outline-btn:hover {
  transform: translateY(-2px);
  filter: brightness(1.12);
}
.c5-outline-btn--play svg {
  color: #cdd6f2;
}
.c5-outline-btn--solid {
  background: #fff;
  color: #080808;
  font-weight: 600;
  border: 0;
}
/* `.c5 a` outranks a single class, so restate the solid button colour here. */
.c5 a.c5-outline-btn--solid {
  color: #080808;
}

/* ---------- 概览 ---------- */
.c5-inner {
  width: 100%;
  max-width: 1248px;
  margin: 0 auto;
  padding: 0 24px;
}
.c5-wide {
  width: 100%;
  max-width: 1368px;
  margin: 0 auto;
  padding: 0 24px;
}
.c5-overview {
  padding: 70px 0 80px;
  scroll-margin-top: 130px;
}
.c5-overview__desc {
  font-size: 16px;
  line-height: 1.75;
  color: var(--c5-body);
  text-align: center;
  max-width: 1000px;
  margin: 0 auto;
}
.c5-overview__desc + .c5-overview__desc {
  margin-top: 22px;
}
.c5-overview__tech {
  width: 100%;
  margin: 60px 0 24px;
  border-radius: var(--c5-radius);
}
.c5-abilities {
  display: grid;
  grid-template-columns: repeat(24, minmax(0, 1fr));
  grid-auto-rows: 280px;
  gap: 20px;
}
.c5-ability {
  position: relative;
  border-radius: var(--c5-radius);
  overflow: hidden;
  background: #090909;
  isolation: isolate;
}
.c5-ability__media {
  position: absolute;
  inset: 0;
}
.c5-ability__media img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.c5-ability__copy {
  position: absolute;
  inset: 0 0 auto;
  padding: 34px 20px 52px;
  text-align: center;
  background: linear-gradient(rgba(0, 0, 0, 0.72), rgba(0, 0, 0, 0));
}
.c5-ability__copy h3 {
  font-size: 18px;
  font-weight: 400;
  line-height: 1.4;
}
.c5-ability__copy p {
  margin-top: 4px;
  font-size: 13px;
  color: rgba(255, 255, 255, 0.72);
}
.c5-ability--0 {
  grid-column: 1 / 14;
  grid-row: 1 / 3;
}
.c5-ability--1 {
  grid-column: 14 / 25;
  grid-row: 1 / 2;
}
.c5-ability--2 {
  grid-column: 14 / 25;
  grid-row: 2 / 3;
}
.c5-ability--3 {
  grid-column: 1 / 12;
  grid-row: 3 / 4;
}
.c5-ability--4 {
  grid-column: 12 / 25;
  grid-row: 3 / 5;
}
.c5-ability--5 {
  grid-column: 1 / 12;
  grid-row: 4 / 5;
}
.c5-ability--6 {
  grid-column: 1 / 13;
  grid-row: 5 / 6;
}
.c5-ability--7 {
  grid-column: 13 / 25;
  grid-row: 5 / 6;
}

/* ---------- 满屏影像带 ---------- */
.c5-band {
  position: relative;
  height: 660px;
  overflow: hidden;
  background: #050505;
}
.c5-band img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center 42%;
}
.c5-band__shade {
  position: absolute;
  inset: 0;
  background: linear-gradient(rgba(0, 0, 0, 0.8), rgba(0, 0, 0, 0.12) 34%, rgba(0, 0, 0, 0.03) 68%, rgba(0, 0, 0, 0.85));
}

/* ---------- 画廊 ---------- */
.c5-story {
  padding: 96px 0 130px;
}
.c5-heading {
  font-size: clamp(1.75rem, 3.2vw, 2.875rem);
  font-weight: 500;
  line-height: 1.25;
  letter-spacing: -0.01em;
}
.c5-heading--center {
  text-align: center;
}
.c5-metrics {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 20px;
  margin: 42px 0 42px;
  padding-bottom: 34px;
  border-bottom: 1px solid var(--c5-line);
}
.c5-metric__value {
  font-size: clamp(1.85rem, 3vw, 2.75rem);
  font-weight: 600;
  line-height: 1.1;
}
.c5-metric__unit {
  margin-left: 4px;
  font-size: 0.44em;
  font-weight: 400;
  color: rgba(255, 255, 255, 0.8);
}
.c5-metric__label {
  margin-top: 8px;
  font-size: 14px;
  color: var(--c5-muted);
}
.c5-window {
  position: relative;
  border-radius: var(--c5-radius);
  overflow: hidden;
  background: #111111;
  aspect-ratio: 1320 / 666;
}
.c5-slide,
.c5-panel {
  position: absolute;
  inset: 0;
  opacity: 0;
  visibility: hidden;
  transition: opacity 0.55s ease, visibility 0.55s ease;
}
.c5-slide.is-active,
.c5-panel.is-active {
  opacity: 1;
  visibility: visible;
}
.c5-slide > img,
.c5-panel > img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.c5-slide__shade,
.c5-panel__shade {
  position: absolute;
  inset: 0;
  background: linear-gradient(rgba(0, 0, 0, 0) 42%, rgba(0, 0, 0, 0.72));
}
.c5-slide__copy,
.c5-panel__copy {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 0 6% 40px;
}
.c5-slide__copy h3,
.c5-panel__copy h3 {
  font-size: clamp(1rem, 1.4vw, 1.25rem);
  font-weight: 500;
}
.c5-slide__copy p,
.c5-panel__copy p {
  margin-top: 6px;
  font-size: 14px;
  color: rgba(255, 255, 255, 0.82);
  line-height: 1.6;
}
.c5-controls {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 24px;
}
.c5-progress {
  display: flex;
  align-items: center;
  gap: 9px;
}
.c5-progress button {
  width: 24px;
  height: 3px;
  padding: 0;
  border: 0;
  border-radius: 2px;
  background: rgba(255, 255, 255, 0.28);
  cursor: pointer;
  transition: width 0.25s ease, background 0.25s ease;
}
.c5-progress button.is-active {
  width: 34px;
  background: #fff;
}
.c5-arrows {
  display: flex;
  gap: 10px;
}
.c5-arrows button {
  width: 42px;
  height: 42px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.4);
  background: transparent;
  color: #fff;
  cursor: pointer;
  transition: background 0.2s ease, border-color 0.2s ease;
}
.c5-arrows button:hover {
  background: rgba(255, 255, 255, 0.12);
  border-color: rgba(255, 255, 255, 0.7);
}
.c5-caption {
  margin-top: 10px;
}
.c5-caption h3 {
  font-size: 20px;
  font-weight: 500;
  margin-bottom: 8px;
}
.c5-caption p {
  font-size: 14px;
  line-height: 1.65;
  color: var(--c5-muted);
}
.c5-tabs {
  display: flex;
  gap: 2px;
  max-width: 1160px;
  margin: 38px auto 0;
  padding: 5px;
  border-radius: 999px;
  background: #252525;
}
.c5-tabs button {
  flex: 1 1 0;
  min-width: 0;
  padding: 18px 12px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: #d5d5d5;
  font-size: clamp(0.82rem, 1.39vw, 1.25rem);
  font-family: inherit;
  cursor: pointer;
  transition: background 0.25s ease, color 0.25s ease;
}
.c5-tabs button.is-active {
  background: #fff;
  color: #080808;
}

/* ---------- 配置卡片轨道 ---------- */
.c5-cards {
  overflow: hidden;
}
.c5-cards__track {
  display: flex;
  gap: 20px;
  transition: transform 0.5s cubic-bezier(0.22, 0.61, 0.36, 1);
  transform: translateX(calc(var(--i, 0) * (100% + 40px) / -3));
}
.c5-config-card {
  flex: 0 0 calc((100% - 40px) / 3);
  border-radius: var(--c5-radius);
  overflow: hidden;
  background: #1c1c1c;
}
.c5-config-card img {
  width: 100%;
  height: 232px;
  object-fit: cover;
}
.c5-config-card__body {
  padding: 26px 28px 30px;
}
.c5-config-card__body h3 {
  font-size: 24px;
  font-weight: 500;
}
.c5-config-card__body p {
  margin-top: 10px;
  font-size: 14px;
  line-height: 1.65;
  color: var(--c5-muted);
}

/* ---------- 决策 ---------- */
.c5-decision {
  padding: 20px 0 130px;
}
.c5-decision__inner {
  display: grid;
  grid-template-columns: minmax(0, 1.36fr) minmax(0, 1fr);
  gap: 60px;
  align-items: center;
}
.c5-decision__visual {
  position: relative;
  aspect-ratio: 726 / 541;
  border-radius: var(--c5-radius);
  overflow: hidden;
  background: #090909;
}
.c5-decision__visual img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.c5-decision-item {
  border-bottom: 1px solid rgba(255, 255, 255, 0.16);
}
.c5-decision-item button {
  width: 100%;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 20px;
  padding: 26px 0;
  border: 0;
  background: none;
  color: #fff;
  font-family: inherit;
  font-size: 17px;
  font-weight: 500;
  line-height: 1.45;
  text-align: left;
  cursor: pointer;
}
.c5-decision-item__icon {
  flex: 0 0 auto;
  font-size: 18px;
  color: rgba(255, 255, 255, 0.7);
}
.c5-decision-item__detail {
  padding: 0 40px 24px 0;
  font-size: 14px;
  line-height: 1.65;
  color: var(--c5-body);
}

/* ---------- 应用 ---------- */
.c5-apps {
  padding: 0 0 130px;
}
.c5-apps__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
  margin-top: 60px;
}
.c5-app {
  position: relative;
  border-radius: var(--c5-radius);
  overflow: hidden;
  background: #090909;
  aspect-ratio: 590 / 314;
}
.c5-app img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.c5-app h3 {
  position: absolute;
  inset: 0 0 auto;
  padding: 40px 40px 56px;
  font-size: 20px;
  font-weight: 400;
  background: linear-gradient(rgba(0, 0, 0, 0.62), rgba(0, 0, 0, 0));
}

/* ---------- 套装 ---------- */
.c5-packages {
  padding: 0 0 120px;
}
.c5-packages__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 22px;
  margin-top: 60px;
}
.c5-package img {
  width: 100%;
  aspect-ratio: 1200 / 1042;
  border-radius: var(--c5-radius);
  background: #141414;
}

/* ---------- 参数表 ---------- */
.c5-specs {
  background: #000;
  padding: 110px 0 100px;
  scroll-margin-top: 130px;
}
.c5-specs__title {
  font-size: clamp(1.6rem, 3.33vw, 3rem);
  font-weight: 400;
  text-align: center;
  margin-bottom: 104px;
}
.c5-specs__table {
  width: 100%;
  border-collapse: collapse;
  font-size: 16px;
}
.c5-specs__table tr:nth-child(odd) {
  background: rgba(255, 255, 255, 0.07);
}
.c5-specs__table th,
.c5-specs__table td {
  padding: 9px 20px;
  text-align: left;
  font-weight: 400;
  vertical-align: top;
}
.c5-specs__table th {
  width: 22%;
  font-weight: 600;
  white-space: nowrap;
}
.c5-specs__table td {
  color: #fff;
}

/* ---------- 说明 ---------- */
.c5-notes {
  background: #424242;
  padding: 55px 0 70px;
}
.c5-notes p {
  font-size: 14px;
  line-height: 1.8;
  color: var(--c5-muted);
  margin-bottom: 8px;
}
.c5-notes__item p {
  margin-bottom: 8px;
}

/* ---------- FAQ ---------- */
.c5-faq {
  padding: 96px 0 40px;
}
.c5-faq__item {
  border-bottom: 1px solid rgba(255, 255, 255, 0.14);
}
.c5-faq__item summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 24px 0;
  font-size: 17px;
  font-weight: 500;
  color: #fff;
  cursor: pointer;
  list-style: none;
}
.c5-faq__item summary::-webkit-details-marker {
  display: none;
}
.c5-faq__icon {
  flex: 0 0 auto;
  color: rgba(255, 255, 255, 0.7);
}
.c5-faq__item p {
  padding: 0 40px 24px 0;
  font-size: 14px;
  line-height: 1.7;
  color: var(--c5-body);
}

/* ---------- 询价（结构对齐 U15 .quote） ---------- */
.c5-quote {
  padding: 112px 0 96px;
  border-top: 1px solid rgba(255, 255, 255, 0.12);
  background:
    radial-gradient(60% 70% at 15% 20%, rgba(113, 131, 210, 0.1), transparent 70%),
    #0b0d10;
  scroll-margin-top: 130px;
}
.c5-quote__inner {
  display: grid;
  grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr);
  gap: 72px;
  align-items: start;
}
.c5-quote__eyebrow {
  font-size: 13px;
  font-weight: 500;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
.c5-quote__copy h2 {
  margin-top: 16px;
  font-size: clamp(1.75rem, 3.2vw, 2.875rem);
  font-weight: 500;
  line-height: 1.25;
}
.c5-quote__lead {
  max-width: 460px;
  margin-top: 18px;
  color: var(--c5-muted);
  font-size: 15px;
  line-height: 1.72;
}
.c5-quote__points {
  margin-top: 28px;
  list-style: none;
  display: grid;
  gap: 12px;
}
.c5-quote__points li {
  position: relative;
  padding-left: 22px;
  color: rgba(255, 255, 255, 0.82);
  font-size: 14px;
}
.c5-quote__points li::before {
  content: '';
  position: absolute;
  left: 0;
  top: 8px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #8fa0e8;
}
.c5-quote__form-wrap {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.c5-quote__form {
  display: grid;
  gap: 18px;
}
.c5-quote__row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px;
}
.c5-quote__form label {
  display: grid;
  gap: 8px;
  font-size: 12px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--c5-muted);
}
.c5-quote__form input,
.c5-quote__form textarea {
  width: 100%;
  padding: 13px 15px;
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.03);
  color: var(--c5-ink);
  font-family: inherit;
  font-size: 14px;
  letter-spacing: normal;
  text-transform: none;
  transition: border-color 0.2s ease, background 0.2s ease;
}
.c5-quote__form input::placeholder,
.c5-quote__form textarea::placeholder {
  color: rgba(255, 255, 255, 0.38);
}
.c5-quote__form input:focus,
.c5-quote__form textarea:focus {
  border-color: #8fa0e8;
  background: rgba(255, 255, 255, 0.05);
  outline: none;
}
.c5-quote__form textarea {
  resize: vertical;
  min-height: 110px;
}
.c5-quote__hp {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
  border: 0;
}
.c5-quote__privacy {
  font-size: 12px;
  line-height: 1.6;
  color: #8f8f90;
}
.c5-quote__submit {
  justify-self: start;
  height: 52px;
  padding: 0 34px;
  border: 0;
  border-radius: 999px;
  background: #8fa0e8;
  color: #0a0f2b;
  font-family: inherit;
  font-size: 15px;
  font-weight: 700;
  cursor: pointer;
  transition: transform 0.2s ease, opacity 0.2s ease;
}
.c5-quote__submit:hover:not(:disabled) {
  transform: translateY(-2px);
}
.c5-quote__submit:disabled {
  opacity: 0.6;
  cursor: progress;
}
.c5-quote__status {
  font-size: 13px;
  color: #ff9a7a;
}
.c5-quote__status--error a {
  margin-left: 4px;
  color: #fff;
  text-decoration: underline;
}
.c5-quote__success {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 14px;
  min-height: 240px;
  padding: 34px;
  border: 1px solid #2f4a35;
  border-radius: 10px;
  background: #1c1c1e;
}
.c5-quote__success p {
  color: #dff5e4;
  font-size: 16px;
  line-height: 1.7;
}
.c5-quote__success a {
  color: #8fe0a8;
  font-size: 14px;
}

/* ---------- 视频弹窗 ---------- */
.c5-video {
  position: fixed;
  inset: 0;
  z-index: 2000;
  display: grid;
  place-items: center;
  padding: 20px;
  background: rgba(0, 0, 0, 0.84);
  backdrop-filter: blur(8px);
}
.c5-video__box {
  position: relative;
  width: min(1080px, 100%);
}
.c5-video__frame {
  position: relative;
  aspect-ratio: 16 / 9;
  border-radius: 10px;
  overflow: hidden;
  background: #000;
  box-shadow: 0 30px 80px rgba(0, 0, 0, 0.6);
}
.c5-video__frame iframe {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  border: 0;
}
.c5-video__close {
  position: absolute;
  top: -46px;
  right: 0;
  z-index: 2;
  width: 36px;
  height: 36px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.4);
  background: transparent;
  color: #fff;
  cursor: pointer;
}
.c5-video__close:hover {
  background: rgba(255, 255, 255, 0.14);
}
.c5-video__link {
  display: inline-block;
  margin-top: 14px;
  font-size: 13px;
  color: rgba(255, 255, 255, 0.66);
}
.c5-video__link:hover {
  color: #fff;
}

/* ---------- WhatsApp（与 U15 落地页一致的胶囊入口） ---------- */
.whatsapp-fab {
  position: fixed;
  right: 18px;
  bottom: 18px;
  z-index: 1500;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 12px 16px;
  border-radius: 999px;
  background: #25d366;
  color: #062b12;
  font-size: 13px;
  font-weight: 600;
  text-decoration: none;
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.38);
  transition: transform 0.2s ease, opacity 0.2s ease;
}
.whatsapp-fab:hover {
  transform: translateY(-2px);
}
.whatsapp-fab svg {
  display: block;
  flex: none;
}

/* ---------- 响应式 ---------- */
@media (max-width: 1100px) {
  /* 24 列 + 20px 间距在窄屏会撑破容器，改为两列再降为单列 */
  .c5-abilities {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    grid-auto-rows: 240px;
  }
  .c5-ability--0,
  .c5-ability--1,
  .c5-ability--2,
  .c5-ability--3,
  .c5-ability--4,
  .c5-ability--5,
  .c5-ability--6,
  .c5-ability--7 {
    grid-column: auto;
    grid-row: auto;
  }
  .c5-decision__inner {
    grid-template-columns: 1fr;
    gap: 36px;
  }
}

@media (max-width: 960px) {
  .c5 {
    padding-top: 119px;
  }
  .c5-nav {
    top: 65px;
  }
  .c5-hero {
    height: 560px;
  }
  .c5-hero__shade {
    background: linear-gradient(180deg, rgba(0, 0, 0, 0.55) 0%, rgba(0, 0, 0, 0.75) 100%);
  }
  .c5-hero__inner {
    justify-content: flex-end;
    padding-bottom: 56px;
  }
  .c5-hero__actions {
    margin-top: 28px;
    gap: 10px;
  }
  .c5-outline-btn {
    height: 46px;
    font-size: 15px;
  }
  .c5-band {
    height: 420px;
  }
  .c5-story {
    padding: 64px 0 86px;
  }
  .c5-window {
    aspect-ratio: 4 / 3;
  }
  .c5-tabs {
    overflow-x: auto;
    border-radius: 18px;
    flex-wrap: nowrap;
  }
  .c5-tabs button {
    flex: 0 0 auto;
    padding: 14px 18px;
    font-size: 0.9rem;
    white-space: nowrap;
  }
  .c5-cards__track {
    transform: translateX(calc(var(--i, 0) * (100% + 20px) / -1.4));
  }
  .c5-config-card {
    flex: 0 0 calc((100% - 20px) / 1.4);
  }
  .c5-config-card img {
    height: 200px;
  }
  .c5-apps__grid,
  .c5-packages__grid {
    grid-template-columns: 1fr;
  }
  .c5-specs {
    padding: 72px 0 64px;
  }
  .c5-specs__title {
    margin-bottom: 48px;
  }
  .c5-specs__table {
    font-size: 14px;
  }
  .c5-specs__table th {
    width: 42%;
    white-space: normal;
  }
  .c5-quote {
    padding: 80px 0 64px;
  }
  .c5-quote__inner {
    grid-template-columns: 1fr;
    gap: 40px;
  }
  .c5-quote__row {
    grid-template-columns: 1fr;
  }
  .c5-quote__form input,
  .c5-quote__form textarea {
    font-size: 16px;
  }
}

@media (max-width: 640px) {
  .c5-abilities {
    grid-template-columns: minmax(0, 1fr);
    grid-auto-rows: 220px;
  }
  .c5-ability--0,
  .c5-ability--1,
  .c5-ability--2,
  .c5-ability--3,
  .c5-ability--4,
  .c5-ability--5,
  .c5-ability--6,
  .c5-ability--7 {
    grid-column: auto;
  }
  .c5-metrics {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 22px;
  }
  .c5-nav__links {
    gap: 18px;
    font-size: 13px;
  }
  .c5-hero {
    height: 500px;
  }
  .c5-arrows button {
    width: 38px;
    height: 38px;
  }
  .c5-config-card {
    flex: 0 0 82%;
  }
  .c5-video {
    padding: 16px;
  }
  .c5-video__close {
    top: 8px;
    right: 8px;
    background: rgba(0, 0, 0, 0.6);
  }
  .whatsapp-fab {
    right: 14px;
    bottom: 14px;
    padding: 13px;
  }
  .whatsapp-fab__label {
    display: none;
  }
}
</style>
