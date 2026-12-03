<!-- part of SKILL.md; parent keeps the index -->
## Step 3 — NEW shop: the Setup Kit

Present **one table per asset**, copy-ready, grounded in the DNA (voice, buyer, styles). All text passes the Copy QA Gate in
`../_shared/etsy-seo-standards.md` (no em dashes, plain grade 5-7 English, no AI-tell phrases, no "AliExpress/dropshipping/1688"
anywhere buyer-visible). Give every asset an `Etsy field | Writable via API?` column so the user sees what Claude will apply vs. what
they paste.

| Asset | Content | API-writable? |
|---|---|---|
| Shop title (≤55) | one line with the niche keyword + brand promise | yes — `update_shop` |
| Announcement (≤160) | what the shop sells, who for, shipping/processing promise | yes — `update_shop` |
| Sale message | thank-you + what happens next + delivery expectation + invite to message | yes — `update_shop` |
| Section names (≤20 chars each, 4-6) | derived from `sub_niches`, buyer-friendly, not keyword-stuffed | yes — `create_shop_section` |
| Tagline | few words | no — Shop Manager |
| About story (≤5,000 chars) | brand story, process, why trust us; `[OWNER TO CONFIRM]` for unconfirmed facts | no — paste |
| FAQ (5-7 Q&As) | processing/shipping time, sizing or care, personalization, returns, contact | no — paste |
| Policies: shipping · returns · cancellations | short, consistent with the actual profiles/return policy ids; matches the DELIVERY TIME FRAME block wording | no — paste |
| Policies: privacy | a **sample for the owner's own legal judgment** — never presented as legal advice (setup guide) | no — paste |
| Vacation / auto-reply message | polite, states return date placeholder | no — paste |
| Logo prompt | full ChatGPT prompt from `../_shared/brand-prompt-guide.md`, filled from the DNA | no — upload |
| Banner prompt | full layered prompt from the same guide; reference images mandatory | no — upload |
| Featured-photo brief | 760×468 crop, up to 5 shots with what each should show (workshop/process/product/packaging) | no — upload |
| Shop-name ideas (if requested) | 8, each `get_shop_by_name`-checked | n/a |

**Logo and banner prompts are mandatory (new shop, and a running shop that has none):** follow `../_shared/brand-prompt-guide.md`, show both complete prompts, and ask for the logo plus 4-8 product reference images for the banner.

**Save the kit** (local, no confirmation): one file per text asset in `data/shops/<account>/shop-kit/` (`shop-title.txt`, `announcement.txt`, `sale-message.txt`, `tagline.txt`, `about.md`, `faq.md`, `policies.md`, `vacation-message.md`, `logo-brief.md`, `banner-brief.md`) so every shop keeps its own copy; layout in `../_shared/image-generation-guide.md`. Then offer `etsy-image-studio` to generate the logo/banner/About images from those briefs (ChatGPT via Codex).

Check consistency before showing: title, announcement, About, and FAQ must tell **one** story (same buyer, same promise);
shipping/returns wording must match the real profile and `return_policy_id` (read them; if none exist yet, say they are Day-1 tasks).

**Applying (the only Etsy writes in this step):** after the user approves the kit, confirm each write with the table format
(`Field | Old | New`) and wait for an explicit yes — `update_shop` (title, announcement, sale_message) and `create_shop_section`
(one section per call; ≤20 chars; a batch may be approved as one table). Then update `setup_checklist` in the DNA.
