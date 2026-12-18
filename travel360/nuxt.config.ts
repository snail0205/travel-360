// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  modules: ['@nuxt/ui', '@nuxt/fonts'],
  ui: {
    fonts: false,
    content: true
  },
  fonts: {
    families: [
      { name: 'Noto Sans TC', provider: 'google', weights: [400, 500, 600, 700] }
    ]
  },
  css: ['~/assets/styles/main.css'],
  components: [
    { path: '~/components', pathPrefix: false }
  ],
  app: {
    head: {
      title: '旅遊360 | 灃順集團 - 專業旅行社',
      meta: [
        { name: 'description', content: '旅遊360 灃順集團提供各地旅行團、私人包團、商務考察、世界研學、機票+酒店自由行、各國郵輪、景點門票及簽證服務。' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1.0, maximum-scale=5.0' }
      ]
    }
  }
})
