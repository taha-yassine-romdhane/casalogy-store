-- Adds the newsletter subscriber list. Additive and safe to run more than once.
--   docker exec -i casalogy-postgres sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < prisma/manual/2026-11-29b_newsletter_subscribers.sql

CREATE TABLE IF NOT EXISTS "newsletter_subscribers" (
  "id"        TEXT NOT NULL,
  "email"     TEXT NOT NULL,
  "source"    TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "newsletter_subscribers_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "newsletter_subscribers_email_key" ON "newsletter_subscribers"("email");
