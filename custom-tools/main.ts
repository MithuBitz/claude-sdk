import {
  query,
  tool,
  createSdkMcpServer,
} from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";

const getWeatherByCityName = tool(
  "get_weather_info",
  "Fetched the current weather info by city name",
  {
    cityName: z.string().describe("name of the city"),
  },
  async ({ cityName }) => {
    const url = `https://wttr.in/${cityName.toLowerCase()}?format=%C+%t`;
    const response = await fetch(url);
    const parsed = await response.text();

    return {
      content: [{ type: "text", text: parsed }],
    };
  },
);

// Wrap the tool in an in-process MCP server
const weatherServer = createSdkMcpServer({
  name: "weather",
  version: "1.0.0",
  tools: [getWeatherByCityName],
});

async function main() {
  const schema = {
    type: "object",
    properties: {
      tempInCelcius: { type: "string" },
      TempInFer: { type: "string" },
      condition: { type: "string" },
      suggestion: { type: "string" },
    },
  };

  for await (const message of query({
    prompt: "What is the weather in Golaghat, Assam",
    options: {
      mcpServers: {
        weather: weatherServer,
      },
      allowedTools: ["mcp__weather__get_weather_info"], // mcp__<mcpServer name>__toolname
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
