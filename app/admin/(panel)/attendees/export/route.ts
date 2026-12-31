import { NextResponse, type NextRequest } from "next/server";
import { getAdmin } from "@/lib/admin/auth";
import { csvResponse } from "@/lib/admin/csv";
import { listAttendees } from "@/lib/admin/data";

export const dynamic = "force-dynamic";

const COLUMNS: [string, string][] = [
  ["refCode", "Reference"],
  ["createdAt", "Received"],
  ["status", "Status"],
  ["isSuas", "SUAS student"],
  ["fullName", "Name"],
  ["email", "Email"],
  ["phone", "Phone"],
  ["phoneIsWhatsapp", "WhatsApp"],
  ["college", "College"],
  ["programme", "Programme"],
  ["yearOfStudy", "Year"],
  ["rollNo", "Roll number"],
  ["cgpa", "CGPA"],
  ["attendedBefore", "Attended TEDx before"],
  ["previousEvent", "Which event"],
  ["whyAttend", "Why attend"],
  ["feeInr", "Fee (INR)"],
  ["notes", "Organiser notes"],
  ["updatedBy", "Last updated by"],
];

export async function GET(req: NextRequest) {
  const admin = await getAdmin();
  if (!admin) return new NextResponse("Unauthorized", { status: 401 });
  const p = req.nextUrl.searchParams;
  const rows = await listAttendees({
    q: p.get("q") ?? undefined,
    status: p.get("status") ?? undefined,
    type: p.get("type") ?? undefined,
  });
  return csvResponse("attendees", COLUMNS, rows);
}
