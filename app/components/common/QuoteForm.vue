<template>
  <section class="quote-form">
    <div v-if="submitted" ref="successPanel" class="quote-form__success" role="status" tabindex="-1">
      <p>{{ t('contact.success') }}</p>
      <a :href="mailtoHref">{{ CONTACT_EMAIL }}</a>
    </div>

    <form v-else ref="formEl" class="quote-form__form" :aria-busy="submitting" @submit.prevent="submit">
      <div class="quote-form__row">
        <label>
          {{ t('contact.name') }}
          <input v-model.trim="form.name" type="text" name="name" autocomplete="name" maxlength="120" required />
        </label>
        <label>
          {{ t('contact.email') }}
          <input v-model.trim="form.email" type="email" name="email" autocomplete="email" maxlength="254" required />
        </label>
      </div>

      <div class="quote-form__row">
        <label>
          {{ t('contact.phone') }}
          <input v-model.trim="form.phone" type="tel" name="phone" autocomplete="tel" maxlength="40" />
        </label>
        <label>
          {{ t('contact.company') }}
          <input v-model.trim="form.company" type="text" name="company" autocomplete="organization" maxlength="160" />
        </label>
      </div>

      <div class="quote-form__row">
        <label>
          {{ t('contact.region') }}
          <input v-model.trim="form.region" type="text" name="region" autocomplete="country-name" maxlength="120" required />
        </label>
        <label>
          {{ t('contact.configuration') }}
          <input v-model.trim="form.configuration" type="text" name="configuration" maxlength="160" :placeholder="t('contact.configurationPlaceholder')" />
        </label>
      </div>

      <label>
        {{ t('contact.message') }}
        <textarea
          v-model.trim="form.message"
          name="message"
          rows="4"
          maxlength="2000"
          :placeholder="t('contact.messagePlaceholder')"
        ></textarea>
      </label>

      <label class="quote-form__hp" aria-hidden="true">
        {{ t('contact.honeypot') }}
        <input v-model="form.website" type="text" name="website" tabindex="-1" autocomplete="off" />
      </label>

      <p class="quote-form__privacy">{{ t('contact.privacy') }}</p>

      <button type="submit" class="quote-form__submit" :disabled="submitting">
        {{ submitting ? t('contact.submitting') : t('contact.submit') }}
      </button>

      <p v-if="error" class="quote-form__status" role="alert">
        {{ t('contact.error') }}
        <a :href="mailtoHref">{{ t('contact.fallbackLink') }}</a>
      </p>
    </form>
  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import { trackEvent } from '../../composables/useTracking'
import { attributionFields } from '../../composables/useAttribution'

const props = defineProps<{ productSlug?: string | null }>()

const { t } = useI18n({ useScope: 'global' })
const route = useRoute()

const CONTACT_EMAIL = 'info@droneworld.tech'
const mailtoHref = `mailto:${CONTACT_EMAIL}`

const productSlug = computed<string | null>(() => {
  if (typeof props.productSlug === 'string' && props.productSlug) return props.productSlug
  const slug = route.params.slug
  return typeof slug === 'string' && slug ? slug : null
})

const form = reactive({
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
const error = ref(false)
const formEl = ref<any>(null)
const successPanel = ref<any>(null)

async function submit() {
  if (submitting.value || submitted.value) return

  submitting.value = true
  error.value = false

  try {
    const lines = [
      `Package: ${form.configuration || 'Not specified'}`,
      `Company: ${form.company || '-'}`,
      `Country / region: ${form.region}`,
      form.message || '',
      `Page: ${route.path}`,
    ].filter(Boolean)

    const result = await $fetch<{ ok: boolean; spam?: boolean }>('/api/inquiry', {
      method: 'POST',
      body: {
        name: form.name,
        email: form.email,
        phone: form.phone || null,
        company: form.company || null,
        country: form.region || null,
        type: 'contact',
        message: lines.join('\n'),
        ...attributionFields(route.path, productSlug.value),
        website: form.website || '',
      },
    })

    if (!result.ok) {
      error.value = true
      return
    }

    submitted.value = true
    if (!result.spam) trackEvent('contact_form_submission', { form_type: 'contact' })
    nextTick(() => successPanel.value?.focus())
  } catch (e: any) {
    error.value = true
    // 不打印表单内容：包含线索的个人信息
    console.warn('[quote-form] inquiry submit failed', e?.message || 'unknown_error')
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped>
.quote-form {
  display: block;
}
.quote-form__form {
  display: grid;
  gap: 18px;
}
.quote-form__row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px;
}
.quote-form__form label {
  display: grid;
  gap: 8px;
  font-size: 12px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--pd-ink-muted);
  font-weight: 700;
}
.quote-form__form input,
.quote-form__form textarea {
  width: 100%;
  padding: 13px 15px;
  border: 1px solid var(--pd-line);
  border-radius: 10px;
  background: var(--pd-surface);
  color: var(--pd-ink);
  font-family: inherit;
  font-size: 14px;
  letter-spacing: normal;
  text-transform: none;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}
.quote-form__form input::placeholder,
.quote-form__form textarea::placeholder {
  color: var(--pd-ink-muted);
  opacity: 0.7;
}
.quote-form__form input:focus,
.quote-form__form textarea:focus {
  border-color: var(--pd-primary);
  outline: none;
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--pd-primary) 20%, transparent);
}
.quote-form__form textarea {
  resize: vertical;
  min-height: 110px;
}
.quote-form__hp {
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
.quote-form__privacy {
  font-size: 12px;
  line-height: 1.6;
  color: var(--pd-ink-muted);
}
.quote-form__submit {
  justify-self: start;
  height: 52px;
  padding: 0 34px;
  border: 0;
  border-radius: 999px;
  background: var(--pd-primary);
  color: #fff;
  font-family: inherit;
  font-size: 15px;
  font-weight: 700;
  cursor: pointer;
  transition: transform 0.2s ease, opacity 0.2s ease;
}
.quote-form__submit:hover:not(:disabled) {
  transform: translateY(-2px);
}
.quote-form__submit:disabled {
  opacity: 0.6;
  cursor: progress;
}
.quote-form__status {
  font-size: 13px;
  color: #d14343;
}
.quote-form__status a {
  color: var(--pd-primary);
  text-decoration: underline;
}
.quote-form__success {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 14px;
  min-height: 240px;
  padding: 34px;
  border: 1px solid var(--pd-line);
  border-radius: 10px;
  background: var(--pd-surface);
}
.quote-form__success p {
  color: var(--pd-ink);
  font-size: 16px;
  line-height: 1.7;
}
.quote-form__success a {
  color: var(--pd-primary);
  font-weight: 650;
}
@media (max-width: 575px) {
  .quote-form__row {
    grid-template-columns: 1fr;
  }
}
</style>