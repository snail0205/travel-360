/**
 * 舊版頁面文檔（about / legal / content / contact / campaign / faq-page）→ 區塊文檔轉換。
 *
 * 用途：
 * 1. 一次性資料遷移（scripts/_migrate-pages.ts）把庫裡既有的 draft / published 轉成 blocks；
 * 2. 前台讀取時作為兼容層（舊快照未遷移也能正常渲染）；
 * 3. app/data/pages.ts 的內建回退文案在模組初始化時轉換。
 *
 * 轉換策略：逐段保留原文，把結構化欄位攤平成 heading / paragraph / list / image / buttons 區塊。
 * 富文本欄位（原本已含 <p>/<ul> 的 html）整段放進 paragraph 區塊，不拆行以免丟內容。
 */

import { createBlockId, normalizeBlocks, type PageBlock } from './page-blocks'
import { normalizePageDoc, type BlocksPageDoc } from './pages'

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {}
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}

function str(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

/** 純文字轉 HTML（避免內文含 & < > 破壞標記） */
function esc(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

class BlockBuilder {
  readonly blocks: PageBlock[] = []

  heading(text: string, level: 2 | 3 = 2): this {
    if (!text.trim()) return this
    this.blocks.push({ id: createBlockId(), type: 'heading', level, text })
    return this
  }

  html(html: string): this {
    if (!html.trim()) return this
    this.blocks.push({ id: createBlockId(), type: 'paragraph', html })
    return this
  }

  text(text: string): this {
    return text.trim() ? this.html(`<p>${esc(text)}</p>`) : this
  }

  texts(texts: unknown): this {
    asArray(texts).forEach(item => this.text(str(item)))
    return this
  }

  list(items: string[]): this {
    const clean = items.map(item => item.trim()).filter(Boolean)
    if (clean.length) this.blocks.push({ id: createBlockId(), type: 'list', ordered: false, items: clean })
    return this
  }

  image(url: string, alt = '', caption = ''): this {
    if (!url.trim()) return this
    this.blocks.push({ id: createBlockId(), type: 'image', url, alt, caption })
    return this
  }

  buttons(items: { label: string; to: string; variant?: 'primary' | 'secondary' }[]): this {
    const clean = items
      .filter(item => item.label.trim() && item.to.trim())
      .map(item => ({ label: item.label, to: item.to, variant: item.variant ?? ('primary' as const) }))
    if (clean.length) this.blocks.push({ id: createBlockId(), type: 'buttons', items: clean })
    return this
  }
}

function action(value: unknown, variant: 'primary' | 'secondary'): { label: string; to: string; variant: 'primary' | 'secondary' } {
  const row = asRecord(value)
  return { label: str(row.label), to: str(row.to), variant }
}

function convertAbout(input: Record<string, unknown>): { blocks: PageBlock[]; subtitle: string } {
  const hero = asRecord(input.hero)
  const intro = asRecord(input.intro)
  const milestones = asRecord(input.milestones)
  const journey = asRecord(input.journey)
  const cta = asRecord(input.cta)
  const b = new BlockBuilder()

  // 首屏關鍵數字
  const facts = asArray(hero.facts)
    .map(item => asRecord(item))
    .map(item => [str(item.value), str(item.label)].filter(Boolean).join(' '))
    .filter(Boolean)
  b.list(facts)
  b.buttons([action(hero.primary, 'primary'), action(hero.secondary, 'secondary')])

  // 公司介紹
  b.heading(str(intro.heading))
  b.texts(intro.paragraphs)
  b.list(asArray(intro.points).map(p => str(p)))
  b.image(str(intro.image), str(intro.imageAlt), str(intro.caption))

  // 發展里程碑
  b.heading(str(milestones.heading))
  b.text(str(milestones.lead))
  asArray(milestones.items)
    .map(item => asRecord(item))
    .forEach(item => {
      const tag = str(item.tag)
      const title = str(item.title)
      const desc = str(item.desc)
      if (!tag && !title && !desc) return
      b.heading(title || tag, 3)
      const head = [tag, title].filter(Boolean).map(esc).join(' · ')
      const body = [head ? `<strong>${head}</strong>` : '', desc ? esc(desc) : ''].filter(Boolean).join('<br>')
      if (body) b.html(`<p>${body}</p>`)
    })

  // 回顧及展望
  b.heading(str(journey.title))
  b.html(str(journey.titleEn) ? `<p><em>${esc(str(journey.titleEn))}</em></p>` : '')
  b.texts(journey.paragraphs)
  b.text(str(journey.contactNote))
  const email = str(journey.email)
  b.html(email ? `<p><a href="mailto:${esc(email)}">${esc(email)}</a></p>` : '')

  // 行動呼籲
  b.heading(str(cta.heading))
  b.text(str(cta.text))
  b.buttons([
    action(cta.primary, 'primary'),
    {
      label: str(cta.hotlineTel) ? `${str(cta.hotlineLabel) || '報名熱線'} ${str(cta.hotlineTel)}` : '',
      to: str(cta.hotlineTel) ? `tel:${str(cta.hotlineTel)}` : '',
      variant: 'secondary'
    },
    { label: str(cta.whatsappLabel), to: str(cta.whatsappNumber) ? `https://wa.me/${str(cta.whatsappNumber)}` : '', variant: 'secondary' }
  ])

  return { blocks: b.blocks, subtitle: str(hero.lead) }
}

function convertLegal(input: Record<string, unknown>): { blocks: PageBlock[]; subtitle: string } {
  const b = new BlockBuilder()
  const updateDate = str(input.updateDate)
  b.html(updateDate ? `<p>最後更新：${esc(updateDate)}</p>` : '')
  asArray(input.sections)
    .map(item => asRecord(item))
    .forEach(section => {
      b.heading(str(section.heading))
      b.html(str(section.html))
    })
  return { blocks: b.blocks, subtitle: str(input.subtitle) }
}

function convertContent(input: Record<string, unknown>): { blocks: PageBlock[]; subtitle: string } {
  const b = new BlockBuilder()
  asArray(input.sections)
    .map(item => asRecord(item))
    .forEach(section => {
      b.heading(str(section.heading))
      b.html(str(section.html))
      b.image(str(section.image), str(section.imageAlt), str(section.imageCaption))
    })
  const cta = asRecord(input.cta)
  b.heading(str(cta.heading))
  b.text(str(cta.text))
  b.buttons([action(cta.primary, 'primary')])
  return { blocks: b.blocks, subtitle: str(input.subtitle) }
}

function convertContact(input: Record<string, unknown>): { blocks: PageBlock[]; subtitle: string } {
  const b = new BlockBuilder()
  const intro = asRecord(input.intro)
  b.heading(str(intro.heading))
  b.html(str(intro.html))

  const channels = asArray(input.channels)
    .map(item => asRecord(item))
    .map(item => {
      const label = str(item.label)
      const value = str(item.value)
      if (!label && !value) return ''
      return [label, value].filter(Boolean).join('：')
    })
    .filter(Boolean)
  b.list(channels)

  if (input.showBranches !== false) {
    b.heading(str(input.branchesHeading))
    b.text(str(input.branchesLead))
  }

  const enquiry = asRecord(input.enquiry)
  b.heading(str(enquiry.heading))
  b.text(str(enquiry.text))
  b.buttons([
    {
      label: str(enquiry.hotlineTel) ? `${str(enquiry.hotlineLabel) || '客戶服務熱線'} ${str(enquiry.hotlineTel)}` : '',
      to: str(enquiry.hotlineTel) ? `tel:${str(enquiry.hotlineTel)}` : '',
      variant: 'secondary'
    },
    {
      label: str(enquiry.whatsappLabel),
      to: str(enquiry.whatsappNumber) ? `https://wa.me/${str(enquiry.whatsappNumber)}` : '',
      variant: 'primary'
    }
  ])
  return { blocks: b.blocks, subtitle: str(input.subtitle) }
}

function convertCampaign(input: Record<string, unknown>): { blocks: PageBlock[]; subtitle: string } {
  const b = new BlockBuilder()
  const hero = asRecord(input.hero)
  b.html(str(hero.badge) ? `<p><strong>${esc(str(hero.badge))}</strong></p>` : '')
  b.buttons([action(hero.primary, 'primary'), action(hero.secondary, 'secondary')])

  const highlights = asRecord(input.highlights)
  b.heading(str(highlights.heading))
  b.text(str(highlights.lead))
  asArray(highlights.items)
    .map(item => asRecord(item))
    .forEach(item => {
      const title = str(item.title)
      const desc = str(item.desc)
      if (!title && !desc) return
      b.heading(title, 3)
      b.text(desc)
    })

  asArray(input.body)
    .map(item => asRecord(item))
    .forEach(section => {
      b.heading(str(section.heading))
      b.html(str(section.html))
      b.image(str(section.image), str(section.imageAlt))
    })

  const tours = asRecord(input.tours)
  b.heading(str(tours.heading))
  b.text(str(tours.lead))
  const codes = asArray(tours.codes).map(code => str(code)).filter(Boolean)
  b.list(codes)

  const cta = asRecord(input.cta)
  b.heading(str(cta.heading))
  b.text(str(cta.text))
  b.buttons([action(cta.primary, 'primary')])

  return { blocks: b.blocks, subtitle: str(hero.subtitle) || str(hero.title) }
}

function convertFaqPage(input: Record<string, unknown>): { blocks: PageBlock[]; subtitle: string } {
  const b = new BlockBuilder()
  asArray(input.groups)
    .map(item => asRecord(item))
    .forEach(group => {
      b.heading(str(group.title))
      asArray(group.items)
        .map(item => asRecord(item))
        .forEach(item => {
          const q = str(item.q)
          const a = str(item.a)
          if (!q && !a) return
          b.heading(q, 3)
          b.text(a)
        })
    })
  return { blocks: b.blocks, subtitle: str(input.subtitle) }
}

/**
 * 舊版文檔 → 區塊文檔。
 * 已是 blocks 模板者直接正規化；無法辨識模板時仍會保留標題 / SEO，區塊為空。
 */
export function legacyPageToBlocks(raw: unknown): BlocksPageDoc {
  const input = asRecord(raw)
  if (input.template === 'blocks' || Array.isArray(input.blocks)) {
    return normalizePageDoc(input)
  }

  const template = str(input.template)
  const seo = asRecord(input.seo)
  let converted: { blocks: PageBlock[]; subtitle: string }

  switch (template) {
    case 'about':
      converted = convertAbout(input)
      break
    case 'legal':
      converted = convertLegal(input)
      break
    case 'content':
      converted = convertContent(input)
      break
    case 'contact':
      converted = convertContact(input)
      break
    case 'campaign':
      converted = convertCampaign(input)
      break
    case 'faq-page':
      converted = convertFaqPage(input)
      break
    default:
      converted = { blocks: [], subtitle: str(input.subtitle) }
  }

  const heroImage = str(input.heroImage) || str(asRecord(input.hero).image)
  const heroImageAlt = str(input.heroImageAlt) || str(asRecord(input.hero).imageAlt)

  return {
    code: str(input.code),
    slug: str(input.slug),
    template: 'blocks',
    title: str(input.title) || str(asRecord(input.hero).title),
    subtitle: converted.subtitle,
    heroImage,
    heroImageAlt,
    seo: { title: str(seo.title), description: str(seo.description) },
    blocks: normalizeBlocks(converted.blocks)
  }
}
