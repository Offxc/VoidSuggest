import type { SiteDto, ViewerDto } from "@/shared/types";
import { JoinPrompt } from "./JoinPrompt";

/** Explains, in plain words, why a signed-in person can look but not take part. */
export function ParticipationNotice({ viewer, site }: { viewer: ViewerDto | null; site: SiteDto }) {
  if (!viewer?.participationMessage) return null;
  if (viewer.participationCode === "not_member") return <JoinPrompt inviteUrl={site.discordInviteUrl} />;
  return (
    <div className="notice-bar warn" role="status">
      {viewer.participationMessage}
    </div>
  );
}
