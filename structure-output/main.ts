import { query } from "@anthropic-ai/claude-agent-sdk";

async function main() {
  // Define the shape of data you want back
  const schema = {
    type: "object",
    properties: {
      finalAns: { type: "number" },
      explaination: { type: "string" },
    },
  };

  for await (const message of query({
    prompt: "Can you tell me what is 21 + 21",
    options: {
      outputFormat: {
        type: "json_schema",
        schema: schema,
      },
    },
  })) {
    if (message.type === "result" && message.subtype === "success") {
      console.log(message.structured_output);
    }
  }
}

main();
