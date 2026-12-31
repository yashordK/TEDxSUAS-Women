import type { Metadata } from "next";
import { site } from "@/lib/site";
import { STUDENT_TYPES } from "@/lib/schemas/attendee";
import { AttendeeForm } from "@/components/attend/attendee-form";
import { Hairline } from "@/components/ui/reveal";

export const metadata: Metadata = {
  title: "Apply to Attend",
  description: `Student registrations: ${site.name}, ${site.date.display}, ${site.venue.display}.`,
};

/** /attend?for=suas and /attend?for=other open with that student type chosen. */
export default async function AttendPage({ searchParams }: { searchParams: Promise<{ for?: string }> }) {
  const { for: type } = await searchParams;
  const preset = STUDENT_TYPES.find((t) => t === type);
  return (
    <main id="main" className="relative isolate overflow-hidden pb-28 pt-32 md:pt-44">
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-0 -z-10 h-[60vh] w-[120vw] -translate-x-1/2 rounded-[50%] bg-[radial-gradient(closest-side,rgb(235_0_40/0.22),transparent)]"
      />
      <div className="gutter">
        <header className="mx-auto max-w-3xl">
          <p className="eyebrow text-red-text">Attend · {site.date.display}</p>
          <h1 className="display mt-6 text-[clamp(2.75rem,8vw,6rem)]">
            Be in <span className="text-gradient">the room.</span>
          </h1>
          <Hairline className="mt-8 w-24" />
          <p className="mt-8 max-w-2xl text-lg text-grey">
            Seats are limited, so the organising committee shortlists attendees from these applications. Tell us who you
            are and why you want to be there. It takes about 3 minutes.
          </p>
        </header>

        <div className="mt-16 md:mt-20">
          <AttendeeForm preset={preset} />
        </div>
      </div>
    </main>
  );
}
