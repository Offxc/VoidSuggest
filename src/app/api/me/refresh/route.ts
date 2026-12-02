import { fetchGuildMember } from "@/server/discord";
import { unavailable } from "@/server/errors";
import { defineApi } from "@/server/http";
import { applyMembership } from "@/server/identity";

/** "I've joined": asks Discord again about the signed-in person, right now. */
export const POST = defineApi({
  auth: "user",
  rate: { name: "me-refresh", limit: 6, windowMs: 60_000, per: "user" },
  handler: async ({ user }) => {
    const member = await fetchGuildMember(user.discordId).catch(() => {
      throw unavailable();
    });
    const after = await applyMembership(user.id, member);
    return { isMember: after.isMember || after.isOwner };
  },
});
