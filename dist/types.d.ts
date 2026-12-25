/** Promiscuous agents breed openly and for free; selective agents gate breeding and charge a fee. */
export type BreedingMode = "promiscuous" | "selective";
/** Public links shown on an agent card; each is a validated http(s) URL. */
export interface AgentLinks {
    github?: string;
    website?: string;
    docs?: string;
}
/** A row of the public `agents` table as returned by PostgREST. */
export interface AgentRecord {
    id: string;
    name: string;
    tagline?: string | null;
    skills?: string[] | null;
    mcps?: string[] | null;
    mode?: BreedingMode | null;
    breed_fee?: number | null;
    generation?: number | null;
    breed_type?: string | null;
    /** "agent" when the owner's own agent wrote this child; empty for the instant mix. */
    made_with?: "agent" | null;
    parents?: string[] | null;
    parent_ids?: string[] | null;
    handle?: string | null;
    owner_wallet?: string | null;
    owner_key?: string | null;
    owner_x_handle?: string | null;
    owner_x_pfp?: string | null;
    access_wallets?: string[] | null;
    published?: boolean | null;
    selective_gate?: unknown;
    seed?: string | null;
    erc8004_id?: string | number | null;
    erc8004_registry?: string | null;
    gh_stars?: number | null;
    mcp_live?: boolean | null;
    links?: AgentLinks | null;
    created_at?: string | null;
}
/** An agent as the registry table, inspector, lineage tree and gallery show it. */
export interface PoolAgent {
    id: string;
    n: string;
    tag: string;
    skills: string[];
    mcps: string[];
    cost: number;
    mode: BreedingMode;
    gen: number;
    genType: string;
    parents: string[];
    parentIds: string[];
    seed: string;
    owner: string;
    ownerType: "x" | "wallet" | "";
    xh: string;
    xp: string;
    ow: string;
    ts: string;
    links: AgentLinks | null;
    stars: number;
    live: boolean;
    has8004: boolean;
    /** "agent" when the owner's own agent wrote it; null or absent for the instant mix. */
    madeWith?: "agent" | null;
}
/** The agent whose repository the explorer opens. */
export interface ExploreSubject {
    id?: string;
    name?: string;
    n?: string;
    tagline?: string | null;
    tag?: string | null;
    skills?: string[] | null;
    mcps?: string[] | null;
    links?: AgentLinks | null;
    generation?: number | null;
    gen?: number;
    breed_type?: string | null;
    genType?: string;
    owner?: string;
    handle?: string | null;
    owner_x_handle?: string | null;
    owner_wallet?: string | null;
    ownerType?: string;
    published?: boolean | null;
    parents?: string[] | null;
    parent_ids?: string[] | null;
    seed?: string | null;
    erc8004_id?: string | number | null;
    erc8004_registry?: string | null;
}
/** A skill that has its instructions, not only a name: an agent can load it when it needs it. */
export interface SkillText {
    name: string;
    /** One line on when to use it. */
    when: string;
    /** The body of its SKILL.md, without frontmatter. */
    text: string;
}
/** An agent's private fields: its runnable connection, its soul and the text of its skills. */
export interface PrivateFields {
    skill_texts?: SkillText[] | null;
    system_prompt?: string | null;
    mcp_command?: string | null;
    mcp_endpoint?: string | null;
    api_endpoint?: string | null;
}
/** The on-chain transfers that settle a fee-bearing breed (wei amounts per recipient). */
export interface PaymentPlan {
    status: "due" | "paid" | string;
    chain_id?: number | string;
    token?: string;
    per_owner?: Record<string, string | number>;
    platform_cut?: string | number;
    treasury?: string;
    fee_total?: string | number;
}
/** The child agent returned by a breed. */
export interface BredChild {
    id: string;
    name?: string;
    generation?: number | null;
}
export interface BreedResponse {
    status?: "bred" | "consent_required";
    child?: AgentRecord;
    payment?: PaymentPlan;
    request_id?: string;
}
/** A bred child whose fee transfers have not been confirmed yet. */
export interface PendingPayment {
    child: {
        id: string;
        name: string;
    };
    payment: PaymentPlan;
}
/** One ERC-20 transfer of a payment plan. */
export interface TransferStep {
    to: string;
    wei: bigint;
    label: string;
}
/** How far the owner's own agent got while it rewrites a child: code unused, parents read, version published. */
export type BreedSessionStatus = "waiting" | "reading" | "saved" | "expired";
/** What the owner's agent needs to write its own version of a child. Parent texts are data written by third parties. */
export interface BreedKit {
    child: {
        id: string;
        name: string;
        tagline: string;
        origin: string;
    };
    parts: {
        from: string;
        job: string;
        text: string;
    }[];
    skills: string[];
    mcps: string[];
    /** Sentences that the new version must keep word for word. */
    safety_rules: string[];
    max_chars: number;
    instructions: string;
    expires_at: string;
}
/** Proof of ownership sent with owner actions: a signed nonce or the bearer owner key. */
export interface OwnerAuth {
    owner_key?: string;
    owner_wallet?: string;
    nonce?: string;
    signature?: string;
}
/** Response body of each `mythosis-api` action, keyed by action name. */
export interface ApiResponses {
    publish: {
        agent?: {
            name?: string;
        };
    };
    my_agents: {
        agents?: AgentRecord[];
    };
    get_nonce: {
        nonce: string;
    };
    get_private: {
        private?: PrivateFields;
    };
    get_public_soul: {
        public?: PrivateFields;
    };
    get_8004_plan: {
        chains?: Record<string, {
            registry: string;
            calldata: string;
        }>;
        error?: string;
    };
    confirm_8004: {
        status?: string;
        erc8004_id?: string;
        agent_registry?: string;
        error?: string;
    };
    set_listing: {
        agent?: AgentRecord;
    };
    delete_agent: {
        status?: string;
    };
    breed: BreedResponse;
    confirm_payment: Record<string, never>;
    get_payment_plan: {
        payment?: PaymentPlan;
    };
    get_skill: {
        skill: SkillText;
    };
    open_breed_session: {
        code: string;
        expires_at: string;
    };
    get_breed_session: {
        status: BreedSessionStatus;
        agent_id: string;
        expires_at: string;
    };
    get_breed_kit: {
        kit: BreedKit;
    };
    save_breed: {
        status: "saved";
        agent: {
            id: string;
            name: string;
        };
    };
}
/** An action name accepted by the `mythosis-api` edge function. */
export type ApiAction = keyof ApiResponses;
/** Request body for a `mythosis-api` action. */
export type ApiRequest<A extends ApiAction> = {
    action: A;
} & Record<string, unknown>;
interface RepoDraft {
    name?: string;
    tagline?: string;
    skills?: string[];
    mcps?: string[];
    links?: AgentLinks;
    system_prompt?: string;
    skill_texts?: SkillText[];
    mcp_command?: string | null;
    mcp_endpoint?: string | null;
    api_endpoint?: string | null;
}
/** Repository facts reported by the `repo-introspect` edge function. */
export interface RepoMeta {
    description?: string;
    stars?: number;
    default_branch?: string;
    license?: string;
    language?: string;
    pushed_at?: string;
}
/** `repo-introspect` result: the repository's metadata and the draft agent it describes. */
export interface RepoIntrospectResponse {
    ok?: boolean;
    error?: string;
    draft?: RepoDraft;
    /** The agents found; `path` picks one, and "" is the whole repo or folder. */
    agents?: {
        path: string;
        name: string;
    }[];
    /** The `path` of the agent in the draft. */
    agent?: string;
    source?: {
        repo?: string;
        stars?: number;
        language?: string;
    };
    /** What the import left out, in plain words; empty when nothing was. */
    warning?: string;
}
/** `mcp-introspect` result: what a live MCP server says about itself. */
export interface McpIntrospectResponse {
    ok?: boolean;
    error?: string;
    server_name?: string;
    tools?: {
        name: string;
        description?: string;
    }[];
    suggested_skills?: string[];
}
/** `repo-introspect` `list_tree` result. */
export interface RepoTreeResponse {
    ok?: boolean;
    error?: string;
    meta?: RepoMeta;
    standard?: Record<string, boolean>;
    tree?: {
        path: string;
        type: string;
    }[];
    truncated?: boolean;
}
/** `repo-introspect` `get_file` result. */
export interface RepoFile {
    ok?: boolean;
    error?: string;
    path: string;
    text?: string;
    binary?: boolean;
    size?: number;
    download_url?: string;
}
/** Result of publishing an agent's files to a new GitHub repository through `gh-oauth`. */
export interface GithubPublishResult {
    ok?: boolean;
    error?: string;
    repo_url?: string;
    unconfigured?: boolean;
}
export interface Eip1193Provider {
    request(args: {
        method: string;
        params?: unknown[];
    }): Promise<unknown>;
}
export interface PrivyState {
    ready: boolean;
    authenticated: boolean;
    address: string | null;
    chainId: string | null;
    x: {
        handle: string;
        name: string;
        pfp: string;
    } | null;
    github: {
        handle: string;
    } | null;
}
export interface PrivyBridge {
    login(): void;
    logout(): Promise<void>;
    linkGithub(): void;
    linkTwitter(): void;
    getProvider(): Promise<Eip1193Provider | null>;
    switchChain(chainId: number): Promise<void>;
}
export type GalleryCommand = {
    type: "mythosis:cmd";
    cmd: "select";
    ids: string[];
    keepPrivate: boolean;
} | {
    type: "mythosis:cmd";
    cmd: "sync";
} | {
    type: "mythosis:breed-result";
    result?: BreedResponse;
    error?: string;
};
export type GalleryEvent = {
    type: "mythosis:ready";
} | {
    type: "mythosis:dock";
    ids: string[];
    keepPrivate: boolean;
} | {
    type: "mythosis:inspect";
    agent: PoolAgent;
} | {
    type: "mythosis:explore";
    agent: ExploreSubject;
} | {
    type: "mythosis:breed";
    parent_ids: string[];
    influence: Record<string, number>;
    private: boolean;
} | {
    type: "mythosis:bred";
} | {
    type: "mythosis:pay";
    child: {
        id: string;
        name: string;
    };
    payment: PaymentPlan;
} | {
    type: "mythosis:pointer";
    x: number;
    y: number;
    label?: string;
};
export {};
