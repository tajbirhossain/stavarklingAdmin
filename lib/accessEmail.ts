import { Resend } from 'resend'
import { loadTemplateContent } from '@/lib/emailTemplateStore'
import {
  renderEmail,
  sampleContext,
  type RenderedEmail,
  type TemplateContent,
  type TemplateKey,
} from '@/lib/emailTemplates'

export const CONTACT_EMAIL = 'private@stavarkling.com'

let client: Resend | null = null

function getResend() {
  const apiKey = process.env.RESEND_API_KEY
  if (!apiKey) throw new Error('RESEND_API_KEY is not set.')
  if (!client) client = new Resend(apiKey)
  return client
}

/** Collector-facing sender always reads "Stavarkling". */
function getFrom() {
  const configured = process.env.RESEND_FROM_EMAIL?.trim()
  if (!configured) throw new Error('RESEND_FROM_EMAIL is not set.')
  const address = configured.match(/<([^>]+)>/)?.[1] ?? configured
  return `Stavarkling <${address}>`
}

export function siteUrl() {
  return (process.env.ACCESS_SITE_URL?.trim() || 'https://stavarkling.vercel.app').replace(
    /\/+$/,
    ''
  )
}

/**
 * Sent when a member is promoted to Stage 3 (The Decision), whether their
 * request was approved or an admin promoted them directly. The button opens
 * The Decision; they confirm with their usual email code if not signed in.
 * Wording comes from Email templates; the design from lib/emailTemplates.ts.
 */
export async function sendStage3PromotionEmail(input: { to: string; fullName: string }) {
  const email = renderEmail(await loadTemplateContent('stage3-promotion'), {
    key: 'stage3-promotion',
    fullName: input.fullName,
    contactEmail: CONTACT_EMAIL,
    link: `${siteUrl()}/access/stage-3`,
  })

  const { error } = await getResend().emails.send({
    from: getFrom(),
    to: input.to,
    replyTo: CONTACT_EMAIL,
    subject: email.subject,
    html: email.html,
    text: email.text,
  })

  if (error) {
    throw new Error(error.message || 'Failed to send email')
  }
}

/**
 * Sent when an admin approves an access request. The button opens Access,
 * where they sign in with their email and a one-time code.
 */
export async function sendAccessApprovedEmail(input: { to: string; fullName: string }) {
  const email = renderEmail(await loadTemplateContent('access-approved'), {
    key: 'access-approved',
    fullName: input.fullName,
    contactEmail: CONTACT_EMAIL,
    link: `${siteUrl()}/access`,
  })

  const { error } = await getResend().emails.send({
    from: getFrom(),
    to: input.to,
    replyTo: CONTACT_EMAIL,
    subject: email.subject,
    html: email.html,
    text: email.text,
  })

  if (error) {
    throw new Error(error.message || 'Failed to send email')
  }
}

/** The example email the editor previews and test-sends. */
export function renderSample(key: TemplateKey, content: TemplateContent): RenderedEmail {
  return renderEmail(content, sampleContext(key, CONTACT_EMAIL, siteUrl()))
}

/** Send the example to an address of the admin's choice, marked as a test. */
export async function sendTemplateTest(input: {
  key: TemplateKey
  content: TemplateContent
  to: string
}) {
  const email = renderSample(input.key, input.content)
  const { error } = await getResend().emails.send({
    from: getFrom(),
    to: input.to,
    subject: `[Test] ${email.subject}`,
    html: email.html,
    text: email.text,
  })
  if (error) throw new Error(error.message || 'Failed to send email')
}
