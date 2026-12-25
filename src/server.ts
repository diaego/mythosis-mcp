import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { errorMessage, handle } from "./handle.js";
import type { Args } from "./tools.js";
import { INSTRUCTIONS, REMOTE_INSTRUCTIONS, TOOLS } from "./tools.js";
export { READ_ONLY_TOOLS, REMOTE_TOOLS } from "./tools.js";

/** Arrays are wrapped so structuredContent is always an object (MCP requires it). */
const STRUCTURED_KEY: Partial<Record<string, string>> = { list_agents: "agents" };

/** Creates the MCP server. When `opts.only` is set, only those tools are registered, with the remote endpoint's instructions. */
export function createServer(version: string, opts?: { only?: string[] }): McpServer {
  const only = opts?.only;
  const server = new McpServer({ name: "mythosis-mcp", version }, { capabilities: { tools: {} }, instructions: only ? REMOTE_INSTRUCTIONS : INSTRUCTIONS });
  const tools = only ? TOOLS.filter((t) => only.includes(t.name)) : TOOLS;
  for (const tool of tools) {
    const hasOutput = "outputSchema" in tool;
    server.registerTool(
      tool.name,
      {
        description: tool.description,
        inputSchema: tool.inputSchema,
        annotations: tool.annotations,
        ...(hasOutput ? { outputSchema: tool.outputSchema } : {}),
      },
      async (args: Args): Promise<CallToolResult> => {
        try {
          const out = await handle(tool.name, args);
          const result: CallToolResult = { content: [{ type: "text", text: JSON.stringify(out, null, 2) }] };
          if (hasOutput) {
            const key = STRUCTURED_KEY[tool.name];
            result.structuredContent = (key ? { [key]: out } : out) as Record<string, unknown>;
          }
          return result;
        } catch (e) {
          return { content: [{ type: "text", text: "ERROR: " + errorMessage(e) }], isError: true };
        }
      },
    );
  }
  return server;
}
