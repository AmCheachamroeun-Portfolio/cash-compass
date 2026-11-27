import withNuxt from './.nuxt/eslint.config.mjs'

export default withNuxt({
  rules: {
    // Prettier owns layout; self-closing void elements are its choice.
    'vue/html-self-closing': 'off',
  },
})
