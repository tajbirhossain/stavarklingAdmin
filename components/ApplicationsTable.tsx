'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import Avatar from '@/components/Avatar'
import StatusBadge from '@/components/StatusBadge'
import StageBadge from '@/components/StageBadge'
import { applicantComposeHref } from '@/lib/composeMail'
import { formatRelative, truncate } from '@/lib/format'
import {
  DRAG_TYPE_REAL,
  DRAG_TYPE_TEST,
  encodeDragApplicant,
} from '@/lib/testFolderClient'
import { approveApplicant, moveApplicant, useMoveTasks } from '@/lib/testFolderMoves'
import type { Application } from '@/lib/types'

const iconProps = {
  width: 14,
  height: 14,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
}

export default function ApplicationsTable({
  applications,
}: {
  applications: Application[]
}) {
  const router = useRouter()
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const moves = useMoveTasks()

  // Saving, or saved and waiting for the refreshed list to drop the row.
  function isMoving(id: string) {
    return moves.some((t) => t.id === id && t.status !== 'error')
  }

  function moveTest(app: Application) {
    void moveApplicant({ id: app.id, name: app.fullName }, !app.isTest, () =>
      router.refresh()
    )
  }

  function onDragStart(e: React.DragEvent, app: Application) {
    if (isMoving(app.id)) {
      e.preventDefault()
      return
    }
    e.dataTransfer.setData(
      app.isTest ? DRAG_TYPE_TEST : DRAG_TYPE_REAL,
      encodeDragApplicant({ id: app.id, name: app.fullName })
    )
    e.dataTransfer.effectAllowed = 'move'
    setDraggingId(app.id)
  }

  if (applications.length === 0) {
    return (
      <div className="empty-state">
        <p className="empty-title font-display">No applicants found</p>
        <p className="empty-text">
          Nothing matches right now. Adjust or clear the filters, or check back as new
          access applications arrive.
        </p>
      </div>
    )
  }

  return (
    <div className="table-wrap">
      <table className="data-table">
        <thead>
          <tr>
            <th>Applicant</th>
            <th>Status</th>
            <th>Stage</th>
            <th>Country</th>
            <th>Submitted</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {applications.map((app) => (
            <tr
              key={app.id}
              draggable={!isMoving(app.id)}
              aria-busy={isMoving(app.id) || undefined}
              onDragStart={(e) => onDragStart(e, app)}
              onDragEnd={() => setDraggingId(null)}
              className={[
                'is-draggable-row',
                draggingId === app.id ? 'is-dragging' : '',
                isMoving(app.id) ? 'is-moving' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              title={
                app.isTest
                  ? 'Drag onto another folder to take out of Test applicants'
                  : 'Drag onto “Test applicants” to file as a test'
              }
            >
              <td>
                <div className="cell-person">
                  <span className="drag-grip" aria-hidden="true">
                    <svg width="10" height="16" viewBox="0 0 10 16" fill="currentColor">
                      <circle cx="2" cy="2" r="1.5" />
                      <circle cx="8" cy="2" r="1.5" />
                      <circle cx="2" cy="8" r="1.5" />
                      <circle cx="8" cy="8" r="1.5" />
                      <circle cx="2" cy="14" r="1.5" />
                      <circle cx="8" cy="14" r="1.5" />
                    </svg>
                  </span>
                  <Avatar name={app.fullName} />
                  <div className="cell-stack">
                    <Link href={`/applications/${app.id}`} className="cell-primary cell-name">
                      {app.fullName}
                    </Link>
                    <span className="cell-muted">{app.email}</span>
                    {app.reason ? (
                      <span className="cell-reason">{truncate(app.reason, 90)}</span>
                    ) : null}
                  </div>
                </div>
              </td>
              <td>
                <div className="cell-stack-tight">
                  <StatusBadge status={app.status} />
                  {app.pendingStageRequest ? (
                    <span className="request-chip">Stage request</span>
                  ) : null}
                </div>
              </td>
              <td>
                <StageBadge stage={app.accessStage} />
              </td>
              <td>{app.country}</td>
              <td>
                <span className="cell-muted">{formatRelative(app.createdAt)}</span>
              </td>
              <td>
                <div className="cell-actions">
                  {app.status === 'pending' || app.status === 'under_review' ? (
                    <button
                      type="button"
                      className="btn-primary btn-sm"
                      onClick={() =>
                        void approveApplicant(
                          { id: app.id, name: app.fullName, updatedAt: app.updatedAt },
                          () => router.refresh()
                        )
                      }
                      disabled={isMoving(app.id)}
                      title="Opens Access to them and sends the approval email"
                      aria-label={`Approve ${app.fullName}`}
                    >
                      Approve
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className="btn-ghost btn-sm"
                    onClick={() => moveTest(app)}
                    disabled={isMoving(app.id)}
                    aria-label={
                      app.isTest
                        ? `Remove ${app.fullName} from Test applicants`
                        : `Move ${app.fullName} to Test applicants`
                    }
                  >
                    {isMoving(app.id) ? (
                      <>
                        <span className="spinner spinner-sm" aria-hidden="true" />
                        Moving…
                      </>
                    ) : app.isTest
                        ? 'Remove from Test'
                        : 'Move to Test'}
                  </button>
                  <Link
                    href={applicantComposeHref(app.email, app.fullName)}
                    className="btn-ghost btn-sm"
                    aria-label={`Email ${app.fullName}`}
                  >
                    <svg {...iconProps}>
                      <rect x="3" y="5" width="18" height="14" rx="2" />
                      <path d="m3 7 9 6 9-6" />
                    </svg>
                    Email
                  </Link>
                  <Link
                    href={`/applications/${app.id}`}
                    className="btn-primary btn-sm"
                    aria-label={`Review ${app.fullName}`}
                  >
                    Review
                    <svg {...iconProps}>
                      <path d="M5 12h14" />
                      <path d="m13 6 6 6-6 6" />
                    </svg>
                  </Link>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
