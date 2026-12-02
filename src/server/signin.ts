import { Prisma, prisma, type User } from "./db";
import { DiscordError, fetchGuildMember, fetchUserProfile } from "./discord";
import { getEnv } from "./env";
import { holdsMemberRole, identityColumns } from "./identity";
import { getSettings } from "./settings";
import { removeVotesForUser } from "./votes";

/**
 * Decides whether a Discord account may sign in, and records the sign-in.
 *
 * Anyone with a Discord account may sign in (the main site uses the same sign-in
 * for its store), except someone the owner has blocked. Signing in gives no
 * rights by itself: suggesting, voting and commenting still need the Member
 * role (see eligibility.ts). The very first account on a fresh install becomes
 * the owner (unless OWNER_DISCORD_ID is set, in which case only that account can).
 */

export type SignInResult = { ok: true; user: User; claimedOwnership: boolean } | { ok: false; reason: "blocked" };

export async function signInWithDiscordId(discordId: string): Promise<SignInResult> {
  const env = getEnv();
  const settings = await getSettings();
  const member = await fetchGuildMember(discordId);
  const isMember = holdsMemberRole(member, settings);
  // Fetched up front, outside the transaction: for someone who isn't in the
  // server, where there is no member record to read a name from.
  const fallbackProfile = member ? null : await fetchUserProfile(discordId).catch(() => null);

  // Two attempts: if two first-ever sign-ins race for ownership, the loser
  // trips the one-owner database index and tries again as an ordinary user.
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      return await prisma.$transaction(async (tx): Promise<SignInResult> => {
        const existing = await tx.user.findUnique({ where: { discordId } });
        if (existing?.blockedAt) return { ok: false, reason: "blocked" };

        const ownerExists = existing?.isOwner ? true : (await tx.user.count({ where: { isOwner: true } })) > 0;
        const mayClaim = attempt === 0 && !ownerExists && (!env.OWNER_DISCORD_ID || env.OWNER_DISCORD_ID === discordId);
        const isOwner = Boolean(existing?.isOwner) || mayClaim;

        const identity = member ?? fallbackProfile;
        if (!identity) throw new DiscordError("Could not read your Discord account", 502);
        const columns = member
          ? identityColumns(member, settings)
          : {
              ...identityColumns(identity, settings),
              joinedGuildAt: null,
              // Someone who used to be in the server is recorded as having left it.
              leftGuildAt: existing?.joinedGuildAt ? (existing.leftGuildAt ?? new Date()) : null,
            };

        if (existing) {
          const user = await tx.user.update({
            where: { id: existing.id },
            data: { ...columns, lastLoginAt: new Date() },
          });
          // Someone who has just lost the Member role gives up their open votes, if the owner wants that.
          if (existing.isMember && !isMember && !isOwner && settings.removeVotesOnLeave) {
            await removeVotesForUser(tx, existing.id, { onlyOpen: true });
          }
          return { ok: true, user, claimedOwnership: false };
        }
        const user = await tx.user.create({
          data: { discordId, ...columns, isOwner: mayClaim, lastLoginAt: new Date() },
        });
        return { ok: true, user, claimedOwnership: mayClaim };
      });
    } catch (err) {
      const raced = err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002";
      if (!raced || attempt === 1) throw err;
    }
  }
  throw new Error("unreachable");
}
