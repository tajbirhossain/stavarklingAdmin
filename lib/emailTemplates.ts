// SHARED FILE: admin-panel/lib/emailTemplates.ts is the source of truth.
// stavarkling/lib/emailTemplates.ts is a copy. After editing, run in admin-panel:
//   npm run email-templates:sync
// Keep this file free of imports so it runs anywhere (server, browser, both apps).
//
// What the admin can edit is only the wording (the fields below). The design of
// each email (colours, layout, ornaments) stays here in code. Edited wording is
// stored in the email_templates table; anything not stored uses the defaults.

export type TemplateKey =
  | 'application-received'
  | 'access-approved'
  | 'access-otp'
  | 'stage3-promotion'
  | 'acquisition-confirmation'
  | 'acquisition-alert'

export type FieldKind = 'line' | 'text'

export type FieldDef = {
  id: string
  label: string
  kind: FieldKind
  help?: string
  required?: boolean
}

export type VariableDef = { name: string; description: string; sample: string }

export type TemplateDef = {
  key: TemplateKey
  name: string
  /** Who receives it. */
  recipient: string
  /** When it is sent. */
  sentWhen: string
  variables: VariableDef[]
  fields: FieldDef[]
  defaults: Record<string, string>
  /**
   * Plain-text wording for a field while it still has its default wording, so
   * untouched emails stay exactly as they were. Once edited, the edit is used.
   */
  textDefaults?: Record<string, string>
  /** The whole plain-text part, used only while no field has been edited. */
  plainTextDefault?: string
}

export type TemplateContent = Record<string, string>

export type RenderedEmail = { subject: string; html: string; text: string }

export const LINE_MAX = 300
export const TEXT_MAX = 4000

const CONTACT_VAR: VariableDef = {
  name: 'contactEmail',
  description: 'Your contact address',
  sample: 'private@stavarkling.com',
}
const FIRST_NAME_VAR: VariableDef = {
  name: 'firstName',
  description: 'Their first name',
  sample: 'Alex',
}
const FULL_NAME_VAR: VariableDef = {
  name: 'fullName',
  description: 'Their full name',
  sample: 'Alex Morgan',
}

const SUBJECT: FieldDef = { id: 'subject', label: 'Subject line', kind: 'line', required: true }
const PREHEADER: FieldDef = {
  id: 'preheader',
  label: 'Inbox preview text',
  kind: 'line',
  help: 'The grey line shown after the subject in most inboxes. Not visible in the email itself.',
}
const KICKER: FieldDef = { id: 'kicker', label: 'Small heading above the title', kind: 'line' }
const HEADING: FieldDef = { id: 'heading', label: 'Title', kind: 'line', required: true }
const GREETING: FieldDef = { id: 'greeting', label: 'Greeting', kind: 'line' }

export const EMAIL_TEMPLATES: TemplateDef[] = [
  {
    key: 'application-received',
    name: 'Application received',
    recipient: 'Applicant',
    sentWhen: 'Right after someone submits an access application.',
    variables: [FIRST_NAME_VAR, FULL_NAME_VAR, CONTACT_VAR],
    fields: [
      SUBJECT,
      KICKER,
      HEADING,
      GREETING,
      { id: 'intro', label: 'Opening', kind: 'text', required: true },
      { id: 'stepsTitle', label: 'Steps heading', kind: 'line' },
      {
        id: 'steps',
        label: 'Steps',
        kind: 'text',
        help: 'One step per line, starting with "1. ", "2. " and so on.',
      },
      { id: 'closing', label: 'Closing', kind: 'text' },
      { id: 'footnote', label: 'Small print', kind: 'text' },
    ],
    defaults: {
      subject: 'Your Stavarkling request has been received',
      kicker: 'Private Access',
      heading: 'Request received',
      greeting: 'Dear {{firstName}},',
      intro:
        'Thank you. Your request for private access to *Stavarkle #1 — Universe. Decided.* has been received and is now awaiting approval.',
      stepsTitle: 'What happens next',
      steps: [
        '1. Every request is reviewed personally.',
        '2. Once your request is approved, you will receive an email from me.',
        '3. You can then enter Access with this email address and a one-time code sent to it.',
      ].join('\n'),
      closing:
        'There is nothing further you need to do. The outcome of the experiment remains open.',
      footnote:
        'If you did not make this request, you can safely ignore this message. Questions: {{contactEmail}}.',
    },
  },
  {
    key: 'access-approved',
    name: 'Access approved',
    recipient: 'Applicant',
    sentWhen: 'When you approve their access request (status set to Approved). The button opens Access.',
    variables: [FIRST_NAME_VAR, FULL_NAME_VAR, CONTACT_VAR],
    fields: [
      SUBJECT,
      PREHEADER,
      KICKER,
      HEADING,
      GREETING,
      { id: 'intro', label: 'Message', kind: 'text', required: true },
      { id: 'boxLabel', label: 'Highlight box: small label', kind: 'line' },
      { id: 'boxTitle', label: 'Highlight box: title', kind: 'line' },
      { id: 'boxText', label: 'Highlight box: text', kind: 'text' },
      { id: 'note', label: 'How to enter (below the box)', kind: 'text' },
      {
        id: 'buttonLabel',
        label: 'Button text',
        kind: 'line',
        required: true,
        help: 'The button always opens Access on the website.',
      },
    ],
    defaults: {
      subject: 'Your access to Stavarkling has been approved',
      preheader: 'Your request has been approved. Stage 1, The Beginning, is now open to you.',
      kicker: 'Private Access',
      heading: 'Your request has been approved',
      greeting: 'Dear {{firstName}},',
      intro:
        'Thank you for your patience. Your request for private access to *Universe. Decided.* has been approved, and the first stage is now open to you.',
      boxLabel: 'Stage 01 of 03',
      boxTitle: 'The Beginning',
      boxText: 'An artwork. An experiment.\nAn outcome yet to be decided.',
      note:
        'To enter, open Access and use this email address. A one-time code will be sent to you to confirm it is you.',
      buttonLabel: 'Enter Access →',
    },
  },
  {
    key: 'access-otp',
    name: 'Sign-in code',
    recipient: 'Applicant',
    sentWhen: 'When someone asks for a one-time code to enter Access. The code itself is always shown below the text.',
    variables: [
      { name: 'code', description: 'The 6-digit code', sample: '482913' },
      CONTACT_VAR,
    ],
    fields: [
      SUBJECT,
      KICKER,
      HEADING,
      { id: 'intro', label: 'Text above the code', kind: 'text', required: true },
      { id: 'footnote', label: 'Small print below the code', kind: 'text' },
    ],
    defaults: {
      subject: 'Your Stavarkling access code',
      kicker: 'Private Access',
      heading: 'Your entry code',
      intro: 'Use this code to continue into the Access section. It expires in 10 minutes.',
      footnote: 'If you did not request this, you may ignore this message.',
    },
    plainTextDefault: 'Your Stavarkling access code is {{code}}. It expires in 10 minutes.',
  },
  {
    key: 'stage3-promotion',
    name: 'Promoted to Stage 3',
    recipient: 'Applicant',
    sentWhen: 'When you move someone to Stage 3 (The Decision), or approve their request for it.',
    variables: [FIRST_NAME_VAR, FULL_NAME_VAR, CONTACT_VAR],
    fields: [
      SUBJECT,
      PREHEADER,
      KICKER,
      HEADING,
      GREETING,
      { id: 'intro', label: 'Message', kind: 'text', required: true },
      { id: 'boxLabel', label: 'Highlight box: small label', kind: 'line' },
      { id: 'boxTitle', label: 'Highlight box: title', kind: 'line' },
      { id: 'boxText', label: 'Highlight box: text', kind: 'text' },
      {
        id: 'buttonLabel',
        label: 'Button text',
        kind: 'line',
        required: true,
        help: 'The button always opens Stage 3 on the website.',
      },
    ],
    defaults: {
      subject: 'You have been promoted to Stage 3: The Decision',
      preheader: 'You now have access to Stage 3, The Decision.',
      kicker: 'Private Access',
      heading: 'You have been promoted to Stage 3',
      greeting: 'Dear {{firstName}},',
      intro:
        'Your access has been extended to the final stage. The Decision is now open to you.',
      boxLabel: 'Stage 03 of 03',
      boxTitle: 'The Decision',
      boxText: 'Your acquisition becomes the answer.\nThe artwork becomes yours.',
      buttonLabel: 'Enter the decision →',
    },
    textDefaults: {
      boxText: 'Your acquisition becomes the answer. The artwork becomes yours.',
    },
  },
  {
    key: 'acquisition-confirmation',
    name: 'Acquisition enquiry received',
    recipient: 'Collector',
    sentWhen: 'Right after a collector sends a private acquisition enquiry.',
    variables: [FIRST_NAME_VAR, FULL_NAME_VAR, CONTACT_VAR],
    fields: [
      SUBJECT,
      PREHEADER,
      KICKER,
      HEADING,
      GREETING,
      { id: 'intro', label: 'Message', kind: 'text', required: true },
      { id: 'boxLabel', label: 'Highlight box: small label', kind: 'line' },
      { id: 'boxText', label: 'Highlight box: text', kind: 'text' },
      { id: 'note', label: 'Note below the box', kind: 'text' },
    ],
    defaults: {
      subject: 'Your private enquiry about Universe. Decided.',
      preheader: 'Thank you for your interest in acquiring Universe. Decided. (Stavarkle #1).',
      kicker: 'Private Acquisition',
      heading: 'Your enquiry has been received',
      greeting: 'Dear {{firstName}},',
      intro:
        'Thank you for your interest in acquiring *Universe. Decided.* (Stavarkle #1) for €1,000,000.',
      boxLabel: 'What happens next',
      boxText:
        'The artist will reply to you personally by email. If you decide to proceed, you and the artist will agree on the terms of the purchase and arrange payment, documentation and delivery privately. No payment is taken through the website.',
      note: 'Your enquiry does not confirm a purchase, reserve the artwork or transfer ownership.',
    },
  },
  {
    key: 'acquisition-alert',
    name: 'New acquisition enquiry (to you)',
    recipient: 'You (private@stavarkling.com)',
    sentWhen:
      'When a collector sends an acquisition enquiry. Their name, email, country and message are always added below the text.',
    variables: [
      FULL_NAME_VAR,
      { name: 'email', description: 'Their email address', sample: 'alex@example.com' },
      { name: 'country', description: 'Their country', sample: 'Sweden' },
    ],
    fields: [
      SUBJECT,
      { id: 'intro', label: 'Message', kind: 'text', required: true },
    ],
    defaults: {
      subject: 'Private acquisition enquiry - {{fullName}}',
      intro:
        'A collector has sent a private acquisition enquiry about Stavarkle #1 for €1,000,000. Your target is to reply within 24 hours. It is also in the admin panel.',
    },
    textDefaults: {
      intro:
        'A collector has sent a private acquisition enquiry about Stavarkle #1 for EUR 1,000,000. Your target is to reply within 24 hours. It is also in the admin panel.',
    },
  },
]

const BY_KEY = new Map(EMAIL_TEMPLATES.map((t) => [t.key, t]))

export function isTemplateKey(value: unknown): value is TemplateKey {
  return typeof value === 'string' && BY_KEY.has(value as TemplateKey)
}

export function getTemplateDef(key: TemplateKey): TemplateDef {
  const def = BY_KEY.get(key)
  if (!def) throw new Error(`Unknown email template: ${key}`)
  return def
}

/** Defaults overlaid with whatever valid wording was stored. Unknown keys are dropped. */
export function mergeContent(key: TemplateKey, stored: unknown): TemplateContent {
  const def = getTemplateDef(key)
  const out: TemplateContent = { ...def.defaults }
  if (stored && typeof stored === 'object') {
    for (const f of def.fields) {
      const v = (stored as Record<string, unknown>)[f.id]
      if (typeof v === 'string') out[f.id] = v
    }
  }
  for (const f of def.fields) out[f.id] ??= ''
  return out
}

/** Keeps only this template's fields, as trimmed strings. */
export function cleanContent(key: TemplateKey, input: unknown): TemplateContent {
  const def = getTemplateDef(key)
  const out: TemplateContent = {}
  const src = input && typeof input === 'object' ? (input as Record<string, unknown>) : {}
  for (const f of def.fields) {
    const v = src[f.id]
    out[f.id] = typeof v === 'string' ? v.replace(/\r\n/g, '\n').trim() : ''
  }
  return out
}

const VAR_RE = /\{\{\s*([A-Za-z]+)\s*\}\}/g

/** Field id -> problem. Empty object means it is fine to save. */
export function validateContent(
  key: TemplateKey,
  content: TemplateContent
): Record<string, string> {
  const def = getTemplateDef(key)
  const known = new Set(def.variables.map((v) => v.name))
  const errors: Record<string, string> = {}
  for (const f of def.fields) {
    const value = content[f.id] ?? ''
    const max = f.kind === 'line' ? LINE_MAX : TEXT_MAX
    if (f.required && !value.trim()) {
      errors[f.id] = 'This cannot be empty.'
      continue
    }
    if (value.length > max) {
      errors[f.id] = `Too long (${value.length} of ${max} characters).`
      continue
    }
    if (f.kind === 'line' && value.includes('\n')) {
      errors[f.id] = 'Keep this on one line.'
      continue
    }
    for (const m of value.matchAll(VAR_RE)) {
      if (!known.has(m[1])) {
        errors[f.id] = `{{${m[1]}}} is not available here. Use: ${def.variables
          .map((v) => `{{${v.name}}}`)
          .join(', ')}.`
        break
      }
    }
  }
  return errors
}

export function sampleVariables(key: TemplateKey): Record<string, string> {
  return Object.fromEntries(getTemplateDef(key).variables.map((v) => [v.name, v.sample]))
}

// ——— Rendering ———

function esc(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

type Vars = Record<string, string>

function fillPlain(src: string, vars: Vars) {
  return src.replace(VAR_RE, (_, name: string) => vars[name] ?? '')
}

/** One line for HTML: escaped, placeholders filled, *italic* / **bold** applied. */
function inline(src: string, vars: Vars) {
  return esc(src)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(VAR_RE, (_, name: string) => esc(vars[name] ?? ''))
}

/** Text for the plain-text part: placeholders filled, markup removed. */
function plain(src: string, vars: Vars) {
  return fillPlain(src.replace(/\*\*(.+?)\*\*/g, '$1').replace(/\*(.+?)\*/g, '$1'), vars)
}

const UL_RE = /^\s*[-•]\s+/
const OL_RE = /^\s*\d+[.)]\s+/

type RichStyles = { p: string; list: string; li: string }

/**
 * Blank line = new paragraph, single line break = <br />, "- " / "1. " lines = list.
 * bare: the caller's element already is the paragraph (a <td> or <div>), so a
 * single plain paragraph is returned unwrapped; with more blocks each gets its
 * own element and the last one's bottom margin is removed.
 */
function rich(src: string, vars: Vars, s: RichStyles, opts: { bare?: boolean } = {}) {
  const blocks = src.replace(/\r\n/g, '\n').trim().split(/\n\s*\n/).filter(Boolean)
  const parsed = blocks.map((block) => {
    const lines = block.split('\n').filter((l) => l.trim())
    const ordered = lines.every((l) => OL_RE.test(l))
    const list = ordered || lines.every((l) => UL_RE.test(l))
    return { lines, list, ordered }
  })
  if (opts.bare && parsed.length === 1 && !parsed[0].list) {
    return parsed[0].lines.map((l) => inline(l, vars)).join('<br />')
  }
  return parsed
    .map(({ lines, list, ordered }, i) => {
      const margin = opts.bare && i === parsed.length - 1 ? ' margin-bottom:0;' : ''
      if (list) {
        const tag = ordered ? 'ol' : 'ul'
        const items = lines
          .map((l) => `<li style="${s.li}">${inline(l.replace(ordered ? OL_RE : UL_RE, ''), vars)}</li>`)
          .join('')
        return `<${tag} style="${s.list}${margin}">${items}</${tag}>`
      }
      return `<p style="${s.p}${margin}">${lines.map((l) => inline(l, vars)).join('<br />')}</p>`
    })
    .join('\n')
}

const has = (v: string | undefined) => Boolean(v && v.trim())

const SERIF = "Georgia,'Times New Roman',serif"

// "Card" design: Stage 3 promotion and acquisition confirmation.
function renderCard(
  c: TemplateContent,
  vars: Vars,
  opts: {
    contactEmail: string
    box: { centered: boolean; italic: boolean }
    button?: { href: string }
  }
): string {
  const f = SERIF
  const contact = esc(opts.contactEmail)
  const bodyText = `font-family:${f}; font-size:17px; line-height:1.75; color:#2a1f23;`
  const boxText = opts.box.italic
    ? `font-family:${f}; font-size:16px; line-height:1.75; font-style:italic; color:#6b5f63;`
    : `font-family:${f}; font-size:16px; line-height:1.75; color:#3a2f33;`
  const listStyle = 'padding-left:22px; margin:0 0 14px;'
  const subject = esc(fillPlain(c.subject, vars))

  const rows: string[] = []
  if (has(c.kicker)) {
    rows.push(`<tr><td align="center" style="padding:20px 40px 0; font-family:${f}; font-size:11px; letter-spacing:0.34em; color:#9a2349; text-transform:uppercase;">${inline(c.kicker, vars)}</td></tr>`)
  }
  rows.push(`<tr><td align="center" style="padding:14px 40px 0; font-family:${f}; font-size:31px; line-height:1.25; font-weight:normal; color:#2a1f23;">${inline(c.heading, vars)}</td></tr>`)
  rows.push(`<tr><td align="center" aria-hidden="true" style="padding:22px 40px 0; font-family:${f}; font-size:13px; line-height:1; letter-spacing:0.6em; color:#d3a3b4;">&middot; &#10022; &middot;</td></tr>`)
  if (has(c.greeting)) {
    rows.push(`<tr><td style="padding:30px 40px 0; ${bodyText}">${inline(c.greeting, vars)}</td></tr>`)
  }
  rows.push(`<tr><td style="padding:14px 40px 0; ${bodyText}">${rich(c.intro, vars, { p: 'margin:0 0 14px;', list: listStyle, li: 'margin-bottom:6px;' }, { bare: true })}</td></tr>`)

  if (has(c.boxLabel) || has(c.boxTitle) || has(c.boxText)) {
    const align = opts.box.centered ? ' align="center"' : ''
    const parts: string[] = []
    if (has(c.boxLabel)) {
      parts.push(`<div style="font-family:${f}; font-size:11px; letter-spacing:0.3em; color:#9a2349; text-transform:uppercase; padding:0 0 ${has(c.boxTitle) ? 8 : 12}px;"><span aria-hidden="true" style="color:#c8708e;">&#10022;&nbsp;</span>${inline(c.boxLabel, vars)}</div>`)
    }
    if (has(c.boxTitle)) {
      parts.push(`<div style="font-family:${f}; font-size:24px; letter-spacing:0.14em; color:#2a1f23; text-transform:uppercase; padding:0 0 12px;">${inline(c.boxTitle, vars)}</div>`)
    }
    if (has(c.boxText)) {
      parts.push(`<div style="${boxText}">${rich(c.boxText, vars, { p: 'margin:0 0 12px;', list: listStyle, li: 'margin-bottom:6px;' }, { bare: true })}</div>`)
    }
    rows.push(`<tr><td style="padding:28px 40px 0;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#fbf1f4" style="background:#fbf1f4; border:1px solid #f0d6df; border-radius:14px;"><tr><td${align} style="padding:24px 26px;">${parts.join('')}</td></tr></table></td></tr>`)
  }

  if (has(c.note)) {
    rows.push(`<tr><td style="padding:26px 40px 0; font-family:${f}; font-size:16px; line-height:1.75; font-style:italic; color:#6b5f63;">${rich(c.note, vars, { p: 'margin:0 0 12px;', list: listStyle, li: 'margin-bottom:6px;' }, { bare: true })}</td></tr>`)
  }

  if (opts.button && has(c.buttonLabel)) {
    rows.push(`<tr><td align="center" style="padding:32px 40px 0;"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" bgcolor="#9a2349" style="background:#9a2349; border-radius:999px;"><a href="${esc(opts.button.href)}" style="display:inline-block; padding:16px 34px; font-family:${f}; font-size:14px; letter-spacing:0.2em; color:#ffffff; text-decoration:none; text-transform:uppercase;"> ${inline(c.buttonLabel, vars)} </a></td></tr></table></td></tr>`)
  }

  rows.push(`<tr><td align="center" aria-hidden="true" style="padding:34px 40px 0; font-family:${f}; font-size:13px; line-height:1; letter-spacing:0.6em; color:#d3a3b4;">&middot; &#10022; &middot;</td></tr>`)
  rows.push(`<tr><td align="center" style="padding:20px 40px 42px; font-family:${f}; font-size:15px; letter-spacing:0.06em;"><a href="mailto:${contact}" style="color:#9a2349; text-decoration:none;">${contact}</a></td></tr>`)

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="color-scheme" content="light only" />
    <meta name="supported-color-schemes" content="light only" />
    <title>${subject}</title>
  </head>
  <body style="margin:0; padding:0; background:#f6eef0;" bgcolor="#f6eef0">
    ${has(c.preheader) ? `<div style="display:none; max-height:0; overflow:hidden; opacity:0; color:#f6eef0;">${inline(c.preheader, vars)}</div>` : ''}
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f6eef0" style="background:#f6eef0;">
      <tr>
        <td align="center" style="padding:36px 14px 44px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:580px;">
            <tr><td align="center" aria-hidden="true" style="padding:0 0 8px; font-family:${f}; font-size:12px; line-height:1; letter-spacing:0.9em; color:#d8b9c4;">&middot; &#10023; &middot; &#8902; &middot; &#10022; &middot;</td></tr>
            <tr><td align="center" style="padding:14px 0 24px; font-family:${f}; font-size:13px; letter-spacing:0.55em; color:#9a2349; text-transform:uppercase;">Stavarkling</td></tr>
            <tr>
              <td bgcolor="#fffdfd" style="background:#fffdfd; border:1px solid #ecd5dc; border-radius:18px;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                  <tr><td align="center" aria-hidden="true" style="padding:40px 40px 0; font-family:${f}; font-size:15px; line-height:1; letter-spacing:0.7em; color:#c8708e;">&#10022; &#10023; &#10022;</td></tr>
                  ${rows.join('\n                  ')}
                </table>
              </td>
            </tr>
            <tr><td align="center" aria-hidden="true" style="padding:26px 0 0; font-family:${f}; font-size:12px; line-height:1; letter-spacing:0.9em; color:#d8b9c4;">&#8902; &middot; &#10023; &middot; &middot; &#10022; &middot; &#8902;</td></tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`
}

// "Simple" design: application received (left-aligned) and sign-in code (centred).
const SIMPLE_STYLES = {
  left: {
    card: 'max-width:520px; margin:0 auto; background:#fff; border:1px solid rgba(154,35,73,0.2); border-radius:12px; padding:40px 36px;',
    kicker: 'margin:0 0 12px; text-align:center; color:#9a2349; letter-spacing:0.22em; font-size:12px; text-transform:uppercase;',
    heading: 'margin:0 0 24px; text-align:center; font-size:28px; font-weight:500;',
    body: 'margin:0 0 16px; font-size:16px; line-height:1.65;',
    footnote: 'margin:24px 0 0; font-size:14px; line-height:1.6; color:#767676; font-style:italic;',
  },
  centered: {
    card: 'max-width:480px; margin:0 auto; background:#fff; border:1px solid rgba(154,35,73,0.2); border-radius:12px; padding:40px 36px; text-align:center;',
    kicker: 'margin:0 0 12px; color:#9a2349; letter-spacing:0.22em; font-size:12px; text-transform:uppercase;',
    heading: 'margin:0 0 24px; font-size:28px; font-weight:500;',
    body: 'margin:0 0 28px; font-size:16px; line-height:1.6; color:#5a5354;',
    footnote: 'margin:0; font-size:14px; line-height:1.6; color:#767676; font-style:italic;',
  },
}

function renderSimple(
  c: TemplateContent,
  vars: Vars,
  opts: { centered: boolean; code?: string }
): string {
  const st = opts.centered ? SIMPLE_STYLES.centered : SIMPLE_STYLES.left
  const list = 'margin:0 0 20px; padding-left:20px; font-size:16px; line-height:1.65;'
  const body = { p: st.body, list, li: 'margin-bottom:8px;' }
  const parts: string[] = []
  if (has(c.kicker)) parts.push(`<p style="${st.kicker}">${inline(c.kicker, vars)}</p>`)
  parts.push(`<h1 style="${st.heading}">${inline(c.heading, vars)}</h1>`)
  if (has(c.greeting)) parts.push(`<p style="${st.body}">${inline(c.greeting, vars)}</p>`)
  parts.push(rich(c.intro, vars, body))
  if (opts.code) {
    parts.push(`<p style="margin:0 0 28px; font-size:36px; letter-spacing:0.35em; color:#9a2349; font-weight:600;">${esc(opts.code)}</p>`)
  }
  if (has(c.stepsTitle)) {
    parts.push(`<p style="margin:24px 0 8px; color:#9a2349; letter-spacing:0.16em; font-size:12px; text-transform:uppercase;">${inline(c.stepsTitle, vars)}</p>`)
  }
  if (has(c.steps)) parts.push(rich(c.steps, vars, body))
  if (has(c.closing)) parts.push(rich(c.closing, vars, body))
  if (has(c.footnote)) {
    parts.push(rich(c.footnote, vars, { p: st.footnote, list: `${st.footnote} padding-left:20px;`, li: 'margin-bottom:4px;' }))
  }
  return `<div style="font-family: Georgia, 'Times New Roman', serif; background:#f1e7e8; padding:40px 20px; color:#2a2a2a;">
  <div style="${st.card}">
    ${parts.join('\n    ')}
  </div>
</div>`
}

function textOf(lines: (string | null | undefined | false)[]) {
  return lines
    .filter((l): l is string => typeof l === 'string')
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/** What each email needs besides the editable wording. */
export type RenderContext =
  | { key: 'application-received'; fullName: string; contactEmail: string }
  | { key: 'access-otp'; code: string; contactEmail: string }
  | { key: 'stage3-promotion'; fullName: string; contactEmail: string; link: string }
  | { key: 'access-approved'; fullName: string; contactEmail: string; link: string }
  | { key: 'acquisition-confirmation'; fullName: string; contactEmail: string }
  | {
      key: 'acquisition-alert'
      fullName: string
      email: string
      country: string | null
      message: string | null
    }

function firstNameOf(fullName: string) {
  return fullName.trim().split(/\s+/)[0] || 'there'
}

export function renderEmail(content: TemplateContent, ctx: RenderContext): RenderedEmail {
  const c = mergeContent(ctx.key, content)
  const p = (s: string | undefined, vars: Vars) => (has(s) ? plain(s!, vars) : null)
  const def = getTemplateDef(ctx.key)
  const untouched = def.fields.every((f) => c[f.id] === def.defaults[f.id])
  // Wording for the plain-text part: the text-only default while a field is unedited.
  const t: TemplateContent = { ...c }
  for (const [id, text] of Object.entries(def.textDefaults ?? {})) {
    if (c[id] === def.defaults[id]) t[id] = text
  }

  switch (ctx.key) {
    case 'application-received': {
      const vars = { firstName: firstNameOf(ctx.fullName), fullName: ctx.fullName, contactEmail: ctx.contactEmail }
      return {
        subject: plain(c.subject, vars),
        html: renderSimple(c, vars, { centered: false }),
        text: textOf([
          p(c.greeting, vars), '',
          plain(t.intro, vars), '',
          has(c.stepsTitle) && `${plain(c.stepsTitle, vars)}:`,
          p(c.steps, vars), '',
          p(c.closing, vars), '',
          p(t.footnote, vars),
        ]),
      }
    }
    case 'access-otp': {
      const vars = { code: ctx.code, contactEmail: ctx.contactEmail }
      return {
        subject: plain(c.subject, vars),
        html: renderSimple(c, vars, { centered: true, code: ctx.code }),
        text:
          untouched && def.plainTextDefault
            ? fillPlain(def.plainTextDefault, vars)
            : textOf([
                plain(c.heading, vars), '',
                plain(t.intro, vars), '',
                ctx.code, '',
                p(t.footnote, vars),
              ]),
      }
    }
    case 'stage3-promotion': {
      const vars = { firstName: firstNameOf(ctx.fullName), fullName: ctx.fullName, contactEmail: ctx.contactEmail }
      return {
        subject: plain(c.subject, vars),
        html: renderCard(c, vars, {
          contactEmail: ctx.contactEmail,
          box: { centered: true, italic: true },
          button: { href: ctx.link },
        }),
        text: textOf([
          has(c.kicker) && plain(c.kicker, vars).toUpperCase(),
          plain(c.heading, vars), '',
          p(c.greeting, vars), '',
          plain(t.intro, vars), '',
          (has(c.boxLabel) || has(c.boxTitle)) &&
            [p(c.boxLabel, vars), p(c.boxTitle, vars)].filter(Boolean).join(' - ').toUpperCase(),
          p(t.boxText, vars), '',
          `${plain(c.buttonLabel, vars).replace(/\s*→\s*$/, '').toUpperCase()}: ${ctx.link}`, '',
          ctx.contactEmail,
        ]),
      }
    }
    case 'access-approved': {
      const vars = { firstName: firstNameOf(ctx.fullName), fullName: ctx.fullName, contactEmail: ctx.contactEmail }
      return {
        subject: plain(c.subject, vars),
        html: renderCard(c, vars, {
          contactEmail: ctx.contactEmail,
          box: { centered: true, italic: true },
          button: { href: ctx.link },
        }),
        text: textOf([
          has(c.kicker) && plain(c.kicker, vars).toUpperCase(),
          plain(c.heading, vars), '',
          p(c.greeting, vars), '',
          plain(c.intro, vars), '',
          (has(c.boxLabel) || has(c.boxTitle)) &&
            [p(c.boxLabel, vars), p(c.boxTitle, vars)].filter(Boolean).join(' - ').toUpperCase(),
          p(c.boxText, vars), '',
          p(c.note, vars), '',
          `${plain(c.buttonLabel, vars).replace(/\s*→\s*$/, '').toUpperCase()}: ${ctx.link}`, '',
          ctx.contactEmail,
        ]),
      }
    }
    case 'acquisition-confirmation': {
      const vars = { firstName: firstNameOf(ctx.fullName), fullName: ctx.fullName, contactEmail: ctx.contactEmail }
      return {
        subject: plain(c.subject, vars),
        html: renderCard(c, vars, {
          contactEmail: ctx.contactEmail,
          box: { centered: false, italic: false },
        }),
        text: textOf([
          has(c.kicker) && plain(c.kicker, vars).toUpperCase(),
          plain(c.heading, vars), '',
          p(c.greeting, vars), '',
          plain(t.intro, vars), '',
          has(c.boxLabel) && plain(c.boxLabel, vars).toUpperCase(), '',
          p(t.boxText, vars), '',
          p(c.note, vars), '',
          ctx.contactEmail,
        ]),
      }
    }
    case 'acquisition-alert': {
      const vars = { fullName: ctx.fullName, email: ctx.email, country: ctx.country ?? '' }
      const who = `${ctx.fullName} <${ctx.email}>${ctx.country ? ` - ${ctx.country}` : ''}`
      const messageHtml = ctx.message
        ? `<p style="margin:0 0 14px;"><strong>Their message</strong><br />${esc(ctx.message).replace(/\n/g, '<br />')}</p>`
        : ''
      return {
        subject: plain(c.subject, vars),
        html: `<div style="font-family: Georgia, 'Times New Roman', serif; font-size:16px; line-height:1.6; color:#2a2a2a; max-width:560px;">
  ${rich(c.intro, vars, { p: 'margin:0 0 18px;', list: 'margin:0 0 18px; padding-left:20px;', li: 'margin-bottom:6px;' })}
  <p style="margin:0 0 14px;"><strong>Collector</strong><br />${esc(who)}</p>
  ${messageHtml}
</div>`,
        text: textOf([
          plain(t.intro, vars),
          `Collector: ${who}`,
          ctx.message ? `Their message: ${ctx.message}` : null,
        ]),
      }
    }
  }
}

/** A filled-in example of each email, for the admin preview and test sends. */
export function sampleContext(key: TemplateKey, contactEmail: string, siteUrl: string): RenderContext {
  const s = sampleVariables(key)
  switch (key) {
    case 'application-received':
    case 'acquisition-confirmation':
      return { key, fullName: s.fullName, contactEmail }
    case 'access-otp':
      return { key, code: s.code, contactEmail }
    case 'stage3-promotion':
      return { key, fullName: s.fullName, contactEmail, link: `${siteUrl}/access/stage-3` }
    case 'access-approved':
      return { key, fullName: s.fullName, contactEmail, link: `${siteUrl}/access` }
    case 'acquisition-alert':
      return {
        key,
        fullName: s.fullName,
        email: s.email,
        country: s.country,
        message: 'I would like to know more about the provenance of the piece.',
      }
  }
}
