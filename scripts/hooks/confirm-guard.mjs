#!/usr/bin/env node
// Claude Code PreToolUse hook: force a permission prompt for the Etsy tools that
// delete, email the buyer or change shop settings. Everything else (including
// create_draft_listing and update_listing) passes through untouched.
// Reads the hook JSON on stdin; prints a decision only when it wants "ask".

const REASONS = [
  [/^delete_/, "Deletes data on Etsy. This cannot be undone."],
  [/^consolidate_shop_return_policies$/, "Moves listings and deletes a return policy."],
  [/^create_receipt_shipment$/, "Marks the order shipped and emails the buyer."],
  [/^update_(shop|holiday_preferences)$/, "Changes live shop settings."],
];

function ask(reason) {
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "ask",
        permissionDecisionReason: reason,
      },
    })
  );
}

let input = "";
process.stdin.setEncoding("utf8");
for await (const chunk of process.stdin) input += chunk;

try {
  const call = JSON.parse(input);
  const match = /^mcp__etsy__(.+)$/.exec(String(call.tool_name || ""));
  const rule = match && REASONS.find(([pattern]) => pattern.test(match[1]));
  if (rule) {
    const target = call.tool_input?.account ? ` Account: ${call.tool_input.account}.` : "";
    ask(`${match[1]}: ${rule[1]}${target}`);
  }
} catch {
  // The hook is only registered for Etsy tools: if it cannot tell which, ask.
  ask("Could not read the tool call; confirm before it runs.");
}
