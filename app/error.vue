<script setup lang="ts">
import type { NuxtError } from '#app'

const props = defineProps<{ error: NuxtError }>()
const notFound = computed(() => props.error.status === 404)
const { t, language } = useLanguage()
// This page replaces app.vue, so it sets the document language itself.
useHead({ htmlAttrs: { lang: language } })
useHead({ title: () => t(notFound.value ? 'errorPage.notFound' : 'errorPage.failed') })
</script>

<template>
  <UApp>
    <main class="grid min-h-dvh place-items-center px-6">
      <div class="max-w-sm text-center">
        <AppLogo class="mx-auto h-7" />
        <p class="figure mt-10 text-sm text-muted">{{ error.status }}</p>
        <h1 class="mt-2 text-2xl font-semibold tracking-tight text-highlighted">
          {{ t(notFound ? 'errorPage.offMap' : 'errorPage.failed') }}
        </h1>
        <p class="mt-2 text-sm text-muted">
          {{ t(notFound ? 'errorPage.mistyped' : 'errorPage.tryLater') }}
        </p>
        <UButton class="mt-6" @click="clearError({ redirect: '/' })">{{
          t('errorPage.back')
        }}</UButton>
      </div>
    </main>
  </UApp>
</template>
