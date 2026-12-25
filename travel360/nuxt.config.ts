// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: false },
  // 說明：原本接入 @nuxt/fonts 載入 Noto Sans TC，但該 CJK 字型會被拆成 4 個字重 × 100+ 個
  // unicode-range 分片（共 443 條 @font-face），並內聯進 HTML，單這一塊就 ~1 MB，嚴重拖慢 FCP。
  // 改為使用系統字型棧（見 main.css --font-sans），移除網頁字型以換取首屏效能。
  modules: ['@nuxt/ui', '@nuxt/image'],
  ui: {
    fonts: false,
    content: true
  },
  // 圖片交付：輸出 webp、限制最大寬度，避免超大原圖拖慢 LCP
  image: {
    format: ['webp'],
    quality: 78,
    // 常見響應式斷點
    screens: {
      xs: 320,
      sm: 640,
      md: 768,
      lg: 1024,
      xl: 1280,
      xxl: 1536
    }
  },
  css: ['~/assets/styles/main.css'],
  components: [
    { path: '~/components', pathPrefix: false }
  ],
  // nuxt.config.ts 執行於 Node 環境，需引入 Node 型別，否則此檔使用 process.env 會被 TS 報「找不到名稱 process」。
  typescript: {
    nodeTsConfig: {
      compilerOptions: {
        types: ['node']
      }
    }
  },
  // 對外公開的設定值：請以環境變數注入真實 ID（未配置時對應腳本不載入）
  //   NUXT_PUBLIC_SITE_URL            正式網站根網址（robots / sitemap / llms 使用）
  //   NUXT_PUBLIC_GA4_ID              GA4 評估 ID（G-XXXXXXX）
  //   NUXT_PUBLIC_META_PIXEL_ID       Meta Pixel ID
  //   NUXT_PUBLIC_GSC_VERIFICATION    Google Search Console 驗證碼
  runtimeConfig: {
    public: {
      siteUrl: process.env.NUXT_PUBLIC_SITE_URL || 'https://www.t360.com.hk/tourist-pc/home',
      ga4Id: process.env.NUXT_PUBLIC_GA4_ID || '',
      metaPixelId: process.env.NUXT_PUBLIC_META_PIXEL_ID || '',
      gscVerification: process.env.NUXT_PUBLIC_GSC_VERIFICATION || ''
    }
  },
  // 預渲染首頁與 SEO / GEO 靜態端點：首頁為純靜態資料，預渲染後可直接以壓縮檔提供，
  // 大幅降低首屏 HTML 傳輸量（230KB → 20KB br），同時輸出這些 SEO 檔案。
  nitro: {
    // 建置時把 client 產物（JS / CSS 等靜態資源）預先壓縮成 gzip / br，
    // 由伺服器依 Accept-Encoding 直接回傳，避免未壓縮資源拖慢首屏傳輸。
    compressPublicAssets: { gzip: true, brotli: true },
    prerender: {
      crawlLinks: false,
      routes: [
        '/',
        '/destination',
        '/destination/guangzhou',
        '/destination/shenzhen',
        '/destination/heyuan',
        '/destination/jiangmen',
        '/destination/huizhou',
        '/destination/dongguan',
        '/destination/qingyuan',
        '/destination/guilin',
        '/destination/beijing',
        '/destination/changjiang',
        '/destination/chongqing',
        '/destination/xinjiang',
        '/destination/jiangnan',
        '/destination/jiuzhaigou',
        '/destination/vietnam',
        '/destination/japan',
        '/destination/korea',
        '/destination/nepal',
        '/destination/egypt',
        '/robots.txt',
        '/sitemap.xml',
        '/llms.txt',
        '/llms-full.txt',
        '/agents.md',
        '/release.json',
        '/SKILL.md',
        '/.well-known/api-catalog',
        '/.well-known/agent-skills/index.json'
      ]
    }
  },
  app: {
    head: {
      htmlAttrs: {
        lang: 'zh-Hant'
      },
      title: '旅遊360 | 灃順集團 - 專業旅行社',
      meta: [
        { name: 'description', content: '旅遊360 灃順集團提供各地旅行團、私人包團、商務考察、世界研學、高鐵團、廣東短線、景點門票及簽證服務。' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1.0, maximum-scale=5.0' }
      ]
    }
  }
})
