'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import {
  FOLDERS,
  FOLDER_GROUPS,
  TEST_FOLDER_ID,
  type FolderCounts,
  type FolderId,
} from '@/lib/applicationFolders'
import {
  DRAG_TYPE_REAL,
  DRAG_TYPE_TEST,
  decodeDragApplicant,
  dragKindOf,
  type DragKind,
} from '@/lib/testFolderClient'
import { moveApplicant, useMoveTasks } from '@/lib/testFolderMoves'

export default function ApplicationFolders({
  active,
  counts,
  q,
}: {
  active: FolderId
  counts: FolderCounts
  q: string
}) {
  const router = useRouter()
  const [dragKind, setDragKind] = useState<DragKind | null>(null)
  const [overId, setOverId] = useState<FolderId | null>(null)
  const busy = useMoveTasks().some((t) => t.status === 'saving')

  // Light up the folders an applicant can be dropped on as soon as a drag starts.
  useEffect(() => {
    function onStart(e: DragEvent) {
      setDragKind(dragKindOf(Array.from(e.dataTransfer?.types ?? [])))
    }
    function onEnd() {
      setDragKind(null)
      setOverId(null)
    }
    window.addEventListener('dragstart', onStart)
    window.addEventListener('dragend', onEnd)
    window.addEventListener('drop', onEnd)
    return () => {
      window.removeEventListener('dragstart', onStart)
      window.removeEventListener('dragend', onEnd)
      window.removeEventListener('drop', onEnd)
    }
  }, [])

  // A regular applicant can only go into Test; a test applicant can go to any
  // other folder, which simply takes them out of Test.
  function accepts(id: FolderId, kind: DragKind | null) {
    if (kind === 'real') return id === TEST_FOLDER_ID
    if (kind === 'test') return id !== TEST_FOLDER_ID
    return false
  }

  function href(id: FolderId) {
    const params = new URLSearchParams()
    if (id !== 'all') params.set('folder', id)
    if (q) params.set('q', q)
    const qs = params.toString()
    return qs ? `/applications?${qs}` : '/applications'
  }

  function onDragOver(e: React.DragEvent, id: FolderId) {
    const kind = dragKindOf(Array.from(e.dataTransfer.types))
    if (!accepts(id, kind)) return
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    if (overId !== id) setOverId(id)
  }

  function onDrop(e: React.DragEvent, id: FolderId) {
    const kind = dragKindOf(Array.from(e.dataTransfer.types))
    if (!accepts(id, kind)) return
    e.preventDefault()
    const app = decodeDragApplicant(
      e.dataTransfer.getData(DRAG_TYPE_REAL) || e.dataTransfer.getData(DRAG_TYPE_TEST)
    )
    setDragKind(null)
    setOverId(null)
    if (!app) return
    // Progress and errors show in the move status panel.
    void moveApplicant(app, id === TEST_FOLDER_ID, () => router.refresh())
  }

  return (
    <nav
      className={['folder-nav', dragKind ? 'is-dragging' : '', busy ? 'is-busy' : '']
        .filter(Boolean)
        .join(' ')}
      aria-label="Applicant folders"
    >
      {FOLDER_GROUPS.map((group) => {
        const items = FOLDERS.filter(
          (f) =>
            f.group === group.id &&
            (!f.hideWhenEmpty || counts[f.id] > 0 || f.id === active)
        )
        if (items.length === 0) return null
        return (
          <div key={group.id} className="folder-group">
            <p className="folder-group-label">{group.label}</p>
            <ul className="folder-list">
              {items.map((f) => {
                const count = counts[f.id]
                const isActive = f.id === active
                const urgent =
                  (f.id === 'needs-decision' || f.id === 'awaiting-approval') && count > 0
                const droppable = accepts(f.id, dragKind)
                return (
                  <li key={f.id}>
                    <Link
                      href={href(f.id)}
                      className={[
                        'folder-item',
                        f.id === TEST_FOLDER_ID ? 'is-test-folder' : '',
                        isActive ? 'is-active' : '',
                        count === 0 && !isActive ? 'is-empty' : '',
                        urgent ? 'is-urgent' : '',
                        droppable ? 'is-drop-target' : '',
                        droppable && overId === f.id ? 'is-drop-over' : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                      aria-current={isActive ? 'page' : undefined}
                      onDragOver={(e) => onDragOver(e, f.id)}
                      onDragLeave={() => setOverId((cur) => (cur === f.id ? null : cur))}
                      onDrop={(e) => onDrop(e, f.id)}
                    >
                      <span className="folder-item-label">{f.label}</span>
                      <span className="folder-item-count">{count}</span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </div>
        )
      })}
      {dragKind ? (
        <p className="folder-drop-hint" aria-live="polite">
          {dragKind === 'real'
            ? 'Drop on “Test applicants” to file them as a test.'
            : 'Drop on any other folder to take them out of Test.'}
        </p>
      ) : null}
    </nav>
  )
}
