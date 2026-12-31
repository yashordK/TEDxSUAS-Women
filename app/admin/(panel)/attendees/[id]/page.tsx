import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin/auth";
import { activityFor, getAttendee } from "@/lib/admin/data";
import { ActivityList } from "@/components/admin/activity-list";
import { ReviewForm } from "@/components/admin/forms";
import { Card, StatusBadge, btnGhost, fmtDate } from "@/components/admin/ui";
import { paymentLabel } from "@/lib/admin/status";
import { inr } from "@/lib/site";

export default async function AttendeeDetail({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const a = await getAttendee(id);
  if (!a) notFound();
  const history = await activityFor("attendee", a.id);

  const phoneDigits = a.phone.replace(/[^\d]/g, "");
  const wa = phoneDigits.length === 10 ? `91${phoneDigits}` : phoneDigits;

  const about: [string, React.ReactNode][] = [
    ["Email", <a key="e" href={`mailto:${a.email}`} className="text-red-text hover:text-white">{a.email}</a>],
    [
      "Phone",
      <span key="p" className="flex flex-wrap items-center gap-3">
        <a href={`tel:${a.phone}`} className="hover:text-white">{a.phone}</a>
        {a.phoneIsWhatsapp && (
          <a href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer" className="rounded bg-emerald-500/15 px-2 py-0.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25">
            WhatsApp
          </a>
        )}
      </span>,
    ],
    ...((a.isStudent
      ? [
          ["College", a.college],
          ["Programme", a.programme],
          ["Year", a.yearOfStudy],
        ]
      : [
          ["Occupation", a.occupation],
          ["Organisation", a.organisation],
        ]) as [string, string | null][]),
    ...(a.isSuas
      ? ([
          ["Roll number", a.rollNo],
          ["CGPA", a.cgpa ?? "No result yet"],
        ] as [string, string][])
      : []),
    ["TEDx before?", a.tedxExperience],
    ["Fee", `${inr(a.feeInr)} (${paymentLabel(a).toLowerCase()})`],
    ...(a.paymentRef ? ([["UPI transaction ID", <span key="u" className="font-mono">{a.paymentRef}</span>]] as [string, React.ReactNode][]) : []),
  ];

  return (
    <div className="space-y-6">
      <Link href="/admin/attendees" className="text-sm text-grey hover:text-white">
        ← All attendees
      </Link>

      <header className="flex flex-col gap-4 border-b border-white/10 pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="font-mono text-xs text-grey">{a.refCode}</p>
          <h1 className="mt-1 font-[family-name:var(--font-playfair)] text-3xl font-bold text-white md:text-4xl">{a.fullName}</h1>
          <p className="mt-2 text-white/80">
            {a.isSuas ? "SUAS student" : a.isStudent ? "Outside student" : "Professional"} <span className="text-grey">· received {fmtDate(a.createdAt)}</span>
          </p>
        </div>
        <div className="flex items-center gap-3">
          <StatusBadge status={a.status} />
          <a href={`mailto:${a.email}?subject=${encodeURIComponent(`Attending TEDxSUAS Women (${a.refCode})`)}`} className={btnGhost}>
            Email attendee
          </a>
        </div>
      </header>

      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <Card>
            <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-white/60">Attendee</h2>
            <dl className="mt-4 divide-y divide-white/10">
              {about.map(([k, v]) => (
                <div key={k} className="grid gap-1 py-2.5 text-sm sm:grid-cols-[10rem_1fr] sm:gap-4">
                  <dt className="text-grey">{k}</dt>
                  <dd className="text-white">{v || "-"}</dd>
                </div>
              ))}
            </dl>
          </Card>
          <Card>
            <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-red-text">Why they want to attend</h2>
            <p className="mt-3 whitespace-pre-line text-[15px] leading-relaxed text-white/90">{a.whyAttend}</p>
          </Card>
        </div>

        <aside className="space-y-4 xl:sticky xl:top-8 xl:self-start">
          <Card>
            <h2 className="mb-4 text-xs font-semibold uppercase tracking-[0.2em] text-white/60">Review</h2>
            <ReviewForm kind="attendee" paymentVerified={a.paymentVerified} key={`${a.status}:${a.updatedAt?.toISOString() ?? ""}`} id={a.id} status={a.status} notes={a.notes ?? ""} />
            {a.updatedBy && (
              <p className="mt-4 text-xs text-grey">
                Last updated by {a.updatedBy} · {fmtDate(a.updatedAt)}
              </p>
            )}
          </Card>
          <Card>
            <h2 className="mb-1 text-xs font-semibold uppercase tracking-[0.2em] text-white/60">History</h2>
            <ActivityList rows={history} compact />
          </Card>
        </aside>
      </div>
    </div>
  );
}
