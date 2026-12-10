import { query } from "@anthropic-ai/claude-agent-sdk";

const response = query({
  prompt: "Hi, How are you? My name is Mithu Bortamuly",
});

async function main() {
  for await (const message of response) {
    // console.log(`Response:`, message);
    if (message.type === "result" && message.subtype === "success") {
      console.log(`>>`, message.result);
    }
  }
}

main();
