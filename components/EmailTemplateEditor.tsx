'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { StoredTemplate } from '@/lib/emailTemplateStore'
import {
  LINE_MAX,
  TEXT_MAX,
  cleanContent,
  getTemplateDef,
  renderEmail,
  sampleContext,
  validateContent,
  type TemplateContent,
  type TemplateKey,
} from '@/lib/emailTemplates'

type Busy = null | 'save' | 'reset' | 'test'
type Notice = { kind: 'ok' | 'error'; text: string } | null

export default function EmailTemplateEditor({
  templateKey,
  initial,
  contactEmail,
  siteUrl,
}: {
  templateKey: TemplateKey
  initial: StoredTemplate
  contactEmail: string
  siteUrl: string
}) {
  const router = useRouter()
  const def = getTemplateDef(templateKey)
  const [saved, setSaved] = useState<StoredTemplate>(initial)
  const [content, setContent] = useState<TemplateContent>(initial.content)
  const [busy, setBusy] = useState<Busy>(null)
  const [notice, setNotice] = useState<Notice>(null)
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({})
  const [confirmReset, setConfirmReset] = useState(false)
  const [testTo, setTestTo] = useState('')
  const [view, setView] = useState<'email' | 'text'>('email')
  const [narrow, setNarrow] = useState(false)
  const lastFocused = useRef<{ id: string; el: HTMLInputElement | HTMLTextAreaElement } | null>(null)
  const iframeRef = useRef<HTMLIFrameElement>(null)

  const cleaned = useMemo(() => cleanContent(templateKey, content), [templateKey, content])
  const errors = useMemo(
    () => ({ ...validateContent(templateKey, cleaned), ...serverErrors }),
    [templateKey, cleaned, serverErrors]
  )
  const hasErrors = Object.keys(errors).length > 0
  const dirty = def.fields.some((f) => cleaned[f.id] !== saved.content[f.id])
  const differsFromOriginal = def.fields.some((f) => cleaned[f.id] !== def.defaults[f.id])

  const preview = useMemo(
    () => renderEmail(cleaned, sampleContext(templateKey, contactEmail, siteUrl)),
    [cleaned, templateKey, contactEmail, siteUrl]
  )

  // Warn before leaving with unsaved changes.
  useEffect(() => {
    if (!dirty) return
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [dirty])

  useEffect(() => {
    if (notice?.kind !== 'ok') return
    const id = window.setTimeout(() => setNotice(null), 6000)
    return () => window.clearTimeout(id)
  }, [notice])

  function fitIframe() {
    const doc = iframeRef.current?.contentDocument
    if (doc && iframeRef.current) {
      iframeRef.current.style.height = `${doc.documentElement.scrollHeight + 8}px`
    }
  }

  function setField(id: string, value: string) {
    setContent((c) => ({ ...c, [id]: value }))
    setServerErrors((prev) => {
      if (!(id in prev)) return prev
      const next = { ...prev }
      delete next[id]
      return next
    })
    setConfirmReset(false)
  }

  function insertVariable(name: string) {
    const target = lastFocused.current
    const token = `{{${name}}}`
    if (!target) {
      void navigator.clipboard?.writeText(token)
      setNotice({ kind: 'ok', text: `Copied ${token}. Click into a field and paste it.` })
      return
    }
    const { id, el } = target
    const start = el.selectionStart ?? el.value.length
    const end = el.selectionEnd ?? start
    const next = el.value.slice(0, start) + token + el.value.slice(end)
    setField(id, next)
    requestAnimationFrame(() => {
      el.focus()
      el.setSelectionRange(start + token.length, start + token.length)
    })
  }

  async function call(url: string, init: RequestInit) {
    try {
      const res = await fetch(url, {
        ...init,
        headers: { 'Content-Type': 'application/json', ...init.headers },
      })
      const data = await res.json().catch(() => ({}))
      return { res, data }
    } catch {
      return { res: null, data: {} as Record<string, unknown> }
    }
  }

  function failure(res: Response | null, data: Record<string, unknown>, fallback: string) {
    if (!res) return 'Network error. Check your connection and try again.'
    if (res.status === 401) return 'Your session has expired. Sign in again in another tab, then retry.'
    return typeof data.error === 'string' ? data.error : fallback
  }

  async function save() {
    setBusy('save')
    setNotice(null)
    const { res, data } = await call(`/api/email-templates/${templateKey}`, {
      method: 'PUT',
      body: JSON.stringify({ content: cleaned, expectedUpdatedAt: saved.updatedAt }),
    })
    setBusy(null)
    if (!res?.ok) {
      if (data.errors && typeof data.errors === 'object') {
        setServerErrors(data.errors as Record<string, string>)
      }
      setNotice({ kind: 'error', text: failure(res, data, 'Could not save.') })
      return
    }
    const template = data.template as StoredTemplate
    setSaved(template)
    setContent(template.content)
    setNotice({ kind: 'ok', text: 'Saved. Every email sent from now on uses this wording.' })
    router.refresh()
  }

  async function reset() {
    if (!confirmReset) {
      setConfirmReset(true)
      return
    }
    setBusy('reset')
    setNotice(null)
    const { res, data } = await call(`/api/email-templates/${templateKey}`, { method: 'DELETE' })
    setBusy(null)
    setConfirmReset(false)
    if (!res?.ok) {
      setNotice({ kind: 'error', text: failure(res, data, 'Could not reset.') })
      return
    }
    const template = data.template as StoredTemplate
    setSaved(template)
    setContent(template.content)
    setServerErrors({})
    setNotice({ kind: 'ok', text: 'Back to the original wording.' })
    router.refresh()
  }

  async function sendTest(e: React.FormEvent) {
    e.preventDefault()
    setBusy('test')
    setNotice(null)
    const to = testTo.trim()
    const { res, data } = await call(`/api/email-templates/${templateKey}/test`, {
      method: 'POST',
      body: JSON.stringify({ content: cleaned, to }),
    })
    setBusy(null)
    if (!res?.ok) {
      if (data.errors && typeof data.errors === 'object') {
        setServerErrors(data.errors as Record<string, string>)
      }
      setNotice({ kind: 'error', text: failure(res, data, 'Could not send the test.') })
      return
    }
    setNotice({
      kind: 'ok',
      text: `Test sent to ${to}${dirty ? ' (with your unsaved changes)' : ''}. It may take a minute to arrive.`,
    })
  }

  return (
    <div className="tpl-layout">
      <div className="panel panel-pad tpl-form">
        <div className="tpl-help">
          <p>
            <strong>Formatting:</strong> leave an empty line for a new paragraph. Start lines
            with <code>- </code> for bullets or <code>1. </code> for numbered steps.{' '}
            <code>*text*</code> is <em>italic</em>, <code>**text**</code> is <strong>bold</strong>.
          </p>
          <div className="tpl-vars">
            <span>Insert a detail that is filled in for each person:</span>
            {def.variables.map((v) => (
              <button
                key={v.name}
                type="button"
                className="tpl-var"
                title={`${v.description}, e.g. ${v.sample}`}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => insertVariable(v.name)}
              >
                {`{{${v.name}}}`}
                <small>{v.description}</small>
              </button>
            ))}
          </div>
        </div>

        {def.fields.map((f) => {
          const value = content[f.id] ?? ''
          const max = f.kind === 'line' ? LINE_MAX : TEXT_MAX
          const error = errors[f.id]
          const changed = (cleaned[f.id] ?? '') !== def.defaults[f.id]
          const props = {
            id: `tpl-${f.id}`,
            value,
            maxLength: max + 200,
            'aria-invalid': Boolean(error) || undefined,
            'aria-describedby': `tpl-${f.id}-note`,
            onChange: (
              e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
            ) => setField(f.id, e.target.value),
            onFocus: (
              e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>
            ) => {
              lastFocused.current = { id: f.id, el: e.currentTarget }
            },
          }
          return (
            <div key={f.id} className={`tpl-field ${error ? 'has-error' : ''}`}>
              <div className="tpl-field-head">
                <label htmlFor={`tpl-${f.id}`}>
                  {f.label}
                  {f.required ? null : <span className="tpl-optional"> (optional)</span>}
                </label>
                {changed ? (
                  <button
                    type="button"
                    className="tpl-restore"
                    onClick={() => setField(f.id, def.defaults[f.id] ?? '')}
                  >
                    Use original
                  </button>
                ) : null}
              </div>
              {f.kind === 'line' ? (
                <input type="text" {...props} />
              ) : (
                <textarea rows={Math.min(10, Math.max(3, value.split('\n').length + 1))} {...props} />
              )}
              <p id={`tpl-${f.id}-note`} className="tpl-field-note">
                {error ? (
                  <span className="form-error">{error}</span>
                ) : (
                  <span>{f.help ?? (f.required ? '' : 'Leave empty to leave this part out.')}</span>
                )}
                <span className={value.length > max ? 'form-error' : 'tpl-count'}>
                  {value.length}/{max}
                </span>
              </p>
            </div>
          )
        })}

        <div className="tpl-actions">
          <button
            type="button"
            className="btn-primary"
            onClick={save}
            disabled={busy !== null || !dirty || hasErrors}
          >
            {busy === 'save' ? (
              <>
                <span className="spinner spinner-sm" aria-hidden="true" />
                Saving…
              </>
            ) : dirty ? (
              'Save changes'
            ) : (
              'No changes to save'
            )}
          </button>
          {dirty ? (
            <button
              type="button"
              className="btn-ghost"
              onClick={() => {
                setContent(saved.content)
                setServerErrors({})
              }}
              disabled={busy !== null}
            >
              Discard changes
            </button>
          ) : null}
          {saved.customised || differsFromOriginal ? (
            <button
              type="button"
              className={confirmReset ? 'btn-danger' : 'btn-ghost'}
              onClick={reset}
              disabled={busy !== null || !saved.customised}
              title={saved.customised ? undefined : 'Nothing saved yet. Use "Discard changes".'}
            >
              {busy === 'reset'
                ? 'Resetting…'
                : confirmReset
                  ? 'Click again to reset to the original'
                  : 'Reset to original wording'}
            </button>
          ) : null}
        </div>
        {dirty && hasErrors ? (
          <p className="form-error">Fix the highlighted fields to save.</p>
        ) : null}
        {notice ? (
          <p
            className={notice.kind === 'ok' ? 'form-success' : 'form-error'}
            role={notice.kind === 'ok' ? 'status' : 'alert'}
          >
            {notice.kind === 'ok' ? '✓ ' : ''}
            {notice.text}
          </p>
        ) : null}
        <p className="tpl-saved-note cell-muted">
          {saved.customised
            ? `Edited wording is live${saved.updatedBy ? ` (last saved by ${saved.updatedBy})` : ''}.`
            : 'Using the original wording.'}
        </p>
      </div>

      <div className="tpl-preview">
        <div className="panel panel-pad">
          <div className="tpl-preview-head">
            <div className="tpl-tabs" role="tablist" aria-label="Preview">
              <button type="button" role="tab" aria-selected={view === 'email'} className={view === 'email' ? 'is-active' : ''} onClick={() => setView('email')}>
                Email
              </button>
              <button type="button" role="tab" aria-selected={view === 'text'} className={view === 'text' ? 'is-active' : ''} onClick={() => setView('text')}>
                Plain-text version
              </button>
            </div>
            {view === 'email' ? (
              <label className="tpl-narrow">
                <input type="checkbox" checked={narrow} onChange={(e) => setNarrow(e.target.checked)} />
                Phone width
              </label>
            ) : null}
          </div>
          <p className="tpl-subject">
            <span>Subject</span>
            {preview.subject}
          </p>
          <p className="cell-muted tpl-sample-note">
            Preview with example details ({def.variables.map((v) => v.sample).join(', ')}).
          </p>
          {view === 'email' ? (
            <div className={`tpl-frame-wrap ${narrow ? 'is-narrow' : ''}`}>
              <iframe
                ref={iframeRef}
                title="Email preview"
                className="tpl-frame"
                sandbox="allow-same-origin"
                srcDoc={preview.html}
                onLoad={fitIframe}
              />
            </div>
          ) : (
            <pre className="tpl-text">{preview.text}</pre>
          )}

          <form className="tpl-test" onSubmit={sendTest}>
            <label htmlFor="tpl-test-to">Send a test email</label>
            <div className="tpl-test-row">
              <input
                id="tpl-test-to"
                type="email"
                required
                placeholder="you@example.com"
                value={testTo}
                onChange={(e) => setTestTo(e.target.value)}
              />
              <button type="submit" className="btn-ghost" disabled={busy !== null || hasErrors}>
                {busy === 'test' ? (
                  <>
                    <span className="spinner spinner-sm" aria-hidden="true" />
                    Sending…
                  </>
                ) : (
                  'Send test'
                )}
              </button>
            </div>
            <p className="cell-muted">
              Sends what you see above, even before saving, with “[Test]” in the subject.
            </p>
          </form>
        </div>
      </div>
    </div>
  )
}
