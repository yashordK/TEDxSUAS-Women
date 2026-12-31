"use client";

import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";

/** The footer's closing call. Left out on /attend, where people are already registering. */
export function FooterCall() {
  if (usePathname() === "/attend") return null;
  return (
    <div className="mb-14 flex flex-col gap-10 border-b border-line pb-24 md:flex-row md:items-end md:justify-between">
      <p className="display max-w-3xl text-[clamp(2.5rem,7vw,6rem)]">
        It begins <span className="text-gradient">with you.</span>
      </p>
      <div className="flex flex-col gap-3 sm:flex-row">
        <Button href="/speak">Apply to Speak</Button>
        <Button href="/attend" variant="ghost">Register to Attend</Button>
      </div>
    </div>
  );
}
