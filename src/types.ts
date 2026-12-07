export type BreedingMode = "promiscuous" | "selective";

export interface AgentLinks {
  github?: string;
  website?: string;
  docs?: string;
}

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
  links?: AgentLinks | null;
  created_at?: string | null;
}

export interface PoolAgent {
  n: string;
  tag: string;
  skills: string[];
  mcps: string[];
  cost: number;
  mode: BreedingMode;
  gen: number;
  genType: string;
  parents: string[];
  owner: string;
  ascii: string;
  svg?: string;
  id?: string;
  ownerType?: string;
  xh?: string;
  xp?: string;
  ow?: string;
  ts?: string;
  soul?: string;
  f?: string;
  links?: AgentLinks | null;
  live?: boolean;
  has8004?: boolean;
  hasGh?: boolean;
  isBred?: boolean;
  hasKids?: boolean;
  hasMcp?: boolean;
  published?: boolean;
}

export interface RegistryRow {
  id: number;
  rid: string | null;
  n: string;
  tag: string;
  skill: string;
  skills: string[];
  mcps: string[];
  gen: number;
  mode: BreedingMode;
  cost: number;
  owner: string;
  ascii: string;
  parents: string[];
  xh: string;
  xp: string;
  ow: string;
  handle: string;
  links: AgentLinks | null;
  genType: string;
  ts: string;
}

export interface InspectSubject {
  id?: string;
  n: string;
  mode?: string | null;
  ascii?: string;
  tag?: string | null;
  skills?: string[] | null;
  mcps?: string[] | null;
  owner?: string;
  cost?: number;
  gen?: number;
  genType?: string;
  parents?: string[] | null;
  xh?: string;
  xp?: string;
  ow?: string;
  links?: AgentLinks | null;
}

export interface ExploreSubject {
  id?: string;
  rid?: string | null;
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

export interface PrivateFields {
  system_prompt?: string | null;
  mcp_command?: string | null;
  mcp_endpoint?: string | null;
  api_endpoint?: string | null;
}

export interface PaymentPlan {
  status: "due" | "paid" | string;
  chain_id?: number | string;
  token?: string;
  per_owner?: Record<string, string | number>;
  platform_cut?: string | number;
  treasury?: string;
}

export interface BredChild {
  id: string;
  name?: string;
  generation?: number;
}

interface BreedResponse {
  child?: BredChild;
  payment?: PaymentPlan;
}

export interface PendingPayment {
  child: { id: string; name: string };
  payment: PaymentPlan;
}

export interface TransferStep {
  to: string;
  wei: bigint;
  label: string;
}

export interface OwnerAuth {
  owner_key?: string;
  owner_wallet?: string;
  nonce?: string;
  signature?: string;
}

export interface ApiResponses {
  publish: { agent?: { name?: string } };
  my_agents: { agents?: AgentRecord[] };
  get_nonce: { nonce: string };
  get_private: { private?: PrivateFields };
  get_8004_plan: { chains?: Record<string, { registry: string; calldata: string }>; error?: string };
  confirm_8004: { status?: string; erc8004_id?: string; agent_registry?: string; error?: string };
  set_listing: Record<string, never>;
  delete_agent: { status?: string };
  breed: BreedResponse;
  confirm_payment: Record<string, never>;
}

export type ApiAction = keyof ApiResponses;

export type ApiRequest<A extends ApiAction> = { action: A } & Record<string, unknown>;

interface RepoDraft {
  name?: string;
  tagline?: string;
  skills?: string[];
  mcps?: string[];
  links?: AgentLinks;
  system_prompt?: string;
  mcp_command?: string;
  mcp_endpoint?: string;
}

export interface RepoMeta {
  description?: string;
  stars?: number;
  default_branch?: string;
  license?: string;
  language?: string;
  pushed_at?: string;
}

export interface RepoIntrospectResponse {
  ok?: boolean;
  error?: string;
  draft?: RepoDraft;
  source?: { repo?: string; stars?: number; language?: string };
}

export interface RepoTreeResponse {
  ok?: boolean;
  error?: string;
  meta?: RepoMeta;
  standard?: Record<string, boolean>;
  tree?: { path: string; type: string }[];
  truncated?: boolean;
}

export interface RepoFile {
  ok?: boolean;
  error?: string;
  path: string;
  text?: string;
  binary?: boolean;
  size?: number;
  download_url?: string;
}

export interface GithubPublishResult {
  ok?: boolean;
  error?: string;
  repo_url?: string;
  unconfigured?: boolean;
}

export interface Eip1193Provider {
  request(args: { method: string; params?: unknown[] }): Promise<unknown>;
}

export interface PrivyState {
  ready: boolean;
  authenticated: boolean;
  address: string | null;
  chainId: string | null;
  x: { handle: string; name: string; pfp: string } | null;
  github: { handle: string } | null;
}

export interface PrivyBridge {
  login(): void;
  logout(): Promise<void>;
  linkGithub(): void;
  linkTwitter(): void;
  getProvider(): Promise<Eip1193Provider | null>;
  switchChain(chainId: number): Promise<void>;
}

export type GalleryCommand =
  | { type: "mythosis:cmd"; cmd: "add" | "remove"; name: string }
  | { type: "mythosis:cmd"; cmd: "sync" }
  | { type: "mythosis:breed-result"; result?: BreedResponse; error?: string };

export type GalleryEvent =
  | { type: "mythosis:pool"; pool: PoolAgent[]; live?: boolean }
  | { type: "mythosis:dock"; count?: number; names?: string[] }
  | { type: "mythosis:inspect"; agent: InspectSubject }
  | { type: "mythosis:explore"; agent: ExploreSubject }
  | { type: "mythosis:download"; agent: ExploreSubject; priv?: PrivateFields }
  | { type: "mythosis:breed"; parent_ids: string[] }
  | { type: "mythosis:pay"; child: { id: string; name: string }; payment: PaymentPlan }
  | { type: "mythosis:pointer"; x: number; y: number; label?: string };
