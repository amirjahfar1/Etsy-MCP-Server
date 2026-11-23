# Operational standing rules (moved out of CLAUDE.md, verbatim)

Loaded on demand from CLAUDE.md pointers. Nothing here was reworded.

## Standing rule — a deactivated/replaced listing collapses to exactly one current record per product (explicit user instruction, 2026-08-01)

→ `ops-rules-parts/01-standing-rule-a-deactivated-replaced-lis.md` (3 KB): read this part when you reach this section.

## Standing rule — every order shown to the owner carries the shipping address in AliExpress form fields AND as one line (explicit user instruction, 2026-10-29)

Whenever the owner asks for orders ("order nikal k do", "orders dikhao", "new orders", any account) — and whenever an order may have to be placed on AliExpress — each order's recipient address is shown **twice**:

1. **Broken down exactly like AliExpress's "Edit shipping address" form**, as a table: `Country/region` | `First name` | `Last name` | `Phone` | `Address (street, 5-35 chars)` | `Apt, suite, unit (optional)` | `State/Province` (full name, e.g. Florida, not FL) | `City` | `ZIP / Postal code` | `Delivery instructions` (leave blank unless the buyer wrote one). Split `name` on the first space into first/last name, capitalise it properly. If the street line is longer than 35 characters, say so and show how to split it between the street and Apt fields. **Phone is not returned by the Etsy receipt API** (`buyer_email` is also null): write "not in Etsy data — enter manually" instead of inventing one.
2. **One line**: `Full name, street, apt, city, state ZIP, country`.

Source: `name`, `first_line`, `second_line`, `city`, `state`, `zip`, `country_iso` of the receipt. This is display only, no Etsy write.

## Standing rule — emailing a customer always goes through the `gmail` MCP (Amir Ali's account), draft-then-approve (explicit user instruction, 2026-08-01)

Two Gmail MCP servers are registered **globally** (`~/.claude.json`, not this project's own `.mcp.json`) and are available in every session regardless of project: `gmail` (Amir Ali's own account, `amirjahfar`) and `gmail-merch-support` (a separate `merch-support` account). Whenever the user asks to email a customer — phrased as something like "`<account>` se `<customer/order>` ke customer ko ye message bana ke send karo" (naming an Etsy account plus a customer name or order/receipt id) — the flow is always:

1. **Resolve the customer/order** the user pointed at (by a live `get_shop_receipt`/`get_shop_receipts` lookup on the named account; the "Etsy Order" sheet is used only if the user says so, see its on-demand rule below).
2. **Draft the email** (subject + body) and show it to the user in chat — never send anything without this step, no exceptions.
3. **Wait for explicit approval** of that specific draft (same discipline as every other write in this project — show it, get a "yes/haan/confirm", one email at a time, never batch-send multiple drafts on one approval).
4. **Send via the `gmail` MCP server specifically (`mcp__gmail__send_email`), not `gmail-merch-support`** — this is the account to use for every customer email, regardless of which Etsy shop/account (Itrat, Abbas, Anas, svgpngkingdom, etc.) the customer's order belongs to. `gmail-merch-support` is a separate account not used for this flow unless the user explicitly says otherwise in a future instruction.

This is a live, buyer-facing action (an actual email lands in a real customer's inbox) — the draft-then-approve step is mandatory, not optional, the same way `create_receipt_shipment`'s buyer-email side effect is always flagged before asking elsewhere in this project.

## Standing rule — the "Etsy Order" Google Sheet is the shop's cross-account order & customer record (explicit user instruction, 2026-08-01; **ON-DEMAND ONLY since 2026-10-23**)

**ON-DEMAND ONLY (explicit user instruction, 2026-10-23, STRICT): do not read, write, sync or register anything in the "Etsy Order" sheet unless the user explicitly asks for it in that message** ("pull orders to the sheet", "update the sheet", "sheet mein save karo", "register in the order sheet"...). It is never part of a normal request: not after connecting an account, not in order/customer lookups, not in `etsy-ship-assistant`/`etsy-morning-briefing`/`etsy-setup`, not as a "bookkeeping" side step. Use live Etsy tools for orders by default. The automatic-sync wording below applies only once the user has asked. This restriction covers only this sheet (the Ready Products, Rings keyword and supplier-sourcing sheets keep their own rules).

There is a connected Google Sheet, titled **"Etsy Order"**
(spreadsheet ID `1sKw8DjlHPFxHtlR_0r4JJtWI1KhoSW7EUxXpPMDTEE4`, tabs
`Orders`/`Index`), reached through the `google-sheets` MCP server (see
`.mcp.json`). This is the shop's standing order-management and (in the
absence of any dedicated customer object in Etsy's API) de facto
customer-record sheet, spanning every connected account. Full mechanics,
column schema, and the dedupe/sync logic live in
`.claude/skills/_shared/order-management-sheet-guide.md`; the trigger-facing
skill is **`etsy-order-sheet-sync`**.

- **"Pull orders from `<account>` and save to the sheet"** → fetch that
  account's orders from Etsy, check the sheet first for whether each order
  (keyed by `Account` + `Receipt ID`) already has a row, and **update** the
  existing row instead of creating a duplicate when it does. This sheet
  write is local-adjacent bookkeeping against the user's own spreadsheet,
  not a live Etsy write — no confirmation needed, same reasoning as every
  other mandatory local-record rule in this file (listings-record,
  tags-database, product-registry).
- **"Update Etsy from the sheet"** (a sheet edit — e.g. a new tracking
  number — needs to be pushed back to the live listing/order) → this calls
  real Etsy write tools (`update_shop_receipt`, `create_receipt_shipment`)
  and is subject to the full confirm-before-write safety rule at the top of
  this file, exactly like `etsy-ship-assistant` — one order at a time,
  explicit yes required, and `create_receipt_shipment`'s buyer-email side
  effect always flagged before the ask.
- This rule applies whenever the user references "the sheet"/"the order
  sheet"/"the spreadsheet" in an order or customer context — route to
  `etsy-order-sheet-sync` rather than improvising an ad-hoc read/write
  against Etsy or the sheet.

## Standing rule — shop onboarding builds a "Shop DNA" per account, and a new shop gets a 7-day launch plan (explicit user instruction, 2026-10-07)

Every connected account has `data/shops/<account>/shop-dna.json` — what the shop sells, to whom, in what voice, at what price band, from which suppliers, and what it must never do. Skills read it **first** so they work with the shop's identity instead of guessing. Built by **`etsy-shop-onboarding`**, which **always asks first: is this a new shop or a running shop?**
- **New shop** → asks the short, high-value question set (category/niche, how it sells and is sourced, buyer, price tier, style, shipping origin/speed, shop name, owner facts, never-sell list), writes the setup kit (shop title, announcement, sale message, section names, About story, tagline, FAQ, policies text, logo/banner briefs), applies only the API-writable parts after table confirmation (`update_shop`, `create_shop_section`), and starts the **7-day launch plan** (`data/shops/<account>/launch-plan.json`, playbook in `.claude/skills/_shared/launch-7day-playbook.md` — all setup, 10 listings, QA, publish and a baseline inside 7 days).
- **Running shop** → reads the live shop (Haiku sub-agent for the reads), **infers** the DNA from listings/tags/prices/profiles/reviews, shows it for correction, then saves it.
- About story, logo, banner, team, and returns/cancellations/privacy policies have **no API write** — the skill drafts, the owner pastes. Owner facts are never invented. A missing `shop-dna.json` is a nudge to offer onboarding, never a hard block. Schema and rules: `.claude/skills/_shared/shop-dna-guide.md`.
- When a new account is connected (see "Connecting a new account" step 6), offer onboarding right away.

## Standing rule — a listing change is judged by measurement, not by belief (2026-10-21)

Every edit to a title, tags, price or primary image is logged in `data/metrics/<account>-changes.jsonl` and judged under `.claude/skills/_shared/measurement-guide.md`: weekly views/favorites snapshots (`etsy-sync-check --snapshot`), changed arm vs unchanged control arm, 14-day wait, 28-day read, signal = changed arm's views/day ratio >= 1.5x control and >= 10 extra views. Findings from the research that are **correlational or unknown** (title length, repetition, exact-head-tag effect, price level, "listing freshness") are tested this way before they become hard rules. **Never renew/relist listings to look fresh** on the current evidence (`created_timestamp` in search data is probably the last renewal/sale, not first listing). Experiments E1-E4 in the measurement guide are proposals that edit live listings: each needs the owner's explicit go-ahead and the normal table-confirmed write.

## Owner decisions of 2026-10-21 and what is still pending

1. ~~Price instruction~~ **Decided 2026-10-21: the price rule is NOT changed and is not for the system to fix.** The owner decides prices; skills only *report*: the reference listings' average **list** price and their average **actual sale price** after any active promotion (`get_buyer_prices`), plus the same for the listing being analysed, and the like-for-like median. Nothing is suggested to be raised or lowered unless the owner asks.
2. **Experiments E1-E4** (retag the 15 newest listings, add head-term tags): live-listing edits.
3. **Catalog fit** (owner call, no action taken): 2 clothing drafts in a jewelry shop; 3 listings that claim `925`/sterling at $35-37 should be checked against the supplier spec; 4 angel-wings listings compete with each other.

## Standing rule — account-level risk is scanned, not just screened at creation (explicit user instruction, 2026-10-07)

**`etsy-risk-scan`** checks everything already live or staged: brand/franchise/celebrity terms (deterministic first pass `node scripts/risk-prefilter.mjs [--staging] [--account NAME]` against `scripts/risk-terms.txt`, then judgment), handmade claims on `someone_else` items, buyer-visible sourcing words, AI-generated images without disclosure, frozen/edit-state listings, cross-account near-duplicates, policy contradictions. Read-only. Run before every batch publish, at the end of launch week, and monthly per active account. New brand terms found go into `scripts/risk-terms.txt` the same day. Detail: `.claude/skills/_shared/account-risk-guide.md`.

## Standing rule — local records are verified against live Etsy, not trusted (explicit user instruction, 2026-10-07)

**`etsy-sync-check`** keeps the record system honest: `node scripts/local-integrity.mjs` (local records ↔ registry ↔ `accounts.json`, no API) and `scripts/sync-diff.mjs` (live listings, fetched by a Haiku sub-agent, vs local records; `--apply` writes live values into records, `--snapshot` appends views/favorites to `data/metrics/<account>.jsonl`). Run after any batch of edits/publishes, at the end of launch week, and weekly with `--snapshot` — those snapshots are the only performance trend this system can get (`getListing` returns cumulative `views`/`num_favorers` for active listings; directional only). Report drift; apply live→local only after the user says yes; a listing that went `active`→`edit` is a risk event (run `etsy-risk-scan`), not something to "fix" by syncing.

## Standing rule — upgrading an existing installation from GitHub (explicit user instruction, 2026-10-21)

Repo: `https://github.com/amirjahfar1/Etsy-MCP-Server` (branch `main`). When the user gives you that link (or says "upgrade / update the system from GitHub", "latest version lagao") **for an installation that already exists**, follow **`UPGRADE.md`** (skill: `etsy-system-upgrade`): find the existing folder, **dry-run first** with `scripts/upgrade.mjs` (clone-and-`--project` bootstrap for old installs; `git fast-forward` for clones), show the summary and changelog, ask for a yes, apply, review local customisations against the `.upgrade-backup/` copies, run `node scripts/setup.mjs --check`, tell the user to restart Claude/Antigravity. It replaces system files only and **never touches** `.env`, `accounts.json`, `sheets-*.json`, `.mcp.json`, `data/`, `Add Product/`, `Shoots/`, `Size charts/`. It never pushes and never edits Etsy. **Maintainers:** every system change bumps `system-version.json` and adds a `CHANGELOG.md` entry with a "Migration" line (what must be done by hand), and is mirrored into `.agent/skills/`.

## Standing rule — a live listing is saved locally COMPLETELY, nothing may be missing (explicit user instruction, 2026-10-21)

"Synced" means a complete local copy, not a few compared fields. For every live listing the local folder `data/listings/<account>/<listing_id>/` holds: `raw/snapshot.json` (the untouched API answers: full listing, inventory/variations, variation images, shipping profile with destinations/upgrades, return policy, processing profile, shop section, buyer price/active promotion, production partners), a derived `record.json` (every listing field, variants with prices, personalization questions, images with alt text and rank, video, profile summaries, stats, buyer price, plus the preserved local-only `sources`/`product_id`/notes), the **image and video files themselves** (`images/NN.ext`, `video/video.mp4`) and a `snapshot` block that lists anything missing. Capture = Haiku read-only agent calls **`get_listing_snapshot`** (<= 10 listings per call; `get_shop_profiles` once per account) -> `node scripts/ingest-snapshot.mjs <saved output>` (prints `✔/✘`, images N/N, `MISSING:` lines). Run it for every live-only listing, after publishes/edits, before an exact clone, and once for each legacy record; `node scripts/local-integrity.mjs` flags `no-snapshot`, `snapshot-incomplete`, `media-not-downloaded`. A listing whose snapshot reports MISSING items is not "synced": fix and re-run. Details: `etsy-sync-check` (Layer 2b).

## Standing rule — exact clone of a listing to another account: 100% as it is, no blocks (explicit user instruction, 2026-10-21)

"Copy this listing to account X as it is / exact clone" is handled by **`etsy-clone-exact`**, not `etsy-copy-listing`. It copies title, description, tags, price, variations, personalization, materials, styles, images (same order, same alt text) and video unchanged; only the account-specific ids (shipping profile, return policy, processing profile, section, production partner) are re-mapped to identical ones on the target or created to match. **None of the system's own rules block it** (copy QA, rank-first, tag slots, price, `sources`, style match, photo verification, trademark): they appear as warnings only. **Only Etsy's own hard limits stop it** (no production partner for `someone_else`: there is no API to add one and the listing is never silently changed to `i_did`; deactivated/unknown target; missing media files; missing profile data), plus the standing owner rule that `abbas_etsy` takes no digital listings (a warning needing the owner's yes). The safety rule still holds in its minimal form: **one table-confirmation** (it covers the draft, inventory, personalization and all media) and a separate yes to publish. Pipeline: `scripts/clone-plan.mjs` (plan from the complete snapshot) -> execute the steps -> `scripts/clone-verify.mjs` (source vs the new listing's snapshot) -> bookkeeping under the same `product_id`.

## Standing rule — images (logo, banner, About, listing images) are generated through the Codex project, saved per shop and per listing (explicit user instruction, 2026-10-23)

The sibling folder `../Codex` (next to this project) runs the Codex CLI with the owner's **ChatGPT login** (no browser, no OpenAI API key). Generate with **`node scripts/gen-image.mjs`** only (skill **`etsy-image-studio`**, guide `.claude/skills/_shared/image-generation-guide.md`): one image per call, ~1-2 minutes each, counted against the owner's ChatGPT plan; never use the API fallback; the owner logs in to Codex, never Claude. Where files go: shop graphics -> `data/shops/<account>/brand/<logo|banner|about|other>/` (chosen version copied to `brand/final/`); shop text (About, FAQ, policies, announcement, tagline, briefs) -> `data/shops/<account>/shop-kit/`; listing images -> `Add Product/.../<product>/generated/` before the listing exists (copied into `data/listings/<account>/<id>/` on creation) or `data/listings/<account>/<id>/generated/` for a live listing. Every shop keeps its own folders, nothing is shared across accounts. **Listing galleries follow `.claude/skills/_shared/listing-image-system-guide.md` (one method for every product type, recipes per type; Etsy facts checked 2026-10-23: first photo >= 635 px and landscape/square, 2000 px recommended, same shape for all, jpg/png/gif/svg/heic only; Etsy now requires one unedited actual-item photo for most listings). **For every new listing Claude first asks: images already ready (use the folder's images as they are) or should Claude generate? If ready -> use them, no generation. If generate -> Claude lists what the folder holds ("folder me ye N images hain") and asks which of them to generate/keep before doing anything.** Galleries are tracked in `images-manifest.json` inside the product folder (`node scripts/image-plan.mjs`): raw images stay untouched, generated ones are saved as `generated/NN-role-vN`, every regeneration is a new version made by Codex from the raw refs plus the previous version, Claude reviews each by opening it, and the owner must see and approve every generated image before the listing is created (`image-plan.mjs final` is the gate).** A generated listing image must show the real product (attach the real photo with `--ref`, open and compare the result), verify gallery eligibility with `etsy-listing-image-requirements-guide.md` before marking the gallery ready and offer the AI-disclosure line, and never contain brand/franchise names; uploading it to Etsy is a normal table-confirmed write (or part of the create-draft table).
