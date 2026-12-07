import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { errorMessage, handle } from "./handle.js";
import { INSTRUCTIONS, TOOLS } from "./tools.js";
/** Arrays are wrapped so structuredContent is always an object (MCP requires it). */
const STRUCTURED_KEY = { list_agents: "agents" };
export function createServer(version) {
    const server = new McpServer({ name: "mythosis-mcp", version }, { capabilities: { tools: {} }, instructions: INSTRUCTIONS });
    for (const tool of TOOLS) {
        const hasOutput = "outputSchema" in tool;
        server.registerTool(tool.name, {
            description: tool.description,
            inputSchema: tool.inputSchema,
            annotations: tool.annotations,
            ...(hasOutput ? { outputSchema: tool.outputSchema } : {}),
        }, async (args) => {
            try {
                const out = await handle(tool.name, args);
                const result = { content: [{ type: "text", text: JSON.stringify(out, null, 2) }] };
                if (hasOutput) {
                    const key = STRUCTURED_KEY[tool.name];
                    result.structuredContent = (key ? { [key]: out } : out);
                }
                return result;
            }
            catch (e) {
                return { content: [{ type: "text", text: "ERROR: " + errorMessage(e) }], isError: true };
            }
        });
    }
    return server;
}
