import { query } from "@anthropic-ai/claude-agent-sdk";

const response = query({
  prompt: "Can you write a hello.ts file and add some code into it",
  options: {
    allowedTools: ["Read", "Edit", "Bash", "Write"],
    settingSources: ["user", "project"],
  },
});

async function main() {
  for await (const message of response) {
    if (message.type === "assistant") {
      console.log(`Assistant: `, message.message);
    } else if (message.type === "result") {
      if (message.subtype === "success") {
        console.log("Result: ", message.result);
      }
    }
  }
}

main();
