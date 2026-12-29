import type { Metadata } from "next";
import Link from "next/link";
import { StaffNav } from "@/components/StaffNav";
import { requireOwner } from "@/server/current";
import { countPending } from "@/server/queries";
import { BASE_PATH } from "@/shared/base";
import { APP_VERSION } from "@/shared/version";

export const metadata: Metadata = { title: { default: "Admin", template: "%s · Admin" }, robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const owner = await requireOwner("/admin");
  const pending = await countPending();
  return (
    <div className="admin-shell">
      <StaffNav viewerId={owner.id} pending={pending} />
      <div className="admin-shell-main">
        <div className="admin-area">
          <div className="stack-lg">{children}</div>
        </div>
        {/* In place of the site's large footer, which these pages don't show. */}
        <div className="staff-foot">
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
          <a href="https://github.com/Offxc/VoidSuggest" rel="noopener noreferrer">
            VoidSuggest {APP_VERSION}
          </a>
          {BASE_PATH !== "" && <span>Not an official Minecraft product. Not approved by or associated with Mojang or Microsoft.</span>}
        </div>
      </div>
    </div>
  );
}
