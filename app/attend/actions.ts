"use server";

import { headers } from "next/headers";
import { attendeeSchema } from "@/lib/schemas/attendee";
import { saveAttendee } from "@/lib/attendees";
import { sendAttendeeConfirmation } from "@/lib/email";
import { rateLimit } from "@/lib/rate-limit";
import type { SubmitResult } from "@/app/speak/actions";

export async function submitAttendee(input: unknown): Promise<SubmitResult> {
  // Honeypot filled: pretend success so bots learn nothing, and store nothing.
  const honeypot = (input as { website?: unknown } | null)?.website;
  if (typeof honeypot === "string" && honeypot.trim() !== "") {
    return { ok: true, refCode: "TXSA-27-0000" };
  }

  const parsed = attendeeSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const i of parsed.error.issues) fieldErrors[String(i.path[0])] ??= i.message;
    return { ok: false, error: "Some answers need another look.", fieldErrors };
  }

  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
  // Generous: a whole campus can share one IP.
  const limit = rateLimit(`attend:${ip}`, 150);
  if (!limit.ok) {
    return { ok: false, error: `Too many submissions from this network. Please try again in ${limit.retryInMin} minutes.` };
  }

  let refCode: string | null;
  try {
    refCode = await saveAttendee(parsed.data);
  } catch (err) {
    console.error("[attend] save failed", err);
    return { ok: false, error: "We couldn't save your registration just now. Please try again in a moment." };
  }
  if (!refCode) {
    return {
      ok: false,
      error: "This email has already been used to register. To change your answers, write to the organisers.",
      fieldErrors: { email: "Already registered" },
    };
  }

  // Best-effort: the registration is already safely stored.
  await sendAttendeeConfirmation(parsed.data, refCode).catch((e) => console.error("[attend] email failed", e));
  return { ok: true, refCode };
}
