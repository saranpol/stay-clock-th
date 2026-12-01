# Stay Clock: Thailand immigration dates, as an open agentic website

Two small static sites that follow the
[Open Agentic Web MVP spec](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md),
built for the Cognizant "Open Agentic Web Challenge":

| Site | What it is | Address once deployed | Network URL |
| --- | --- | --- | --- |
| [`site/`](site/) | **Stay Clock**: works out a foreigner's Thai 90-day report (TM.47), TM30, permission-to-stay and re-entry permit dates, with the source for each rule | https://saranpol.github.io/stay-clock-th/ | `https://saranpol.github.io/stay-clock-th/stay_clock` |
| [`partner/`](partner/) | **Baan Suan Guesthouse, Chiang Mai** (fictional): a guesthouse desk page whose assistant asks Stay Clock what to file for a foreign guest | https://baan-suan-guesthouse.vercel.app/ | `https://baan-suan-guesthouse.vercel.app/baan_suan_guesthouse` |

## The problem, and who it is for

About 3 million foreigners live in Thailand. Each one has dates to keep: the 90-day
report (TM.47), the "permitted to stay until" date, a re-entry permit before travel, and
a TM30 notice that their landlord or hotel must file within 24 hours of their arrival.
The expat guides that explain these rules disagree with each other, most visibly on when
the online 90-day window closes, and a missed date costs 2,000 THB or more.

Stay Clock takes the dates printed in your own passport stamps and receipts, applies the
rules in code, and shows every date with its rule, its source links and, where sources
disagree, the safer choice. It is fully useful **with no AI key**. The assistant is an
extra: it answers in plain words, but every date it gives comes from the same
calculator, never from the model.

The partner site shows the second audience: landlords and small guesthouses, who carry
the TM30 duty and its fine. Their own desk assistant asks Stay Clock, another agent
website, for the deadline, after the owner agrees on a consent card.

## What you can do

**Stay Clock, without a key**

- Press **Try an example stay** (at the top, or in the empty results column) to fill a
  realistic example counted from today: entry 30 days ago, permitted until 60 days
  ahead, staying over 90 days, arrived at the address yesterday at 15:00, an extension
  holder who plans to travel. All four cards and the timeline fill at once, labelled
  "Example dates, replace with yours" until you change a field.
- Enter your dates (entry stamp, permitted-until date, optional receipt due date,
  address arrival for TM30, extension and travel plans). No passport number or name.
- See four result cards (90-day report, TM30, permission to stay, re-entry permit), each
  with a status stamp, the key dates, plain-language notes, and the rules with links.
- See your next 120 days on a timeline, download `.ics` calendar reminders, and save
  your dates in this browser only (localStorage), or forget them.
- Read every rule and source on the page. Links can prefill the form, such as
  `?addressArrivalDate=2026-12-02&addressArrivalTime=14:00` (the guesthouse uses this).

**Stay Clock, with your own key** (Otari by default; OpenRouter or any OpenAI-compatible
provider through the runtime's settings panel)

- "I entered Thailand on 2027-01-05 and my stamp says permitted to stay until
  2027-04-04. I plan to extend and stay. When is my first 90-day report, and when can I
  file it online?"
- "I moved into a new condo on 2027-01-10 at 18:30. When must the TM30 be filed, and who
  has to file it?"
- "Put these in the calculator and make calendar reminders: last entry 2027-01-05,
  permitted until 2027-04-04, staying over 90 days."
- It declines: "Which visa should I get to retire in Thailand, and am I eligible?"

**Baan Suan, with your own key**

- "A foreign guest checks in today at 14:00. What must I file and by when?" The desk
  assistant reads today's date from its own page, asks Stay Clock (consent card first),
  and answers with Stay Clock's deadline, for example "TM30 within 24 hours: by Thu 3 Dec
  2026 at 14:00, filed by the owner", with the source, and ends with a link, "Open the
  full timeline in Stay Clock", that opens Stay Clock with the arrival filled in.
- The chat shows suggested questions as buttons. A button puts its question in the chat
  box without sending it; a line above them says that the chat needs your key while the
  check-in form works without one.
- "Record a check-in: a Thai guest arrived today at 10:15 in the Teak Room." A
  confirmation dialog shows the check-in before it is stored.

## How it follows the spec

### Public files (per site)

| File | Role |
| --- | --- |
| `agent-manifest.json` | The site's networks (name, `front_man`, `hocon`), default router (hosted Otari) with BYOK, `peer_policy` closed with `allowed_peers`, actions, theme |
| `<network>.hocon` | The source of truth, in the runtime's HOCON subset |
| `<network>.network.json` | The resolved, data-only network the browser loads (built from the HOCON) |
| `links.json` | Publisher link map (empty: partners are named by full URL) |
| `agent-mcp.json`, `.well-known/nsdeploy*.json` | Optional discovery metadata (no MCP facade: static site) |
| `bridge/action-bridge.html`, `bridge/agent-manifest.json` | The page other agent sites load in a hidden frame to use this site's shared reads |
| `runtime/` | The agentify-website browser runtime, copied unchanged |

### Networks

- **Stay Clock** (`stay_clock`): one front agent, `stay_clock_desk`. It may only state
  dates, day counts and fines that come from `website_calculate_dates`, cites a source
  link for each rule, asks for exact dates instead of working out relative ones, asks
  for no passport number, name, nationality or address, and declines legal advice, visa
  eligibility and which visa to get. It calls no other network.
- **Baan Suan** (`baan_suan_guesthouse`): one front agent, `baan_suan_desk`, whose
  `tools` list Stay Clock's full network URL as a **peer network**, labelled "Stay
  Clock" in `link_labels` for the consent card. Its instructions keep the skill's
  partner rules unchanged.

One front agent each: neither site has separate knowledge, a separate MCP system or a
separate workflow that would justify a second agent (the skill's rule), and each
delegation would cost the visitor another model call. The two networks together form a
two-network graph: the guesthouse's agent delegates to Stay Clock's agent, which runs in
the guesthouse visitor's browser.

### Site actions (`website_*` tools)

Stay Clock (`site/site-actions.js`), nothing irreversible:

| Action | Effect | What it does |
| --- | --- | --- |
| `calculate_dates` | read | Runs the calculator on the dates given: every section, the timeline, rules and sources. Changes nothing. **Shared with other sites.** |
| `get_rules_and_sources` | read | Every rule with its source links, and the disclaimer. **Shared with other sites.** |
| `read_calculator_form` | read | The dates the visitor typed on the page, today in Thailand, saved state, calendar file |
| `fill_calculator_form` | write | Puts dates in the page's form and shows the results (keeps fields not given) |
| `save_dates_locally` | write | Saves the form's dates in this browser's localStorage; "Forget saved dates" undoes it |
| `make_ics_reminders` | write | Builds the `.ics` file and shows its download link; the visitor clicks it |

Baan Suan (`partner/site-actions.js`):

| Action | Effect | What it does |
| --- | --- | --- |
| `get_guesthouse_state` | read | Today's date and time in Chiang Mai, rooms, the check-in form, the last 10 check-ins, page facts with the Stay Clock link |
| `get_stay_clock_link` | read | The "Open the full timeline in Stay Clock" link for an arrival date and time (Stay Clock's `?addressArrivalDate=` link) |
| `fill_check_in_form` | write | Puts a check-in in the desk form without recording it |
| `record_check_in` | irreversible | Stores a demo check-in (arrival date and time, foreign or Thai, room) in localStorage. The runtime asks first: `site.js` shows a dialog with the details and the site's own check, and refuses with the site's reason before any dialog when the check fails |

Every action wraps the same page method that the page's own buttons use, and refuses
bad input by returning `{ok: false, reason, field}` without changing anything. No action
takes a name, passport number, email or phone, and the schemas refuse unknown fields.

### Peer call, consent and the bridge

1. The guesthouse's model calls the tool `stay_clock_th_stay_clock`.
2. The runtime shows a **consent card** ("Contact Stay Clock on your behalf?", host
   `saranpol.github.io`, the request text) **before any contact**. Decline sends nothing.
3. On Allow, the runtime checks `allowed_peers` (closed policy), fetches Stay Clock's
   `agent-manifest.json`, `stay_clock.network.json` and `links.json` from
   `https://saranpol.github.io/stay-clock-th/`, and loads its bridge page in a hidden
   frame on Stay Clock's origin.
4. Stay Clock's bridge (`site/bridge/bridge-actions.js`) shares exactly two reads,
   `calculate_dates` and `get_rules_and_sources`, with `callerOrigins: ["*"]`: they
   return only public rules and a calculation on the dates in the request, and store
   nothing. It shares no write, and loads none of Stay Clock's page code.
5. Stay Clock's agent runs in the guesthouse visitor's browser, on the visitor's router,
   model and key (never sent to Stay Clock), within the guesthouse's step limit, and
   gets only the request text: no chat history.

### Private context (sly_data)

Both front agents declare `"allow": {"to_downstream": {"sly_data": []}, "to_upstream":
{"sly_data": []}}`: no private-context field may pass to a called network or back to a
calling one. `partner/tests/peer_call.test.mjs` runs a turn whose sly_data holds a fake
passport number and an MCP header, and checks that Stay Clock's invocation gets empty
sly_data and that the value never reaches any model request.

### Inference (BYOK)

The manifests name hosted Otari (`https://api.otari.ai/api/v1`) and
`alibaba/qwen3.8-flash` as the default. The visitor picks the provider and pastes their
own key in **⚙ AI model settings** (or uses Connect with Otari or OpenRouter). Keys stay
in the visitor's browser and go only to the chosen router. There is no publisher-funded
inference: the calculator works with no key.

## Run it locally

You need Node.js 22 or newer and a clone of
[cognizant-ai-labs/agentic-web](https://github.com/cognizant-ai-labs/agentic-web) for the
build and serve scripts. The commands assume you run them from this repository's root,
with the clone's path in `AGENTIC_WEB`:

```shell
export AGENTIC_WEB=/path/to/agentic-web
SKILL=$AGENTIC_WEB/skills/agentify-website/scripts

# Tests (no network, no model, no key)
node --test "site/tests/*.test.mjs" "partner/tests/*.test.mjs"

# Build and check the published files
node $SKILL/build_network.mjs site/stay_clock.hocon --manifest site/agent-manifest.json --check
node $SKILL/build_network.mjs partner/baan_suan_guesthouse.hocon --manifest partner/agent-manifest.json --check

# Serve both, on two host names so the runtime's local key cookie stays apart
node $SKILL/serve_site.mjs site --port 8080 --open-as 127.0.0.1
node $SKILL/serve_site.mjs partner --port 8081 --open-as localhost

# Check Stay Clock the way the guesthouse's browser sees it
node $SKILL/check_partner.mjs http://127.0.0.1:8080/stay_clock --origin http://localhost:8081
```

Locally, Stay Clock is served at the root (`http://127.0.0.1:8080/`), not under
`/stay-clock-th/`: `serve_site.mjs` serves a folder at the root and adds the CORS header
only there. The site uses relative paths only, so it works at both.

The committed guesthouse network calls the **deployed** Stay Clock. To have the local
guesthouse call the local Stay Clock instead:

```shell
node partner/dev/use-stay-clock.mjs local      # tool URL http://127.0.0.1:8080/stay_clock
node $SKILL/build_network.mjs partner/baan_suan_guesthouse.hocon --manifest partner/agent-manifest.json
# ... and back before you deploy:
node partner/dev/use-stay-clock.mjs deployed
node $SKILL/build_network.mjs partner/baan_suan_guesthouse.hocon --manifest partner/agent-manifest.json
```

`allowed_peers` lists `https://saranpol.github.io`, `http://localhost:8080` and
`http://127.0.0.1:8080`, so either URL is allowed. The build warns that the two local
origins are not called while the deployed URL is in use; that is expected.

To try the chat, open the site, expand **⚙ AI model settings** and add your own key. On
`localhost` and `127.0.0.1` the runtime also copies saved keys into a cookie that any
local page can read, so use a key with a low spending limit, and afterwards select
**Delete setup** and close the tab.

## Deploy

- **Stay Clock:** create the GitHub repository `saranpol/stay-clock-th`, push, and in
  Settings > Pages set Source to "GitHub Actions". `.github/workflows/pages.yml` runs
  the tests and publishes `site/` (without `site/tests/`). GitHub Pages sends
  `Access-Control-Allow-Origin: *` on every file, which the public agent files need; it
  cannot set the Content-Security-Policy the skill suggests for
  `runtime/sandbox-worker.js`, which only matters for coded tools (neither site has any).
- **Baan Suan:** import the same repository in Vercel with Root Directory `partner`,
  project name `baan-suan-guesthouse`. `partner/vercel.json` adds the CORS header on the
  public agent files and the worker's CSP; `partner/.vercelignore` leaves out the tests.
- Then check both live: `check_partner.mjs https://saranpol.github.io/stay-clock-th/stay_clock --origin https://baan-suan-guesthouse.vercel.app`.

## Files

```text
site/                         Stay Clock (GitHub Pages, /stay-clock-th/)
  index.html, styles.css      the page
  js/stay-rules.js            the rules, sources and date calculator (pure, no page)
  js/stay-ics.js              the .ics builder (pure)
  js/stay-page.js, js/app.js  the page object (App.page) the buttons and actions share
  js/stay-tools.js            the two shared reads' definitions, for the page and the bridge
  site-actions.js, site.js    action registry; runtime boot and dialogs
  stay_clock.hocon            network source; stay_clock.network.json is built from it
  agent-manifest.json, links.json, agent-mcp.json, .well-known/, bridge/, runtime/
  tests/                      rules.test.mjs, agentified.test.mjs and stand-ins
partner/                      Baan Suan (Vercel, root)
  index.html, styles.css, js/guesthouse.js, js/desk-page.js, js/app.js
  site-actions.js, site.js, baan_suan_guesthouse.hocon (+ .network.json)
  agent-manifest.json, links.json, agent-mcp.json, .well-known/, bridge/, runtime/
  vercel.json, .vercelignore, dev/use-stay-clock.mjs
  tests/                      agentified.test.mjs, peer_call.test.mjs, linking/ helpers
```

## Tests

- `site/tests/rules.test.mjs`: the date rules. Due date (entry + 90), the receipt
  override, the reset after re-entry, every 90-day window edge at 00:01 and 23:59
  Bangkok time, TM30 = arrival + 24 h across months, years and leap days, days left and
  the overstay fine at 39, 40 and 41 days (cap 20,000 THB), the re-entry warning, input
  refusals, the 120-day timeline, the `.ics` file (UTC for the TM30 time, plain dates
  otherwise, folded lines), and time-zone safety: the same result when the machine runs
  in Kiritimati, Los Angeles, Bangkok or UTC. Also: official and legal sources come
  first in every list, the TM30 and fine rules cite the Immigration Act sections, the
  example stay fills every section on any day, and the overstay fine table's totals.
- `site/tests/agentified.test.mjs`: the network, manifest, actions and bridge with the
  real runtime and a scripted model: grounding and date rules kept, actions match the
  manifest, the bridge shares exactly the two reads with `"*"`, reads change nothing,
  writes change the page and refuse bad input, the calculator read matches what the page
  shows, saving and reloading, the calendar file, the page without the assistant, the
  "Try an example stay" buttons and their label, and one model call stays under 16,000
  characters.
- `partner/tests/agentified.test.mjs`: the skill's template suite filled in for the
  desk: the confirmation dialog's words and details, a decline changes nothing, each
  refusal opens no dialog and gives the site's reason, the approved call stores the same
  record as the page's own form, and no record holds personal data. Also the Stay Clock
  link read, and the suggested-question buttons (they fill the chat box, never send).
- `partner/tests/peer_call.test.mjs`: both sites at their **deployed** addresses (served
  from disk by a stub fetch), the real runtime, a scripted router and a fake key. One
  consent card before any contact; Stay Clock's files and bridge load from
  `/stay-clock-th/`; Stay Clock's agent gets only the two shared reads and runs
  `calculate_dates` in its own frame; the TM30 deadline (2026-12-03 14:00) comes back;
  the key goes only to the router; sly_data stays empty; a decline sends nothing; a
  peer missing from `allowed_peers` is refused.

## Sources

Official and legal sources first, as on the page and in what the assistant cites.
Rules checked on 2 Dec 2026.

- Immigration Bureau of Thailand (official): https://www.immigration.go.th/
- Immigration Act B.E. 2522 (1979), law text: unofficial English translation hosted by
  the Royal Thai Police (the Thai text is binding):
  https://royalthaipolice.go.th/downloads/laws/laws_03_03-03.pdf. Stay Clock cites
  section 37(5) (90-day notice), 38 (TM30: house owner, landlord or hotel manager
  within 24 hours), 39 (leaving ends the permission unless re-entry is granted), 76
  (90-day notice: fine up to 5,000 THB plus up to 200 THB a day), 77 (TM30: fine up to
  2,000 THB, or 2,000 to 10,000 THB for a hotel manager) and 81 (overstay: fine up to
  20,000 THB, up to 2 years in prison, or both).
- Online 90-day report portal, TM.47 (official): https://tm47.immigration.go.th/
- Online TM30 notification of residence for foreigners (official): https://tm30.immigration.go.th/
- Royal Thai Embassy, Washington DC, overstay regulations (official; 500 THB a day,
  20,000 THB cap): https://washingtondc.thaiembassy.org/en/page/advice-on-thailand-visa-overstay-regulations
- Acclime, 90-day reporting online: https://thailand.acclime.com/guides/90-day-reporting-online/
- The Thaiger, how to complete your 90-day residency report: https://thethaiger.com/guides/visa-information/how-to-complete-your-90-day-residency-report-for-long-term-visa-holders-in-thailand
- Chiang Mai Property, 90-day report in Thailand: https://chiangmai-property.com/chiang-mai/blog/90-day-report-thailand
- Thailand Know How, 90-day reporting online: https://thailandknowhow.com/90-day-reporting-in-thailand-how-to-do-it-online/
- Duolexx, TM30 vs the 90-day report: https://duolexx.com/en/blog/tm30-vs-90-day-report-in-thailand-the-two-rules-explained

Each rule in `site/js/stay-rules.js` names the sources it comes from, and the page shows
them. Stay Clock applies no rule beyond these sources. Amounts that only guides give are
labelled "per guides": the 2,000 THB late-report fine, the 4,000 to 5,000 THB quoted
in practice for being caught (the Act's ceiling is 5,000 THB plus 200 THB a day), and
office practice on a new TM30 after travel.

## Disclaimer

**Stay Clock is not legal advice.** Rules and office practice change and differ between
immigration offices. Confirm your dates with your local immigration office. Stay Clock
only works out dates: it does not say which visa you can get or whether you are
eligible. It is not affiliated with the Immigration Bureau of Thailand. Baan Suan
Guesthouse is fictional, and its desk files nothing with immigration.

## Privacy

Without the assistant, nothing leaves the page: the calculator runs in your browser,
and saved dates stay in your browser's localStorage. With the assistant, your messages
and the page data the assistant reads go to the LLM provider you choose, with your own
key. When the guesthouse's assistant asks Stay Clock, Stay Clock's public files are
fetched after you agree, and its network runs in your browser.

## How it was built

Built with an AI coding assistant (Claude Code), following the agentify-website skill
in the agentic-web repository, and tested as described above.

## License

MIT, see [LICENSE](LICENSE). The `runtime/` folders and some test helpers come from
[cognizant-ai-labs/agentic-web](https://github.com/cognizant-ai-labs/agentic-web) under
the Apache License 2.0, as LICENSE explains.
