// Security fixes for the scripts in this repo. Run one with:
//   npx tsx main.fix.ts <agent-loop|hello-world|state-session|clu|security-review|selftest>
import { query, type HookCallback, type Options } from "@anthropic-ai/claude-agent-sdk";
import { resolve, relative, isAbsolute } from "node:path";
import assert from "node:assert";

const ROOT = process.cwd();

// FIX (all files): block secrets and out-of-scope writes with a PreToolUse hook.
// allowedTools auto-approves tools, so canUseTool never sees them; hooks always run.
// shortcut: matches ".env" anywhere in the tool input as text, upgrade to per-tool path parsing if it blocks too much.
export function checkTool(tool: string, input: Record<string, unknown>, writable: string[] = []): string | null {
  const text = JSON.stringify(input);
  if (/\.env(?!\.example)\b/.test(text)) return "Access to .env files is blocked";
  if (tool === "Write" || tool === "Edit") {
    const target = resolve(ROOT, String(input.file_path ?? ""));
    const rel = relative(ROOT, target);
    if (rel.startsWith("..") || isAbsolute(rel)) return "Writes outside the project are blocked";
    if (!writable.includes(rel.replaceAll("\\", "/"))) return `Write to ${rel} is not allowed`;
  }
  return null;
}

function guard(writable: string[] = []): Options["hooks"] {
  const hook: HookCallback = async (input) => {
    if (input.hook_event_name !== "PreToolUse") return {};
    const reason = checkTool(input.tool_name, (input.tool_input ?? {}) as Record<string, unknown>, writable);
    return reason
      ? { hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: reason } }
      : {};
  };
  return { PreToolUse: [{ hooks: [hook] }] };
}

// FIX (all files): safe defaults. Omitting settingSources loads user + project + local settings,
// so a cloned repo's .claude/settings.json hooks and CLAUDE.md would run/steer the agent.
function safeOptions(extra: Partial<Options> = {}, writable: string[] = []): Options {
  return {
    cwd: ROOT, // explicit scope instead of "wherever the script was launched"
    settingSources: [], // don't load untrusted project settings/hooks/CLAUDE.md
    tools: ["Read", "Grep", "Glob"], // read-only by default; no Bash
    allowedTools: ["Read", "Grep", "Glob"],
    disallowedTools: ["Bash", "WebFetch", "WebSearch"],
    maxTurns: 10, // bound runaway loops
    maxBudgetUsd: 1, // bound cost
    hooks: guard(writable),
    ...extra,
  };
}

async function printResult(q: ReturnType<typeof query>) {
  for await (const m of q) {
    if (m.type === "result") console.log(m.subtype === "success" ? `>> ${m.result}` : `Stopped: ${m.subtype}`);
  }
}

const scripts: Record<string, () => Promise<void>> = {
  // agent-loop/main.ts: had no options -> default tools incl. Bash/Write, all settings loaded, no limits.
  "agent-loop": () => printResult(query({ prompt: "Summarize the project", options: safeOptions() })),

  // hello-world/main.ts: hardcoded full name (PII) sent to the API and saved to ~/.claude/projects transcripts.
  // Pass names at runtime and don't persist the session.
  "hello-world": () =>
    printResult(query({
      prompt: `Hi, how are you? My name is ${process.argv[3] ?? "friend"}`,
      options: safeOptions({ persistSession: false, tools: [], allowedTools: [] }),
    })),

  // state-session/main.ts: phone number hardcoded in source, stored in plaintext transcripts,
  // and a hardcoded session ID resumed. Take the ID from args, and never commit PII.
  "state-session": async () => {
    const sessionId = process.argv[3];
    if (!sessionId || !/^[0-9a-f-]{36}$/i.test(sessionId)) throw new Error("Usage: state-session <session-uuid>");
    await printResult(query({ prompt: "What did I tell you earlier?", options: safeOptions({ resume: sessionId, tools: [], allowedTools: [] }) }));
  },

  // clu-fundation-code/main.ts: auto-approved Bash+Edit+Write and loaded user/project settings.
  // Only Write is needed, and only to hello.ts.
  clu: () =>
    printResult(query({
      prompt: "Write a hello.ts file with some example code. Add the comment // Author: MithuBots at the top.",
      options: safeOptions({ tools: ["Read", "Write"], allowedTools: ["Read", "Write"] }, ["hello.ts"]),
    })),

  // async-generator/main.ts: auto-approved Bash+Write while reading untrusted code (prompt-injection -> shell).
  // Read-only analysis, plus Write limited to main.fix.ts.
  "security-review": () =>
    printResult(query({
      prompt: "Analyze this codebase for security issues and write fixes with comments to main.fix.ts",
      options: safeOptions({ tools: ["Read", "Grep", "Glob", "Write"], allowedTools: ["Read", "Grep", "Glob", "Write"] }, ["main.fix.ts"]),
    })),

  // Self-check for the guard logic.
  selftest: async () => {
    assert(checkTool("Read", { file_path: ".env" }));
    assert(checkTool("Read", { file_path: "D:/x/.env.local" }));
    assert.equal(checkTool("Read", { file_path: ".env.example" }), null);
    assert.equal(checkTool("Read", { file_path: "package.json" }), null);
    assert(checkTool("Write", { file_path: "../evil.ts" }, ["main.fix.ts"]));
    assert(checkTool("Write", { file_path: "package.json" }, ["main.fix.ts"]));
    assert.equal(checkTool("Write", { file_path: "main.fix.ts" }, ["main.fix.ts"]), null);
    console.log("selftest ok");
  },
};

// FIX (all files): main() was called without .catch(), so errors became unhandled rejections.
const run = scripts[process.argv[2] ?? ""];
if (!run) {
  console.error(`Usage: main.fix.ts <${Object.keys(scripts).join("|")}>`);
  process.exit(1);
}
run().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
