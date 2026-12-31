"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState, useTransition } from "react";
import { Controller, useForm, type Resolver } from "react-hook-form";
import { submitAttendee } from "@/app/attend/actions";
import { CheckField, ChoiceField, SelectField, TextArea, TextField } from "@/components/speak/fields";
import { SubmittedScreen } from "@/components/speak/submitted";
import { WHY_WORDS, attendeeSchema, type StudentType } from "@/lib/schemas/attendee";
import { YEARS } from "@/lib/schemas/speaker";
import { inr, site } from "@/lib/site";

const DEFAULTS = {
  studentType: "",
  fullName: "",
  email: "",
  phone: "",
  phoneIsWhatsapp: true,
  college: "",
  programme: "",
  yearOfStudy: "",
  rollNo: "",
  cgpa: "",
  attendedBefore: "",
  previousEvent: "",
  whyAttend: "",
  consentFee: false,
  consentContact: false,
  website: "",
};
type FormValues = typeof DEFAULTS;

export function AttendeeForm({ preset }: { preset?: StudentType }) {
  const { register, control, watch, setError, handleSubmit, formState } = useForm<FormValues>({
    defaultValues: { ...DEFAULTS, studentType: preset ?? "" },
    // The form holds plain strings; the schema narrows them on submit.
    resolver: zodResolver(attendeeSchema) as unknown as Resolver<FormValues>,
  });
  const values = watch();
  const [serverError, setServerError] = useState<string | null>(null);
  const [refCode, setRefCode] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (refCode)
    return (
      <SubmittedScreen
        refCode={refCode}
        name={values.fullName}
        heading={
          <>
            We have your <span className="text-gradient">application.</span>
          </>
        }
        body="The organising committee will go through every application, and we'll contact you if you're shortlisted. There's nothing to pay until then."
        secondary={{ href: "/#speakers", label: "See the speakers" }}
      />
    );

  const err = (k: keyof FormValues) => formState.errors[k]?.message;
  const type = values.studentType as StudentType | "";
  const isSuas = type === "suas";

  const submit = () => {
    setServerError(null);
    startTransition(async () => {
      const res = await submitAttendee(values);
      if (res.ok) {
        setRefCode(res.refCode);
        window.scrollTo({ top: 0 });
        return;
      }
      setServerError(res.error);
      Object.entries(res.fieldErrors ?? {}).forEach(([k, message], i) =>
        setError(k as keyof FormValues, { message }, { shouldFocus: i === 0 }),
      );
    });
  };

  return (
    <form noValidate onSubmit={handleSubmit(submit)} className="mx-auto w-full max-w-3xl space-y-9">
      {/* Honeypot: hidden from people and assistive tech */}
      <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label>
          Leave this empty
          <input type="text" tabIndex={-1} autoComplete="off" {...register("website")} />
        </label>
      </div>

      <Controller
        control={control}
        name="studentType"
        render={({ field }) => (
          <ChoiceField
            name={field.name}
            label="Are you a SUAS student?"
            hint={`${site.venue.display}.`}
            required
            value={field.value}
            onChange={field.onChange}
            error={err("studentType")}
            options={[
              { value: "suas", label: "Yes, I'm at SUAS" },
              { value: "other", label: "No, I study elsewhere" },
            ]}
          />
        )}
      />

      {type && (
        <>
          <div aria-live="polite" className="border border-white/15 px-5 py-5 sm:px-6">
            <p className="eyebrow text-red-text">{isSuas ? "SUAS students" : "Students from other colleges"}</p>
            <p className="display mt-3 text-4xl">{inr(site.fees[type])}</p>
            <p className="mt-3 text-sm text-grey">
              Non-refundable. You don&apos;t pay now: the organising committee shortlists attendees first, and contacts
              those selected about payment.
            </p>
          </div>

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
              error={err("phone")}
              {...register("phone")}
            />
            <CheckField label="This number is on WhatsApp" {...register("phoneIsWhatsapp")} />
          </div>

          {!isSuas && (
            <TextField label="College / University" required autoComplete="organization" error={err("college")} {...register("college")} />
          )}
          <div className="grid gap-9 sm:grid-cols-2">
            <TextField label="Programme" required placeholder="e.g. B.Tech CSE" error={err("programme")} {...register("programme")} />
            <SelectField label="Year of study" required options={YEARS} error={err("yearOfStudy")} {...register("yearOfStudy")} />
          </div>
          {isSuas && (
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

          <Controller
            control={control}
            name="attendedBefore"
            render={({ field }) => (
              <ChoiceField
                name={field.name}
                label="Have you attended a TEDx event before?"
                required
                value={field.value}
                onChange={field.onChange}
                error={err("attendedBefore")}
                options={[
                  { value: "yes", label: "Yes" },
                  { value: "no", label: "No, this would be my first" },
                ]}
              />
            )}
          />
          {values.attendedBefore === "yes" && (
            <TextField label="Which one?" placeholder="e.g. TEDxSUAS 2026" error={err("previousEvent")} {...register("previousEvent")} />
          )}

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

          <div className="space-y-4 border-t border-line pt-10">
            <CheckField
              label={`I understand that attendees are shortlisted by the organising committee, and that if I'm selected the fee is ${inr(site.fees[type])} and non-refundable.`}
              error={err("consentFee")}
              {...register("consentFee")}
            />
            <CheckField
              label="I agree to be contacted by the TEDxSUAS Women team by email, phone or WhatsApp about my registration."
              error={err("consentContact")}
              {...register("consentContact")}
            />
          </div>

          {serverError && (
            <p role="alert" className="border border-red/60 bg-red/10 px-5 py-4 text-sm text-white">
              {serverError}
            </p>
          )}

          <button
            type="submit"
            disabled={pending}
            className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-red px-8 text-sm font-semibold text-white shadow-[0_10px_40px_-10px_rgba(235,0,40,0.8)] transition hover:bg-[#ff0a35] disabled:cursor-wait disabled:opacity-70 sm:w-auto"
          >
            {pending ? "Sending…" : "Apply to attend"}
          </button>
        </>
      )}
    </form>
  );
}
