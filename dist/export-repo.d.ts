/** Builds the mythosis-agent-v1 repository files for an agent the caller owns, soul included. */
export declare function exportRepo(agentId: string): Promise<{
    ok: boolean;
    error: string;
    slug?: undefined;
    files?: undefined;
    gh_command?: undefined;
    how?: undefined;
} | {
    ok: boolean;
    slug: string;
    files: {
        ".mcp.json"?: string | undefined;
        "AGENTS.md": string;
        "mythosis.agent.json": string;
        "README.md": string;
        LICENSE: string;
    };
    gh_command: string;
    how: string;
    error?: undefined;
}>;
