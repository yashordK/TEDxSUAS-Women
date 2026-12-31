import "server-only";
import { db, schema } from "@/lib/db";
import { logActivity } from "@/lib/admin/activity";
import { makeRefCode } from "@/lib/applications";
import { site } from "@/lib/site";
import type { AttendeeRegistration } from "@/lib/schemas/attendee";
import type { NewAttendeeRow } from "@/lib/db/schema";

function toRow(a: AttendeeRegistration, refCode: string): NewAttendeeRow {
  const suas = a.studentType === "suas";
  return {
    refCode,
    isSuas: suas,
    fullName: a.fullName,
    email: a.email,
    phone: a.phone,
    phoneIsWhatsapp: a.phoneIsWhatsapp,
    college: suas ? site.venue.name : a.college,
    programme: a.programme,
    yearOfStudy: a.yearOfStudy,
    rollNo: suas ? a.rollNo : null,
    cgpa: suas ? a.cgpa || null : null,
    attendedBefore: a.attendedBefore === "yes",
    previousEvent: a.attendedBefore === "yes" ? a.previousEvent || null : null,
    whyAttend: a.whyAttend,
    // Stored per person, so a later price change doesn't rewrite what they agreed to.
    feeInr: site.fees[a.studentType],
    consentFee: a.consentFee,
    consentContact: a.consentContact,
  };
}

/** Null when this email has already registered; retries on a ref-code collision. */
export async function saveAttendee(a: AttendeeRegistration): Promise<string | null> {
  if (!db) throw new Error("DATABASE_URL is missing or malformed in this environment");
  for (let attempt = 0; attempt < 3; attempt++) {
    const refCode = makeRefCode("TXSA");
    const [row] = await db
      .insert(schema.attendees)
      .values(toRow(a, refCode))
      .onConflictDoNothing()
      .returning({ id: schema.attendees.id });
    if (row) {
      await logActivity(
        { visitor: a.fullName },
        "attendee_registered",
        `applied to attend as ${a.studentType === "suas" ? "a SUAS student" : "an outside student"} (${refCode})`,
        { type: "attendee", id: row.id },
      );
      return refCode;
    }
    const existing = await db.query.attendees.findFirst({
      columns: { id: true },
      where: (t, { eq }) => eq(t.email, a.email),
    });
    if (existing) return null;
  }
  throw new Error("Could not allocate a reference code");
}
