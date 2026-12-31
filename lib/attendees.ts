import "server-only";
import { count, eq, ne, or } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { logActivity } from "@/lib/admin/activity";
import { makeRefCode } from "@/lib/applications";
import { site } from "@/lib/site";
import type { AttendeeRegistration, AttendeeType } from "@/lib/schemas/attendee";
import type { NewAttendeeRow } from "@/lib/db/schema";

const T = schema.attendees;

function dbOrThrow() {
  if (!db) throw new Error("DATABASE_URL is missing or malformed in this environment");
  return db;
}

type Group = "suas" | "outside";
const groupOf = (type: AttendeeType): Group => (type === "suas" ? "suas" : "outside");

/** Registrations per group. An outside place frees up if organisers mark it "Not selected" (e.g. never paid). */
export async function placesTaken(): Promise<Record<Group, number>> {
  const rows = await dbOrThrow()
    .select({ isSuas: T.isSuas, n: count() })
    .from(T)
    .where(or(eq(T.isSuas, true), ne(T.status, "rejected")))
    .groupBy(T.isSuas);
  const n = (suas: boolean) => Number(rows.find((r) => r.isSuas === suas)?.n ?? 0);
  return { suas: n(true), outside: n(false) };
}

export async function groupsFull(): Promise<Record<Group, boolean>> {
  const taken = await placesTaken();
  return { suas: taken.suas >= site.attendeeLimits.suas, outside: taken.outside >= site.attendeeLimits.outside };
}

export async function isFull(type: AttendeeType) {
  return (await groupsFull())[groupOf(type)];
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
    tedxExperience: a.tedxExperience,
    whyAttend: a.whyAttend,
    // Stored per person, so a later price change doesn't rewrite what they paid.
    feeInr: site.fees[a.attendeeType],
    paymentRef: a.attendeeType === "suas" ? null : a.paymentRef,
    consentContact: a.consentContact,
  };
}

const TYPE_LABEL = { suas: "a SUAS student", other: "an outside student", professional: "a professional" };

// Outsiders already on the payment step when the last place goes may have paid,
// so a few over the limit are still recorded. The page itself closes at the limit.
const GRACE = { suas: 0, outside: 10 };

export type SaveResult = { refCode: string } | { problem: "email" | "payment" | "full" };

export async function saveAttendee(a: AttendeeRegistration): Promise<SaveResult> {
  const d = dbOrThrow();
  const group = groupOf(a.attendeeType);
  if ((await placesTaken())[group] >= site.attendeeLimits[group] + GRACE[group]) return { problem: "full" };

  for (let attempt = 0; attempt < 3; attempt++) {
    const refCode = makeRefCode("TXSA");
    const values = toRow(a, refCode);
    const [row] = await d.insert(T).values(values).onConflictDoNothing().returning({ id: T.id });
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
      .where(or(eq(T.email, a.email), values.paymentRef ? eq(T.paymentRef, values.paymentRef) : undefined))
      .limit(1);
    if (clash) return { problem: clash.email === a.email ? "email" : "payment" };
  }
  throw new Error("Could not allocate a reference code");
}
