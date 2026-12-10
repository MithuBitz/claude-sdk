import { query, type SDKUserMessage } from "@anthropic-ai/claude-agent-sdk";

async function* generateMessage(): AsyncGenerator<SDKUserMessage> {
  yield {
    type: "user",
    message: {
      role: "user",
      content: "Analyze this codebase for security issues",
    },
    parent_tool_use_id: null,
  };

  await new Promise((resolve) => setTimeout(resolve, 2000));

  yield {
    type: "user",
    parent_tool_use_id: null,
    message: {
      role: "user",
      content:
        "Also provide me possible fixes in main.fix.ts file with comments",
    },
  };
}

async function main() {
  for await (const message of query({
    prompt: generateMessage(),
    options: {
      maxTurns: 10,
      allowedTools: ["Read", "Grep", "Write", "Bash"],
    }
  })) {
    if (message.type === "result" && message.subtype === "success") {
      console.log(message.result);
    }
  }
}

main();
