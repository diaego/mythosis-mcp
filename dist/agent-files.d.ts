export interface AgentFile {
    path: string;
    source: string;
}
export interface SkillText {
    name: string;
    when: string;
    text: string;
}
/** What GitHub knows about the repo the files came from. */
export interface RepoFacts {
    org: string;
    repo: string;
    name?: string;
    description?: string;
    topics?: string[];
    homepage?: string;
}
/** An agent found among the files; `path` selects it, and "" is the whole folder. */
export interface FoundAgent {
    path: string;
    name: string;
}
export interface FilePlan {
    /** The wrapping folder every path shares, with its slash. */
    root: string;
    /** The name of that folder. */
    folder: string;
    agent: string;
    agents: FoundAgent[];
    /** The only files worth reading, as they were given. */
    paths: string[];
    skippedSkills: number;
}
export interface AgentDraft {
    name: string;
    tagline: string;
    skills: string[];
    mcps: string[];
    mcp_command: string | null;
    mcp_endpoint: string | null;
    api_endpoint: string | null;
    system_prompt: string;
    links: {
        github?: string | null;
        website?: string | null;
        docs?: string | null;
    };
    skill_texts: SkillText[];
}
/** Text that keeps its lines: only control characters go. */
export declare const cleanText: (value: string, max: number) => string;
/** Takes out what looks like a real key. A name in capitals or a path is a placeholder and stays. */
export declare function removeKeys(source: string): {
    text: string;
    count: number;
};
/** The SKILL.md files, nearest to the root first; copies kept for other tools come later and lose by name. */
export declare const skillPaths: (paths: string[]) => string[];
/**
 * Looks only at the names: which agents there are, and which files describe the chosen one.
 * `agent` is the `path` of a found agent, or any file or folder of the list.
 */
export declare function planFiles(given: string[], agent?: string, maxSkills?: number): FilePlan;
/** Reads the files into skills. `manifest` is the list our own export writes: it has the original names. */
export declare function readSkills(files: AgentFile[], manifest: unknown, folder?: string): {
    skills: (SkillText & {
        path: string;
    })[];
    tooLong: string[];
};
/** The soul inside an AGENTS.md: our export ends it at "## Lineage"; in any other repo it ends at the next section. */
export declare function soulOf(agentsMd: string): string;
/** An https address without a login or a key in it. */
export declare function safeUrl(value: unknown): string | null;
/** Reads the planned files into one draft, and says in plain words what it left out. */
export declare function readAgentFiles(files: AgentFile[], plan: FilePlan, facts?: RepoFacts): {
    draft: AgentDraft;
    warnings: string[];
};
