-- Editable wording for the automatic emails (admin panel > Email templates).
-- One row per template the admin has changed; a template with no row uses the
-- built-in wording in lib/emailTemplates.ts. Deleting a row = "Reset to default".
-- Read by both the admin panel and the public site (stavarkling).
-- Run in the Supabase SQL Editor (or: npm run db:migrate -- 015_email_templates.sql).
-- Safe to re-run.

CREATE TABLE IF NOT EXISTS email_templates (
  key TEXT PRIMARY KEY
    CONSTRAINT email_templates_key_format CHECK (key ~ '^[a-z0-9-]{2,64}$'),
  content JSONB NOT NULL
    CONSTRAINT email_templates_content_object CHECK (jsonb_typeof(content) = 'object'),
  updated_by_id UUID REFERENCES admin_accounts (id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE email_templates IS
  'Admin-edited wording of automatic emails, keyed by template. Missing row = built-in default.';

-- Server-side only (DATABASE_URL bypasses RLS). No anon policies by design.
ALTER TABLE email_templates ENABLE ROW LEVEL SECURITY;
