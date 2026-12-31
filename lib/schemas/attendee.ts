import { z } from "zod";
import { YEARS, aboutSchema, countWords } from "./speaker";

/**
 * Attendee registration. One form for everyone: `attendeeType` decides which
 * extra fields are asked and which fee applies. Details are checked before the
 * payment step, so nobody pays and then finds out they can't register.
 */
export const ATTENDEE_TYPES = ["suas", "other", "professional"] as const;
export type AttendeeType = (typeof ATTENDEE_TYPES)[number];

export const WHY_WORDS = { min: 20, max: 200 } as const;

const SUAS = /\bsuas\b|symbiosis university of applied/i;
const { fullName, email, phone, phoneIsWhatsapp } = aboutSchema.shape;

const common = {
  fullName,
  email,
  phone,
  phoneIsWhatsapp,
  attendedBefore: z.enum(["yes", "no"], { message: "Please choose one" }),
  previousEvent: z.string().trim().max(200).optional(),
  whyAttend: z
    .string()
    .trim()
    .max(3000)
    .refine((s) => countWords(s) >= WHY_WORDS.min, `At least ${WHY_WORDS.min} words please`)
    .refine((s) => countWords(s) <= WHY_WORDS.max, `Keep it under ${WHY_WORDS.max} words`),
  consentFee: z.literal(true, { message: "Please confirm you understand the fee and shortlisting" }),
  consentContact: z.literal(true, { message: "Please confirm we can contact you" }),
  // Honeypot: checked on the server only (app/attend/actions.ts).
  website: z.string().max(500).optional(),
};

const student = {
  programme: z.string().trim().min(2, "Enter your programme").max(120),
  yearOfStudy: z.enum(YEARS, { message: "Choose your year" }),
};

const suasSchema = z
  .object({
    attendeeType: z.literal("suas"),
    ...common,
    ...student,
    rollNo: z.string().trim().min(3, "Enter your roll number").max(30),
    cgpa: z
      .string()
      .trim()
      .regex(/^(\d{1,2}(\.\d{1,2})?)?$/, "Enter your CGPA as a number, e.g. 8.25")
      .refine((s) => Number(s) <= 10, "CGPA is out of 10"),
  })
  .superRefine((v, ctx) => {
    // First years may not have a result yet.
    if (!v.cgpa && v.yearOfStudy !== "1st year")
      ctx.addIssue({ code: "custom", path: ["cgpa"], message: "Enter your current CGPA" });
  });

const otherSchema = z.object({
  attendeeType: z.literal("other"),
  ...common,
  ...student,
  college: z
    .string()
    .trim()
    .min(2, "Enter your college or university")
    .max(160)
    .refine((s) => !SUAS.test(s), "That's us! Choose “SUAS student” above for the SUAS fee"),
});

const professionalSchema = z.object({
  attendeeType: z.literal("professional"),
  ...common,
  occupation: z.string().trim().min(2, "Tell us what you do").max(120),
  organisation: z.string().trim().max(160).optional(),
});

export const attendeeDetailsSchema = z.discriminatedUnion(
  "attendeeType",
  [suasSchema, otherSchema, professionalSchema],
  { message: "Please choose one" },
);

const paymentSchema = z.object({
  paymentRef: z
    .string()
    .transform((s) => s.replace(/\s/g, ""))
    .pipe(z.string().regex(/^\d{12}$/, "Enter the 12-digit UTR / UPI reference number")),
});

export const attendeeSchema = attendeeDetailsSchema.and(paymentSchema);
export type AttendeeRegistration = z.infer<typeof attendeeSchema>;
