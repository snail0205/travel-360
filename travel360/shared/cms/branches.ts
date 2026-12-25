/**
 * 分行（branches）文檔型別與電話處理工具：後台編輯器、前台倉儲、種子腳本共用。
 *
 * 電話規則（方案 §7.6）：
 *   - phone      顯示文案（可帶空格，如「2332 6933」）
 *   - phoneDigits 撥號數字（可留空，留空時由 phone 去除非數字字元推導）
 *   - tel: 連結由服務層統一生成，並校驗為 8 位香港號碼（接受 852 前綴，會自動去前綴）
 *
 * 前台在 CMS 尚未初始化 / 未發佈時回退到 app/data/branches.ts 的內建分行。
 */

export interface BranchDoc {
  code: string
  name: string
  image: string
  imageAlt: string
  address: string
  /** 電話顯示文案，如 '2332 6933' */
  phone: string
  /** 撥號數字；留空時由 phone 推導 */
  phoneDigits: string
  fax: string
  /** 地區分組（如 九龍 / 港島 / 新界），可留空 */
  area: string
  flagship: boolean
  enabled: boolean
  sort: number
  /** 地圖連結（P1，可留空） */
  mapUrl: string
}

export function createBranchDoc(code = ''): BranchDoc {
  return {
    code,
    name: '',
    image: '',
    imageAlt: '',
    address: '',
    phone: '',
    phoneDigits: '',
    fax: '',
    area: '',
    flagship: false,
    enabled: true,
    sort: 0,
    mapUrl: ''
  }
}

/** 去除非數字字元，並把 852 香港區號前綴去掉，返回本港號碼數字 */
export function normalizeBranchDigits(value: string): string {
  let digits = value.replace(/\D/g, '')
  if (digits.length === 11 && digits.startsWith('852')) digits = digits.slice(3)
  return digits
}

/** 取用於 tel: 的撥號數字：優先 phoneDigits，為空時由 phone 推導 */
export function branchPhoneDigits(doc: { phone?: unknown; phoneDigits?: unknown }): string {
  const digits = typeof doc.phoneDigits === 'string' ? doc.phoneDigits.trim() : ''
  const phone = typeof doc.phone === 'string' ? doc.phone : ''
  return normalizeBranchDigits(digits || phone)
}

/** 是否為 8 位香港號碼（首位 2–9） */
export function isValidHkPhone(digits: string): boolean {
  return /^[2-9]\d{7}$/.test(digits)
}

/** 生成 tel: 連結；號碼不合法時返回空字串（避免輸出壞連結） */
export function branchTelHref(doc: { phone?: unknown; phoneDigits?: unknown }): string {
  const digits = branchPhoneDigits(doc)
  return isValidHkPhone(digits) ? `tel:${digits}` : ''
}
