/**
 * Banner 表單共用的選項定義（Banner 管理頁與右欄 BannerInspector 共用，避免兩份維護）。
 */

export interface BannerPositionOption {
  value: string
  label: string
  ratio: string
}

export const BANNER_POSITIONS: BannerPositionOption[] = [
  { value: 'home_pc', label: '首頁 PC 輪播', ratio: '建議比例約 3.7:1（如 2220×600）' },
  { value: 'home_mobile', label: '首頁手機輪播', ratio: '建議比例約 16:9（如 1080×608）' },
  { value: 'rail_promo', label: '高鐵頁推廣', ratio: '沿用現有鐵路推廣比例（約 3:1）' }
]

export const BANNER_LINK_TYPES = [
  { value: 'custom', label: '自訂路徑' },
  { value: 'tour', label: '旅行團' },
  { value: 'category', label: '分類' },
  { value: 'destination', label: '目的地' },
  { value: 'guide', label: '攻略' },
  { value: 'page', label: '頁面' },
  { value: 'external', label: '外部連結' }
]
