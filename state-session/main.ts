import { query } from "@anthropic-ai/claude-agent-sdk";

async function main() {
  const response = query({
    prompt: "My phone number is 99844330066",
  });
  for await (const message of response) {
    // console.log(`Response:`, message);
    if (message.type === "result" && message.subtype === "success") {
      console.log(`>> `, message.result);
      console.log({ sessionId: message.session_id });
    }
  }

  //   for await (const message of query({
  //     prompt: "What is my phone number?",
  //     options: { continue: true },
  //   })) {
  //     if (message.type === "result" && message.subtype === "success") {
  //       console.log(`>> `, message.result);
  //     }
  //   }

  for await (const message of query({
    prompt: "What is my phone number?",
    options: { resume: "5c68ce93-6ba2-40f3-9fb5-9eaa14fdcb6c" },
  })) {
    if (message.type === "result" && message.subtype === "success") {
      console.log(`>> `, message.result);
    }
  }
}

main();
