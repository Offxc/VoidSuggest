import { avatarUrl, fetchGuildMember } from "@/server/discord";
import { defineApi } from "@/server/http";
import { applyMembership } from "@/server/identity";
import { unreadCount } from "@/server/notices";
import { countPending } from "@/server/queries";
import { readCookie, sessionCookieName, userFromToken } from "@/server/session";

/** How old the stored membership may be before someone not (yet) a member is looked up again. */
const RECHECK_MS = 60_000;

/**
 * Who is signed in, for the main site's header and cart. Only pages on this
 * address can read the answer (no cross-origin headers), and it is never cached.
 */
export const GET = defineApi({
  auth: "public",
  rate: { name: "me", limit: 120, windowMs: 60_000 },
  handler: async ({ req }) => {
    let user = await userFromToken(readCookie(req.headers, sessionCookieName()));
    if (!user) return { signedIn: false };
    // Someone who has just joined the Discord should not have to wait for the background refresh.
    if (!user.isMember && !user.isOwner && Date.now() - (user.lastSyncedAt?.getTime() ?? 0) > RECHECK_MS) {
      user = await applyMembership(user.id, await fetchGuildMember(user.discordId)).catch(() => user!);
    }
    return {
      signedIn: true,
      name: user.displayName,
      avatarUrl: avatarUrl(user),
      discordId: user.discordId,
      isOwner: user.isOwner,
      isMember: user.isMember,
      inServer: user.isMember || (user.joinedGuildAt !== null && user.leftGuildAt === null),
      unread: await unreadCount(user.id),
      // For the owner's staff sidebar, which the other app on this address draws too.
      ...(user.isOwner ? { pending: await countPending() } : {}),
    };
  },
});
