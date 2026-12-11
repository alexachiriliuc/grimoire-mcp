import { McpServer, createMcpHandler } from "@modelcontextprotocol/server";
import { z } from "zod";
export const mcp = createMcpHandler(
  () => {
    const server = new McpServer({ name: "grimoire", version: "0.2.0" });
    const annotations = {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    };
    server.registerTool(
      "ping",
      {
        description: "Verify the authenticated Grimoire connection. Read-only.",
        inputSchema: z.object({}).strict(),
        outputSchema: z.object({ ok: z.literal(true) }),
        annotations,
      },
      async () => ({
        content: [{ type: "text", text: '{"ok":true}' }],
        structuredContent: { ok: true },
      }),
    );
    server.registerTool(
      "read_note",
      {
        description:
          "Read a synthetic demonstration note; contains no personal information.",
        inputSchema: z.object({}).strict(),
        outputSchema: z.object({
          id: z.string(),
          title: z.string(),
          text: z.string(),
          synthetic: z.literal(true),
        }),
        annotations,
      },
      async () => {
        const note = {
          id: "demo-note",
          title: "Welcome to Grimoire",
          text: "Built for humans. Designed for agents.",
          synthetic: true,
        };
        return {
          content: [{ type: "text", text: JSON.stringify(note) }],
          structuredContent: note,
        };
      },
    );
    return server;
  },
  { responseMode: "auto" },
);
