-- "TEDx before?" becomes one short answer. Run after attendees-payment.sql. Safe to run again; removes nothing.
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'attendees' AND column_name = 'previous_event') THEN
    ALTER TABLE "attendees" RENAME COLUMN "previous_event" TO "tedx_experience";
  END IF;
END $$;
ALTER TABLE "attendees" ALTER COLUMN "attended_before" DROP NOT NULL; -- no longer used
