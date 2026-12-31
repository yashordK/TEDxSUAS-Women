import type { Metadata } from "next";
import QRCode from "qrcode";
import { inr, site } from "@/lib/site";
import { registrationState } from "@/lib/attendees";
import { ATTENDEE_TYPES } from "@/lib/schemas/attendee";
import { AttendeeForm, ClosedNotice } from "@/components/attend/attendee-form";
import { Hairline } from "@/components/ui/reveal";

export const metadata: Metadata = {
  title: "Register to Attend",
  description: `Attendee registrations: ${site.name}, ${site.date.display}, ${site.venue.display}.`,
};

// Always fresh: the form closes when places run out.
export const dynamic = "force-dynamic";

/** Payment QR for one amount, as a data URL. */
const qr = (amount: number) =>
  QRCode.toDataURL(
    `upi://pay?pa=${encodeURIComponent(site.upiId)}&pn=${encodeURIComponent(`${site.name} organising team`)}&am=${amount}&cu=INR&tn=${encodeURIComponent(site.name)}`,
    { margin: 2, width: 480 },
  );

/** /attend?for=suas, ?for=other and ?for=professional open with that type chosen. */
export default async function AttendPage({ searchParams }: { searchParams: Promise<{ for?: string }> }) {
  const { for: type } = await searchParams;
  const preset = ATTENDEE_TYPES.find((t) => t === type);
  const state = await registrationState();
  const amounts = [...new Set<number>(Object.values(site.fees))];
  const qrCodes = state !== "soon" ? Object.fromEntries(await Promise.all(amounts.map(async (a) => [a, await qr(a)]))) : {};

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
            Open to students and professionals. Registrations close at {site.attendeeLimit}, and the organising committee
            shortlists attendees from them. The fee is {inr(site.fees.suas)} for SUAS students and {inr(site.fees.other)}{" "}
            for everyone else, paid by UPI as you register.
          </p>
        </header>

        <div className="mt-16 md:mt-20">
          {state === "soon" ? (
            <ClosedNotice title="Opening soon." body="Attendee registrations aren't open yet. Please check back shortly." />
          ) : (
            <AttendeeForm preset={preset} qrCodes={qrCodes} full={state === "full"} />
          )}
        </div>
      </div>
    </main>
  );
}
