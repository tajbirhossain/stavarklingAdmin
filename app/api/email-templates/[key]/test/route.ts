import { NextResponse } from 'next/server'
import { sendTemplateTest } from '@/lib/accessEmail'
import { cleanContent, isTemplateKey, validateContent } from '@/lib/emailTemplates'
import { requireAdminSession } from '@/lib/requireAdmin'

type Params = { params: Promise<{ key: string }> }

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

// POST { content, to } — send the wording currently in the editor (saved or not)
// to one address, filled with example details and marked [Test].
export async function POST(request: Request, { params }: Params) {
  const auth = await requireAdminSession()
  if (!auth.ok) return auth.response
  const { key } = await params
  if (!isTemplateKey(key)) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const body = await request.json().catch(() => null)
  const to = typeof body?.to === 'string' ? body.to.trim() : ''
  if (!EMAIL_RE.test(to) || to.length > 320) {
    return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 })
  }
  const content = cleanContent(key, body?.content)
  const errors = validateContent(key, content)
  if (Object.keys(errors).length) {
    return NextResponse.json(
      { error: 'Fix the highlighted fields before sending a test.', errors },
      { status: 400 }
    )
  }

  try {
    await sendTemplateTest({ key, content, to })
    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('send template test failed', err)
    return NextResponse.json(
      { error: err instanceof Error ? `Could not send: ${err.message}` : 'Could not send the test.' },
      { status: 502 }
    )
  }
}
