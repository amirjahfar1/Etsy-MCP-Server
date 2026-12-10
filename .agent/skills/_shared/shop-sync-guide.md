# Shop sync: carry each shop's DNA and overview to another PC or an employee

The system repo is public code; shop data is **never** pushed to it. Shop data goes to the owner's **own private repo** (or a folder on Drive/USB) through `scripts/shop-sync.mjs`.

## Which shop is which
`node scripts/shop-sync.mjs identify` asks Etsy, not the local labels: the shop record's owner must match the user who authorized the account's token. Files are stored under `shops/<real shop_id>/`, so a different account name on another PC still gets the right DNA. Two local names for one shop are treated as one shop. Deactivated accounts are skipped.

## What travels
`data/shops/<account>/` (shop-dna.json, launch plan, shop-kit, brand images), listing records (JSON only, no images/video), metrics (snapshots, order lines, Etsy charges, review ratings, stats, change log; no buyer names, addresses or messages), this shop's product-registry entries (sources), its remembered shipping profile. Also, for all shops together: the keyword bank and tags database (`shared/` in the store), merged entry by entry.
Never: tokens, API keys, `accounts.json`, `.env`. Not synced: listing media, raw research files. Files over 20 MB are skipped. Deletions are not propagated.

## Setup
1. Owner, once: create an empty **private** GitHub repo (for example `etsy-shop-data`). The script refuses a public repo and the system repo.
2. Owner's PC: `node scripts/shop-sync.mjs setup https://github.com/<owner>/etsy-shop-data.git`, then `sync --dry-run`, then `sync`.
3. Other PC: connect the shop first (SETUP.md), then the same `setup` and `sync`. Git on that PC must be signed in to a GitHub user with access.
4. Employee who should only receive: add them as a collaborator and use `setup <url> --pull-only`. On a personal-account repo a collaborator always gets write access (read-only roles need an organization repo), so `--pull-only` only stops this script from uploading.
5. No GitHub access wanted: `setup --dir <folder>` and share that folder.

**Limit:** anyone with access to the repo or folder can read every shop in it, even though the script only installs the shops connected on their PC. For an employee who must not see other shops, give them a separate folder or repo made by syncing one shop: `sync --shop <shop_id>` (a one-shop sync never carries the shared keyword bank and tags database). Order lines and charges are financial data: share the repo only with people who may see them.

## Day to day
- Session start: `node scripts/shop-sync.mjs sync --auto` (silent if not set up or synced within 24 hours).
- After creating or changing a Shop DNA, launch plan or shop kit, and on "shop data sync karo": `node scripts/shop-sync.mjs sync`. The owner's `setup` is the standing approval for these uploads to their private repo.
- Changed on both sides: nothing is overwritten; show the files, ask which side is right, run `sync --shop <id> --prefer local|remote`. Replaced local files are backed up in `data/shop-sync-backup/`.
- "NO SHOP DNA anywhere yet": run `etsy-shop-onboarding` on the PC that knows the shop, then sync.
