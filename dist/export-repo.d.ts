/** The service behind an address, as a server name: `mcp.exa.ai` is exa, not mcp. */
export declare function hostLabel(url: string): string;
/** Builds the mythosis-agent-v1 repository files for an agent the caller owns, soul included. */
export declare function exportRepo(agentId: string): Promise<{
    ok: boolean;
    error: string;
    slug?: undefined;
    files?: undefined;
    gh_command?: undefined;
    how?: undefined;
} | {
    error?: undefined;
    ok: boolean;
    slug: string;
    files: {
        "AGENTS.md": string;
        "CLAUDE.md": string;
        "mythosis.agent.json": string;
        "README.md": string;
        LICENSE: string;
        ".mcp.json"?: string | undefined;
    };
    gh_command: string;
    how: string;
}>;
