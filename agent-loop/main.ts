import { query } from "@anthropic-ai/claude-agent-sdk";

for await (const message of query({ prompt: "Summerize the project" })) {
  if (message.type === "assistant") {
    console.log(
      `Turn completed: ${message.message.content.length} content blocks`,
    );
  }

  if (message.type === "result") {
    if (message.subtype === "success") {
      console.log(`>>`, message.result);
    } else {
      console.log(`Stopped:  ${message.subtype}`); 
    }
  }
}
