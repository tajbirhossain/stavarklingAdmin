import { NextResponse } from 'next/server'
import {
  getApplication,
  isAccessStage,
  isApplicationStatus,
  updateApplication,
} from '@/lib/applications'
import { sendAccessApprovedEmail, sendStage3PromotionEmail } from '@/lib/accessEmail'
import { toPublicDbMessage } from '@/lib/db'
import { runIdempotent } from '@/lib/idempotency'
import { getIdempotencyKey, requireAdminSession } from '@/lib/requireAdmin'

type Params = { params: Promise<{ id: string }> }

export async function GET(_request: Request, { params }: Params) {
  const auth = await requireAdminSession()
  if (!auth.ok) return auth.response

  try {
    const { id } = await params
    const application = await getApplication(id)
    if (!application) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 })
    }
    return NextResponse.json({ application })
  } catch (err) {
    console.error('get application failed', err)
    return NextResponse.json({ error: toPublicDbMessage(err) }, { status: 503 })
  }
}

export async function PATCH(request: Request, { params }: Params) {
  const auth = await requireAdminSession()
  if (!auth.ok) return auth.response

  try {
    const { id } = await params
    const body = await request.json().catch(() => null)
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid body' }, { status: 400 })
    }

    const status = 'status' in body ? body.status : undefined
    const accessStage = 'accessStage' in body ? body.accessStage : undefined
    const expectedUpdatedAt =
      typeof body.expectedUpdatedAt === 'string' ? body.expectedUpdatedAt : null

    if (!expectedUpdatedAt) {
      return NextResponse.json(
        { error: 'expectedUpdatedAt is required for concurrent-safe updates' },
        { status: 400 }
      )
    }
    if (status !== undefined && !isApplicationStatus(status)) {
      return NextResponse.json({ error: 'Invalid status' }, { status: 400 })
    }
    if (accessStage !== undefined && !isAccessStage(accessStage)) {
      return NextResponse.json({ error: 'Invalid access stage' }, { status: 400 })
    }

    const requestBody = { status, accessStage, expectedUpdatedAt }

    const execute = async () => {
      const result = await updateApplication({
        id,
        status,
        accessStage,
        expectedUpdatedAt,
      })
      if (!result.ok) {
        const statusCode =
          result.code === 'not_found' ? 404 : result.code === 'conflict' ? 409 : 400
        return { status: statusCode, body: { error: result.error } }
      }

      // Approving the request opens Access and tells them by email.
      // Only on a real change into Approved, so saving again never re-sends.
      let approvedEmailSent = false
      let approvedEmailError: string | undefined
      const approved =
        result.application.status === 'approved' && result.previousStatus !== 'approved'
      if (approved) {
        try {
          await sendAccessApprovedEmail({
            to: result.application.email,
            fullName: result.application.fullName,
          })
          approvedEmailSent = true
        } catch (err) {
          console.error('access approved email failed', err)
          approvedEmailError = err instanceof Error ? err.message : 'Email failed'
        }
      }

      // Promoting someone to Stage 3 from here tells them by email too.
      // Only on a real change into Stage 3, so saving again never re-sends.
      let emailSent = false
      let emailError: string | undefined
      const promoted =
        result.application.accessStage === 3 && result.previousAccessStage < 3
      if (promoted) {
        try {
          await sendStage3PromotionEmail({
            to: result.application.email,
            fullName: result.application.fullName,
          })
          emailSent = true
        } catch (err) {
          console.error('stage 3 promotion email failed', err)
          emailError = err instanceof Error ? err.message : 'Email failed'
        }
      }

      return {
        status: 200,
        body: {
          application: result.application,
          promotedToStage3: promoted,
          emailSent,
          emailError,
          approved,
          approvedEmailSent,
          approvedEmailError,
        },
      }
    }

    const idempotencyKey = getIdempotencyKey(request)
    if (!idempotencyKey) {
      const result = await execute()
      return NextResponse.json(result.body, { status: result.status })
    }

    const cached = await runIdempotent({
      adminId: auth.session.adminId,
      route: `PATCH /api/applications/${id}`,
      idempotencyKey,
      requestBody,
      run: execute,
    })

    return NextResponse.json(cached.body, {
      status: cached.status,
      headers: cached.replayed ? { 'X-Idempotent-Replay': 'true' } : undefined,
    })
  } catch (err) {
    console.error('patch application failed', err)
    return NextResponse.json({ error: toPublicDbMessage(err) }, { status: 503 })
  }
}
