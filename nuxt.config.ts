import { bundledIcons } from './app/utils/icons'

const isProduction = process.env.NODE_ENV === 'production'

// Used only so the Supabase module can initialise when nothing is configured.
// `.invalid` is a reserved TLD, and the app never calls Supabase in that state.
const unconfiguredUrl = 'https://unconfigured.invalid'
const unconfiguredKey = 'unconfigured'

export default defineNuxtConfig({
  modules: ['@nuxt/ui', '@nuxtjs/supabase', '@pinia/nuxt', '@nuxt/eslint'],

  compatibilityDate: '2026-11-01',
  devtools: { enabled: true },
  css: ['~/assets/css/main.css'],

  components: [{ path: '~/components', pathPrefix: false }],

  runtimeConfig: {
    public: {
      siteUrl: 'http://localhost:3000',
    },
  },

  // The signed-in product is a client-rendered application: it depends on browser
  // state (demo data, charts, theme). Public and auth pages stay server-rendered.
  routeRules: {
    '/app/**': { ssr: false },
    '/onboarding': { ssr: false },
    '/confirm': { ssr: false },
    '/reset-password': { ssr: false },
  },

  app: {
    head: {
      htmlAttrs: { lang: 'en' },
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
        { rel: 'apple-touch-icon', href: '/brand/icon-180.png' },
      ],
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
      ],
    },
  },

  ui: {
    fonts: false,
    theme: { colors: ['primary', 'success', 'warning', 'error', 'info', 'neutral'] },
  },

  colorMode: { preference: 'system', fallback: 'light' },

  icon: {
    serverBundle: { collections: ['lucide'] },
    clientBundle: { scan: true, icons: bundledIcons },
  },

  supabase: {
    url: process.env.NUXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || unconfiguredUrl,
    key: process.env.NUXT_PUBLIC_SUPABASE_KEY || process.env.SUPABASE_KEY || unconfiguredKey,
    // Route protection lives in app/middleware so that demo mode can bypass it.
    redirect: false,
    types: '~~/shared/types/database.types.ts',
    cookieOptions: { maxAge: 60 * 60 * 24 * 30, sameSite: 'lax', secure: isProduction },
  },

  typescript: { strict: true },

  eslint: { config: { stylistic: false } },
})
