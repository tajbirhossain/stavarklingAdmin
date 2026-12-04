import { NextResponse } from 'next/server'
import { setTestApplicant } from '@/lib/applications'
import { toPublicDbMessage } from '@/lib/db'
import { requireAdminSession } from '@/lib/requireAdmin'

type Params = { params: Promise<{ id: string }> }

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// PUT { isTest: boolean } — move an applicant into or out of "Test applicants".
// Their application itself (status, stage, updated_at) is never changed.
export async function PUT(request: Request, { params }: Params) {
  const auth = await requireAdminSession()
  if (!auth.ok) return auth.response

  try {
    const { id } = await params
    if (!UUID_RE.test(id)) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 })
    }

    const body = await request.json().catch(() => null)
    if (!body || typeof body !== 'object' || typeof body.isTest !== 'boolean') {
      return NextResponse.json({ error: 'isTest (boolean) is required' }, { status: 400 })
    }

    const result = await setTestApplicant({
      id,
      isTest: body.isTest,
      adminId: auth.session.adminId,
    })
    if (!result.ok) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 })
    }
    return NextResponse.json({ isTest: result.isTest })
  } catch (err) {
    console.error('set test applicant failed', err)
    return NextResponse.json({ error: toPublicDbMessage(err) }, { status: 503 })
  }
}
