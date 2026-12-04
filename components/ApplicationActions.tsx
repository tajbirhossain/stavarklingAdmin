'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { STATUS_OPTIONS, STAGE_LABELS } from '@/lib/constants'
import { applicantComposeHref } from '@/lib/composeMail'
import { setTestFolder } from '@/lib/testFolderClient'
import type { AccessStage, Application, ApplicationStatus } from '@/lib/types'

function newIdempotencyKey() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID()
  }
  return `idem-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

export default function ApplicationActions({
  application,
}: {
  application: Application
}) {
  const router = useRouter()
  const [status, setStatus] = useState<ApplicationStatus>(application.status)
  const [stage, setStage] = useState<AccessStage>(application.accessStage)
  const [expectedUpdatedAt, setExpectedUpdatedAt] = useState(application.updatedAt)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const idempotencyKeyRef = useRef(newIdempotencyKey())
  const [movingTest, setMovingTest] = useState(false)

  // Only files them in/out of "Test applicants"; status, stage and updatedAt stay put.
  async function toggleTest() {
    setMovingTest(true)
    setMessage(null)
    setError(null)
    const err = await setTestFolder(application.id, !application.isTest)
    setMovingTest(false)
    if (err) {
      setError(err)
      return
    }
    setMessage(
      application.isTest ? 'Removed from Test applicants' : 'Moved to Test applicants'
    )
    router.refresh()
  }

  useEffect(() => {
    setStatus(application.status)
    setStage(application.accessStage)
    setExpectedUpdatedAt(application.updatedAt)
  }, [application.id, application.status, application.accessStage, application.updatedAt])

  const dirty = status !== application.status || stage !== application.accessStage
  const awaitingApproval =
    application.status === 'pending' || application.status === 'under_review'

  useEffect(() => {
    if (!message) return
    const id = window.setTimeout(() => setMessage(null), 6000)
    return () => window.clearTimeout(id)
  }, [message])

  async function save(override?: { status: ApplicationStatus }) {
    setBusy(true)
    setMessage(null)
    setError(null)
    try {
      const res = await fetch(`/api/applications/${application.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idempotencyKeyRef.current,
        },
        body: JSON.stringify({
          status: override?.status ?? status,
          accessStage: stage,
          expectedUpdatedAt,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(
          typeof data.error === 'string' ? data.error : 'Could not save changes'
        )
        idempotencyKeyRef.current = newIdempotencyKey()
        if (res.status === 409) {
          router.refresh()
        }
        return
      }

      const saved = data.application as Application | undefined
      if (!saved) {
        setError('Save returned an empty response')
        idempotencyKeyRef.current = newIdempotencyKey()
        return
      }

      setExpectedUpdatedAt(saved.updatedAt)
      setStatus(saved.status)
      setStage(saved.accessStage)
      idempotencyKeyRef.current = newIdempotencyKey()
      const sent: string[] = []
      const failed: string[] = []
      if (data.approved) {
        if (data.approvedEmailSent) sent.push('their approval')
        else failed.push(`The approval email could not be sent${typeof data.approvedEmailError === 'string' ? ` (${data.approvedEmailError})` : ''}.`)
      }
      if (data.promotedToStage3) {
        if (data.emailSent) sent.push('Stage 3')
        else failed.push(`The Stage 3 email could not be sent${typeof data.emailError === 'string' ? ` (${data.emailError})` : ''}.`)
      }
      setMessage(
        data.approved
          ? `Approved. Access is now open to them${sent.length ? ` and they have been emailed about ${sent.join(' and ')}` : ''}.`
          : sent.length
            ? `Changes saved. They have been emailed about ${sent.join(' and ')}.`
            : 'Changes saved'
      )
      if (failed.length) {
        setError(`${failed.join(' ')} Use "Send email" to tell them manually.`)
      }
      router.refresh()
    } catch {
      setError('Network error — check your connection and try again')
      idempotencyKeyRef.current = newIdempotencyKey()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="action-panel">
      <div className="action-panel-head">
        <h2 className="panel-title font-display">Manage access</h2>
        <p className="panel-sub">Update review status or advance their journey stage.</p>
      </div>

      {awaitingApproval ? (
        <div className="approve-callout">
          <p className="approve-callout-title">Waiting for your approval</p>
          <p className="panel-sub">
            They cannot sign in yet. Approving opens Access (Stage 1) and emails them.
          </p>
          <button
            type="button"
            className="btn-primary"
            onClick={() => save({ status: 'approved' })}
            disabled={busy}
          >
            {busy ? (
              <>
                <span className="spinner spinner-sm" aria-hidden="true" />
                Approving…
              </>
            ) : (
              'Approve access'
            )}
          </button>
        </div>
      ) : null}

      <label className="field">
        <span>Status</span>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as ApplicationStatus)}
          disabled={busy}
        >
          {STATUS_OPTIONS.map((s) => (
            <option key={s} value={s}>
              {s.replace('_', ' ')}
            </option>
          ))}
        </select>
      </label>

      <label className="field">
        <span>Access stage</span>
        <select
          value={stage}
          onChange={(e) => setStage(Number(e.target.value) as AccessStage)}
          disabled={busy}
        >
          {([1, 2, 3] as AccessStage[]).map((s) => (
            <option key={s} value={s}>
              {STAGE_LABELS[s].number} — {STAGE_LABELS[s].title}
            </option>
          ))}
        </select>
      </label>

      {status === 'approved' && application.status !== 'approved' ? (
        <p className="panel-sub">
          Saving will open Access to them and email them that their request is approved.
        </p>
      ) : null}
      {status !== 'approved' && application.status === 'approved' ? (
        <p className="panel-sub">
          Saving will close Access: they will be signed out and cannot sign in again.
        </p>
      ) : null}
      {stage === 3 && application.accessStage < 3 ? (
        <p className="panel-sub">
          Saving will email them that they have been promoted to Stage 3.
        </p>
      ) : null}

      <button
        type="button"
        className={awaitingApproval ? 'btn-ghost' : 'btn-primary'}
        onClick={() => save()}
        disabled={busy || !dirty}
      >
        {busy ? 'Saving…' : dirty ? 'Save changes' : 'No changes to save'}
      </button>

      <Link
        href={applicantComposeHref(application.email, application.fullName)}
        className="btn-ghost"
      >
        Send email
      </Link>

      <button
        type="button"
        className="btn-ghost"
        onClick={toggleTest}
        disabled={busy || movingTest}
      >
        {movingTest
          ? 'Moving…'
          : application.isTest
            ? 'Remove from Test applicants'
            : 'Move to Test applicants'}
      </button>

      {message ? (
        <p className="form-success" role="status">
          ✓ {message}
        </p>
      ) : null}
      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}
