-- SUAS students register without paying. Run after attendees-tedx-experience.sql. Safe to run again; removes nothing.
ALTER TABLE "attendees" ALTER COLUMN "payment_ref" DROP NOT NULL;
ALTER TABLE "attendees" ALTER COLUMN "consent_fee" DROP NOT NULL; -- no longer used
