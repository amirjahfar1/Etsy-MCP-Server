<!-- part of project-layout.md; parent keeps the index -->
### Connecting a new account

When the user gives you an account name plus Etsy keys (keystring + shared secret) to connect, or just an account name if it's meant to reuse the default app:

1. **Always use the remote OAuth flow, never the localhost one** — the localhost flow (`node oauth-setup.js <name>`, no flags) opens a local port-3945 listener that only works if Claude and the user's browser are on the same machine/session; the **remote flow uses the already-configured `aamirali.com/etsy-callback.php` catcher**, which works regardless. Use the two-step split (`--init` then `--complete=`) since Claude runs the commands non-interactively:
   ```
   node oauth-setup.js <account-name> --init                        # if reusing the default .env app
   ETSY_API_KEY=<keystring> ETSY_SHARED_SECRET=<shared_secret> node oauth-setup.js <account-name> --init   # if given separate keys
   ```
   This prints an authorize URL — give it to the user and ask them to open it, log in as that shop's owner, approve, and paste back the `<state> <code>` line the catcher page shows.
2. Before sending the URL, remind the user (once) to confirm `https://aamirali.com/etsy-callback.php` is registered as a Callback URL on that Etsy app's dashboard (alongside the localhost one Etsy apps support multiple registered callback URLs).
3. Once they paste back the line, complete it with the same env vars used in step 1:
   ```
   node oauth-setup.js <account-name> --complete="<pasted state> <pasted code>"
   ```
   This writes `shop_id`/`shop_name`/`access_token`/`refresh_token` into `accounts.json` — and `api_key`/`shared_secret` too, whenever they were passed via env override, so future refreshes automatically use the right app.
4. Confirm the connection works with a cheap read call (e.g. `get_shop` or `get_me` with that `account`) before telling the user it's done.
5. **Register the new account in the "Etsy Order" Google Sheet — ONLY if the user asks for it (on-demand since 2026-10-23, do not do this by default)** (spreadsheet ID `1sKw8DjlHPFxHtlR_0r4JJtWI1KhoSW7EUxXpPMDTEE4`) so it's tracked and shows up in the fulfillment dashboard from day one — explicit user instruction, 2026-08-01. Once the user has asked, this is local-adjacent bookkeeping, not an Etsy write, so no further confirmation is needed:
   - Append the account's display name (capitalized, e.g. `Newshop`) to the `Index` tab's `Accounts` list (currently `Index!B3:B5` — extend with a new row directly below the last one, e.g. `Index!B6`).
   - Add a matching row to the dashboard table on the `Index` tab (`Index!B12:K15` as of 2026-08-01, extended from `I` to `K` to cover the `Total COGS (USD)`/`Total Profit (approx.)` columns added 2026-08-01 — verify current row numbers with `get_sheet_data` first, since the table grows one row per account) with the same `COUNTUNIQUEIFS`/`SUMIF` formulas as the existing account rows (just swap the account-name cell reference), and update the `TOTAL` row's `SUM()` ranges to include the new row.
   - Full mechanics, formula patterns, and the exact dashboard schema: `.claude/skills/_shared/order-management-sheet-guide.md`.
   - This only registers the account for tracking — it does **not** pull any orders. Pulling that account's actual orders still goes through `etsy-order-sheet-sync` as a separate step (either right away or whenever the user next asks).
6. **Offer shop onboarding** (explicit user instruction, 2026-10-07): once the account is connected and registered, offer `etsy-shop-onboarding` — it asks new-vs-running first, builds the Shop DNA, and (for a new shop) the setup kit and 7-day launch plan.
