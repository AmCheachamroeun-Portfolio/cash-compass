<script setup lang="ts">
definePageMeta({ layout: 'app', title: 'nav.transactions' })
const { t } = useLanguage()
useHead({ title: () => t('nav.transactions') })
</script>

<template>
  <TransactionBrowser />
</template>
