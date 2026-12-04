import { query, withTransaction } from '@/lib/db'
import {
  EMAIL_TEMPLATES,
  cleanContent,
  getTemplateDef,
  mergeContent,
  validateContent,
  type TemplateContent,
  type TemplateKey,
} from '@/lib/emailTemplates'

export type StoredTemplate = {
  key: TemplateKey
  /** Wording in use: saved edits over the defaults. */
  content: TemplateContent
  customised: boolean
  updatedAt: string | null
  updatedBy: string | null
}

type Row = {
  key: string
  content: unknown
  updated_at: Date
  updated_by: string | null
}

const SELECT = `
  SELECT t.key, t.content, t.updated_at, a.username AS updated_by
  FROM email_templates t
  LEFT JOIN admin_accounts a ON a.id = t.updated_by_id
`

function toStored(key: TemplateKey, row: Row | undefined): StoredTemplate {
  return {
    key,
    content: mergeContent(key, row?.content),
    customised: Boolean(row),
    updatedAt: row ? row.updated_at.toISOString() : null,
    updatedBy: row?.updated_by ?? null,
  }
}

export async function listTemplates(): Promise<StoredTemplate[]> {
  const result = await query<Row>(SELECT)
  const byKey = new Map(result.rows.map((r) => [r.key, r]))
  return EMAIL_TEMPLATES.map((t) => toStored(t.key, byKey.get(t.key)))
}

export async function getTemplate(key: TemplateKey): Promise<StoredTemplate> {
  const result = await query<Row>(`${SELECT} WHERE t.key = $1 LIMIT 1`, [key])
  return toStored(key, result.rows[0])
}

/** Never throws: falls back to the defaults so an email always goes out. */
export async function loadTemplateContent(key: TemplateKey): Promise<TemplateContent> {
  try {
    return (await getTemplate(key)).content
  } catch (err) {
    console.error(`email template "${key}" could not be loaded; using the default`, err)
    return mergeContent(key, null)
  }
}

export type SaveResult =
  | { ok: true; template: StoredTemplate }
  | { ok: false; code: 'invalid'; errors: Record<string, string> }
  | { ok: false; code: 'conflict' }

function sameVersion(row: Row | undefined, expected: string | null) {
  if (!row) return expected === null
  if (expected === null) return false
  return Math.abs(row.updated_at.getTime() - new Date(expected).getTime()) <= 1
}

/**
 * Save the wording. expectedUpdatedAt is the version the admin started from
 * (null = they were editing the defaults), so two tabs cannot overwrite each other.
 */
export async function saveTemplate(input: {
  key: TemplateKey
  content: unknown
  expectedUpdatedAt: string | null
  adminId: string
}): Promise<SaveResult> {
  const content = cleanContent(input.key, input.content)
  const errors = validateContent(input.key, content)
  if (Object.keys(errors).length) return { ok: false, code: 'invalid', errors }

  return withTransaction(async (client) => {
    const current = await client.query<Row>(
      `SELECT key, content, updated_at, NULL AS updated_by
       FROM email_templates WHERE key = $1 FOR UPDATE`,
      [input.key]
    )
    if (!sameVersion(current.rows[0], input.expectedUpdatedAt)) {
      return { ok: false as const, code: 'conflict' as const }
    }
    // Same as the original wording: store nothing, so it shows as "Original wording".
    const def = getTemplateDef(input.key)
    if (def.fields.every((f) => content[f.id] === (def.defaults[f.id] ?? ''))) {
      await client.query('DELETE FROM email_templates WHERE key = $1', [input.key])
      return { ok: true as const, template: toStored(input.key, undefined) }
    }
    await client.query(
      `INSERT INTO email_templates (key, content, updated_by_id, updated_at)
       VALUES ($1, $2::jsonb, $3, now())
       ON CONFLICT (key) DO UPDATE
         SET content = EXCLUDED.content,
             updated_by_id = EXCLUDED.updated_by_id,
             updated_at = now()`,
      [input.key, JSON.stringify(content), input.adminId]
    )
    const saved = await client.query<Row>(`${SELECT} WHERE t.key = $1`, [input.key])
    return { ok: true as const, template: toStored(input.key, saved.rows[0]) }
  })
}

/** Go back to the built-in wording. */
export async function resetTemplate(key: TemplateKey): Promise<StoredTemplate> {
  await query('DELETE FROM email_templates WHERE key = $1', [key])
  return toStored(key, undefined)
}
