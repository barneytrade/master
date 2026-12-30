# Isolated public demo
Deploy this directory only as the separate traderelay-public-demo Vercel project. Its static output is public/ and its sole server endpoint is POST /api/scan. Do not connect it to the private app, its database, environment variables or Retell credentials.

The website crawler accepts a business domain, resolves and pins public IPv4 for each request, checks robots.txt, limits redirects, requests, byte count and time, and returns editable candidate facts with source URLs. It uses per-process caller, concurrency and volume limits; a globally distributed edge limiter is still required before broad promotion. The web search control opens Google in a separate tab; no paid search API is configured. The customer can paste the found URL.

Run node --test tests/crawler.test.mjs from this folder.
