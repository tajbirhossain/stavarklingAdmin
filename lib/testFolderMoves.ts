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
  toTest: boolean
  status: MoveStatus
  error?: string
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
  tasks = [...tasks, { key, id: app.id, name: app.name, toTest, status: 'saving' }]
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
