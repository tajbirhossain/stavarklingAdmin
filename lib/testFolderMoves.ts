'use client'

// A tiny shared store for "move to / out of Test applicants" so the drop
// target, the row buttons, the rows themselves and the status panel all see
// the same progress.

import { useSyncExternalStore } from 'react'
import { setTestFolder } from '@/lib/testFolderClient'

export type MoveStatus = 'saving' | 'done' | 'error'

export type MoveTask = {
  key: number
  id: string
  name: string
  /** test: in/out of Test applicants. approve: approving their access request. */
  kind: 'test' | 'approve'
  toTest: boolean
  status: MoveStatus
  error?: string
  /** Done, but with something the admin should know (e.g. the email failed). */
  warning?: string
}

const DONE_VISIBLE_MS = 4000

let tasks: MoveTask[] = []
let nextKey = 1
const listeners = new Set<() => void>()

function emit() {
  for (const l of listeners) l()
}

function update(key: number, patch: Partial<MoveTask>) {
  tasks = tasks.map((t) => (t.key === key ? { ...t, ...patch } : t))
  emit()
}

export function dismissMove(key: number) {
  tasks = tasks.filter((t) => t.key !== key)
  emit()
}

/** Start a move. Ignored if that applicant is already being moved. */
export async function moveApplicant(
  app: { id: string; name: string },
  toTest: boolean,
  onSuccess: () => void
) {
  if (tasks.some((t) => t.id === app.id && t.status === 'saving')) return

  // A retry or a new move replaces any earlier card for the same person.
  tasks = tasks.filter((t) => t.id !== app.id)
  const key = nextKey++
  tasks = [...tasks, { key, id: app.id, name: app.name, kind: 'test', toTest, status: 'saving' }]
  emit()

  const err = await setTestFolder(app.id, toTest)
  if (err) {
    update(key, { status: 'error', error: err })
    return
  }
  update(key, { status: 'done' })
  onSuccess()
  window.setTimeout(() => dismissMove(key), DONE_VISIBLE_MS)
}

/**
 * Approve an access request from the list. Uses the same version check as the
 * detail page, so it never overwrites a change made elsewhere.
 */
export async function approveApplicant(
  app: { id: string; name: string; updatedAt: string },
  onSuccess: () => void
) {
  if (tasks.some((t) => t.id === app.id && t.status === 'saving')) return
  tasks = tasks.filter((t) => t.id !== app.id)
  const key = nextKey++
  tasks = [...tasks, { key, id: app.id, name: app.name, kind: 'approve', toTest: false, status: 'saving' }]
  emit()

  let res: Response
  let data: Record<string, unknown> = {}
  try {
    res = await fetch(`/api/applications/${app.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': crypto.randomUUID(),
      },
      body: JSON.stringify({ status: 'approved', expectedUpdatedAt: app.updatedAt }),
    })
    data = await res.json().catch(() => ({}))
  } catch {
    update(key, { status: 'error', error: 'Network error. Check your connection and try again.' })
    return
  }
  if (!res.ok) {
    const error =
      res.status === 401
        ? 'Your session has expired. Sign in again, then retry.'
        : res.status === 409
          ? 'They were changed somewhere else. The list has been refreshed; try again.'
          : typeof data.error === 'string'
            ? data.error
            : `Could not approve (error ${res.status}).`
    update(key, { status: 'error', error })
    if (res.status === 409) onSuccess()
    return
  }
  const warning =
    data.approved && !data.approvedEmailSent
      ? `Approved, but the approval email could not be sent${typeof data.approvedEmailError === 'string' ? ` (${data.approvedEmailError})` : ''}. Email them manually.`
      : undefined
  update(key, { status: 'done', warning })
  onSuccess()
  // Keep a warning on screen until dismissed.
  if (!warning) window.setTimeout(() => dismissMove(key), DONE_VISIBLE_MS)
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

const EMPTY: MoveTask[] = []

export function useMoveTasks(): MoveTask[] {
  return useSyncExternalStore(subscribe, () => tasks, () => EMPTY)
}

/** The current move for one applicant, if any. */
export function useMoveTask(id: string): MoveTask | undefined {
  return useMoveTasks().find((t) => t.id === id)
}
