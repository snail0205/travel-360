// https://nuxt.com/docs/api/configuration/nuxt-config
import { fileURLToPath } from 'node:url'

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
    quality: 70,
    // 常見響應式斷點
    screens: {
      xs: 320,
      sm: 640,
      md: 768,
      lg: 1024,
      xl: 1280,
      xxl: 1536
    },
    // IPX 預設只給 60 秒快取（max-age=60），每次回訪都要重新下載縮圖；
    // 縮圖 URL 自帶轉換參數（f_/q_/s_），同一 URL 內容固定，改為一年長快取。
    ipx: {
      fs: { maxAge: 31536000 }
    } as Record<string, unknown>,
    // 後台上傳的素材檔案存在 storage/media（由 /media/** 路由供應），不在 public/ 下。
    // ipx 的檔案來源預設只讀 public，會讓 NuxtImg 產生的 /_ipx/.../media/<key> 一律 404；
    // 這裡把該目錄也加入來源，並以 alias 把 /media/<key> 指回目錄根（storage/media/<key>）。
    dirs: [fileURLToPath(new URL('./storage/media', import.meta.url))],
    alias: { '/media': '/' }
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
  // 執行期 SSR：內容由 CMS 管理，首頁 / 目的地 / SEO / GEO 端點皆於運行期輸出，
  // 不再於建置期預渲染固定清單——發佈後即時生效，無需重新建置；
  // 資料層由 server/api/public/** 與 server/routes/** 以 defineCachedEventHandler（cache_tags 版本 key）快取。
  nitro: {
    // 建置時把 client 產物（JS / CSS 等靜態資源）預先壓縮成 gzip / br，
    // 由伺服器依 Accept-Encoding 直接回傳，避免未壓縮資源拖慢首屏傳輸。
    compressPublicAssets: { gzip: true, brotli: true },
    // 富文本清洗用 sanitize-html（CJS），其依賴 htmlparser2@12 為 ESM-only。
    // Vercel 的 Node 執行期不支援 CJS require() ESM，會拋 ERR_REQUIRE_ESM（本地 Node 支援故不報錯）。
    // 這裡把兩者 inline 進 server bundle，執行期不再 require()，即不受該限制影響。
    externals: {
      inline: ['sanitize-html', 'htmlparser2']
    }
  },
  routeRules: {
    // public/images 下的靜態圖（Logo、圖示、預設海報）無 hash，Nitro 預設不帶 Cache-Control；
    // 這批是長青素材，給 30 天快取避免每次回訪重抓。
    '/images/**': { headers: { 'cache-control': 'public, max-age=2592000' } }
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
