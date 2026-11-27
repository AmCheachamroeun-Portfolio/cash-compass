<script setup lang="ts">
import type { NuxtError } from '#app'

const props = defineProps<{ error: NuxtError }>()
const notFound = computed(() => props.error.status === 404)
useHead({ title: () => (notFound.value ? 'Page not found' : 'Something went wrong') })
</script>

<template>
  <UApp>
    <main class="grid min-h-dvh place-items-center px-6">
      <div class="max-w-sm text-center">
        <AppLogo class="mx-auto h-7" />
        <p class="figure mt-10 text-sm text-muted">{{ error.status }}</p>
        <h1 class="mt-2 text-2xl font-semibold tracking-tight text-highlighted">
          {{ notFound ? 'This page is off the map' : 'Something went wrong' }}
        </h1>
        <p class="mt-2 text-sm text-muted">
          {{
            notFound
              ? 'The address may be mistyped, or the page has moved.'
              : 'Try again in a moment.'
          }}
        </p>
        <UButton class="mt-6" @click="clearError({ redirect: '/' })">Back to start</UButton>
      </div>
    </main>
  </UApp>
</template>
