#!/usr/bin/env node

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  Tool,
  ToolAnnotations,
} from "@modelcontextprotocol/sdk/types.js";
import axios, { AxiosInstance } from "axios";
import FormData from "form-data";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ENV_PATH = path.join(__dirname, "..", ".env");

// Test-only overrides (see test/): point the server at a local mock Etsy and a
// throwaway accounts file. Honored only together and only for a loopback URL,
// so real tokens can never be redirected to another host.
const TEST_BASE_URL = process.env.ETSY_TEST_BASE_URL;
const TEST_ACCOUNTS_PATH = process.env.ETSY_TEST_ACCOUNTS_PATH;
if (TEST_BASE_URL || TEST_ACCOUNTS_PATH) {
  if (!TEST_BASE_URL || !TEST_ACCOUNTS_PATH || !/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?(\/|$)/.test(TEST_BASE_URL)) {
    console.error("Error: ETSY_TEST_BASE_URL (loopback http only) and ETSY_TEST_ACCOUNTS_PATH must be set together.");
    process.exit(1);
  }
}

// Load etsy-mcp-server/.env for values not already set by the MCP host
// (the host's .mcp.json only wires up ETSY_API_KEY/ETSY_SHARED_SECRET).
function loadDotEnvIfPresent() {
  if (!fs.existsSync(ENV_PATH)) return;
  for (const line of fs.readFileSync(ENV_PATH, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const idx = trimmed.indexOf("=");
    if (idx === -1) continue;
    const key = trimmed.slice(0, idx);
    const value = trimmed.slice(idx + 1);
    if (process.env[key] === undefined) process.env[key] = value;
  }
}
if (!TEST_BASE_URL) loadDotEnvIfPresent();

// Etsy API configuration
const ETSY_API_BASE = TEST_BASE_URL || "https://openapi.etsy.com/v3";
const ETSY_TOKEN_URL = TEST_BASE_URL
  ? `${TEST_BASE_URL}/public/oauth/token`
  : "https://api.etsy.com/v3/public/oauth/token";

// No request may hang forever. Uploads get longer (videos on a slow uplink).
const REQUEST_TIMEOUT_MS = Number(TEST_BASE_URL && process.env.ETSY_TEST_TIMEOUT_MS) || 60_000;
const UPLOAD_TIMEOUT_MS = Number(TEST_BASE_URL && process.env.ETSY_TEST_TIMEOUT_MS) || 300_000;
const API_KEY = process.env.ETSY_API_KEY;
const SHARED_SECRET = process.env.ETSY_SHARED_SECRET;

if (!API_KEY) {
  console.error("Error: ETSY_API_KEY environment variable is required");
  process.exit(1);
}

// Default axios instance for public, read-only endpoints (no account specified).
// Falls back to this when the caller doesn't pass an `account` — see
// getPublicClient below, defined after the account store, for the
// per-account-key-aware version used by the actual tool handlers.
const etsyClient: AxiosInstance = axios.create({
  baseURL: ETSY_API_BASE,
  timeout: REQUEST_TIMEOUT_MS,
  headers: {
    "x-api-key": SHARED_SECRET ? `${API_KEY}:${SHARED_SECRET}` : API_KEY,
  },
});

// --- Multi-account store (accounts.json) ---
// ETSY_API_KEY/ETSY_SHARED_SECRET (above) are the default app credentials,
// used by any account that doesn't carry its own api_key/shared_secret.
// An account connected through a *different* Etsy Developer App (its own
// keystring/shared secret) stores those on the account record instead —
// see the Account interface below. Each account's shop_id + OAuth tokens
// live here too, so connecting another Etsy account never requires
// touching the generic dispatcher below — just add an entry and
// (optionally) call set_default_account.
const ACCOUNTS_PATH = TEST_ACCOUNTS_PATH || path.join(__dirname, "..", "accounts.json");

interface Account {
  shop_id: string;
  shop_name?: string;
  access_token: string;
  refresh_token: string;
  // Present only when this account was connected through its own Etsy
  // Developer App (a different app than the default .env credentials).
  // Falls back to the global API_KEY/SHARED_SECRET when absent.
  api_key?: string;
  shared_secret?: string;
  // "active" when absent (backward-compatible with accounts connected
  // before this field existed). "deactivated" accounts are blocked from
  // every tool call (see getAccount) until reactivated via
  // set_account_status.
  status?: "active" | "deactivated";
}

interface AccountsFile {
  default_account: string;
  accounts: Record<string, Account>;
}

function loadAccounts(): AccountsFile {
  if (!fs.existsSync(ACCOUNTS_PATH)) {
    return { default_account: "", accounts: {} };
  }
  const text = fs.readFileSync(ACCOUNTS_PATH, "utf8");
  try {
    return JSON.parse(text);
  } catch {
    // Never surface the parser message: it quotes file content (tokens).
    throw new Error(`accounts.json is not valid JSON: ${ACCOUNTS_PATH}`);
  }
}

// Atomic: write a temp file, then rename over accounts.json, keeping its mode.
// The temp file lives in the gitignored .oauth-pending/ folder (same volume).
function saveAccounts(data: AccountsFile) {
  const exists = fs.existsSync(ACCOUNTS_PATH);
  const target = exists ? fs.realpathSync(ACCOUNTS_PATH) : ACCOUNTS_PATH;
  const mode = exists ? fs.statSync(target).mode & 0o777 : 0o600;
  const tmpDir = path.join(path.dirname(target), ".oauth-pending");
  fs.mkdirSync(tmpDir, { recursive: true });
  const tmp = path.join(tmpDir, `accounts.${process.pid}.${Date.now()}.tmp`);
  try {
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + "\n", { mode });
    fs.chmodSync(tmp, mode); // the umask may have narrowed it
    for (let attempt = 1; ; attempt++) {
      try {
        fs.renameSync(tmp, target);
        break;
      } catch (e: any) {
        // Windows refuses the rename while another process has the file open.
        if (attempt >= 10 || !["EPERM", "EACCES", "EBUSY"].includes(e.code)) throw e;
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50 * attempt);
      }
    }
  } finally {
    fs.rmSync(tmp, { force: true });
  }
}

// `accountsData` is kept fresh by reloading from disk (reloadAccounts) at
// the start of every read/write path below, rather than trusting the
// in-memory snapshot from server startup. Without this, a long-running
// server that started before another process (e.g. `node oauth-setup.js`
// connecting a new account) wrote to accounts.json would (a) not see that
// new account at all, and worse (b) silently WIPE it the next time this
// server did any write of its own (e.g. a token refresh), since a write
// here means "serialize the in-memory accountsData object back to disk" —
// and a stale in-memory object omits whatever another process just added.
let accountsData: AccountsFile = loadAccounts();

function reloadAccounts() {
  accountsData = loadAccounts();
}

function resolveAccountName(explicit?: string): string {
  reloadAccounts();
  const name = explicit || accountsData.default_account;
  if (!name) {
    throw new Error(
      "No account specified and no default_account is set. Run `node oauth-setup.js <account-name>` to connect one, or pass an `account` argument."
    );
  }
  return name;
}

function getAccount(name: string): Account {
  reloadAccounts();
  const account = accountsData.accounts[name];
  if (!account) {
    const known = Object.keys(accountsData.accounts).join(", ") || "(none connected yet)";
    throw new Error(`Unknown account "${name}". Known accounts: ${known}`);
  }
  if (account.status === "deactivated") {
    throw new Error(
      `Account "${name}" is deactivated. Reactivate it with set_account_status (status: "active") before using it, or pass a different account.`
    );
  }
  return account;
}

// Writes never guess: with 2+ usable accounts the caller must name one.
function resolveWriteAccountName(explicit?: string): string {
  reloadAccounts();
  if (explicit) return explicit;
  const active = Object.entries(accountsData.accounts).filter(([, a]) => a.status !== "deactivated");
  if (active.length > 1) {
    const list = active.map(([n, a]) => (a.shop_name ? `"${n}" (shop ${a.shop_name})` : `"${n}"`)).join(", ");
    throw new Error(
      `This is a write and ${active.length} accounts are connected: ${list}. Nothing was sent. Pass \`account\` to say which shop to change.`
    );
  }
  return active.length === 1 ? active[0][0] : resolveAccountName();
}

function writeResult(accountName: string, shopId: string | number, data: any) {
  const who = {
    _account: accountName,
    _shop: { shop_id: String(shopId), shop_name: getAccount(accountName).shop_name ?? null },
  };
  if (data && typeof data === "object" && !Array.isArray(data)) return { ...data, ...who };
  return data === "" || data === undefined || data === null ? { success: true, ...who } : { data, ...who };
}

// Public (no-OAuth) endpoints still need a valid x-api-key header, which is
// just the app keystring — no access token involved. If the default .env
// app key is dead/inactive, callers can pass `account` on any public tool
// to route through that connected account's own api_key/shared_secret
// instead (falls back to .env when the account doesn't carry its own).
const publicClients = new Map<string, AxiosInstance>();

function getPublicClient(accountName?: string): AxiosInstance {
  // No explicit account: prefer the default connected account's own key
  // (falls back to raw etsyClient only when no account is connected at all).
  if (!accountName) {
    reloadAccounts();
    accountName = accountsData.default_account || undefined;
    if (!accountName) return etsyClient;
  }

  // Validate (unknown/deactivated) before ever trusting a cached client —
  // a client cached while the account was active must not keep working
  // after it's deactivated.
  const account = getAccount(accountName);

  const cached = publicClients.get(accountName);
  if (cached) return cached;

  const apiKey = account.api_key || API_KEY;
  const sharedSecret = account.shared_secret || SHARED_SECRET;

  const client = axios.create({
    baseURL: ETSY_API_BASE,
    timeout: REQUEST_TIMEOUT_MS,
    headers: {
      "x-api-key": sharedSecret ? `${apiKey}:${sharedSecret}` : apiKey,
    },
  });
  client.interceptors.response.use(undefined, (error) => {
    error.etsyAccount = accountName;
    return Promise.reject(error);
  });
  publicClients.set(accountName, client);
  return client;
}

// Single flight: Etsy rotates the refresh token, so parallel 401s must share one
// refresh. `staleAccessToken` is the token the failed request used; if the file
// already holds a different one (another process refreshed), just reuse it.
const refreshing = new Map<string, Promise<void>>();

function refreshAccessToken(accountName: string, staleAccessToken?: string): Promise<void> {
  let pending = refreshing.get(accountName);
  if (!pending) {
    pending = withTokenLock(() => doRefresh(accountName, staleAccessToken)).finally(() => refreshing.delete(accountName));
    refreshing.set(accountName, pending);
  }
  return pending;
}

// Same lock file as scripts/_api.mjs: refresh tokens rotate, so only one process may spend one at a time.
async function withTokenLock(fn: () => Promise<void>) {
  const dir = path.join(path.dirname(ACCOUNTS_PATH), ".oauth-pending");
  const lock = path.join(dir, "accounts.lock");
  fs.mkdirSync(dir, { recursive: true });
  for (let waited = 0; ; waited += 100) {
    try {
      fs.closeSync(fs.openSync(lock, "wx"));
      break;
    } catch (e: any) {
      if (!["EEXIST", "EPERM"].includes(e.code)) throw e;
      try {
        if (Date.now() - fs.statSync(lock).mtimeMs > 60000) fs.unlinkSync(lock);
      } catch { /* already gone */ }
      if (waited > 45000) throw new Error("Token lock is busy (etsy-mcp-server/.oauth-pending/accounts.lock)");
      await new Promise((r) => setTimeout(r, 100));
    }
  }
  try {
    await fn();
  } finally {
    try { fs.unlinkSync(lock); } catch { /* already gone */ }
  }
}

async function doRefresh(accountName: string, staleAccessToken?: string) {
  const account = getAccount(accountName);
  if (staleAccessToken && account.access_token !== staleAccessToken) return;
  let res;
  try {
    res = await axios.post(
      ETSY_TOKEN_URL,
      new URLSearchParams({
        grant_type: "refresh_token",
        client_id: account.api_key || API_KEY!,
        refresh_token: account.refresh_token,
      }),
      { headers: { "Content-Type": "application/x-www-form-urlencoded" }, timeout: REQUEST_TIMEOUT_MS }
    );
  } catch (error: any) {
    // Another process may have spent this refresh token a moment ago.
    if (getAccount(accountName).refresh_token !== account.refresh_token) return;
    throw new Error(
      `Token refresh failed for account "${accountName}": ${describeError(error)}. If this repeats, reconnect it: node oauth-setup.js ${accountName}`
    );
  }
  // Reload immediately before writing so this refresh can never clobber an
  // account another process added to accounts.json since this server started.
  reloadAccounts();
  const fresh = accountsData.accounts[accountName];
  if (fresh) {
    fresh.access_token = res.data.access_token;
    fresh.refresh_token = res.data.refresh_token;
  }
  saveAccounts(accountsData);
}

// One axios instance per connected account, each with its own 401 -> refresh -> retry.
const oauthClients = new Map<string, AxiosInstance>();

function getOauthClient(accountName: string): AxiosInstance {
  // Validate (unknown/deactivated) before ever trusting a cached client —
  // a client cached while the account was active must not keep working
  // after it's deactivated.
  const account = getAccount(accountName);

  const cached = oauthClients.get(accountName);
  if (cached) return cached;

  const apiKey = account.api_key || API_KEY;
  const sharedSecret = account.shared_secret || SHARED_SECRET;

  const client: AxiosInstance = axios.create({
    baseURL: ETSY_API_BASE,
    timeout: REQUEST_TIMEOUT_MS,
    headers: {
      "x-api-key": sharedSecret ? `${apiKey}:${sharedSecret}` : apiKey,
    },
  });

  client.interceptors.request.use((config) => {
    config.headers = config.headers ?? {};
    (config.headers as any).Authorization = `Bearer ${getAccount(accountName).access_token}`;
    return config;
  });

  client.interceptors.response.use(
    (response) => response,
    async (error) => {
      const original = error.config;
      if (error.response?.status === 401 && original && !original._retried) {
        original._retried = true;
        const used = String(original.headers?.Authorization || "").replace(/^Bearer /, "");
        await refreshAccessToken(accountName, used || undefined);
        original.headers = original.headers ?? {};
        original.headers.Authorization = `Bearer ${getAccount(accountName).access_token}`;
        return client.request(original);
      }
      error.etsyAccount = accountName;
      return Promise.reject(error);
    }
  );

  oauthClients.set(accountName, client);
  return client;
}

// Define available tools
const TOOLS: Tool[] = [
  {
    name: "search_listings",
    description:
      "Search for active listings on Etsy. Returns product listings matching the search criteria.",
    inputSchema: {
      type: "object",
      properties: {
        account: {
          type: "string",
          description: "Which connected Etsy account's API key to use for this public call (see list_accounts). Defaults to the default account's key, or the app's own .env key if that account has none.",
        },
        keywords: {
          type: "string",
          description: "Search keywords to find listings",
        },
        limit: {
          type: "number",
          description: "Number of results to return (1-100, default: 25)",
          minimum: 1,
          maximum: 100,
        },
        offset: {
          type: "number",
          description: "Pagination offset (default: 0)",
          minimum: 0,
        },
        currency: {
          type: "string",
          description: "ISO 4217 code (e.g. USD). Adds price_converted/price_converted_currency to every result so prices in other currencies become comparable. Strongly recommended for any price statistics.",
        },
        taxonomy_id: {
          type: "number",
          description: "Only return listings in this Etsy taxonomy (category) id. Useful to drop noise such as ring dishes or decor from a jewelry search.",
        },
        buyer_country: {
          type: "string",
          description: "ISO 3166-1 alpha-2 code (e.g. US). Only listings that ship to that country.",
        },
        include_description: {
          type: "boolean",
          description: "Default true (unchanged behaviour). Set false for bulk research pulls: returns desc_len and desc_first_300 instead of the full description, cutting a 40-result call from ~100 KB to ~30 KB so it no longer overflows to a file.",
        },
        min_price: {
          type: "number",
          description: "Minimum price in USD",
        },
        max_price: {
          type: "number",
          description: "Maximum price in USD",
        },
        sort_on: {
          type: "string",
          description: "Sort results by",
          enum: ["created", "price", "updated", "score"],
        },
        sort_order: {
          type: "string",
          description: "Sort order",
          enum: ["asc", "desc", "ascending", "descending"],
        },
      },
      required: ["keywords"],
    },
  },
  {
    name: "get_listing_details",
    description:
      "Get detailed information about a specific Etsy listing by its ID.",
    inputSchema: {
      type: "object",
      properties: {
        account: {
          type: "string",
          description: "Which connected Etsy account's API key to use for this public call (see list_accounts). Defaults to the default account's key.",
        },
        listing_id: {
          type: "number",
          description: "The numeric ID of the listing",
        },
        includes: {
          type: "array",
          items: {
            type: "string",
            enum: ["Shop", "Images", "User", "Videos", "Inventory"],
          },
          description:
            "Additional data to include (Shop, Images, User, Videos, Inventory)",
        },
      },
      required: ["listing_id"],
    },
  },
  {
    name: "get_shop_by_name",
    description: "Get information about an Etsy shop by its shop name.",
    inputSchema: {
      type: "object",
      properties: {
        account: {
          type: "string",
          description: "Which connected Etsy account's API key to use for this public call (see list_accounts). Defaults to the default account's key.",
        },
        shop_name: {
          type: "string",
          description: "The name/slug of the shop",
        },
      },
      required: ["shop_name"],
    },
  },
  {
    name: "get_shop_listings",
    description: "Get all active listings from a specific Etsy shop.",
    inputSchema: {
      type: "object",
      properties: {
        account: {
          type: "string",
          description: "Which connected Etsy account's API key to use for this public call (see list_accounts). Defaults to the default account's key.",
        },
        shop_id: {
          type: "number",
          description: "The numeric ID of the shop",
        },
        limit: {
          type: "number",
          description: "Number of results to return (1-100, default: 25)",
          minimum: 1,
          maximum: 100,
        },
        offset: {
          type: "number",
          description: "Pagination offset (default: 0)",
          minimum: 0,
        },
        sort_on: {
          type: "string",
          description: "Sort results by",
          enum: ["created", "price", "updated", "score"],
        },
        sort_order: {
          type: "string",
          description: "Sort order",
          enum: ["asc", "desc", "ascending", "descending"],
        },
      },
      required: ["shop_id"],
    },
  },
  {
    name: "search_shops",
    description: "Search for Etsy shops by name or keywords.",
    inputSchema: {
      type: "object",
      properties: {
        account: {
          type: "string",
          description: "Which connected Etsy account's API key to use for this public call (see list_accounts). Defaults to the default account's key.",
        },
        shop_name: {
          type: "string",
          description: "Shop name to search for",
        },
        limit: {
          type: "number",
          description: "Number of results to return (1-100, default: 25)",
          minimum: 1,
          maximum: 100,
        },
        offset: {
          type: "number",
          description: "Pagination offset (default: 0)",
          minimum: 0,
        },
      },
      required: ["shop_name"],
    },
  },
  {
    name: "get_shop_profiles",
    description:
      "Everything a listing can be attached to in one shop, in ONE call: all shipping profiles (each with destinations and upgrades), return policies, processing profiles, shop sections and production partners. Read-only. Used to map a listing onto another account (exact clone) and by shop onboarding. Save the result and feed it to scripts/ingest-snapshot.mjs (writes data/shops/<account>/profiles.json).",
    inputSchema: {
      type: "object",
      properties: { account: { type: "string", description: "Which connected Etsy account to read (see list_accounts). Defaults to the default account." } },
    },
  },
  {
    name: "get_listing_snapshot",
    description:
      "COMPLETE, labelled snapshot of up to 10 of your own listings in ONE call, so nothing is missed when a live listing is saved locally or cloned to another account: the full listing (all fields, every image with URLs, video, personalization questions), the inventory/variations, variation images, the shipping profile (with destinations and upgrades), return policy, processing profile, shop section, buyer price/active promotion, and the shop's production partners. Read-only. Feed the saved result to scripts/ingest-snapshot.mjs, which builds the local record and downloads the media. Each part carries {ok,data|error} so a failed part is visible, never silently absent.",
    inputSchema: {
      type: "object",
      properties: {
        account: { type: "string", description: "Which connected Etsy account owns the listings (see list_accounts). Defaults to the default account." },
        listing_ids: { type: "array", items: { type: "number" }, description: "1-10 listing ids of this account (any state: active, inactive/draft, ...). A comma-separated string is also accepted." },
        buyer_country: { type: "string", description: "Country for the buyer price (default US)." },
      },
      required: ["listing_ids"],
    },
  },
  {
    name: "get_buyer_prices",
    description:
      "Actual buyer-facing price of up to 100 listings (any shop, public data): list price, the SALE price after any active promotion/coupon sale on the listing, discount %, and when the promotion ends. Compact output (no descriptions). Use it whenever a listing or a competitor sample is analysed for price, so averages are computed on what buyers really pay, not on the pre-discount list price.",
    inputSchema: {
      type: "object",
      properties: {
        account: {
          type: "string",
          description: "Which connected Etsy account's API key to use for this public call (see list_accounts). Defaults to the default account's key.",
        },
        listing_ids: {
          type: "array",
          items: { type: "number" },
          description: "Listing ids (max 100). A comma-separated string is also accepted.",
        },
        buyer_country: {
          type: "string",
          description: "ISO 3166-1 alpha-2 country the price is for (default US). Required by Etsy for buyer_price.",
        },
      },
      required: ["listing_ids"],
    },
  },
  {
    name: "find_taxonomy",
    description:
      "Look up Etsy seller categories (taxonomy_id) from Etsy's real category tree (public, no OAuth). Give a keyword like \"belt\", \"men hoodie\" or \"kids t-shirt\" and get the matching categories with taxonomy_id, the full path (e.g. Clothing > Men's Clothing > Shirts & Tees), level, and whether it is a leaf. Pass taxonomy_id instead to see one category with its parent path and children. Use the leaf taxonomy_id for create_draft_listing, then get_taxonomy_properties for its sizes/colors. The tree is fetched once and cached for the session.",
    inputSchema: {
      type: "object",
      properties: {
        account: {
          type: "string",
          description: "Which connected Etsy account's API key to use for this public call (see list_accounts). Defaults to the default account's key.",
        },
        query: {
          type: "string",
          description: "Keyword(s) to match against category names and full paths, case-insensitive. All words must match (e.g. \"men shirts\" matches \"Clothing > Men's Clothing > Shirts & Tees\"). Omit when using taxonomy_id.",
        },
        taxonomy_id: {
          type: "number",
          description: "Show this exact category: its path and direct children.",
        },
        leaf_only: {
          type: "boolean",
          description: "Only return categories with no children (the ones a listing can actually be filed under). Default true for query searches.",
        },
        limit: {
          type: "number",
          description: "Max results for a query search (default 25, max 100).",
        },
        refresh: {
          type: "boolean",
          description: "Re-fetch the tree from Etsy instead of using the session cache.",
        },
      },
    },
  },
  {
    name: "get_shop_reviews",
    description: "Get reviews for a specific Etsy shop.",
    inputSchema: {
      type: "object",
      properties: {
        account: {
          type: "string",
          description: "Which connected Etsy account's API key to use for this public call (see list_accounts). Defaults to the default account's key.",
        },
        shop_id: {
          type: "number",
          description: "The numeric ID of the shop",
        },
        limit: {
          type: "number",
          description: "Number of results to return (1-100, default: 25)",
          minimum: 1,
          maximum: 100,
        },
        offset: {
          type: "number",
          description: "Pagination offset (default: 0)",
          minimum: 0,
        },
        min_created: {
          type: "number",
          description: "Unix timestamp for minimum review creation date",
        },
        max_created: {
          type: "number",
          description: "Unix timestamp for maximum review creation date",
        },
      },
      required: ["shop_id"],
    },
  },
  {
    name: "list_accounts",
    description:
      "List all connected Etsy accounts (name, shop_id, shop_name, status: active/deactivated) and which one is currently the default for tools that don't specify an `account`.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "set_default_account",
    description:
      "Change which connected account is used by default when a tool call omits `account`. Fails if the target account is deactivated.",
    inputSchema: {
      type: "object",
      properties: {
        account: {
          type: "string",
          description: "Account name to make default (see list_accounts).",
        },
      },
      required: ["account"],
    },
  },
  {
    name: "set_account_status",
    description:
      "Mark a connected account as active or deactivated. A deactivated account is fully blocked from use — every tool call against it (including public/read-only calls, and being the default account) errors until it's set back to active. Deactivating the current default account clears default_account (a new one must be set explicitly).",
    inputSchema: {
      type: "object",
      properties: {
        account: {
          type: "string",
          description: "Account name (see list_accounts).",
        },
        status: {
          type: "string",
          enum: ["active", "deactivated"],
          description: "New status for the account.",
        },
      },
      required: ["account", "status"],
    },
  },
];

// --- Shop-management endpoints (OAuth-authenticated) ---
// Defined as data instead of one function per endpoint: each spec maps
// directly to one Etsy operationId. Path params (":name") are required
// (except shop_id, which falls back to ETSY_SHOP_ID). Any other argument
// becomes a query param (GET/DELETE) or JSON body field (POST/PUT/PATCH).
interface EndpointSpec {
  name: string;
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  path: string;
  description: string;
}

const WRITE_ENDPOINTS: EndpointSpec[] = [
  // ShopListing (16) — operationIds: getListingsByShop, createDraftListing, getListing,
  // deleteListing, findAllListingsActive, findAllActiveListingsByShop, getListingsByListingIds,
  // getFeaturedListingsByShop, updateListingProperty, deleteListingProperty, getListingProperty,
  // getListingProperties, updateListing, getListingsByShopReceipt, getListingsByShopReturnPolicy,
  // getListingsByShopSectionId
  { name: "get_listings_by_shop", method: "GET", path: "/application/shops/:shop_id/listings", description: "List a shop's listings, including non-active states (draft/inactive/expired) when authenticated as the owner." },
  { name: "create_draft_listing", method: "POST", path: "/application/shops/:shop_id/listings?legacy=true", description: "Create a new draft listing. Body needs fields like title, description, price, quantity, who_made, when_made, taxonomy_id. Passing readiness_state_id (required for physical listings) without the `legacy=true` query param Etsy expects for processing-profile-related fields fails with an opaque 400 with no detail — confirmed live; this path hardcodes that param so it's never missed." },
  { name: "get_listing", method: "GET", path: "/application/listings/:listing_id", description: "Retrieve a single listing by ID." },
  { name: "delete_listing", method: "DELETE", path: "/application/listings/:listing_id", description: "Delete a listing (only allowed for draft/expired/inactive listings you own)." },
  { name: "find_all_listings_active", method: "GET", path: "/application/listings/active", description: "Browse all active listings on Etsy, paginated by creation date." },
  { name: "find_all_active_listings_by_shop", method: "GET", path: "/application/shops/:shop_id/listings/active", description: "Browse active listings for one shop." },
  { name: "get_listings_by_ids", method: "GET", path: "/application/listings/batch", description: "Fetch up to 100 listings at once by listing_ids (comma-separated)." },
  { name: "get_featured_listings_by_shop", method: "GET", path: "/application/shops/:shop_id/listings/featured", description: "Get a shop's featured listings." },
  { name: "update_listing_property", method: "PUT", path: "/application/shops/:shop_id/listings/:listing_id/properties/:property_id", description: "Set a product property (e.g. color, material) on a listing." },
  { name: "delete_listing_property", method: "DELETE", path: "/application/shops/:shop_id/listings/:listing_id/properties/:property_id", description: "Remove a product property from a listing." },
  { name: "get_listing_property", method: "GET", path: "/application/listings/:listing_id/properties/:property_id", description: "Read a single listing property." },
  { name: "get_listing_properties", method: "GET", path: "/application/shops/:shop_id/listings/:listing_id/properties", description: "List all properties set on a listing." },
  { name: "update_listing", method: "PATCH", path: "/application/shops/:shop_id/listings/:listing_id", description: "Edit an existing listing's fields (title, description, price, state, etc.)." },
  { name: "get_listings_by_receipt", method: "GET", path: "/application/shops/:shop_id/receipts/:receipt_id/listings", description: "Get the listings that were part of a specific order (receipt)." },
  { name: "get_listings_by_return_policy", method: "GET", path: "/application/shops/:shop_id/policies/return/:return_policy_id/listings", description: "Get all listings using a given return policy." },
  { name: "get_listings_by_section", method: "GET", path: "/application/shops/:shop_id/shop-sections/listings", description: "Get listings in a shop section. Pass shop_section_id as an extra argument." },

  // ShopListing Personalization (3) — operationIds: getListingPersonalization,
  // updateListingPersonalization, deleteListingPersonalization. Replaces the
  // is_personalizable/personalization_is_required/personalization_char_count_max/
  // personalization_instructions fields on createDraftListing/updateListing, which Etsy
  // deprecated and is removing April 9 2026 — use these instead for any new personalizable
  // listing (custom name/text products, etc.).
  { name: "get_listing_personalization", method: "GET", path: "/application/listings/:listing_id/personalization", description: "Get a listing's personalization questions. No OAuth scope required (public), routed through the authenticated client for convenience." },
  { name: "update_listing_personalization", method: "POST", path: "/application/shops/:shop_id/listings/:listing_id/personalization?supports_multiple_personalization_questions=true", description: "Create or fully replace a listing's personalization settings (the buyer-facing customization box). Body needs `personalization_questions`: array of {question_text, instructions, question_type ('text_input'|'dropdown'|'unlabeled_upload'|'labeled_upload'), required, max_allowed_characters, max_allowed_files, options: [{label}]}. Include each existing question's `question_id` (from get_listing_personalization) when updating, since this call fully replaces all personalization on the listing. `labeled_upload` REQUIRES an `options` array (one {label} per upload slot, with `max_allowed_files` matching the label count) — for a single generic photo/file field use `unlabeled_upload` instead, which needs no `options`. If you're submitting 2+ brand-new questions at once (none have a question_id yet) and Etsy rejects it with an opaque 400, this tool automatically retries by submitting the questions one at a time — no need to do that manually." },
  { name: "delete_listing_personalization", method: "DELETE", path: "/application/shops/:shop_id/listings/:listing_id/personalization", description: "Remove personalization from a listing (turns off the buyer-facing customization box)." },

  // ShopListing Inventory (4) — variations, SKU, per-variation price/quantity/processing profile.
  // operationIds: getListingInventory, updateListingInventory, getListingsInventoryByListingIds, getListingProduct
  { name: "get_listing_inventory", method: "GET", path: "/application/listings/:listing_id/inventory", description: "Get a listing's inventory record: products, variation offerings, per-variation price/quantity/SKU. Listings never edited with Etsy's inventory tools have no inventory record." },
  { name: "update_listing_inventory", method: "PUT", path: "/application/listings/:listing_id/inventory", description: "Set a listing's variations/SKU/price/quantity. Body needs `products` (array of {sku, offerings: [{quantity, is_enabled, price}], property_values: [{property_id, value_ids, values}]}), plus optional price_on_property/quantity_on_property/sku_on_property (arrays of property IDs)." },
  { name: "get_listings_inventory_by_ids", method: "GET", path: "/application/listings/batch/inventory", description: "Get inventory records for up to 100 listings at once. Pass listing_ids (comma-separated) as an extra argument." },
  { name: "get_listing_product", method: "GET", path: "/application/listings/:listing_id/inventory/products/:product_id", description: "Get a single product (one variation combination) from a listing's inventory." },
  { name: "get_listing_variation_images", method: "GET", path: "/application/shops/:shop_id/listings/:listing_id/variation-images", description: "Get which images are assigned to which variation values on a listing." },
  { name: "get_taxonomy_properties", method: "GET", path: "/application/seller-taxonomy/nodes/:taxonomy_id/properties", description: "List the standard product properties (e.g. Size, Color) available for a seller taxonomy ID, with each property's property_id and its possible_values (each an {value_id, name} pair) or 'Custom Property' slots with no fixed values. Use this before building update_listing_inventory's property_values so you reference real property_id/value_id pairs instead of guessing. No OAuth scope required (public)." },
  { name: "update_variation_images", method: "POST", path: "/application/shops/:shop_id/listings/:listing_id/variation-images", description: "Assign images to variation values. Body needs variation_images: array of {property_id, value_id, image_id}. Overwrites all existing variation images on the listing." },

  // ShopListing Image/Video — read & delete only here (JSON/no-body); uploads need multipart,
  // see the dedicated upload_listing_image / upload_listing_video tools below.
  { name: "get_listing_images", method: "GET", path: "/application/listings/:listing_id/images", description: "List all images on a listing." },
  { name: "delete_listing_image", method: "DELETE", path: "/application/shops/:shop_id/listings/:listing_id/images/:listing_image_id", description: "Delete an image from a listing (a copy stays on Etsy's servers and can be re-assigned by listing_image_id)." },
  { name: "get_listing_videos", method: "GET", path: "/application/listings/:listing_id/videos", description: "List all videos on a listing." },
  { name: "delete_listing_video", method: "DELETE", path: "/application/shops/:shop_id/listings/:listing_id/videos/:video_id", description: "Delete a video from a listing (a copy stays on Etsy's servers and can be re-assigned by video_id)." },

  // ShopListing File — the actual digital deliverable buyers download. Read/delete only here
  // (JSON/no-body); upload needs multipart, see the dedicated upload_listing_file tool below.
  // Only returns/affects data on listings with listing_type "download"/"both" — physical listings
  // have no files.
  { name: "get_all_listing_files", method: "GET", path: "/application/shops/:shop_id/listings/:listing_id/files", description: "List all digital files attached to a listing. Empty result for physical listings." },
  { name: "get_listing_file", method: "GET", path: "/application/shops/:shop_id/listings/:listing_id/files/:listing_file_id", description: "Get metadata for one digital file attached to a listing." },
  { name: "delete_listing_file", method: "DELETE", path: "/application/shops/:shop_id/listings/:listing_id/files/:listing_file_id", description: "Delete a file from a listing. WARNING: deleting a digital listing's LAST remaining file converts it back into a physical listing — confirm this is intended, and don't delete the only file on a listing you mean to keep digital." },

  // Shop Return Policies (6) — operationIds: getShopReturnPolicies, getShopReturnPolicy,
  // createShopReturnPolicy, updateShopReturnPolicy, deleteShopReturnPolicy, consolidateShopReturnPolicies.
  // create_draft_listing's optional return_policy_id references these.
  { name: "get_shop_return_policies", method: "GET", path: "/application/shops/:shop_id/policies/return", description: "List a shop's return policies." },
  { name: "get_shop_return_policy", method: "GET", path: "/application/shops/:shop_id/policies/return/:return_policy_id", description: "Get one return policy." },
  { name: "create_shop_return_policy", method: "POST", path: "/application/shops/:shop_id/policies/return", description: "Create a return policy. Body needs accepts_returns, accepts_exchanges (both required booleans), and return_deadline (required if either is true — one of 7/14/21/30/45/60/90 days)." },
  { name: "update_shop_return_policy", method: "PUT", path: "/application/shops/:shop_id/policies/return/:return_policy_id", description: "Update a return policy's accepts_returns/accepts_exchanges/return_deadline." },
  { name: "delete_shop_return_policy", method: "DELETE", path: "/application/shops/:shop_id/policies/return/:return_policy_id", description: "Delete a return policy (only allowed if no listings use it — move them to another policy first)." },
  { name: "consolidate_shop_return_policies", method: "POST", path: "/application/shops/:shop_id/policies/return/consolidate", description: "Move all listings from one return policy to another and delete the source policy. Body needs source_return_policy_id, destination_return_policy_id." },

  // Shop Management (10) — operationIds: getShop, updateShop, getShopByOwnerUserId, findShops,
  // getShopProductionPartners, getShopSections, createShopSection, getShopSection,
  // updateShopSection, deleteShopSection
  { name: "get_shop", method: "GET", path: "/application/shops/:shop_id", description: "Retrieve a shop by its numeric shop ID." },
  { name: "update_shop", method: "PUT", path: "/application/shops/:shop_id", description: "Update shop settings (title, announcement, sale_message, policies, etc.)." },
  { name: "get_shop_by_owner_user_id", method: "GET", path: "/application/users/:user_id/shops", description: "Look up the shop owned by a given user ID." },
  { name: "find_shops", method: "GET", path: "/application/shops", description: "Search shops by name. Pass shop_name as an extra argument." },
  { name: "get_shop_production_partners", method: "GET", path: "/application/shops/:shop_id/production-partners", description: "List a shop's production partners." },
  { name: "get_shop_sections", method: "GET", path: "/application/shops/:shop_id/sections", description: "List a shop's sections (categories)." },
  { name: "create_shop_section", method: "POST", path: "/application/shops/:shop_id/sections", description: "Create a new shop section. Body needs title." },
  { name: "get_shop_section", method: "GET", path: "/application/shops/:shop_id/sections/:shop_section_id", description: "Get one shop section." },
  { name: "update_shop_section", method: "PUT", path: "/application/shops/:shop_id/sections/:shop_section_id", description: "Rename/update a shop section. Body needs title." },
  { name: "delete_shop_section", method: "DELETE", path: "/application/shops/:shop_id/sections/:shop_section_id", description: "Delete a shop section." },

  // Shipping Management (21) — Shop ShippingProfile (14), Shop HolidayPreferences (2),
  // Shop ProcessingProfiles (5)
  { name: "get_shipping_carriers", method: "GET", path: "/application/shipping-carriers", description: "List available shipping carriers and mail classes. Optional origin_country_iso filter." },
  { name: "get_shop_shipping_profiles", method: "GET", path: "/application/shops/:shop_id/shipping-profiles", description: "List a shop's shipping profiles." },
  { name: "create_shop_shipping_profile", method: "POST", path: "/application/shops/:shop_id/shipping-profiles", description: "Create a shipping profile. Body needs title, origin_country_iso, primary_cost, secondary_cost, min/max processing days." },
  { name: "get_shop_shipping_profile", method: "GET", path: "/application/shops/:shop_id/shipping-profiles/:shipping_profile_id", description: "Get one shipping profile." },
  { name: "update_shop_shipping_profile", method: "PUT", path: "/application/shops/:shop_id/shipping-profiles/:shipping_profile_id", description: "Update a shipping profile's settings." },
  { name: "delete_shop_shipping_profile", method: "DELETE", path: "/application/shops/:shop_id/shipping-profiles/:shipping_profile_id", description: "Delete a shipping profile." },
  { name: "get_shipping_profile_destinations", method: "GET", path: "/application/shops/:shop_id/shipping-profiles/:shipping_profile_id/destinations", description: "List shipping destinations/costs for a profile." },
  { name: "create_shipping_profile_destination", method: "POST", path: "/application/shops/:shop_id/shipping-profiles/:shipping_profile_id/destinations", description: "Add a shipping destination (country/region, cost, carrier) to a profile." },
  { name: "update_shipping_profile_destination", method: "PUT", path: "/application/shops/:shop_id/shipping-profiles/:shipping_profile_id/destinations/:shipping_profile_destination_id", description: "Update a shipping destination's cost/carrier." },
  { name: "delete_shipping_profile_destination", method: "DELETE", path: "/application/shops/:shop_id/shipping-profiles/:shipping_profile_id/destinations/:shipping_profile_destination_id", description: "Remove a shipping destination from a profile." },
  { name: "get_shipping_profile_upgrades", method: "GET", path: "/application/shops/:shop_id/shipping-profiles/:shipping_profile_id/upgrades", description: "List shipping upgrades (e.g. express) on a profile." },
  { name: "create_shipping_profile_upgrade", method: "POST", path: "/application/shops/:shop_id/shipping-profiles/:shipping_profile_id/upgrades", description: "Add a paid shipping upgrade option to a profile." },
  { name: "update_shipping_profile_upgrade", method: "PUT", path: "/application/shops/:shop_id/shipping-profiles/:shipping_profile_id/upgrades/:upgrade_id", description: "Update a shipping upgrade's price/settings." },
  { name: "delete_shipping_profile_upgrade", method: "DELETE", path: "/application/shops/:shop_id/shipping-profiles/:shipping_profile_id/upgrades/:upgrade_id", description: "Remove a shipping upgrade option." },
  { name: "get_holiday_preferences", method: "GET", path: "/application/shops/:shop_id/holiday-preferences", description: "List holidays and whether the shop processes orders on each." },
  { name: "update_holiday_preferences", method: "PUT", path: "/application/shops/:shop_id/holiday-preferences/:holiday_id", description: "Set whether the shop processes orders on a specific holiday. Body needs is_working." },
  { name: "get_processing_profiles", method: "GET", path: "/application/shops/:shop_id/readiness-state-definitions", description: "List a shop's order processing/readiness profiles." },
  { name: "create_processing_profile", method: "POST", path: "/application/shops/:shop_id/readiness-state-definitions", description: "Create a processing profile. Body needs readiness_state, min_processing_time, max_processing_time." },
  { name: "get_processing_profile", method: "GET", path: "/application/shops/:shop_id/readiness-state-definitions/:readiness_state_definition_id", description: "Get one processing profile." },
  { name: "update_processing_profile", method: "PUT", path: "/application/shops/:shop_id/readiness-state-definitions/:readiness_state_definition_id", description: "Update a processing profile's min/max processing days." },
  { name: "delete_processing_profile", method: "DELETE", path: "/application/shops/:shop_id/readiness-state-definitions/:readiness_state_definition_id", description: "Delete a processing profile." },

  // Receipt Management (8) — Orders. operationIds: getShopReceipts, getShopReceipt, updateShopReceipt,
  // createReceiptShipment, getShopReceiptTransactionsByListing, getShopReceiptTransactionsByReceipt,
  // getShopReceiptTransaction, getShopReceiptTransactionsByShop. Scope: transactions_r/transactions_w (already granted).
  { name: "get_shop_receipts", method: "GET", path: "/application/shops/:shop_id/receipts", description: "List a shop's orders (receipts), optionally filtered by paid/shipped/delivered/canceled status or date range." },
  { name: "get_shop_receipt", method: "GET", path: "/application/shops/:shop_id/receipts/:receipt_id", description: "Get one order (receipt) by ID." },
  { name: "update_shop_receipt", method: "PUT", path: "/application/shops/:shop_id/receipts/:receipt_id", description: "Mark an order as shipped/paid. Body fields: was_shipped, was_paid." },
  { name: "create_receipt_shipment", method: "POST", path: "/application/shops/:shop_id/receipts/:receipt_id/tracking", description: "Submit tracking info for an order, which also marks it shipped and emails the buyer. Body fields: tracking_code, carrier_name, note_to_buyer." },
  { name: "get_receipt_transactions_by_listing", method: "GET", path: "/application/shops/:shop_id/listings/:listing_id/transactions", description: "List order transactions (line items) for one listing." },
  { name: "get_receipt_transactions_by_receipt", method: "GET", path: "/application/shops/:shop_id/receipts/:receipt_id/transactions", description: "List line-item transactions within one order." },
  { name: "get_receipt_transaction", method: "GET", path: "/application/shops/:shop_id/transactions/:transaction_id", description: "Get a single order transaction (line item) by ID." },
  { name: "get_receipt_transactions_by_shop", method: "GET", path: "/application/shops/:shop_id/transactions", description: "List all order transactions (line items) across the shop." },

  // Payment Management (5) — operationIds: getShopPaymentAccountLedgerEntry, getShopPaymentAccountLedgerEntries,
  // getPaymentAccountLedgerEntryPayments, getShopPaymentByReceiptId, getPayments. Scope: transactions_r (already granted).
  { name: "get_payment_ledger_entry", method: "GET", path: "/application/shops/:shop_id/payment-account/ledger-entries/:ledger_entry_id", description: "Get a single payment-account ledger entry (a credit/debit line in the shop's Etsy Payments account)." },
  { name: "get_payment_ledger_entries", method: "GET", path: "/application/shops/:shop_id/payment-account/ledger-entries", description: "List payment-account ledger entries for reconciliation." },
  { name: "get_payment_ledger_entry_payments", method: "GET", path: "/application/shops/:shop_id/payment-account/ledger-entries/payments", description: "Get the payment tied to a ledger entry." },
  { name: "get_payment_by_receipt", method: "GET", path: "/application/shops/:shop_id/receipts/:receipt_id/payments", description: "Get the payment record for a specific order (receipt)." },
  { name: "get_payments", method: "GET", path: "/application/shops/:shop_id/payments", description: "List payments for the shop. Pass payment_ids (comma-separated) to filter to specific ones — required by Etsy." },

  // Review Management — operationId getReviewsByListing (getReviewsByShop is already covered
  // by the public get_shop_reviews tool — same endpoint, no OAuth needed for either).
  { name: "get_reviews_by_listing", method: "GET", path: "/application/listings/:listing_id/reviews", description: "Get reviews left for one specific listing. No OAuth scope required (public), routed through the authenticated client for convenience." },

  // User Management (5) — operationIds: getMe, getUser, getUserAddress, getUserAddresses, deleteUserAddress.
  // getMe needs shops_r (already granted). getUser needs email_r; the UserAddress endpoints need
  // address_r/address_w — NONE of these three scopes are granted yet. Re-run oauth-setup.js for
  // the account to add them (see updated SCOPES list there) before calling those three tools.
  { name: "get_me", method: "GET", path: "/application/users/me", description: "Get the numeric user_id/shop_id of the account behind the current token." },
  { name: "get_user", method: "GET", path: "/application/users/:user_id", description: "Get a user's basic profile (name, avatar). Requires email_r scope — not yet granted; re-authorize to enable." },
  { name: "get_user_address", method: "GET", path: "/application/user/addresses/:user_address_id", description: "Get one of your saved addresses. Requires address_r scope — not yet granted; re-authorize to enable." },
  { name: "get_user_addresses", method: "GET", path: "/application/user/addresses", description: "List your saved addresses. Requires address_r scope — not yet granted; re-authorize to enable." },
  { name: "delete_user_address", method: "DELETE", path: "/application/user/addresses/:user_address_id", description: "Delete one of your saved addresses. Requires address_w scope — not yet granted; re-authorize to enable." },
];

function pathParamNames(template: string): string[] {
  return Array.from(template.matchAll(/:([a-zA-Z_]+)/g)).map((m) => m[1]);
}

// MCP annotations: clients use these to decide what needs an approval prompt.
const READ_ONLY: ToolAnnotations = { readOnlyHint: true };

function writeAnnotations(name: string): ToolAnnotations {
  // Purely additive writes; everything else deletes, overwrites or emails.
  const additive = /^create_/.test(name) && name !== "create_receipt_shipment";
  return { readOnlyHint: false, destructiveHint: !additive };
}

function buildToolFromSpec(spec: EndpointSpec): Tool {
  const params = pathParamNames(spec.path);
  const properties: Record<string, any> = {
    account: {
      type: "string",
      description:
        "Which connected Etsy account to act on (see list_accounts). Defaults to the default account if omitted.",
    },
  };
  for (const p of params) {
    properties[p] = {
      type: "number",
      description:
        p === "shop_id"
          ? "Shop ID (defaults to the selected account's own shop if omitted)"
          : `Path parameter: ${p}`,
    };
  }
  const required = params.filter((p) => p !== "shop_id");
  if (spec.name === "update_listing_property") {
    properties.value_ids = { type: "array", items: { type: "number" }, description: "Property value ids (from get_taxonomy_properties possible_values)." };
    properties.values = { type: "array", items: { type: "string" }, description: "Value names, same order as value_ids. No commas or parentheses." };
    properties.scale_id = { type: "number", description: "Measurement scale id, only for scaled properties such as sizes." };
    required.push("value_ids", "values");
  }
  return {
    name: spec.name,
    annotations: spec.method === "GET" ? READ_ONLY : writeAnnotations(spec.name),
    description: `${spec.description} Requires OAuth (this endpoint accesses/modifies private shop data). Extra arguments become ${
      spec.method === "GET" || spec.method === "DELETE" ? "query params" : "JSON body fields"
    } — use the etsy-docs MCP's get_endpoint tool (operationId) for exact field names.`,
    inputSchema: {
      type: "object",
      properties,
      required,
      additionalProperties: true,
    },
  };
}

const WRITE_TOOLS: Tool[] = WRITE_ENDPOINTS.map(buildToolFromSpec);
const WRITE_ENDPOINT_MAP = new Map(WRITE_ENDPOINTS.map((e) => [e.name, e]));

function buildPath(template: string, args: any, account: Account): string {
  return template.replace(/:([a-zA-Z_]+)/g, (_, key) => {
    let value = args[key];
    if (value === undefined && key === "shop_id") value = account.shop_id;
    if (value === undefined) {
      throw new Error(`Missing required parameter: ${key}`);
    }
    return encodeURIComponent(String(value));
  });
}

// MCP tool arguments arrive as whatever JSON type the caller sent, but this
// generic dispatcher's schema declares extra fields as untyped
// (additionalProperties: true) — so a caller passing an array/object field
// (tags, materials, image_ids, products, ...) sometimes has it arrive here
// as the literal string "[\"a\",\"b\"]" instead of a real array. Sent as-is,
// Etsy either rejects it outright (e.g. tags: "contains invalid characters"
// from the literal brackets/quotes) or silently misinterprets it. Coerce any
// string that looks like JSON array/object syntax back into the real type
// before building the request body.
function coerceJsonLikeStrings(obj: any): any {
  const out: any = Array.isArray(obj) ? [] : {};
  for (const [key, value] of Object.entries(obj)) {
    if (typeof value === "string") {
      const trimmed = value.trim();
      if (
        (trimmed.startsWith("[") && trimmed.endsWith("]")) ||
        (trimmed.startsWith("{") && trimmed.endsWith("}"))
      ) {
        try {
          out[key] = JSON.parse(trimmed);
          continue;
        } catch {
          // Not actually JSON (e.g. a title that legitimately starts with
          // "[SALE]") — fall through and keep the original string.
        }
      }
      out[key] = value;
    } else if (value && typeof value === "object") {
      out[key] = coerceJsonLikeStrings(value);
    } else {
      out[key] = value;
    }
  }
  return out;
}

// Etsy's updateListingPersonalization has been observed to reject a fresh POST of
// 2+ brand-new questions with an unexplained 400, while the same questions succeed
// one at a time. Because every POST REPLACES all personalization, the one-by-one
// retry runs only when it cannot destroy anything: HTTP 400, no question carries a
// question_id, and the listing has no personalization today.
async function updatePersonalizationWithFallback(
  client: AxiosInstance,
  method: string,
  url: string,
  listingId: string | number,
  questions: any[]
) {
  const send = (qs: any[]) => client.request({ method, url, data: { personalization_questions: qs } });
  try {
    return (await send(questions)).data;
  } catch (error: any) {
    if (error.response?.status !== 400 || questions.some((q) => q?.question_id)) throw error;

    let existing: any[];
    try {
      const current = await client.get(`/application/listings/${encodeURIComponent(String(listingId))}/personalization`);
      existing = current.data?.personalization_questions || [];
    } catch (readError: any) {
      if (readError.response?.status !== 404) throw error; // unknown state: do not touch it
      existing = [];
    }
    if (existing.length) throw error;

    let accumulated: any[] = [];
    let last: any = null;
    for (const [index, question] of questions.entries()) {
      try {
        last = (await send([...accumulated, question])).data;
      } catch (stepError: any) {
        if (!index) throw stepError;
        throw new Error(
          `Personalization only partly saved: ${index} of ${questions.length} questions are now on the listing, question ${index + 1} failed. ${describeError(stepError)}`
        );
      }
      accumulated = last.personalization_questions;
    }
    return last;
  }
}

// updateListingProperty takes application/x-www-form-urlencoded, not JSON.
// Arrays go comma-separated, the form Etsy's own listing examples use.
function propertyForm(body: any): URLSearchParams {
  const list = (v: any): string[] =>
    (Array.isArray(v) ? v : v === undefined || v === null || v === "" ? [] : String(v).split(",")).map((x) => String(x).trim());
  const valueIds = list(body.value_ids);
  const values = list(body.values);
  if (!valueIds.length || valueIds.length !== values.length) {
    throw new Error("update_listing_property needs value_ids and values as arrays of the same, non-zero length.");
  }
  if (values.some((v) => v.includes(","))) {
    throw new Error("update_listing_property: a value cannot contain a comma (it would be split into two values).");
  }
  const form = new URLSearchParams({ value_ids: valueIds.join(","), values: values.join(",") });
  if (body.scale_id !== undefined && body.scale_id !== null && body.scale_id !== "") form.set("scale_id", String(body.scale_id));
  return form;
}

async function callWriteEndpoint(spec: EndpointSpec, args: any) {
  const isWrite = spec.method !== "GET";
  const accountName = isWrite ? resolveWriteAccountName(args.account) : resolveAccountName(args.account);
  const account = getAccount(accountName);
  const client = getOauthClient(accountName);

  const params = pathParamNames(spec.path);
  const url = buildPath(spec.path, args, account);
  const rest: any = coerceJsonLikeStrings({ ...args });
  delete rest.account;
  for (const p of params) delete rest[p];

  const isBodyMethod = spec.method === "POST" || spec.method === "PUT" || spec.method === "PATCH";

  let data: any;
  if (
    spec.name === "update_listing_personalization" &&
    Array.isArray(rest.personalization_questions) &&
    rest.personalization_questions.length > 1
  ) {
    data = await updatePersonalizationWithFallback(client, spec.method, url, args.listing_id, rest.personalization_questions);
  } else {
    const response = await client.request({
      method: spec.method,
      url,
      params: isBodyMethod ? undefined : rest,
      data: spec.name === "update_listing_property" ? propertyForm(rest) : isBodyMethod ? rest : undefined,
    });
    data = response.data;
  }
  return isWrite ? writeResult(accountName, args.shop_id ?? account.shop_id, data) : data;
}

async function listAccounts() {
  reloadAccounts();
  return {
    default_account: accountsData.default_account || null,
    accounts: Object.entries(accountsData.accounts).map(([name, acc]) => ({
      name,
      shop_id: acc.shop_id,
      shop_name: acc.shop_name,
      status: acc.status || "active",
      is_default: name === accountsData.default_account,
    })),
  };
}

function setDefaultAccount(args: any) {
  getAccount(args.account); // throws if unknown or deactivated; also reloads accountsData fresh
  accountsData.default_account = args.account;
  saveAccounts(accountsData);
  return { default_account: accountsData.default_account };
}

function setAccountStatus(args: any) {
  reloadAccounts();
  const account = accountsData.accounts[args.account];
  if (!account) {
    const known = Object.keys(accountsData.accounts).join(", ") || "(none connected yet)";
    throw new Error(`Unknown account "${args.account}". Known accounts: ${known}`);
  }
  if (args.status !== "active" && args.status !== "deactivated") {
    throw new Error('status must be "active" or "deactivated"');
  }
  account.status = args.status;
  // Never leave default_account pointed at a now-deactivated account —
  // clear it so resolveAccountName forces an explicit choice next time,
  // rather than every default-account call silently starting to fail.
  if (args.status === "deactivated" && accountsData.default_account === args.account) {
    accountsData.default_account = "";
  }
  saveAccounts(accountsData);
  return {
    account: args.account,
    status: account.status,
    default_account: accountsData.default_account || null,
  };
}

// Tool handlers
async function searchListings(args: any) {
  const params: any = {
    keywords: args.keywords,
    limit: args.limit || 25,
    offset: args.offset || 0,
  };

  if (args.min_price) params.min_price = args.min_price;
  if (args.max_price) params.max_price = args.max_price;
  if (args.sort_on) params.sort_on = args.sort_on;
  if (args.sort_order) params.sort_order = args.sort_order;
  if (args.currency) params.currency = args.currency;
  if (args.taxonomy_id) params.taxonomy_id = args.taxonomy_id;
  if (args.buyer_country) params.buyer_country = args.buyer_country;
  const withDescription = args.include_description !== false;

  const response = await getPublicClient(args.account).get("/application/listings/active", {
    params,
  });

  return {
    count: response.data.count,
    results: response.data.results.map((listing: any) => ({
      listing_id: listing.listing_id,
      title: listing.title,
      ...(withDescription
        ? { description: listing.description }
        : { desc_len: (listing.description || "").length, desc_first_300: (listing.description || "").slice(0, 300) }),
      price: listing.price?.amount
        ? `${listing.price.amount / listing.price.divisor} ${listing.price.currency_code}`
        : "N/A",
      // Only present when the currency param was sent (Etsy returns converted_price then).
      price_converted: listing.converted_price?.amount
        ? listing.converted_price.amount / listing.converted_price.divisor
        : undefined,
      price_converted_currency: listing.converted_price?.currency_code,
      url: listing.url,
      shop_id: listing.shop_id,
      quantity: listing.quantity,
      state: listing.state,
      // created_timestamp very likely resets on renewal/sale; original_creation_timestamp is the first-listed date (unverified, see CLAUDE.md).
      created: listing.created_timestamp,
      original_created: listing.original_creation_timestamp,
      updated: listing.updated_timestamp,
      num_favorers: listing.num_favorers,
      taxonomy_id: listing.taxonomy_id,
      has_variations: listing.has_variations,
      is_personalizable: listing.is_personalizable,
      materials: listing.materials,
      style: listing.style,
      tags: listing.tags,
    })),
  };
}

async function getListingDetails(args: any) {
  const includes = args.includes?.join(",") || "";
  const params = includes ? { includes } : {};

  const response = await getPublicClient(args.account).get(
    `/application/listings/${args.listing_id}`,
    { params }
  );

  const listing = response.data;
  return {
    listing_id: listing.listing_id,
    title: listing.title,
    description: listing.description,
    price: listing.price?.amount
      ? `${listing.price.amount / listing.price.divisor} ${listing.price.currency_code}`
      : "N/A",
    url: listing.url,
    shop_id: listing.shop_id,
    quantity: listing.quantity,
    state: listing.state,
    created: listing.created_timestamp,
    updated: listing.updated_timestamp,
    tags: listing.tags,
    materials: listing.materials,
    shipping_profile_id: listing.shipping_profile_id,
    taxonomy_id: listing.taxonomy_id,
    who_made: listing.who_made,
    when_made: listing.when_made,
    listing_type: listing.listing_type,
    processing_min: listing.processing_min,
    processing_max: listing.processing_max,
    styles: listing.style,
    is_supply: listing.is_supply,
    is_customizable: listing.is_customizable,
    is_personalizable: listing.is_personalizable,
    is_taxable: listing.is_taxable,
    return_policy_id: listing.return_policy_id,
    shop_section_id: listing.shop_section_id,
    item_weight: listing.item_weight,
    item_length: listing.item_length,
    item_width: listing.item_width,
    item_height: listing.item_height,
    item_dimensions_unit: listing.item_dimensions_unit,
    item_weight_unit: listing.item_weight_unit,
    shop: listing.Shop,
    images: listing.Images?.map((img: any) => ({
      url_570xN: img.url_570xN,
      url_fullxfull: img.url_fullxfull,
      listing_image_id: img.listing_image_id,
    })),
    videos: listing.Videos,
    inventory: listing.Inventory,
  };
}

async function getShopByName(args: any) {
  // Etsy has no "get shop by exact name" endpoint — /application/shops/{id}
  // (getShop) takes a numeric shop_id, so passing a name string there 400s
  // with "Expected int value for 'shop_id'". The real lookup-by-name path is
  // findShops (fuzzy search via ?shop_name=), so we search and pick the
  // case-insensitive exact match to preserve this tool's "by name" contract.
  const response = await getPublicClient(args.account).get("/application/shops", {
    params: { shop_name: args.shop_name, limit: 25 },
  });

  const shop = (response.data.results || []).find(
    (s: any) => s.shop_name?.toLowerCase() === String(args.shop_name).toLowerCase()
  );

  if (!shop) {
    return {
      found: false,
      shop_name_queried: args.shop_name,
      message: `No shop with the exact name "${args.shop_name}" was found.`,
      similar_matches: (response.data.results || []).map((s: any) => s.shop_name),
    };
  }

  return {
    found: true,
    shop_id: shop.shop_id,
    shop_name: shop.shop_name,
    title: shop.title,
    announcement: shop.announcement,
    currency_code: shop.currency_code,
    is_vacation: shop.is_vacation,
    vacation_message: shop.vacation_message,
    sale_message: shop.sale_message,
    digital_sale_message: shop.digital_sale_message,
    create_date: shop.create_date,
    created_timestamp: shop.created_timestamp,
    listing_active_count: shop.listing_active_count,
    url: shop.url,
  };
}

async function getShopListings(args: any) {
  const params: any = {
    limit: args.limit || 25,
    offset: args.offset || 0,
    state: "active",
  };

  if (args.sort_on) params.sort_on = args.sort_on;
  if (args.sort_order) params.sort_order = args.sort_order;

  const response = await getPublicClient(args.account).get(
    `/application/shops/${args.shop_id}/listings`,
    { params }
  );

  return {
    count: response.data.count,
    results: response.data.results.map((listing: any) => ({
      listing_id: listing.listing_id,
      title: listing.title,
      description: listing.description,
      price: listing.price?.amount
        ? `${listing.price.amount / listing.price.divisor} ${listing.price.currency_code}`
        : "N/A",
      url: listing.url,
      quantity: listing.quantity,
      state: listing.state,
      tags: listing.tags,
    })),
  };
}

async function searchShops(args: any) {
  const params: any = {
    shop_name: args.shop_name,
    limit: args.limit || 25,
    offset: args.offset || 0,
  };

  const response = await getPublicClient(args.account).get("/application/shops", { params });

  return {
    count: response.data.count,
    results: response.data.results.map((shop: any) => ({
      shop_id: shop.shop_id,
      shop_name: shop.shop_name,
      title: shop.title,
      url: shop.url,
      listing_active_count: shop.listing_active_count,
      currency_code: shop.currency_code,
      is_vacation: shop.is_vacation,
    })),
  };
}

async function getShopProfiles(args: any) {
  const accountName = resolveAccountName(args.account);
  const account = getAccount(accountName);
  const client = getOauthClient(accountName);
  const shopId = account.shop_id;
  const safe = async (fn: () => Promise<any>) => {
    try { return { ok: true, data: (await fn()).data }; }
    catch (e: any) { return { ok: false, status: e.response?.status ?? null, error: e.response?.data?.error || e.message }; }
  };
  const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const shipList: any = await safe(() => client.get(`/application/shops/${shopId}/shipping-profiles`));
  const shipping: any[] = [];
  for (const p of (shipList.ok ? shipList.data.results || [] : [])) {
    const full = await safe(() => client.get(`/application/shops/${shopId}/shipping-profiles/${p.shipping_profile_id}`));
    shipping.push(full.ok ? full.data : { ...p, _error: (full as any).error });
    await pause(120);
  }
  const returnPolicies = await safe(() => client.get(`/application/shops/${shopId}/policies/return`));
  const processing = await safe(() => client.get(`/application/shops/${shopId}/readiness-state-definitions`));
  const sections = await safe(() => client.get(`/application/shops/${shopId}/sections`));
  const partners = await safe(() => client.get(`/application/shops/${shopId}/production-partners`));
  return {
    kind: "etsy-shop-profiles", account: accountName, shop_id: shopId, fetched_at: new Date().toISOString(),
    shipping_profiles: shipList.ok ? { ok: true, data: { results: shipping } } : shipList,
    return_policies: returnPolicies, processing_profiles: processing, sections, production_partners: partners,
  };
}

async function getListingSnapshot(args: any) {
  const accountName = resolveAccountName(args.account);
  const account = getAccount(accountName);
  const client = getOauthClient(accountName);
  const shopId = account.shop_id;
  const ids: number[] = (Array.isArray(args.listing_ids) ? args.listing_ids : String(args.listing_ids || "").split(","))
    .map((x: any) => Number(x)).filter((x: number) => x > 0);
  if (!ids.length) throw new Error("listing_ids is required");
  if (ids.length > 10) throw new Error("max 10 listing_ids per call (call again for more)");

  const safe = async (fn: () => Promise<any>) => {
    try { return { ok: true, data: (await fn()).data }; }
    catch (e: any) { return { ok: false, status: e.response?.status ?? null, error: e.response?.data?.error || e.message }; }
  };
  const cache = new Map<string, Promise<any>>();
  const once = (key: string, fn: () => Promise<any>) => { if (!cache.has(key)) cache.set(key, safe(fn)); return cache.get(key)!; };
  const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

  const buyerPrices = await safe(() => getPublicClient(accountName).get("/application/listings/batch", {
    params: { listing_ids: ids.join(","), includes: "BuyerPrice", buyer_country: args.buyer_country || "US" },
  }));
  const listings: any[] = [];
  for (const id of ids) {
    const listing = await safe(() => client.get(`/application/listings/${id}`, { params: { includes: "Images,Videos,Personalization" } }));
    const L: any = listing.ok ? (listing as any).data : {};
    const inventory = await safe(() => client.get(`/application/listings/${id}/inventory`));
    const variationImages = L.has_variations ? await safe(() => client.get(`/application/shops/${shopId}/listings/${id}/variation-images`)) : null;
    const readinessId = L.readiness_state_id ?? (inventory as any).data?.products?.[0]?.offerings?.[0]?.readiness_state_id ?? null;
    const shippingProfile = L.shipping_profile_id ? await once(`sp${L.shipping_profile_id}`, () => client.get(`/application/shops/${shopId}/shipping-profiles/${L.shipping_profile_id}`)) : null;
    const returnPolicy = L.return_policy_id ? await once(`rp${L.return_policy_id}`, () => client.get(`/application/shops/${shopId}/policies/return/${L.return_policy_id}`)) : null;
    const processingProfile = readinessId ? await once(`pr${readinessId}`, () => client.get(`/application/shops/${shopId}/readiness-state-definitions/${readinessId}`)) : null;
    const section = L.shop_section_id ? await once(`sec${L.shop_section_id}`, () => client.get(`/application/shops/${shopId}/sections/${L.shop_section_id}`)) : null;
    const properties = await safe(() => client.get(`/application/shops/${shopId}/listings/${id}/properties`));
    const bp = (buyerPrices as any).ok ? ((buyerPrices as any).data.results || []).find((r: any) => r.listing_id === id)?.buyer_price ?? null : null;
    listings.push({ listing_id: id, listing, inventory, variation_images: variationImages, shipping_profile: shippingProfile, return_policy: returnPolicy, processing_profile: processingProfile, processing_profile_id: readinessId, shop_section: section, buyer_price: bp, properties });
    await pause(150);
  }
  const productionPartners = await once("pps", () => client.get(`/application/shops/${shopId}/production-partners`));
  return { kind: "etsy-listing-snapshot", account: accountName, shop_id: shopId, fetched_at: new Date().toISOString(), buyer_country: args.buyer_country || "US", production_partners: productionPartners, listings };
}

async function getBuyerPrices(args: any) {
  const ids = Array.isArray(args.listing_ids)
    ? args.listing_ids
    : String(args.listing_ids || "").split(",").map((x: string) => x.trim()).filter(Boolean);
  if (!ids.length) throw new Error("listing_ids is required");
  if (ids.length > 100) throw new Error("max 100 listing_ids per call");
  const response = await getPublicClient(args.account).get("/application/listings/batch", {
    params: { listing_ids: ids.join(","), includes: "BuyerPrice", buyer_country: args.buyer_country || "US" },
  });
  const money = (m: any) => (m && m.amount != null ? m.amount / m.divisor : null);
  return {
    buyer_country: args.buyer_country || "US",
    count: response.data.count,
    results: (response.data.results || []).map((l: any) => {
      const bp = l.buyer_price || {};
      const list = money(bp.original_price) ?? money(l.price);
      const sale = bp.has_discount ? money(bp.discounted_price) : null;
      return {
        listing_id: l.listing_id,
        shop_id: l.shop_id,
        state: l.state,
        currency: (bp.original_price || l.price || {}).currency_code,
        list_price: list,
        sale_price: sale,
        effective_price: sale ?? list,
        has_discount: !!bp.has_discount,
        discount_pct: bp.discount_percentage ?? (list && sale ? Math.round((100 * (list - sale)) / list) : null),
        discount_start: bp.discount_start_epoch ?? null,
        discount_end: bp.discount_end_epoch ?? null,
        free_shipping: bp.is_free_shipping ?? null,
        shipping_cost: money(bp.shipping_cost),
      };
    }),
  };
}

interface TaxonomyEntry {
  taxonomy_id: number;
  name: string;
  level: number;
  parent_id: number | null;
  path: string;
  path_ids: number[];
  child_ids: number[];
  is_leaf: boolean;
}

let taxonomyCache: Map<number, TaxonomyEntry> | null = null;

async function loadTaxonomy(accountName: string | undefined, refresh: boolean) {
  if (taxonomyCache && !refresh) return taxonomyCache;
  const response = await getPublicClient(accountName).get("/application/seller-taxonomy/nodes");
  const map = new Map<number, TaxonomyEntry>();
  const walk = (node: any, parentNames: string[], parentIds: number[]) => {
    const names = [...parentNames, node.name];
    const ids = [...parentIds, node.id];
    const children: any[] = node.children || [];
    map.set(node.id, {
      taxonomy_id: node.id,
      name: node.name,
      level: node.level ?? parentIds.length,
      parent_id: node.parent_id ?? (parentIds.length ? parentIds[parentIds.length - 1] : null),
      path: names.join(" > "),
      path_ids: ids,
      child_ids: children.map((c: any) => c.id),
      is_leaf: children.length === 0,
    });
    for (const child of children) walk(child, names, ids);
  };
  for (const root of response.data.results || []) walk(root, [], []);
  taxonomyCache = map;
  return map;
}

function taxonomyView(entry: TaxonomyEntry) {
  return {
    taxonomy_id: entry.taxonomy_id,
    path: entry.path,
    level: entry.level,
    is_leaf: entry.is_leaf,
  };
}

async function findTaxonomy(args: any) {
  const tree = await loadTaxonomy(args.account, !!args.refresh);

  if (args.taxonomy_id !== undefined && args.taxonomy_id !== null && args.taxonomy_id !== "") {
    const id = Number(args.taxonomy_id);
    const entry = tree.get(id);
    if (!entry) throw new Error(`taxonomy_id ${id} not found in Etsy's seller taxonomy.`);
    return {
      ...taxonomyView(entry),
      parent_path: entry.path_ids.slice(0, -1).map((pid) => taxonomyView(tree.get(pid)!)),
      children: entry.child_ids.map((cid) => taxonomyView(tree.get(cid)!)),
    };
  }

  const query = String(args.query || "").trim().toLowerCase();
  if (!query) throw new Error("Provide either query (keyword) or taxonomy_id.");
  // Word-based matching: apostrophes dropped ("Men's" -> "mens"), tokens compared whole so
  // "men" never matches "Women's"; singular/plural variants ("scarf" ~ "scarves") are tried.
  const norm = (s: string) => s.toLowerCase().replace(/[’']/g, "");
  const tokens = (s: string) => norm(s).split(/[^a-z0-9]+/).filter(Boolean);
  const variants = (w: string) => {
    const v = new Set([w]);
    if (w.endsWith("s")) v.add(w.slice(0, -1));
    else v.add(w + "s");
    if (w.endsWith("f")) v.add(w.slice(0, -1) + "ves");
    if (w.endsWith("fe")) v.add(w.slice(0, -2) + "ves");
    if (w.endsWith("y")) v.add(w.slice(0, -1) + "ies");
    if (w.endsWith("ies")) v.add(w.slice(0, -3) + "y");
    if (w.endsWith("ves")) { v.add(w.slice(0, -3) + "f"); v.add(w.slice(0, -3) + "fe"); }
    return v;
  };
  const words = tokens(query);
  const leafOnly = args.leaf_only !== false;
  const limit = Math.min(Math.max(Number(args.limit) || 25, 1), 100);

  const matches: TaxonomyEntry[] = [];
  for (const entry of tree.values()) {
    if (leafOnly && !entry.is_leaf) continue;
    const hay = tokens(entry.path);
    const ok = words.every((w) => {
      const vs = variants(w);
      return hay.some((t) => vs.has(t) || (w.length >= 4 && t.startsWith(w)));
    });
    if (ok) matches.push(entry);
  }
  // Names that contain the query directly rank first, then shallower, then alphabetical.
  const q = norm(query);
  matches.sort((a, b) => {
    const an = norm(a.name).includes(q) ? 0 : 1;
    const bn = norm(b.name).includes(q) ? 0 : 1;
    return an - bn || a.level - b.level || a.path.localeCompare(b.path);
  });

  return {
    query: args.query,
    leaf_only: leafOnly,
    total_matches: matches.length,
    shown: Math.min(matches.length, limit),
    results: matches.slice(0, limit).map(taxonomyView),
    note: "Pick the leaf taxonomy_id closest to the product; when unsure between two, compare with real reference listings (get_listings_by_ids -> taxonomy_id).",
  };
}

async function getShopReviews(args: any) {
  const params: any = {
    limit: args.limit || 25,
    offset: args.offset || 0,
  };

  if (args.min_created) params.min_created = args.min_created;
  if (args.max_created) params.max_created = args.max_created;

  const response = await getPublicClient(args.account).get(
    `/application/shops/${args.shop_id}/reviews`,
    { params }
  );

  return {
    count: response.data.count,
    results: response.data.results.map((review: any) => ({
      shop_id: review.shop_id,
      listing_id: review.listing_id,
      rating: review.rating,
      review: review.review,
      created_timestamp: review.created_timestamp,
      updated_timestamp: review.updated_timestamp,
    })),
  };
}

// --- Multipart uploads (listing images/videos) ---
// Can't go through the generic JSON dispatcher above — Etsy requires
// multipart/form-data with a binary file part for these two.
const MEDIA_TOOLS: Tool[] = [
  {
    name: "upload_listing_image",
    description:
      "Upload a new image to a listing from a local file path, or re-assign a previously deleted image by listing_image_id. Requires OAuth (listings_w). Confirm with the user before calling (write operation).",
    inputSchema: {
      type: "object",
      properties: {
        account: { type: "string", description: "Which connected Etsy account to act on. Defaults to the default account if omitted." },
        shop_id: { type: "number", description: "Shop ID (defaults to the selected account's own shop if omitted)" },
        listing_id: { type: "number", description: "The listing to attach the image to" },
        image_path: { type: "string", description: "Absolute local file path of the image to upload. Omit if using listing_image_id instead." },
        listing_image_id: { type: "number", description: "ID of a previously deleted image to re-assign, instead of uploading a new file." },
        rank: { type: "number", description: "Position among the listing's images (1 = first/leftmost)." },
        overwrite: { type: "boolean", description: "When true, replaces the existing image at the given rank." },
        is_watermarked: { type: "boolean", description: "When true, marks the image as having a watermark." },
        alt_text: { type: "string", description: "Alt text for the image (max 500 characters)." },
      },
      required: ["listing_id"],
    },
  },
  {
    name: "upload_listing_video",
    description:
      "Upload a new video to a listing from a local file path, or re-associate an existing video by video_id. Requires OAuth (listings_w). Confirm with the user before calling (write operation).",
    inputSchema: {
      type: "object",
      properties: {
        account: { type: "string", description: "Which connected Etsy account to act on. Defaults to the default account if omitted." },
        shop_id: { type: "number", description: "Shop ID (defaults to the selected account's own shop if omitted)" },
        listing_id: { type: "number", description: "The listing to attach the video to" },
        video_path: { type: "string", description: "Absolute local file path of the video to upload. Omit if using video_id instead." },
        video_id: { type: "number", description: "ID of an existing video (already on the same shop) to associate with this listing, instead of uploading a new file." },
        name: { type: "string", description: "File name to record for the uploaded video (defaults to the video_path's file name)." },
      },
      required: ["listing_id"],
    },
  },
  {
    name: "upload_listing_file",
    description:
      "Upload the actual digital deliverable (the file a buyer downloads) to a digital listing, from a local file path, or re-associate an existing file by listing_file_id. Requires OAuth (listings_w). Confirm with the user before calling (write operation). SAFETY: attaching a file to a listing that is NOT already type 'download'/'both' silently converts it into a digital listing and strips its shipping profile and variations — this tool checks the listing's current type first and refuses unless it's already download/both, or force is set to true.",
    inputSchema: {
      type: "object",
      properties: {
        account: { type: "string", description: "Which connected Etsy account to act on. Defaults to the default account if omitted." },
        shop_id: { type: "number", description: "Shop ID (defaults to the selected account's own shop if omitted)" },
        listing_id: { type: "number", description: "The listing to attach the file to" },
        file_path: { type: "string", description: "Absolute local file path of the digital file to upload. Omit if using listing_file_id instead." },
        listing_file_id: { type: "number", description: "ID of an existing file (already on the same shop) to associate with this listing, instead of uploading a new one." },
        name: { type: "string", description: "File name to record for the uploaded file (defaults to the file_path's file name)." },
        rank: { type: "number", description: "Display order position among the listing's files (1 = first)." },
        force: { type: "boolean", description: "Skip the listing_type safety check and upload even if the listing isn't already 'download'/'both'. Only use this if converting the listing to digital is intentional." },
      },
      required: ["listing_id"],
    },
  },
];

async function uploadListingImage(args: any) {
  const accountName = resolveWriteAccountName(args.account);
  const account = getAccount(accountName);
  const shopId = args.shop_id || account.shop_id;
  if (!args.listing_id) throw new Error("Missing required parameter: listing_id");
  if (!args.image_path && !args.listing_image_id) {
    throw new Error("Provide either image_path (local file path to upload) or listing_image_id (to re-assign a previously deleted image).");
  }

  const form = new FormData();
  if (args.image_path) {
    const buffer = fs.readFileSync(args.image_path);
    form.append("image", buffer, path.basename(args.image_path));
  } else {
    form.append("listing_image_id", String(args.listing_image_id));
  }
  if (args.rank !== undefined) form.append("rank", String(args.rank));
  if (args.overwrite !== undefined) form.append("overwrite", String(args.overwrite));
  if (args.is_watermarked !== undefined) form.append("is_watermarked", String(args.is_watermarked));
  if (args.alt_text) form.append("alt_text", String(args.alt_text));

  const client = getOauthClient(accountName);
  const response = await client.request({
    method: "POST",
    url: `/application/shops/${shopId}/listings/${args.listing_id}/images`,
    data: form.getBuffer(),
    headers: form.getHeaders(),
    timeout: UPLOAD_TIMEOUT_MS,
  });
  return writeResult(accountName, shopId, response.data);
}

async function uploadListingVideo(args: any) {
  const accountName = resolveWriteAccountName(args.account);
  const account = getAccount(accountName);
  const shopId = args.shop_id || account.shop_id;
  if (!args.listing_id) throw new Error("Missing required parameter: listing_id");
  if (!args.video_path && !args.video_id) {
    throw new Error("Provide either video_path (local file path to upload) or video_id (to re-associate an existing video).");
  }

  const form = new FormData();
  if (args.video_path) {
    const buffer = fs.readFileSync(args.video_path);
    form.append("video", buffer, path.basename(args.video_path));
    form.append("name", String(args.name || path.basename(args.video_path)));
  } else {
    form.append("video_id", String(args.video_id));
  }

  const client = getOauthClient(accountName);
  const response = await client.request({
    method: "POST",
    url: `/application/shops/${shopId}/listings/${args.listing_id}/videos`,
    data: form.getBuffer(),
    headers: form.getHeaders(),
    timeout: UPLOAD_TIMEOUT_MS,
  });
  return writeResult(accountName, shopId, response.data);
}

async function uploadListingFile(args: any) {
  const accountName = resolveWriteAccountName(args.account);
  const account = getAccount(accountName);
  const shopId = args.shop_id || account.shop_id;
  if (!args.listing_id) throw new Error("Missing required parameter: listing_id");
  if (!args.file_path && !args.listing_file_id) {
    throw new Error("Provide either file_path (local file path to upload) or listing_file_id (to re-associate an existing file).");
  }

  const client = getOauthClient(accountName);

  if (!args.force) {
    const listingRes = await client.get(`/application/listings/${args.listing_id}`);
    const listingType = listingRes.data?.listing_type;
    if (listingType !== "download" && listingType !== "both") {
      throw new Error(
        `Listing ${args.listing_id} has listing_type "${listingType}", not "download"/"both". Uploading a file here would silently convert it into a digital listing and strip its shipping profile and variations. If that's intentional, set type: "download" via update_listing first (confirm with the user), or pass force: true to override this check.`
      );
    }
  }

  const form = new FormData();
  if (args.file_path) {
    const buffer = fs.readFileSync(args.file_path);
    form.append("file", buffer, path.basename(args.file_path));
    form.append("name", String(args.name || path.basename(args.file_path)));
  } else {
    form.append("listing_file_id", String(args.listing_file_id));
  }
  if (args.rank !== undefined) form.append("rank", String(args.rank));

  const response = await client.request({
    method: "POST",
    url: `/application/shops/${shopId}/listings/${args.listing_id}/files`,
    data: form.getBuffer(),
    headers: form.getHeaders(),
    timeout: UPLOAD_TIMEOUT_MS,
  });
  return writeResult(accountName, shopId, response.data);
}

// "HTTP <status> <METHOD> <path> [account x]: <Etsy message>", with any key or
// token scrubbed. Never includes request headers or bodies.
function describeError(error: any): string {
  let message: string;
  if (!error?.isAxiosError) {
    message = String(error?.message ?? error);
  } else {
    const status = error.response?.status;
    const method = String(error.config?.method || "").toUpperCase();
    const endpoint = String(error.config?.url || "").replace(ETSY_TOKEN_URL, "/public/oauth/token").replace(ETSY_API_BASE, "");
    const data = error.response?.data;
    const detail = data?.error
      ? [data.error, data.error_description].filter(Boolean).join(": ")
      : data
        ? (typeof data === "string" ? data : JSON.stringify(data)).slice(0, 500)
        : error.message;
    message = `${status ? `HTTP ${status}` : error.code || "Network error"} ${method} ${endpoint}${error.etsyAccount ? ` [account ${error.etsyAccount}]` : ""}: ${detail}`;
    const retryAfter = error.response?.headers?.["retry-after"];
    if (retryAfter) message += ` (retry after ${retryAfter}s)`;
    if (!status && method !== "GET") message += " (no reply: the write may still have reached Etsy, check before retrying)";
  }
  return redact(message);
}

function redact(text: string): string {
  const secrets = [API_KEY, SHARED_SECRET];
  for (const a of Object.values(accountsData.accounts || {})) {
    secrets.push(a.access_token, a.refresh_token, a.api_key, a.shared_secret);
  }
  for (const secret of secrets) {
    if (secret && secret.length >= 8) text = text.split(secret).join("[redacted]");
  }
  return text;
}

// Create and configure MCP server
const server = new Server(
  {
    name: "etsy-mcp-server",
    version: "1.0.0",
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

// The two hand-written tools that change local state (accounts.json).
const LOCAL_TOOL_ANNOTATIONS: Record<string, ToolAnnotations> = {
  set_default_account: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
  set_account_status: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
};

// Register tool handlers
server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    ...TOOLS.map((t) => ({ ...t, annotations: LOCAL_TOOL_ANNOTATIONS[t.name] ?? READ_ONLY })),
    ...WRITE_TOOLS,
    // Uploads can overwrite an image/video or convert a listing to digital.
    ...MEDIA_TOOLS.map((t) => ({ ...t, annotations: { readOnlyHint: false, destructiveHint: true } })),
  ],
}));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  try {
    const { name, arguments: args } = request.params;

    const writeSpec = WRITE_ENDPOINT_MAP.get(name);
    if (writeSpec) {
      return {
        content: [
          { type: "text", text: JSON.stringify(await callWriteEndpoint(writeSpec, args), null, 2) },
        ],
      };
    }

    switch (name) {
      case "search_listings":
        return { content: [{ type: "text", text: JSON.stringify(await searchListings(args), null, 2) }] };
      case "get_listing_details":
        return { content: [{ type: "text", text: JSON.stringify(await getListingDetails(args), null, 2) }] };
      case "get_shop_by_name":
        return { content: [{ type: "text", text: JSON.stringify(await getShopByName(args), null, 2) }] };
      case "get_shop_listings":
        return { content: [{ type: "text", text: JSON.stringify(await getShopListings(args), null, 2) }] };
      case "search_shops":
        return { content: [{ type: "text", text: JSON.stringify(await searchShops(args), null, 2) }] };
      case "get_shop_profiles":
        return { content: [{ type: "text", text: JSON.stringify(await getShopProfiles(args), null, 2) }] };
      case "get_listing_snapshot":
        return { content: [{ type: "text", text: JSON.stringify(await getListingSnapshot(args), null, 2) }] };
      case "get_buyer_prices":
        return { content: [{ type: "text", text: JSON.stringify(await getBuyerPrices(args), null, 2) }] };
      case "find_taxonomy":
        return { content: [{ type: "text", text: JSON.stringify(await findTaxonomy(args), null, 2) }] };
      case "get_shop_reviews":
        return { content: [{ type: "text", text: JSON.stringify(await getShopReviews(args), null, 2) }] };
      case "list_accounts":
        return { content: [{ type: "text", text: JSON.stringify(await listAccounts(), null, 2) }] };
      case "set_default_account":
        return { content: [{ type: "text", text: JSON.stringify(setDefaultAccount(args), null, 2) }] };
      case "set_account_status":
        return { content: [{ type: "text", text: JSON.stringify(setAccountStatus(args), null, 2) }] };
      case "upload_listing_image":
        return { content: [{ type: "text", text: JSON.stringify(await uploadListingImage(args), null, 2) }] };
      case "upload_listing_video":
        return { content: [{ type: "text", text: JSON.stringify(await uploadListingVideo(args), null, 2) }] };
      case "upload_listing_file":
        return { content: [{ type: "text", text: JSON.stringify(await uploadListingFile(args), null, 2) }] };
      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  } catch (error: any) {
    return {
      content: [{ type: "text", text: `Error: ${describeError(error)}` }],
      isError: true,
    };
  }
});

// Start server
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Etsy MCP Server running on stdio");
}

main().catch((error) => {
  console.error("Fatal error:", error);
  process.exit(1);
});
