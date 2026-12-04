// Shared by the drag-and-drop and the "Move to Test" buttons.

/** Drag payload types. The type name says whether the dragged applicant is a test one,
 *  because drop targets can only read types (not data) while dragging. */
export const DRAG_TYPE_REAL = 'application/x-applicant-real'
export const DRAG_TYPE_TEST = 'application/x-applicant-test'

export type DragKind = 'real' | 'test'

export type DragApplicant = { id: string; name: string }

export function dragKindOf(types: readonly string[]): DragKind | null {
  if (types.includes(DRAG_TYPE_TEST)) return 'test'
  if (types.includes(DRAG_TYPE_REAL)) return 'real'
  return null
}

export function encodeDragApplicant(app: DragApplicant) {
  return JSON.stringify({ id: app.id, name: app.name })
}

export function decodeDragApplicant(raw: string): DragApplicant | null {
  try {
    const v = JSON.parse(raw)
    if (v && typeof v.id === 'string' && typeof v.name === 'string') return v
  } catch {
    // fall through
  }
  return null
}

/** Returns null on success, otherwise a message the admin can act on. */
export async function setTestFolder(id: string, isTest: boolean): Promise<string | null> {
  let res: Response
  try {
    res = await fetch(`/api/applications/${id}/test`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isTest }),
    })
  } catch {
    return 'Network error. Check your connection and try again.'
  }
  if (res.ok) return null
  if (res.status === 401) return 'Your session has expired. Sign in again, then retry.'
  if (res.status === 404) return 'This applicant no longer exists. Refresh the page.'
  const data = await res.json().catch(() => ({}))
  return typeof data.error === 'string'
    ? data.error
    : `Could not move applicant (error ${res.status}).`
}
