import Link from 'next/link'
import ErrorBanner from '@/components/ErrorBanner'
import { listTemplates } from '@/lib/emailTemplateStore'
import { getTemplateDef } from '@/lib/emailTemplates'
import { formatRelative } from '@/lib/format'
import { loadOrError } from '@/lib/loadOrError'

export const dynamic = 'force-dynamic'

export default async function EmailTemplatesPage() {
  const result = await loadOrError(() => listTemplates())

  return (
    <div>
      <header className="page-header">
        <div>
          <p className="page-kicker">Email templates</p>
          <h1 className="page-title font-display">Automatic emails</h1>
          <p className="page-sub">
            These emails go out on their own. Open one to change its wording. The design stays
            the same, and a change applies to every email sent after you save.
          </p>
        </div>
      </header>

      {!result.ok ? (
        <ErrorBanner
          title="Could not load email templates"
          message={`${result.error} Until this is fixed, every email keeps using its original wording.`}
        />
      ) : (
        <ul className="template-list">
          {result.data.map((t) => {
            const def = getTemplateDef(t.key)
            return (
              <li key={t.key}>
                <Link href={`/email-templates/${t.key}`} className="template-card panel">
                  <div className="template-card-main">
                    <p className="template-card-name font-display">{def.name}</p>
                    <p className="template-card-subject">“{t.content.subject}”</p>
                    <p className="template-card-meta">
                      <span>To: {def.recipient}</span>
                      <span>{def.sentWhen}</span>
                    </p>
                  </div>
                  <div className="template-card-side">
                    {t.customised ? (
                      <span className="template-tag is-custom">Edited</span>
                    ) : (
                      <span className="template-tag">Original wording</span>
                    )}
                    {t.updatedAt ? (
                      <span className="cell-muted">
                        {formatRelative(t.updatedAt)}
                        {t.updatedBy ? ` by ${t.updatedBy}` : ''}
                      </span>
                    ) : null}
                    <span className="btn-ghost btn-sm">Edit</span>
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
