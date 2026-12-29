import sharp from "sharp";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { GET as callbackGET } from "@/app/api/auth/callback/route";
import { GET as loginGET } from "@/app/api/auth/login/route";
import { POST as refreshPOST } from "@/app/api/me/refresh/route";
import { GET as meGET } from "@/app/api/me/route";
import { configureBoardForTests, syncBoard } from "@/server/board";
import { prisma } from "@/server/db";
import { getEnv, resetEnvForTests } from "@/server/env";
import { oauthCookieName, safeBack, sessionCookieName, userFromToken } from "@/server/session";
import { signInWithDiscordId } from "@/server/signin";
import { resetRateLimitsForTests } from "@/server/rate-limit";
import { call, configureSite, makeApproved, makePending, makeUser, resetDb } from "./helpers/db";
import { MEMBER_ROLE, MockDiscord } from "./helpers/mock-discord";

/** The board as part of the main site: served from a folder, one sign-in shared with the store. */

const discord = new MockDiscord();
const OWNER_ID = "500000000000000001";
const MEMBER_ID = "500000000000000002";
const STRANGER_ID = "500000000000000009"; // signs in, is not in the server
const CHANNEL = "600000000000000001";

beforeAll(async () => {
  await discord.start();
  configureBoardForTests({ timers: false, pauseMs: 0 });
});
afterAll(async () => {
  await discord.stop();
  process.env.SITE_URL = "https://suggest.test";
  resetEnvForTests();
});

beforeEach(async () => {
  await resetDb();
  await configureSite();
  resetRateLimitsForTests();
  discord.failWith = null;
  discord.members.clear();
  discord.messages.clear();
  discord.channels.clear();
  discord.add({ id: OWNER_ID, username: "founder", roles: [] });
  discord.add({ id: MEMBER_ID, username: "player_one", roles: [MEMBER_ROLE] });
  discord.add({ id: STRANGER_ID, username: "just_shopping", roles: [], inGuild: false });
  process.env.SITE_URL = "https://suggest.test";
  delete process.env.OWNER_DISCORD_ID;
  resetEnvForTests();
});

async function signIn(discordId: string, query = "") {
  const start = await call(loginGET, { path: `/api/auth/login${query}` });
  const to = new URL(start.headers.get("location")!);
  const cookie = start.headers.getSetCookie().find((c) => c.startsWith(oauthCookieName()))!.split(";")[0]!;
  const res = await call(callbackGET, { path: `/api/auth/callback?code=code-${discordId}&state=${to.searchParams.get("state")}`, headers: { cookie } });
  const session = res.headers.getSetCookie().find((c) => c.startsWith(sessionCookieName()) && !/Max-Age=0/.test(c));
  const user = session ? await userFromToken(session.split(";")[0]!.split("=")[1]) : null;
  return { res, user, authorize: to, cookie };
}

describe("signing in from the main site", () => {
  it("brings the person back to the page of the main site they started on", async () => {
    await signInWithDiscordId(OWNER_ID);
    const { res, user } = await signIn(MEMBER_ID, `?back=${encodeURIComponent("/store/?cart=open")}`);
    expect(res.headers.get("location")).toBe("https://suggest.test/store/?cart=open");
    expect(user?.discordId).toBe(MEMBER_ID);
  });

  it("only accepts a page on this address to go back to", async () => {
    for (const evil of ["//evil.example", "https://evil.example", "/\\evil.example", "javascript:alert(1)", "evil", ""]) expect(safeBack(evil), evil).toBeNull();
    expect(safeBack("/store/")).toBe("/store/");
    await signInWithDiscordId(OWNER_ID);
    const { res } = await signIn(MEMBER_ID, `?back=${encodeURIComponent("//evil.example/phish")}`);
    expect(res.headers.get("location")).toBe("https://suggest.test/");
  });

  it("sends someone who cancels, or is blocked, back to that page with the reason", async () => {
    await signInWithDiscordId(OWNER_ID);
    const start = await call(loginGET, { path: "/api/auth/login?back=%2Fstore%2F" });
    const cookie = start.headers.getSetCookie()[0]!.split(";")[0]!;
    const cancelled = await call(callbackGET, { path: "/api/auth/callback?error=access_denied", headers: { cookie } });
    expect(cancelled.headers.get("location")).toBe("https://suggest.test/store/?signin=cancelled");

    await signInWithDiscordId(MEMBER_ID);
    await prisma.user.update({ where: { discordId: MEMBER_ID }, data: { blockedAt: new Date() } });
    const blocked = await signIn(MEMBER_ID, "?back=%2Fstore%2F");
    expect(blocked.res.headers.get("location")).toBe("https://suggest.test/store/?signin=denied");
    expect(blocked.user).toBeNull();
  });

  it("lets someone who is not in the Discord sign in, as a non-member who can shop", async () => {
    await signInWithDiscordId(OWNER_ID);
    const { user } = await signIn(STRANGER_ID, "?back=%2Fstore%2F");
    expect(user).toMatchObject({ isMember: false, isOwner: false, joinedGuildAt: null });
    const me = await call(meGET, { path: "/api/me", user });
    expect(me.json).toMatchObject({ signedIn: true, discordId: STRANGER_ID, name: "just_shopping", isOwner: false, isMember: false, inServer: false });
  });
});

describe("who am I", () => {
  it("answers 'nobody' without a session, and is never cached", async () => {
    const res = await call(meGET, { path: "/api/me" });
    expect(res.json).toEqual({ signedIn: false });
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(res.headers.get("access-control-allow-origin")).toBeNull();
  });

  it("tells the owner from a member, and says who is in the server", async () => {
    await signInWithDiscordId(OWNER_ID);
    const owner = (await signIn(OWNER_ID)).user;
    expect((await call(meGET, { path: "/api/me", user: owner })).json).toMatchObject({ isOwner: true, pending: 0 });
    await makePending(owner!);
    expect((await call(meGET, { path: "/api/me", user: owner })).json).toMatchObject({ pending: 1 });
    const member = (await signIn(MEMBER_ID)).user;
    const me = (await call(meGET, { path: "/api/me", user: member })).json;
    expect(me).toMatchObject({ isOwner: false, isMember: true, inServer: true, unread: 0 });
    expect(Object.keys(me).sort()).toEqual(["avatarUrl", "discordId", "inServer", "isMember", "isOwner", "name", "signedIn", "unread"]);
  });

  it("'I've joined' asks Discord again straight away, and then they can take part", async () => {
    await signInWithDiscordId(OWNER_ID);
    const { user } = await signIn(STRANGER_ID);
    const before = await call(refreshPOST, { method: "POST", path: "/api/me/refresh", user, body: {} });
    expect(before.json).toEqual({ isMember: false });

    discord.members.set(STRANGER_ID, { id: STRANGER_ID, username: "just_shopping", roles: [MEMBER_ROLE] });
    const after = await call(refreshPOST, { method: "POST", path: "/api/me/refresh", user, body: {} });
    expect(after.json).toEqual({ isMember: true });
    expect((await prisma.user.findUniqueOrThrow({ where: { discordId: STRANGER_ID } })).isMember).toBe(true);
  });

  it("notices someone who joined without them pressing anything, once the stored copy is a minute old", async () => {
    await signInWithDiscordId(OWNER_ID);
    const { user } = await signIn(STRANGER_ID);
    discord.members.set(STRANGER_ID, { id: STRANGER_ID, username: "just_shopping", roles: [MEMBER_ROLE] });
    await prisma.user.update({ where: { id: user!.id }, data: { lastSyncedAt: new Date(Date.now() - 120_000) } });
    expect((await call(meGET, { path: "/api/me", user })).json).toMatchObject({ isMember: true, inServer: true });
  });
});

describe("served from a folder", () => {
  beforeEach(() => {
    process.env.SITE_URL = "https://suggest.test/suggestions";
    resetEnvForTests();
  });

  it("builds every address with the folder, while the same-origin check still compares the origin", () => {
    expect(getEnv()).toMatchObject({ siteOrigin: "https://suggest.test", basePath: "/suggestions", siteBase: "https://suggest.test/suggestions", redirectUri: "https://suggest.test/suggestions/api/auth/callback" });
  });

  it("returns from sign-in inside the folder, or to a main-site page outside it", async () => {
    await signInWithDiscordId(OWNER_ID);
    const inside = await signIn(MEMBER_ID, "?returnTo=%2Fs%2FABCDEFGH");
    expect(inside.authorize.searchParams.get("redirect_uri")).toBe("https://suggest.test/suggestions/api/auth/callback");
    expect(inside.res.headers.get("location")).toBe("https://suggest.test/suggestions/s/ABCDEFGH");
    const outside = await signIn(MEMBER_ID, "?back=%2Fstore%2F");
    expect(outside.res.headers.get("location")).toBe("https://suggest.test/store/");
  });

  it("puts the folder into every link and picture on the Discord board", async () => {
    const ch = discord.addChannel(CHANNEL);
    await configureSite({ discordBoardEnabled: true, discordChannelId: ch.id, discordBoardSince: new Date(Date.now() - 5_000) });
    const s = await makeApproved(await makeUser());
    const webp = await sharp({ create: { width: 2, height: 2, channels: 3, background: "#000" } }).webp().toBuffer();
    await prisma.suggestionImage.create({ data: { suggestionId: s.id, position: 0, width: 2, height: 2, data: new Uint8Array(webp) } });
    await syncBoard();
    const [post] = [...discord.messages.values()];
    const text = JSON.stringify(post!.payload);
    expect(post!.payload.embeds[0].url).toBe(`https://suggest.test/suggestions/s/${s.publicId}`);
    expect(post!.payload.embeds[0].image.url).toMatch(/^https:\/\/suggest\.test\/suggestions\/api\/images\//);
    expect(text).toContain("https://suggest.test/suggestions/new");
    expect(text.match(/https:\/\/suggest\.test\/(?!suggestions\/)/g)).toBeNull();
    // The button that votes is identified by the suggestion, not by any address.
    expect(post!.payload.components[0].components[0].custom_id).toBe(`v:a:${s.publicId}`);
  });

  it("edits posts made at the old address to the new one, without posting them again", async () => {
    process.env.SITE_URL = "https://suggest.test";
    resetEnvForTests();
    const ch = discord.addChannel(CHANNEL);
    await configureSite({ discordBoardEnabled: true, discordChannelId: ch.id, discordBoardSince: new Date(Date.now() - 5_000) });
    const s = await makeApproved(await makeUser());
    await syncBoard();
    const [id] = [...discord.messages.keys()];
    process.env.SITE_URL = "https://suggest.test/suggestions";
    resetEnvForTests();
    await syncBoard();
    expect([...discord.messages.keys()]).toEqual([id]);
    expect(discord.messages.get(id!)!.payload.embeds[0].url).toBe(`https://suggest.test/suggestions/s/${s.publicId}`);
  });
});
