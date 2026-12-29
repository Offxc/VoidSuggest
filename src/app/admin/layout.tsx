import type { Metadata } from "next";
import { AdminNav } from "@/components/AdminNav";
import { StaffTabs } from "@/components/StaffTabs";
import { requireOwner } from "@/server/current";
import { countPending } from "@/server/queries";

export const metadata: Metadata = { title: { default: "Admin", template: "%s · Admin" }, robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const owner = await requireOwner("/admin");
  const pending = await countPending();
  return (
    <div className="admin-area">
      <StaffTabs viewerId={owner.id} />
      <AdminNav pending={pending} />
      <div className="stack-lg">{children}</div>
    </div>
  );
}
