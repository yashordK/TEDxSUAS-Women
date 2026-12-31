import type { Metadata } from "next";
import QRCode from "qrcode";
import { site } from "@/lib/site";
import { groupsFull } from "@/lib/attendees";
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
  const open = Boolean(site.upiId);
  const full = open ? await groupsFull() : { suas: false, outside: false };
  // SUAS students pay later, so only the outside fees need a code here.
  const amounts = [...new Set<number>([site.fees.other, site.fees.professional])];
  const qrCodes = open ? Object.fromEntries(await Promise.all(amounts.map(async (a) => [a, await qr(a)]))) : {};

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
            Open to students and professionals. Tell us who you are and why you want to be there.
          </p>
        </header>

        <div className="mt-16 md:mt-20">
          {!open ? (
            <ClosedNotice title="Opening soon." body="Attendee registrations aren't open yet. Please check back shortly." />
          ) : (
            <AttendeeForm preset={preset} qrCodes={qrCodes} full={full} />
          )}
        </div>
      </div>
    </main>
  );
}
