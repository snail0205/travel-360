/**
 * 分行內建資料（原本硬編碼在 app/pages/branches.vue 內）。
 *
 * 兩個用途：
 *   1. scripts/seed-content.ts 首次灌入 branches 表（draft / published 同一份）
 *   2. 前台 /branches 在 CMS 尚未初始化 / 未發佈時回退顯示
 *
 * 圖片沿用 /images 下的既有素材；後台可改為素材庫上傳的圖片。
 */

import type { BranchDoc } from '../../shared/cms/branches'

export const branches: BranchDoc[] = [
  { code: 'MK', name: '旺角分行', image: '/images/MK.png', imageAlt: '旺角分行門市', address: '旺角 招商永隆銀行中心 3樓313室', phone: '2332 6933', phoneDigits: '23326933', fax: '', area: '九龍', flagship: false, enabled: true, sort: 0, mapUrl: '' },
  { code: 'MK-Eurpoe', name: '旺角歐洲分行', image: '/images/MK-Eurpoe.png', imageAlt: '旺角歐洲分行門市', address: '旺角 招商永隆銀行中心 3樓313B室', phone: '2332 6933', phoneDigits: '23326933', fax: '', area: '九龍', flagship: false, enabled: true, sort: 1, mapUrl: '' },
  { code: 'CB', name: '銅鑼灣分行', image: '/images/CB.png', imageAlt: '銅鑼灣分行門市', address: '銅鑼灣 恒隆中心 7樓707室', phone: '2126 7266', phoneDigits: '21267266', fax: '', area: '港島', flagship: true, enabled: true, sort: 2, mapUrl: '' },
  { code: 'TW', name: '荃灣分行', image: '/images/TW.png', imageAlt: '荃灣分行門市', address: '荃灣 南豐中心 1樓A19號鋪', phone: '2151 5009', phoneDigits: '21515009', fax: '', area: '新界', flagship: false, enabled: true, sort: 3, mapUrl: '' },
  { code: 'SM', name: '石門分行', image: '/images/SM.jpg', imageAlt: '石門分行門市', address: '石門 京瑞廣場2期 138B3號鋪', phone: '2566 3288', phoneDigits: '25663288', fax: '', area: '新界', flagship: false, enabled: true, sort: 4, mapUrl: '' },
  { code: 'SS', name: '上水分行', image: '/images/SS.png', imageAlt: '上水分行門市', address: '上水 名都商場 2樓46B鋪', phone: '2123 9878', phoneDigits: '21239878', fax: '', area: '新界', flagship: false, enabled: true, sort: 5, mapUrl: '' },
  { code: 'TM', name: '屯門分行', image: '/images/TM.jpg', imageAlt: '屯門分行門市', address: '屯門 華都花園商場 1樓地下29號鋪', phone: '2151 5038', phoneDigits: '21515038', fax: '', area: '新界', flagship: false, enabled: true, sort: 6, mapUrl: '' },
  { code: 'TP', name: '大埔分行', image: '/images/TP.png', imageAlt: '大埔分行門市', address: '大埔 寶湖花園商場 L2 213B1舖', phone: '2121 0500', phoneDigits: '21210500', fax: '', area: '新界', flagship: false, enabled: true, sort: 7, mapUrl: '' },
  { code: 'KT', name: '觀塘分行', image: '/images/KT.png', imageAlt: '觀塘分行門市', address: '觀塘 鱈魚恤中心 13樓20號鋪', phone: '2116 0023', phoneDigits: '21160023', fax: '', area: '九龍', flagship: false, enabled: true, sort: 8, mapUrl: '' },
  { code: 'CW', name: '柴灣分行', image: '/images/CW.png', imageAlt: '柴灣分行門市', address: '柴灣 新翠花園商場 L4-29,36,37號鋪', phone: '2180 7101', phoneDigits: '21807101', fax: '', area: '港島', flagship: false, enabled: true, sort: 9, mapUrl: '' },
  { code: 'TS', name: '天水圍分行', image: '/images/TS.png', imageAlt: '天水圍分行門市', address: '天水圍 新北江原宿商場 1樓D25鋪', phone: '2122 9399', phoneDigits: '21229399', fax: '', area: '新界', flagship: false, enabled: true, sort: 10, mapUrl: '' },
  { code: 'YL', name: '元朗分行', image: '/images/YL.png', imageAlt: '元朗分行門市', address: '元朗 合益廣場 1樓C9鋪', phone: '2114 0025', phoneDigits: '21140025', fax: '', area: '新界', flagship: false, enabled: true, sort: 11, mapUrl: '' }
]
