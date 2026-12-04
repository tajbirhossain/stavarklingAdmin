import Link from 'next/link'
import { notFound } from 'next/navigation'
import EmailTemplateEditor from '@/components/EmailTemplateEditor'
import ErrorBanner from '@/components/ErrorBanner'
import { CONTACT_EMAIL, siteUrl } from '@/lib/accessEmail'
import { getTemplate } from '@/lib/emailTemplateStore'
import { getTemplateDef, isTemplateKey } from '@/lib/emailTemplates'
import { loadOrError } from '@/lib/loadOrError'

export const dynamic = 'force-dynamic'

type Params = Promise<{ key: string }>

export default async function EmailTemplatePage({ params }: { params: Params }) {
  const { key } = await params
  if (!isTemplateKey(key)) notFound()
  const def = getTemplateDef(key)
  const result = await loadOrError(() => getTemplate(key))

  return (
    <div>
      <Link href="/email-templates" className="back-link">
        ← Back to email templates
      </Link>
      <header className="page-header">
        <div>
          <p className="page-kicker">Email template · to {def.recipient}</p>
          <h1 className="page-title font-display">{def.name}</h1>
          <p className="page-sub">Sent: {def.sentWhen}</p>
        </div>
      </header>

      {!result.ok ? (
        <ErrorBanner
          title="Could not load this template"
          message={`${result.error} The email keeps using its original wording until this is fixed.`}
        />
      ) : (
        <EmailTemplateEditor
          templateKey={key}
          initial={result.data}
          contactEmail={CONTACT_EMAIL}
          siteUrl={siteUrl()}
        />
      )}
    </div>
  )
}
