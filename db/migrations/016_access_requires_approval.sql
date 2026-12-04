-- Access now opens only after the admin approves the request.
-- Before this change every applicant could sign in straight away, so anyone
-- who has already used Access is approved here and no one already inside is
-- locked out: they have a sign-in session (current or expired), or they have
-- moved past Stage 1. No email is sent by this migration. Everyone else stays
-- pending and waits for approval in the admin panel ("Waiting for approval").
-- Run once, before deploying the website change. Safe to re-run.

UPDATE access_applications a
SET status = 'approved'
WHERE a.status IN ('pending', 'under_review')
  AND (
    EXISTS (SELECT 1 FROM access_sessions s WHERE s.application_id = a.id)
    OR a.panel_stage > 1
    OR a.access_stage > 1
  );
