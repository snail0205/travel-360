/**
 * 全站數據埋點:
 * 1. 依 runtimeConfig 注入 GA4 / Meta Pixel（SSR 即輸出，無 ID 時不載入第三方腳本）
 * 2. SPA 路由切換補發 page_view / PageView
 * 3. 全域事件委派: WhatsApp 點擊（whatsapp_click + Meta Contact）、電話點擊（phone_click）
 *    以元素上的 data-track-placement 區分入口位置, tour 另帶 data-tour-code / data-tour-title / data-value
 *
 * 所有事件一律經 useTrack() 出口（業務說明書 §14）；帳號未接入時只輸出到控制台，介面不變。
 */
export default defineNuxtPlugin(() => {
  const config = useRuntimeConfig().public
  const ga4Id = String(config.ga4Id ?? '').trim()
  const pixelId = String(config.metaPixelId ?? '').trim()

  // 帳號未確認前不注入任何第三方腳本
  if (ga4Id) {
    useHead({
      script: [
        {
          key: 'ga4-loader',
          async: true,
          src: `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ga4Id)}`
        },
        {
          key: 'ga4-init',
          innerHTML:
            'window.dataLayer=window.dataLayer||[];function gtag(){window.dataLayer.push(arguments);}' +
            `gtag('js',new Date());gtag('config','${ga4Id}',{send_page_view:false});`
        }
      ]
    })
  }

  if (pixelId) {
    useHead({
      script: [
        {
          key: 'meta-pixel',
          innerHTML:
            `!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?` +
            `n.callMethod.apply(n,arguments):n.queue.push(arguments)};` +
            `if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=` +
            `[];t=b.createElement(e);t.async=!0;` +
            `t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,` +
            `document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${pixelId}');`
        }
      ]
    })
  }

  // 未接入帳號時仍掛載路由與點擊委派：事件輸出到控制台，便於逐入口驗證
  if (!import.meta.client) return

  const router = useRouter()
  const track = useTrack()
  let lastTrackedPath = ''

  function trackCurrentRoute(fullPath: string) {
    if (fullPath === lastTrackedPath) return
    lastTrackedPath = fullPath
    track.pageView()
  }

  // 首次載入: 等頁面 load 完成後補一次 page_view（SSR 的 gtag config 已關閉自動 page_view）
  if (document.readyState === 'complete') {
    trackCurrentRoute(router.currentRoute.value.fullPath)
  } else {
    window.addEventListener('load', () => {
      trackCurrentRoute(router.currentRoute.value.fullPath)
    }, { once: true })
  }

  router.afterEach((to) => {
    // 等 useHead 更新 document.title 後再上報
    window.setTimeout(() => trackCurrentRoute(to.fullPath), 0)
  })

  // 全域點擊委派: 覆蓋站內所有 WhatsApp / 電話 / CTA 入口（含之後新增的連結）
  document.addEventListener('click', (event) => {
    const target = event.target as Element | null
    const anchor = target?.closest?.('a[href]') as HTMLAnchorElement | null
    if (!anchor) return

    const href = anchor.getAttribute('href') ?? ''
    const dataset = anchor.dataset

    if (/api\.whatsapp\.com|wa\.me|whatsapp:/i.test(href)) {
      track.whatsappClick({
        placement: dataset.trackPlacement || 'unknown',
        tourCode: dataset.tourCode,
        tourTitle: dataset.tourTitle,
        value: dataset.value ? Number(dataset.value) : undefined,
        href
      })
      return
    }

    if (href.startsWith('tel:')) {
      track.phoneClick(href.replace(/^tel:/, ''), dataset.trackPlacement || 'unknown')
      return
    }

    // 一般 CTA：以 data-track-cta 標記（值為 CTA 識別）才上報
    const cta = target?.closest?.('[data-track-cta]') as HTMLElement | null
    if (cta) {
      track.ctaClick({
        placement: dataset.trackPlacement || 'cta',
        target: cta.dataset.trackCta || undefined,
        href
      })
    }
  }, true)
})
