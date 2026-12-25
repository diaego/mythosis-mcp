/** Reads an agent from a folder (or a single file) of this computer; nothing is sent anywhere. */
export declare function importFolder(given: string, agent?: string): Promise<{
    draft: import("./agent-files.js").AgentDraft;
    warnings: string[];
    agents: import("./agent-files.js").FoundAgent[];
    agent: string;
    folder: string;
}>;
