# Changelog

The version is in `package.json` and shown in the site footer. Bump it with every release: a patch
for a fix, a minor for a feature or visible change. A change to the database schema ships with a
migration and is called out here.

## 0.5.3

- The admin sidebar always shows the board settings pages, not only while you are in them, and keeps its scroll
  position from page to page.
- `/api/me` tells the owner how many suggestions are waiting, for VoidBans 0.13.1's sidebar.

## 0.5.2

- The admin pages have a sidebar again. As part of another website it is the same one as on the ban appeals app's
  staff pages, with this board's pages under Suggestions, and a one-line footer replaces the large one. Needs
  VoidBans 0.13.0 for the rest of the sidebar.
- As part of another website, the browser icon is that website's. Running on its own, the icons moved from
  `src/app/` to `public/`: replace them there if you use your own.

## 0.5.1

- As part of another website: the account menu has one "Staff panel" link instead of "Admin", and the admin pages
  carry the same row of staff tabs as the ban appeals app (which it is asked for), with their own pages under it.
- Admin pages are much shorter. Statuses, types, tags and guidelines open one at a time.
- The admin page called "Audit log" is now "Activity".

## 0.5.0

A new look for the board when it is part of a bigger site, matching that site's redesign: full-width header,
squarer panels, new colours and footer. **No database changes.**

## 0.4.0

The board can now be part of a bigger site: served from a folder (such as `/suggestions`) with that
site's header, menu and sign-in. **No database changes.**

- The folder comes from `SITE_URL` and is built into the app, so run `docker compose build` after changing it
- Served from a folder, pages use the surrounding site's header, footer and starry background, with its
  menu read from `/assets/js/config.js`, and the board's own pages as a second row of tabs
- Anyone with a Discord account can now sign in (so the rest of the site can use the same sign-in); only
  people with the Member role can suggest, vote and comment. Someone without it is asked to join the server,
  with an "I've joined" button
- New read-only `GET /api/me` (who is signed in) and `POST /api/me/refresh`
- Sign-in can return to any page on the same address
- Discord posts and webhook messages use the new address; existing posts are edited in place
- `scripts/move-to-folder.sh` moves a running install (behind Caddy, with backup and undo) from its own
  hostname into a folder of another one; the old hostname is no longer used
- `scripts/moved-page.sh` puts a "this page has moved" notice, with a link, on the old hostname
- Security update: `cross-spawn` 7.1 or later (fixes a command-injection advisory)
- Security update: `minimatch` 11.0.8 or later, used by the lint tools (fixes denial-of-service advisories)

## 0.3.0

Adds image uploads. **The database schema changes** (a new migration, applied automatically before the
site starts). Existing installs have image deletion set to 30 days on the *Completed* status.

- Attach up to four pictures (PNG, JPEG or WebP, up to 8 MB each) to a suggestion. The site never
  stores or serves the uploaded file: it makes a fresh WebP from the pixels, which removes anything
  hidden in the file and any location or camera details. SVG, GIF, animated and oversized images are refused
- Pictures are visible only to the author and the owner until the suggestion is approved, then public.
  The owner can remove any picture; authors can add and remove them while a suggestion waits for approval
- Each status has a new "Delete images after (days)" setting. Pictures are deleted that many days after
  a suggestion moves into it, 30 on *Completed*. It's noted on the suggestion's history, and the picture
  leaves the Discord post too
- Discord posts show the suggestion's first picture
- Security updates: Next.js 16.4.6 (fixes several advisories, including cookie and cache issues),
  and a patched `effect` (used only by Prisma's command-line tools)

## 0.2.0

Adds the Discord board. **The database schema changes** (a new migration, applied automatically
before the site starts).

- Post approved suggestions to a Discord channel, each showing its stage and vote count with a Vote
  button. Posts follow the site: votes, moves between stages, renames and deletions are reflected
  automatically
- Vote from Discord: the button shows how many votes you have left and asks you to confirm; if you
  have none left it says so. Votes are the same votes as on the site and use the same slots, and a
  member who has never visited the site gets an account on their first vote
- Voting is locked in exactly the stages where the site locks it: the button becomes a disabled
  "Voting closed"
- The channel only gets a new message for a new suggestion; everything else edits the post. Every post
  has a "Suggest an idea" button (ideas can only be submitted on the site), and the settings page offers
  a line for the channel topic
- Optional self-updating overview of the stages in its own channel
- Admin page to connect it, choose channels (checked with Discord) and post everything already approved
- New optional setting `DISCORD_PUBLIC_KEY`, and a new signed endpoint, `/api/discord/interactions`
- Plainer wording on the board and a clearer vote-limit note; the VoidSuggest logo and icons

## 0.1.0

First release.

- Public board, roadmap and suggestion pages that anyone can read without signing in
- Discord sign-in with PKCE; the first account to sign in becomes the owner; members are the people
  holding a Discord role the owner chooses
- Suggestions go to an approval queue first; the owner approves or rejects (with a reason)
- One vote per person per suggestion, with limited vote slots per member that come back when a
  suggestion moves to a status where voting is closed
- Owner-defined statuses (voting open, close comments, roadmap column, default), types, tags and
  guidelines, all editable in settings
- Comments switched on per suggestion, closing automatically on statuses the owner picks
- Server nicknames shown everywhere, refreshed from Discord
- In-site notices, optional Discord webhook notifications, owner tools to block people and strike votes
- Append-only audit log with CSV export
- Docker Compose deployment; strict Content-Security-Policy; route-by-route access tests
