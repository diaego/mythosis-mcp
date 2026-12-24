import type { AgentRecord } from "./types.js";
/** One agent in a lineage walk, with its parents or children nested. */
export interface LineageNode {
    id?: string;
    name?: string;
    generation?: number;
    breed_type?: string | null;
    parents?: LineageNode[];
    parents_truncated?: string[];
    children?: LineageNode[];
    children_truncated?: boolean;
    truncated?: string;
    cycle?: boolean;
    unresolved?: boolean;
}
interface Walk {
    seen: Set<string>;
    budget: number;
}
export declare const parentName: (parent: unknown) => string;
/** Walks an agent's ancestors up to `depth` generations, bounded by a node budget. */
export declare function lineage(agent: AgentRecord, depth: number, ctx?: Walk): Promise<LineageNode>;
/** Walks an agent's descendants up to `depth` generations, bounded by a node budget. */
export declare function descendants(agent: AgentRecord, depth: number, ctx?: Walk): Promise<LineageNode>;
export {};
