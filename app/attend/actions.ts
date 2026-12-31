"use server";

import { headers } from "next/headers";
import type { z } from "zod";
import { attendeeDetailsSchema, attendeeSchema } from "@/lib/schemas/attendee";
import { emailRegistered, isFull, saveAttendee } from "@/lib/attendees";
import { sendAttendeeConfirmation } from "@/lib/email";
import { rateLimit } from "@/lib/rate-limit";
import type { SubmitResult } from "@/app/speak/actions";

type Failure = Extract<SubmitResult, { ok: false }>;

const TRY_AGAIN = "Something went wrong on our side. Please try again in a moment.";
const EMAIL_TAKEN: Failure = {
  ok: false,
  error: "This email has already been used to register. To change your answers, write to the organisers.",
  fieldErrors: { email: "Already registered" },
};

function invalid(error: z.ZodError): Failure {
  const fieldErrors: Record<string, string> = {};
  for (const i of error.issues) fieldErrors[String(i.path[0])] ??= i.message;
  return { ok: false, error: "Some answers need another look.", fieldErrors };
}

/** Generous: a whole campus can share one IP. */
async function tooMany(action: string): Promise<Failure | null> {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
  const limit = rateLimit(`${action}:${ip}`, 300);
  return limit.ok
    ? null
    : { ok: false, error: `Too many attempts from this network. Please try again in ${limit.retryInMin} minutes.` };
}

/** Runs before the payment step (not for SUAS students, who pay later): nobody should pay for a registration we can't take. */
export async function checkAttendeeDetails(input: unknown): Promise<{ ok: true; refCode?: undefined } | Failure> {
  const parsed = attendeeDetailsSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const blocked = await tooMany("attend-check");
  if (blocked) return blocked;
  try {
    if (await isFull(parsed.data.attendeeType)) return { ok: false, error: "The last place has just gone. Please don't pay." };
    if (await emailRegistered(parsed.data.email)) return EMAIL_TAKEN;
  } catch (err) {
    console.error("[attend] check failed", err);
    return { ok: false, error: TRY_AGAIN };
  }
  return { ok: true };
}

export async function submitAttendee(input: unknown): Promise<SubmitResult> {
  // Honeypot filled: pretend success so bots learn nothing, and store nothing.
  const honeypot = (input as { website?: unknown } | null)?.website;
  if (typeof honeypot === "string" && honeypot.trim() !== "") {
    return { ok: true, refCode: "TXSA-27-0000" };
  }

  const parsed = attendeeSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const blocked = await tooMany("attend");
  if (blocked) return blocked;

  const suas = parsed.data.attendeeType === "suas";
  let result: Awaited<ReturnType<typeof saveAttendee>>;
  try {
    result = await saveAttendee(parsed.data);
  } catch (err) {
    console.error("[attend] save failed", err);
    const paid = suas ? "" : ", so you don't need to pay again";
    return { ok: false, error: `${TRY_AGAIN} Your answers are kept on this device${paid}.` };
  }
  if ("problem" in result) {
    if (result.problem === "email") return EMAIL_TAKEN;
    if (result.problem === "payment")
      return {
        ok: false,
        error: "This transaction ID is already on another registration. Check the number, or write to the organisers.",
        fieldErrors: { paymentRef: "Already used" },
      };
    return {
      ok: false,
      error: suas
        ? "Registrations for SUAS students have just closed."
        : "Registrations closed before this reached us. If you've already paid, write to the organisers with your transaction ID.",
    };
  }

  // Best-effort: the registration is already safely stored.
  await sendAttendeeConfirmation(parsed.data, result.refCode).catch((e) => console.error("[attend] email failed", e));
  return { ok: true, refCode: result.refCode };
}
