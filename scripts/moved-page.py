#!/usr/bin/env python3
"""Puts a "this page has moved" notice on a hostname the board no longer uses.

Usage: moved-page.py <Caddyfile> <old-host> <new-url>        (prints the new Caddyfile; changes nothing)
       moved-page.py --html <new-url>                        (prints just the page)

The web server answers every request to <old-host> with the page itself, so nothing else has to run.
Its fonts and logo come from the site at <new-url>; every other site in the file is left as it was.
"""
import html
import re
import sys

PAGE = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex">
<title>Suggestions have moved</title>
<link rel="canonical" href="@NEW@">
<link rel="icon" href="@SITE@/assets/img/favicon-32.png" type="image/png">
<style>
@font-face{font-family:"Pixel";src:url("@SITE@/assets/fonts/jersey-10.woff2") format("woff2");font-display:swap}
@font-face{font-family:"Body";src:url("@SITE@/assets/fonts/inter-Regular.woff2") format("woff2");font-display:swap}
@font-face{font-family:"Body";font-weight:600;src:url("@SITE@/assets/fonts/inter-SemiBold.woff2") format("woff2");font-display:swap}
*{box-sizing:border-box;margin:0}
html{background:#05040b;color:#f2f0fa}
body{min-height:100vh;display:grid;place-items:center;padding:20px;font:16px/1.6 "Body",system-ui,sans-serif;text-align:center;background:radial-gradient(900px 520px at 50% -10%,rgba(129,100,227,.28),transparent 70%)}
.stars{position:fixed;inset:0;pointer-events:none;opacity:.55;background-image:radial-gradient(1px 1px at 40px 60px,#fff 60%,transparent),radial-gradient(1.5px 1.5px at 180px 220px,#c4b5fd 60%,transparent),radial-gradient(1px 1px at 260px 40px,#fff 60%,transparent),radial-gradient(1.5px 1.5px at 100px 300px,#fff 60%,transparent),radial-gradient(1px 1px at 320px 180px,#f0abfc 60%,transparent);background-size:340px 340px}
main{position:relative;width:100%;max-width:540px;padding:40px 26px 34px;background:#0d0b17;border:1px solid rgba(255,255,255,.13);border-radius:16px;box-shadow:0 30px 80px -30px #000}
img{width:190px;max-width:60%;height:auto;filter:drop-shadow(0 0 30px rgba(129,100,227,.35))}
h1{margin:18px 0 12px;font:400 clamp(2.5rem,10vw,3.5rem)/1 "Pixel","Body",system-ui,sans-serif;letter-spacing:.02em;text-shadow:0 4px 0 #2a2350}
p{color:#a6a1bd}
a{display:inline-flex;align-items:center;gap:10px;margin-top:26px;padding:14px 28px;border-radius:8px;background:#7356d9;color:#fff;font-weight:600;text-decoration:none;box-shadow:inset 0 1px 0 rgba(255,255,255,.2),0 3px 0 #3b2985}
a:hover{filter:brightness(1.12)}
a:active{transform:translateY(2px);box-shadow:inset 0 1px 0 rgba(255,255,255,.2),0 1px 0 #3b2985}
a:focus-visible{outline:2px solid #a58ff6;outline-offset:4px}
small{display:block;margin-top:18px;color:#7f7a98;font-size:.85rem;overflow-wrap:anywhere}
</style>
</head>
<body>
<div class="stars" aria-hidden="true"></div>
<main>
<img src="@SITE@/assets/img/logo-720.png" alt="">
<h1>Suggestions have moved</h1>
<p>The suggestions page has moved to the main site.</p>
<a href="@NEW@">Go to Suggestions <span aria-hidden="true">&rarr;</span></a>
<small>@SHORT@</small>
</main>
</body>
</html>"""


def page(new_url):
    if not re.fullmatch(r"https?://[a-z0-9.:-]+(/[a-z0-9-]+)+", new_url):
        raise SystemExit("the new address should look like https://example.com/folder")
    site = new_url.split("://", 1)[0] + "://" + new_url.split("://", 1)[1].split("/", 1)[0]
    return PAGE.replace("@NEW@", html.escape(new_url)).replace("@SHORT@", html.escape(new_url.split("://", 1)[1])).replace("@SITE@", html.escape(site))


def block(host, new_url):
    body = "\n".join("\t\t" + line for line in page(new_url).split("\n"))
    return '%s {\n\tencode zstd gzip\n\theader {\n\t\tContent-Type "text/html; charset=utf-8"\n\t\t-Server\n\t}\n\trespond <<PAGE\n%s\n\t\tPAGE 200\n}' % (host, body)


def rewrite(text, host, new_url):
    m = re.search(r"^%s[ \t]*\{[ \t]*$" % re.escape(host), text, re.M)
    if not m:
        return text.rstrip("\n") + "\n\n" + block(host, new_url) + "\n"
    depth = 0
    for i in range(text.rindex("{", m.start(), m.end()), len(text)):
        if text[i] == "{":
            depth += 1
        elif text[i] == "}":
            depth -= 1
            if depth == 0:
                return text[:m.start()] + block(host, new_url) + text[i + 1:]
    raise SystemExit("the block for %s is not closed" % host)


def main():
    if len(sys.argv) == 3 and sys.argv[1] == "--html":
        print(page(sys.argv[2].rstrip("/")))
    elif len(sys.argv) == 4:
        sys.stdout.write(rewrite(open(sys.argv[1]).read(), sys.argv[2], sys.argv[3].rstrip("/")))
    else:
        raise SystemExit(__doc__)


if __name__ == "__main__":
    main()
