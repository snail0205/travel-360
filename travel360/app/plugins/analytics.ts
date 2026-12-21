/**
 * 全站數據埋點:
 * 1. 依 runtimeConfig 注入 GA4 / Meta Pixel（SSR 即輸出，無 ID 時不載入）
 * 2. SPA 路由切換補發 page_view / PageView
 * 3. 全域事件委派: WhatsApp 點擊（whatsapp_click + Meta Contact）、電話點擊（tel_click）
 *    以元素上的 data-track-placement 區分入口位置, tour 另帶 data-tour-code / data-tour-title / data-value
 */
export default defineNuxtPlugin(() => {
  const config = useRuntimeConfig().public
  const ga4Id = String(config.ga4Id ?? '').trim()
  const pixelId = String(config.metaPixelId ?? '').trim()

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

  if (!import.meta.client || (!ga4Id && !pixelId)) return

  const router = useRouter()
  let lastTrackedPath = ''

  function trackCurrentRoute(fullPath: string) {
    if (fullPath === lastTrackedPath) return
    lastTrackedPath = fullPath
    trackPageView(fullPath)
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

  // 全域點擊委派: 覆蓋站內所有 WhatsApp / 電話入口（含之後新增的連結）
  document.addEventListener('click', (event) => {
    const target = event.target as Element | null
    const anchor = target?.closest?.('a[href]') as HTMLAnchorElement | null
    if (!anchor) return

    const href = anchor.getAttribute('href') ?? ''
    const dataset = anchor.dataset

    if (/api\.whatsapp\.com|wa\.me|whatsapp:/i.test(href)) {
      trackWhatsAppClick({
        placement: dataset.trackPlacement || 'unknown',
        tourCode: dataset.tourCode,
        tourTitle: dataset.tourTitle,
        value: dataset.value ? Number(dataset.value) : undefined,
        href
      })
      return
    }

    if (href.startsWith('tel:')) {
      trackTelClick(href.replace(/^tel:/, ''), dataset.trackPlacement || 'unknown')
    }
  }, true)
})
