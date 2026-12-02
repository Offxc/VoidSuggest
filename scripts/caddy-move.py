#!/usr/bin/env python3
"""Rewrites a Caddyfile for moving the board from its own hostname into a folder of another one.

Usage: caddy-move.py <Caddyfile> <old-host> <new-url> [root-domain]     (prints the new file; changes nothing)

The block for <old-host> is removed: the board no longer lives there. <folder> of the new hostname goes to the
app. If the file already has a block for the new hostname (written out, or as {$ROOT_DOMAIN} when [root-domain]
is that hostname), only requests for the folder are taken out of it and everything else there stays as it was;
otherwise a block is added in which anything outside the folder is "not found".
"""
import re
import sys

# Cloudflare's published address ranges: only a connection from one of these may say who the visitor is.
CLOUDFLARE = ("173.245.48.0/20 103.21.244.0/22 103.22.200.0/22 103.31.4.0/22 141.101.64.0/18 108.162.192.0/18 "
              "190.93.240.0/20 188.114.96.0/20 197.234.240.0/22 198.41.128.0/17 162.158.0.0/15 104.16.0.0/13 "
              "104.24.0.0/14 172.64.0.0/13 131.0.72.0/22 2400:cb00::/32 2606:4700::/32 2803:f800::/32 "
              "2405:b500::/32 2405:8100::/32 2a06:98c0::/29 2c0f:f248::/32")


def closing(text, brace):
    """Index just past the brace that closes the one at `brace`."""
    depth = 0
    for i in range(brace, len(text)):
        if text[i] == "{":
            depth += 1
        elif text[i] == "}":
            depth -= 1
            if depth == 0:
                return i + 1
    raise SystemExit("a block in the Caddyfile is not closed")


def blocks(text):
    """(start, opening brace, end, addresses) for every site block at the top level."""
    found, i = [], 0
    for m in re.finditer(r"^([^\s#}][^\n]*?)[ \t]*\{[ \t]*$", text, re.M):
        if m.start() < i:
            continue
        brace = text.rindex("{", m.start(), m.end())
        i = closing(text, brace)
        found.append((m.start(), brace, i, [a.strip() for a in m.group(1).split(",")]))
    return found


def board_rules(folder):
    return """	# Cloudflare proxies this hostname. Only believe CF-Connecting-IP when the
	# connection really comes from Cloudflare, so nobody can forge a visitor address.
	@notcf {
		not remote_ip %s
	}
	request_header @notcf -CF-Connecting-IP

	# The suggestion board.
	@board path %s %s/*
	handle @board {
		encode zstd gzip
		reverse_proxy voidsuggest:3000
		header -Server
	}
""" % (CLOUDFLARE, folder, folder)


def move(text, old_host, new_url, root_domain=""):
    host, _, rest = new_url.split("://", 1)[1].partition("/")
    folder = "/" + rest.strip("/")
    old = [b for b in blocks(text) if b[3] == [old_host]]
    if not old:
        raise SystemExit("no block for %s in the Caddyfile (already moved?)" % old_host)
    start, _, end, _ = old[0]
    text = (text[:start].rstrip("\n") + "\n" + text[end:].lstrip("\n")).rstrip("\n") + "\n"

    names = {host} | ({"{$ROOT_DOMAIN}"} if root_domain == host else set())
    existing = [b for b in blocks(text) if names & set(b[3])]
    if not existing:
        return text + "\n%s {\n%s	handle {\n		respond 404\n	}\n}\n" % (host, board_rules(folder))
    start, brace, end, _ = existing[0]
    inner = text[brace + 1:end - 1].strip("\n")
    if "@board " in inner:
        raise SystemExit("the block for %s already serves the board" % host)
    kept = "\n".join(("\t" + line) if line.strip() else "" for line in inner.split("\n"))
    body = "{\n%s	# Everything else on this hostname, as before.\n	handle {\n%s\n	}\n}" % (board_rules(folder), kept)
    return text[:brace] + body + text[end:]


def main():
    if len(sys.argv) not in (4, 5):
        raise SystemExit(__doc__)
    path, old_host, new_url = sys.argv[1:4]
    if not re.fullmatch(r"https://[a-z0-9.-]+(/[a-z0-9-]+)+/?", new_url):
        raise SystemExit("the new address should look like https://example.com/folder")
    sys.stdout.write(move(open(path).read(), old_host, new_url.rstrip("/"), sys.argv[4] if len(sys.argv) == 5 else ""))


if __name__ == "__main__":
    main()
