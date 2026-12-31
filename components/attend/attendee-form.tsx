"use client";

import Image from "next/image";
import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useRef, useState, useTransition } from "react";
import { Controller, useForm, type Resolver } from "react-hook-form";
import { checkAttendeeDetails, submitAttendee } from "@/app/attend/actions";
import { CheckField, ChoiceField, SelectField, TextArea, TextField } from "@/components/speak/fields";
import { SubmittedScreen } from "@/components/speak/submitted";
import { WHY_WORDS, attendeeDetailsSchema, attendeeSchema, type AttendeeType } from "@/lib/schemas/attendee";
import { YEARS } from "@/lib/schemas/speaker";
import { inr, site } from "@/lib/site";

const DEFAULTS = {
  attendeeType: "",
  fullName: "",
  email: "",
  phone: "",
  phoneIsWhatsapp: true,
  college: "",
  programme: "",
  yearOfStudy: "",
  rollNo: "",
  cgpa: "",
  occupation: "",
  organisation: "",
  tedxExperience: "",
  whyAttend: "",
  consentContact: false,
  paymentRef: "",
  website: "",
};
type FormValues = typeof DEFAULTS;

const TYPES: { value: AttendeeType; label: string }[] = [
  { value: "suas", label: "SUAS student" },
  { value: "other", label: "Student at another college" },
  { value: "professional", label: "Professional / not a student" },
];

const STORAGE_KEY = "txsw-attend-v1";
// The forms hold plain strings; the schemas narrow them on submit.
const detailsResolver = zodResolver(attendeeDetailsSchema) as unknown as Resolver<FormValues>;
const fullResolver = zodResolver(attendeeSchema) as unknown as Resolver<FormValues>;

const primary =
  "inline-flex min-h-12 items-center justify-center rounded-full bg-red px-8 text-sm font-semibold text-white shadow-[0_10px_40px_-10px_rgba(235,0,40,0.8)] transition hover:bg-[#ff0a35] disabled:cursor-wait disabled:opacity-70";
const ghost =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-white/30 px-7 text-sm font-semibold text-white transition hover:border-white hover:bg-white/5";

type Props = { preset?: AttendeeType; qrCodes: Record<number, string>; full: { suas: boolean; outside: boolean } };

export function AttendeeForm({ preset, qrCodes, full: fullGroups }: Props) {
  const [paying, setPaying] = useState(false);
  const { register, control, watch, reset, setError, handleSubmit, formState } = useForm<FormValues>({
    defaultValues: { ...DEFAULTS, attendeeType: preset ?? "" },
    resolver: paying ? fullResolver : detailsResolver,
  });
  const values = watch();
  const [serverError, setServerError] = useState<string | null>(null);
  const [refCode, setRefCode] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const top = useRef<HTMLDivElement>(null);

  // Phones often reload the page after a trip to the UPI app: keep a draft.
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
      if (saved?.values) {
        const type = saved.paying ? saved.values.attendeeType : (preset ?? saved.values.attendeeType);
        reset({ ...DEFAULTS, ...saved.values, attendeeType: type, website: "" });
        setPaying(Boolean(saved.paying) && type !== "suas");
      }
    } catch {
      /* storage blocked or corrupt: start fresh */
    }
  }, [reset, preset]);

  const serialized = JSON.stringify({ paying, values: { ...values, website: "" } });
  useEffect(() => {
    if (refCode) return;
    const t = window.setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, serialized);
      } catch {
        /* ignore */
      }
    }, 200);
    return () => window.clearTimeout(t);
  }, [serialized, refCode]);

  const type = values.attendeeType as AttendeeType | "";
  const suas = type === "suas";
  const fee = type ? site.fees[type] : 0;
  const full = type !== "" && fullGroups[suas ? "suas" : "outside"];

  if (refCode)
    return (
      <SubmittedScreen
        refCode={refCode}
        name={values.fullName}
        heading={
          <>
            You&apos;re <span className="text-gradient">{suas ? "registered." : "in."}</span>
          </>
        }
        body={
          suas
            ? "The organising committee will go through every registration. If you're shortlisted, we'll call you and tell you how to pay."
            : "Your place is booked. We'll match your payment to the transaction ID you gave us, and get in touch if anything doesn't add up."
        }
        secondary={{ href: "/#speakers", label: "See the speakers" }}
      />
    );

  // Someone already on the payment step may have paid: still let them finish.
  if (fullGroups.suas && fullGroups.outside && !paying)
    return <ClosedNotice title="Registrations are full." body="Every place has been taken. Thank you for wanting to be there." />;

  const err = (k: keyof FormValues) => formState.errors[k]?.message;

  const goTo = (payment: boolean) => {
    setPaying(payment);
    requestAnimationFrame(() => top.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  const submit = () => {
    setServerError(null);
    startTransition(async () => {
      const res = paying || suas ? await submitAttendee(values) : await checkAttendeeDetails(values);
      if (!res.ok) {
        setServerError(res.error);
        const fields = Object.entries(res.fieldErrors ?? {});
        if (paying && fields.some(([k]) => k !== "paymentRef")) goTo(false);
        fields.forEach(([k, message]) => setError(k as keyof FormValues, { message }));
        return;
      }
      if (!res.refCode) return goTo(true);
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch {
        /* ignore */
      }
      setRefCode(res.refCode);
      window.scrollTo({ top: 0 });
    });
  };

  return (
    <form noValidate onSubmit={handleSubmit(submit, (e) => paying && !e.paymentRef && goTo(false))} className="mx-auto w-full max-w-3xl space-y-9">
      <div ref={top} className="scroll-mt-28" />
      {/* Honeypot: hidden from people and assistive tech */}
      <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label>
          Leave this empty
          <input type="text" tabIndex={-1} autoComplete="off" {...register("website")} />
        </label>
      </div>

      {!paying && (
        <>
          <Controller
            control={control}
            name="attendeeType"
            render={({ field }) => (
              <ChoiceField
                name={field.name}
                label="You are a…"
                hint={`SUAS is ${site.venue.display}.`}
                required
                value={field.value}
                onChange={field.onChange}
                error={err("attendeeType")}
                options={TYPES}
              />
            )}
          />

          {type && full && (
            <ClosedNotice
              title={suas ? "SUAS registrations are closed." : "All places are taken."}
              body={suas ? "We've received all the registrations we can take from SUAS students." : "Places for guests from outside SUAS were first come, first served, and they've all gone."}
            />
          )}
          {type && !full && (
            <>
              <TextField label="Full name" required autoComplete="name" error={err("fullName")} {...register("fullName")} />
              <TextField label="Email" type="email" required autoComplete="email" inputMode="email" error={err("email")} {...register("email")} />
              <div>
                <TextField
                  label="Phone number"
                  type="tel"
                  required
                  autoComplete="tel"
                  inputMode="tel"
                  placeholder="+91 98765 43210"
                  hint={suas ? "We'll call this number if you're shortlisted." : "We'll use this number if we need to reach you about the event."}
                  error={err("phone")}
                  {...register("phone")}
                />
                <CheckField label="This number is on WhatsApp" {...register("phoneIsWhatsapp")} />
              </div>

              {type === "professional" ? (
                <div className="grid gap-9 sm:grid-cols-2">
                  <TextField label="What do you do?" required placeholder="e.g. Architect" error={err("occupation")} {...register("occupation")} />
                  <TextField label="Organisation" autoComplete="organization" placeholder="Optional" error={err("organisation")} {...register("organisation")} />
                </div>
              ) : (
                <>
                  {type === "other" && (
                    <TextField label="College / University" required autoComplete="organization" error={err("college")} {...register("college")} />
                  )}
                  <div className="grid gap-9 sm:grid-cols-2">
                    <TextField label="Programme" required placeholder="e.g. B.Tech CSE" error={err("programme")} {...register("programme")} />
                    <SelectField label="Year of study" required options={YEARS} error={err("yearOfStudy")} {...register("yearOfStudy")} />
                  </div>
                </>
              )}
              {type === "suas" && (
                <div className="grid gap-9 sm:grid-cols-2">
                  <TextField label="Roll number" required error={err("rollNo")} {...register("rollNo")} />
                  <TextField
                    label="Current CGPA"
                    required={values.yearOfStudy !== "1st year"}
                    inputMode="decimal"
                    placeholder={values.yearOfStudy === "1st year" ? "Leave blank if no result yet" : "e.g. 8.25"}
                    error={err("cgpa")}
                    {...register("cgpa")}
                  />
                </div>
              )}

              <TextField
                label="Have you attended a TEDx event before? Or watched one online?"
                required
                placeholder="A line or two is fine"
                error={err("tedxExperience")}
                {...register("tedxExperience")}
              />

              <TextArea
                label="Why do you want to attend?"
                required
                hint="What draws you to this event, and what do you hope to take away?"
                minWords={WHY_WORDS.min}
                maxWords={WHY_WORDS.max}
                value={values.whyAttend}
                error={err("whyAttend")}
                {...register("whyAttend")}
              />

              <div aria-live="polite" className="border border-white/15 px-5 py-5 sm:px-6">
                <p className="eyebrow text-red-text">{suas ? "Fee, only if you're shortlisted" : "Your fee"}</p>
                <p className="display mt-3 text-4xl">{inr(fee)}</p>
                <p className="mt-3 text-sm text-white/90">
                  {suas
                    ? "Nothing to pay now. SUAS students are shortlisted by the organising committee, and you pay only if you're selected."
                    : "Paid by UPI in the next step. Places are first come, first served: once you've paid, you're in."}
                </p>
              </div>

              <div className="space-y-4">
                <CheckField
                  label="I agree to be contacted by the TEDxSUAS Women team by email, phone or WhatsApp about my registration."
                  error={err("consentContact")}
                  {...register("consentContact")}
                />
              </div>
            </>
          )}
        </>
      )}

      {paying && full && (
        <p role="alert" className="border border-red/60 bg-red/10 px-5 py-4 text-white">
          The last place has just gone. If you&apos;ve already paid, enter your transaction ID below. If you
          haven&apos;t, please don&apos;t pay.
        </p>
      )}
      {paying && !full && <Payment fee={fee} qr={qrCodes[fee]} />}
      {paying && (
        <TextField
          label="UPI transaction ID (UTR)"
          required
          inputMode="numeric"
          autoComplete="off"
          placeholder="12 digits"
          hint="After paying, open the payment in your UPI app and copy the 12-digit UTR or UPI reference number. In PhonePe, it's the one marked UTR, not the ID starting with T."
          error={err("paymentRef")}
          {...register("paymentRef")}
        />
      )}

      {serverError && (
        <p role="alert" className="border border-red/60 bg-red/10 px-5 py-4 text-sm text-white">
          {serverError}
        </p>
      )}

      {type && (paying || !full) && (
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
          {paying && !full && (
            <button type="button" onClick={() => goTo(false)} className={ghost}>
              <span aria-hidden>←</span> Edit details
            </button>
          )}
          <button type="submit" disabled={pending} className={primary}>
            {pending ? "One moment…" : paying ? "I've paid, register me" : suas ? "Submit registration" : "Continue to payment"}
          </button>
        </div>
      )}
    </form>
  );
}

export function ClosedNotice({ title, body }: { title: string; body: string }) {
  return (
    <div role="status" className="mx-auto max-w-3xl border-l-2 border-red pl-6">
      <p className="display text-4xl">{title}</p>
      <p className="mt-3 text-grey">{body}</p>
    </div>
  );
}

function Payment({ fee, qr }: { fee: number; qr: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <section aria-label="Payment" className="grid gap-8 border border-white/15 p-5 sm:grid-cols-[200px_1fr] sm:p-6">
      <Image src={qr} alt={`UPI QR code to pay ${inr(fee)}`} width={200} height={200} unoptimized className="mx-auto rounded-lg bg-white" />
      <div>
        <p className="eyebrow text-red-text">Pay by UPI</p>
        <p className="display mt-3 text-4xl">{inr(fee)}</p>
        <p className="mt-4 text-sm text-grey">Scan the code, or pay this UPI ID from any app:</p>
        <p className="mt-1 break-all font-mono text-white">{site.upiId}</p>
        <p className="text-sm text-grey">This goes to the {site.name} organising team. Your UPI app may show a team member&apos;s name.</p>
        <button
          type="button"
          onClick={() => navigator.clipboard?.writeText(site.upiId).then(() => setCopied(true), () => {})}
          className="mt-3 text-sm font-semibold text-white underline decoration-red underline-offset-4"
        >
          <span aria-live="polite">{copied ? "Copied" : "Copy UPI ID"}</span>
        </button>
        <p className="mt-4 text-sm text-white/90">
          Then enter the transaction ID below. Your place isn&apos;t booked until you do.
        </p>
      </div>
    </section>
  );
}
