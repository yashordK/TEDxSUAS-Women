import { z } from "zod";
import { YEARS, aboutSchema, countWords } from "./speaker";

/**
 * Attendee registration. One form for everyone: `studentType` decides which
 * extra fields are asked and which fee applies. Shared by the form and the
 * server action.
 */
export const STUDENT_TYPES = ["suas", "other"] as const;
export type StudentType = (typeof STUDENT_TYPES)[number];

export const WHY_WORDS = { min: 20, max: 200 } as const;

const SUAS = /\bsuas\b|symbiosis university of applied/i;
const { fullName, email, phone, phoneIsWhatsapp } = aboutSchema.shape;

const common = {
  fullName,
  email,
  phone,
  phoneIsWhatsapp,
  programme: z.string().trim().min(2, "Enter your programme").max(120),
  yearOfStudy: z.enum(YEARS, { message: "Choose your year" }),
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

const suasSchema = z
  .object({
    studentType: z.literal("suas"),
    ...common,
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
  studentType: z.literal("other"),
  ...common,
  college: z
    .string()
    .trim()
    .min(2, "Enter your college or university")
    .max(160)
    .refine((s) => !SUAS.test(s), "That's us! Choose “Yes, I'm at SUAS” above for the SUAS fee"),
});

export const attendeeSchema = z.discriminatedUnion("studentType", [suasSchema, otherSchema], {
  message: "Please choose one",
});
export type AttendeeRegistration = z.infer<typeof attendeeSchema>;
