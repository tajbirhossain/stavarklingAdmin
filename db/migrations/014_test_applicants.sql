-- "Test applicants" folder in the admin panel.
-- Membership lives in its own table so moving someone in or out never touches
-- their access_applications row (status, stage, updated_at all stay as they are).
-- Run in the Supabase SQL Editor (or: npm run db:migrate -- 014_test_applicants.sql).
-- Safe to re-run.

CREATE TABLE IF NOT EXISTS admin_test_applicants (
  application_id UUID PRIMARY KEY
    REFERENCES access_applications (id) ON DELETE CASCADE,
  marked_by UUID REFERENCES admin_accounts (id) ON DELETE SET NULL,
  marked_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE admin_test_applicants IS
  'Applicants the admin has filed under "Test applicants". Admin-only bookkeeping.';

-- Server-side only (DATABASE_URL bypasses RLS). No anon policies by design.
ALTER TABLE admin_test_applicants ENABLE ROW LEVEL SECURITY;
