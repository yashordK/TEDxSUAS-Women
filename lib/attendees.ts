import "server-only";
import { count, eq, or } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { logActivity } from "@/lib/admin/activity";
import { makeRefCode } from "@/lib/applications";
import { site } from "@/lib/site";
import type { AttendeeRegistration } from "@/lib/schemas/attendee";
import type { NewAttendeeRow } from "@/lib/db/schema";

const T = schema.attendees;

function dbOrThrow() {
  if (!db) throw new Error("DATABASE_URL is missing or malformed in this environment");
  return db;
}

async function registered() {
  const [{ n }] = await dbOrThrow().select({ n: count() }).from(T);
  return Number(n);
}

/** "soon" until the organisers' UPI ID is set; "full" once the limit is reached. */
export async function registrationState(): Promise<"open" | "full" | "soon"> {
  if (!site.upi.id || !site.upi.name) return "soon";
  return (await registered()) >= site.attendeeLimit ? "full" : "open";
}

export async function emailRegistered(email: string) {
  const rows = await dbOrThrow().select({ id: T.id }).from(T).where(eq(T.email, email)).limit(1);
  return rows.length > 0;
}

function toRow(a: AttendeeRegistration, refCode: string): NewAttendeeRow {
  const professional = a.attendeeType === "professional";
  return {
    refCode,
    isSuas: a.attendeeType === "suas",
    isStudent: !professional,
    fullName: a.fullName,
    email: a.email,
    phone: a.phone,
    phoneIsWhatsapp: a.phoneIsWhatsapp,
    college: a.attendeeType === "suas" ? site.venue.name : a.attendeeType === "other" ? a.college : null,
    programme: professional ? null : a.programme,
    yearOfStudy: professional ? null : a.yearOfStudy,
    rollNo: a.attendeeType === "suas" ? a.rollNo : null,
    cgpa: a.attendeeType === "suas" ? a.cgpa || null : null,
    occupation: professional ? a.occupation : null,
    organisation: professional ? a.organisation || null : null,
    attendedBefore: a.attendedBefore === "yes",
    previousEvent: a.attendedBefore === "yes" ? a.previousEvent || null : null,
    whyAttend: a.whyAttend,
    // Stored per person, so a later price change doesn't rewrite what they paid.
    feeInr: site.fees[a.attendeeType],
    paymentRef: a.paymentRef,
    consentFee: a.consentFee,
    consentContact: a.consentContact,
  };
}

const TYPE_LABEL = { suas: "a SUAS student", other: "an outside student", professional: "a professional" };

// People already on the payment step when the last place goes have paid, so a
// few over the limit are still recorded. The page itself closes at the limit.
const GRACE = 15;

export type SaveResult = { refCode: string } | { problem: "email" | "payment" | "full" };

export async function saveAttendee(a: AttendeeRegistration): Promise<SaveResult> {
  const d = dbOrThrow();
  if ((await registered()) >= site.attendeeLimit + GRACE) return { problem: "full" };

  for (let attempt = 0; attempt < 3; attempt++) {
    const refCode = makeRefCode("TXSA");
    const [row] = await d.insert(T).values(toRow(a, refCode)).onConflictDoNothing().returning({ id: T.id });
    if (row) {
      await logActivity(
        { visitor: a.fullName },
        "attendee_registered",
        `registered to attend as ${TYPE_LABEL[a.attendeeType]} (${refCode})`,
        { type: "attendee", id: row.id },
      );
      return { refCode };
    }
    // Conflict on the email, the transaction ID, or (unlikely) the ref code.
    const [clash] = await d
      .select({ email: T.email })
      .from(T)
      .where(or(eq(T.email, a.email), eq(T.paymentRef, a.paymentRef)))
      .limit(1);
    if (clash) return { problem: clash.email === a.email ? "email" : "payment" };
  }
  throw new Error("Could not allocate a reference code");
}
