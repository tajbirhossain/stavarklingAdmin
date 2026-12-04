'use client'

import { useRouter } from 'next/navigation'
import { dismissMove, moveApplicant, useMoveTasks, type MoveTask } from '@/lib/testFolderMoves'

function describe(t: MoveTask) {
  if (t.kind === 'approve') {
    if (t.status === 'saving') return `Approving ${t.name}…`
    if (t.status === 'done') {
      return t.warning ? `${t.name} approved.` : `${t.name} approved. Access is open and the approval email was sent.`
    }
    return `Could not approve ${t.name}.`
  }
  const where = t.toTest ? 'to Test applicants' : 'out of Test applicants'
  if (t.status === 'saving') return `Moving ${t.name} ${where}…`
  if (t.status === 'done') return `${t.name} moved ${where}.`
  return `Could not move ${t.name} ${where}.`
}

// Bottom-right panel showing every move into or out of "Test applicants":
// a spinner while saving, a tick when done, and the error with Retry when not.
export default function TestMoveStatus() {
  const router = useRouter()
  const tasks = useMoveTasks()
  if (tasks.length === 0) return null

  return (
    <div className="move-status" role="status" aria-live="polite">
      {tasks.map((t) => (
        <div key={t.key} className={`move-card is-${t.warning ? 'error' : t.status}`}>
          <span className="move-card-icon" aria-hidden="true">
            {t.status === 'saving' ? (
              <span className="spinner" />
            ) : t.status === 'done' ? (
              '✓'
            ) : (
              '!'
            )}
          </span>
          <div className="move-card-body">
            <p className="move-card-title">{describe(t)}</p>
            {t.status === 'saving' ? (
              <div className="move-card-bar" aria-hidden="true">
                <span />
              </div>
            ) : null}
            {t.status === 'done' && t.warning ? (
              <p className="move-card-error" role="alert">
                {t.warning}
              </p>
            ) : null}
            {t.status === 'error' && t.error ? (
              <p className="move-card-error" role="alert">
                {t.error}
              </p>
            ) : null}
            {t.status === 'error' && t.kind === 'approve' ? (
              <div className="move-card-actions">
                <button type="button" className="btn-ghost btn-sm" onClick={() => dismissMove(t.key)}>
                  Dismiss
                </button>
              </div>
            ) : null}
            {t.status === 'error' && t.kind === 'test' ? (
              <div className="move-card-actions">
                <button
                  type="button"
                  className="btn-primary btn-sm"
                  onClick={() =>
                    void moveApplicant({ id: t.id, name: t.name }, t.toTest, () =>
                      router.refresh()
                    )
                  }
                >
                  Retry
                </button>
                <button
                  type="button"
                  className="btn-ghost btn-sm"
                  onClick={() => dismissMove(t.key)}
                >
                  Dismiss
                </button>
              </div>
            ) : null}
          </div>
          {t.status === 'done' ? (
            <button
              type="button"
              className="move-card-close"
              aria-label="Close"
              onClick={() => dismissMove(t.key)}
            >
              ×
            </button>
          ) : null}
        </div>
      ))}
    </div>
  )
}
