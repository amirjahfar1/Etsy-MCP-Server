import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const HOOK = fileURLToPath(new URL("../../scripts/hooks/confirm-guard.mjs", import.meta.url));

function run(input) {
  const result = spawnSync(process.execPath, [HOOK], { input, encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  return result.stdout ? JSON.parse(result.stdout).hookSpecificOutput : null;
}
const decide = (tool) => run(JSON.stringify({ tool_name: tool, tool_input: { account: "a" } }))?.permissionDecision ?? null;

test("asks for delete, shipment and shop settings", () => {
  for (const name of ["delete_listing", "delete_shop_section", "consolidate_shop_return_policies", "create_receipt_shipment", "update_shop", "update_holiday_preferences"]) {
    assert.equal(decide(`mcp__etsy__${name}`), "ask", name);
  }
});

test("stays silent for everything else", () => {
  for (const name of ["mcp__etsy__create_draft_listing", "mcp__etsy__update_listing", "mcp__etsy__update_shop_section", "mcp__etsy__get_shop", "mcp__other__delete_listing", "Read"]) {
    assert.equal(decide(name), null, name);
  }
});

test("asks when the input cannot be read", () => {
  assert.equal(run("not json").permissionDecision, "ask");
});
