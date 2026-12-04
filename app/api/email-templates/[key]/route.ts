import { NextResponse } from 'next/server'
import { toPublicDbMessage } from '@/lib/db'
import { getTemplate, resetTemplate, saveTemplate } from '@/lib/emailTemplateStore'
import { isTemplateKey } from '@/lib/emailTemplates'
import { requireAdminSession } from '@/lib/requireAdmin'

type Params = { params: Promise<{ key: string }> }

export async function GET(_request: Request, { params }: Params) {
  const auth = await requireAdminSession()
  if (!auth.ok) return auth.response
  const { key } = await params
  if (!isTemplateKey(key)) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  try {
    return NextResponse.json({ template: await getTemplate(key) })
  } catch (err) {
    console.error('get email template failed', err)
    return NextResponse.json({ error: toPublicDbMessage(err) }, { status: 503 })
  }
}

// PUT { content, expectedUpdatedAt } — save new wording.
export async function PUT(request: Request, { params }: Params) {
  const auth = await requireAdminSession()
  if (!auth.ok) return auth.response
  const { key } = await params
  if (!isTemplateKey(key)) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const body = await request.json().catch(() => null)
  if (!body || typeof body !== 'object' || typeof body.content !== 'object' || !body.content) {
    return NextResponse.json({ error: 'content is required' }, { status: 400 })
  }
  const expected = body.expectedUpdatedAt
  if (expected !== null && typeof expected !== 'string') {
    return NextResponse.json({ error: 'expectedUpdatedAt must be a string or null' }, { status: 400 })
  }

  try {
    const result = await saveTemplate({
      key,
      content: body.content,
      expectedUpdatedAt: expected,
      adminId: auth.session.adminId,
    })
    if (!result.ok && result.code === 'invalid') {
      return NextResponse.json(
        { error: 'Some fields need attention.', errors: result.errors },
        { status: 400 }
      )
    }
    if (!result.ok) {
      return NextResponse.json(
        { error: 'This template was changed somewhere else. Reload to see the latest version.' },
        { status: 409 }
      )
    }
    return NextResponse.json({ template: result.template })
  } catch (err) {
    console.error('save email template failed', err)
    return NextResponse.json({ error: toPublicDbMessage(err) }, { status: 503 })
  }
}

// DELETE — back to the built-in wording.
export async function DELETE(_request: Request, { params }: Params) {
  const auth = await requireAdminSession()
  if (!auth.ok) return auth.response
  const { key } = await params
  if (!isTemplateKey(key)) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  try {
    return NextResponse.json({ template: await resetTemplate(key) })
  } catch (err) {
    console.error('reset email template failed', err)
    return NextResponse.json({ error: toPublicDbMessage(err) }, { status: 503 })
  }
}
