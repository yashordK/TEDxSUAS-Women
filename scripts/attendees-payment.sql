-- Attendee payments and professionals. Run once AFTER the attendees table exists and BEFORE deploying.
-- Adds columns and makes student-only fields optional; removes nothing. Safe to run again.
ALTER TABLE "attendees" ADD COLUMN IF NOT EXISTS "is_student" boolean DEFAULT true NOT NULL;
ALTER TABLE "attendees" ADD COLUMN IF NOT EXISTS "occupation" text;
ALTER TABLE "attendees" ADD COLUMN IF NOT EXISTS "organisation" text;
ALTER TABLE "attendees" ADD COLUMN IF NOT EXISTS "payment_ref" text NOT NULL CONSTRAINT "attendees_payment_ref_unique" UNIQUE;
ALTER TABLE "attendees" ADD COLUMN IF NOT EXISTS "payment_verified" boolean DEFAULT false NOT NULL;
ALTER TABLE "attendees" ALTER COLUMN "college" DROP NOT NULL;
ALTER TABLE "attendees" ALTER COLUMN "programme" DROP NOT NULL;
ALTER TABLE "attendees" ALTER COLUMN "year_of_study" DROP NOT NULL;
