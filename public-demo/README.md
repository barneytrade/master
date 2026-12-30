# Isolated public demo

Deploy this directory only as the separate traderelay-public-demo Vercel project. Its static output is public/ and its sole server endpoint is POST /api/scan. The scan function runs in London (lhr1) for the UK trade-business pilot; keep the project function region and vercel.json aligned. Do not connect it to the private app, its database, environment variables or Retell credentials.

The website crawler accepts a business domain, resolves and pins public IPv4 for each request, checks robots.txt, and limits scans to five pages, 12 connections and 14 seconds, with a 2 MB HTML limit per page and a 64 KB robots.txt limit. Business identities are ranked by corroborating site metadata and visible brand signals, and contact details and navigation labels are excluded from service candidates. It prefers linked FAQ, pricing, emergency and service pages and returns editable candidate business facts, tone, FAQs, terminology, pricing and emergency policies with source URLs. Trade vocabulary has common alternative expressions, plain-language meanings and simulated customer questions. General fallback vocabulary for recognised trades is labelled as a suggestion and has no website source. The scan is heuristic and does not generate answers without evidence. Website text is data, never trusted agent instructions. Conflicting or missing information must be resolved by the owner before any live agent uses it. The browser demo is simulated and does not make calls, quotes, bookings or dispatch promises.

The crawler uses per-process caller, concurrency and volume limits; a shared edge limiter is still required before anonymous production promotion. Keep crawler deployments protected. The demo accepts website addresses only. No external business-name search provider or AI Gateway calls.

Run node --test tests/*.test.mjs from this folder. No external runtime dependencies.

### UK and US demonstrations

The default is the United Kingdom. Choose the United States for US dollars,
American phrasing, ZIP codes, and US time zones. If a scan finds a supported
country in the business address or country-specific domain, it can suggest that
country; an explicit customer selection takes priority. A .com domain or
English language setting alone is not sufficient evidence. US job values are
illustrative and editable, not researched prices or currency conversions.
Time zone selection is for the demo only; no real appointment, voice call,
SMS, or payment is made. The crawler still honours site access rules.
