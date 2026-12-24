import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
export { READ_ONLY_TOOLS, REMOTE_TOOLS } from "./tools.js";
/** Creates the MCP server. When `opts.only` is set, only those tools are registered. */
export declare function createServer(version: string, opts?: {
    only?: string[];
}): McpServer;
