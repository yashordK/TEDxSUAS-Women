-- Attendee registrations. Run once in the Neon SQL editor BEFORE deploying the attendee form.
-- Only adds a new table; safe to run again.
CREATE TABLE IF NOT EXISTS "attendees" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"ref_code" text NOT NULL,
	"is_suas" boolean NOT NULL,
	"full_name" text NOT NULL,
	"email" text NOT NULL,
	"phone" text NOT NULL,
	"phone_is_whatsapp" boolean DEFAULT true NOT NULL,
	"college" text NOT NULL,
	"programme" text NOT NULL,
	"year_of_study" text NOT NULL,
	"roll_no" text,
	"cgpa" numeric(4, 2),
	"attended_before" boolean NOT NULL,
	"previous_event" text,
	"why_attend" text NOT NULL,
	"fee_inr" integer NOT NULL,
	"consent_fee" boolean NOT NULL,
	"consent_contact" boolean NOT NULL,
	"status" text DEFAULT 'new' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"notes" text,
	"updated_at" timestamp with time zone,
	"updated_by" text,
	CONSTRAINT "attendees_ref_code_unique" UNIQUE("ref_code"),
	CONSTRAINT "attendees_email_unique" UNIQUE("email")
);
CREATE INDEX IF NOT EXISTS "attendees_created_idx" ON "attendees" USING btree ("created_at");
CREATE INDEX IF NOT EXISTS "attendees_status_idx" ON "attendees" USING btree ("status");
