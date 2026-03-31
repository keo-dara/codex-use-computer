import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

import { runComputerAction } from "./computer-controls.js";
import { getMousePosition } from "./mouse-position.js";
import { getScreenshot } from "./screenshot.js";

const server = new McpServer({
  name: "keo-mcp",
  version: "1.0.0",
});

server.registerTool(
  "echo",
  {
    description: "Echo text back to Codex",
    inputSchema: { text: z.string() },
  },
  async ({ text }) => ({
    content: [{ type: "text", text }],
  })
);

server.registerTool(
  "get_mouse_position",
  {
    description: "Get the current macOS mouse coordinates and primary screen size",
    inputSchema: {},
  },
  async () => {
    try {
      const result = await getMousePosition();

      return {
        content: [{ type: "text", text: JSON.stringify(result) }],
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);

      return {
        content: [{ type: "text", text: message }],
        isError: true,
      };
    }
  }
);

server.registerTool(
  "get_screenshot",
  {
    description: "Get a macOS screenshot with a red cursor crosshair overlay",
    inputSchema: {},
  },
  async () => {
    try {
      return await getScreenshot();
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);

      return {
        content: [{ type: "text", text: message }],
        isError: true,
      };
    }
  }
);

server.registerTool(
  "computer",
  {
    description:
      "Run desktop control actions: key, type, mouse_move, and scroll using screenshot/API coordinates where applicable",
    inputSchema: {
      action: z.enum(["key", "type", "mouse_move", "scroll"]),
      coordinate: z.tuple([z.number(), z.number()]).optional(),
      text: z.string().optional(),
    },
  },
  async (input) => {
    try {
      const result = await runComputerAction(input);

      return {
        content: [{ type: "text", text: JSON.stringify(result) }],
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);

      return {
        content: [{ type: "text", text: message }],
        isError: true,
      };
    }
  }
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("MCP server running on stdio");
}

main().catch((error) => {
  console.error("Fatal error in main():", error);
  process.exit(1);
});
