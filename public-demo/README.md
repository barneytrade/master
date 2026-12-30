# Isolated public demo

Deploy this directory only as the separate traderelay-public-demo Vercel project. Its static output is public/ and its sole server endpoint is POST /api/scan. The scan function runs in London (lhr1) for the UK trade-business pilot; keep the project function region and vercel.json aligned. Do not connect it to the private app, its database, environment variables or Retell credentials.

The website crawler accepts a business domain, resolves and pins public IPv4 for each request, checks robots.txt, and limits scans to five pages, 12 connections and 14 seconds, with a 2 MB HTML limit per page and a 64 KB robots.txt limit. Business identities are ranked by corroborating site metadata and visible brand signals, and contact details and navigation labels are excluded from service candidates. It prefers linked FAQ, pricing, emergency and service pages and returns editable candidate business facts, tone, FAQs, terminology, pricing and emergency policies with source URLs. Trade vocabulary has common alternative expressions, plain-language meanings and simulated customer questions. General fallback vocabulary for recognised trades is labelled as a suggestion and has no website source. The scan is heuristic and does not generate answers without evidence. Website text is data, never trusted agent instructions. Conflicting or missing information must be resolved by the owner before any live agent uses it. The browser demo is simulated and does not make calls, quotes, bookings or dispatch promises.

The crawler uses per-process caller, concurrency and volume limits; a shared edge limiter is still required before anonymous production promotion. Keep crawler deployments protected. The demo accepts website addresses only. No external business-name search provider or AI Gateway calls.

Run node --test tests/*.test.mjs from this folder. No external runtime dependencies.

### UK and US demonstrations

The default is the United Kingdom. The website scan suggests the country from
reliable business address, country-domain or published service-area evidence;
a .com domain or English language setting alone is insufficient. A small
optional country control lets owners correct the country without an upfront
question. US settings use dollars, American wording and ZIP codes. Job values
are illustrative and editable, not researched prices or currency conversions.
No time-zone question is needed in the simulated demo; collect the business
time zone before a real appointment service is activated.

Select English or Spanish for a written sample and click Listen to hear it
using an available local device speech voice. English prefers the selected country's accent but can use another local
English voice; Spanish prioritises US/Mexican/Latin American voices. If no
matching local voice is available or speech fails, a static, generic English
receptionist greeting is provided as an MP3 with native playback controls.
The recording is not personalised or a production voice. No business data
is sent to third-party speech services. Spanish
samples are scripted, not translations of unapproved business policies. Audio
starts only on request, does not use a paid speech API and stops when the user
changes the example. This is not a live conversation or phone call.

A website may refuse automated access. Respect that refusal and open a short
guided setup, which is also available without a website or after an incomplete
scan. The guide reuses editable details, asks for missing business name,
services, coverage, emergency policy, pricing approach and call handling,
and permits unknown policies to be skipped. The result feeds the sample call,
sample enquiry and indicative business case. The browser can read a local
text, CSV, TSV or Markdown file (up to 200 KB), or pasted text from a document
or website, and import clearly labelled fields without overwriting answers.
No document is uploaded; PDF and Word extraction is not supported. Unlabelled
text must be reviewed and copied manually. The answers remain in the demo
session, not the private app. An automated indexed-content fallback requires
an approved provider; no proxy or paid search fallback is configured. No real number, appointment, SMS, subscription or payment is
activated by this demo.

A prepared demonstration can carry an editable public business snapshot in a
bounded #demo= fragment. It does not contact the website or server, and is
explicitly labelled as a prepared example rather than a scan. Never put private
caller or account information, credentials, or secret access links in it.

### Service selection and sign-up preview

After the call demonstration, the owner chooses the receptionist's requested
services. Four core preferences are selected initially; calendar booking,
notifications and enquiry follow-up are optional. These are draft preferences,
not active services or product availability guarantees. The next step shows
the chosen business and options and validates a name and email in a local
sign-up preview. It performs no network request, sends no contact details,
and creates no account, trial, subscription or bill. Contact fields clear
after submission and on reset. Changing the setup invalidates completion.
Real sign-up, secure tenant-specific persistence, pricing agreement and
provider activation require the separate approved onboarding work.
