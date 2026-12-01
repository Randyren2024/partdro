<template>
  <div class="home">
    <HeroBanner />
    <CompanyStats />
    <ProductSolutions />
    <LatestNews />
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import HeroBanner from '../components/home/HeroBanner.vue'
import CompanyStats from '../components/home/CompanyStats.vue'
import ProductSolutions from '../components/home/ProductSolutions.vue'
import LatestNews from '../components/home/LatestNews.vue'

// The homepage is client-rendered, so without this the prerendered HTML has an
// empty <title> and no description. useSeo writes real meta tags at build time.
const { t } = useI18n()
useSeo({
  title: () => t('meta.home.title'),
  description: () => t('meta.home.description'),
  path: '/',
})
</script>
