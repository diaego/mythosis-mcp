// Turns the files of an agent (a repo, a folder, a zip) into a draft to review.
// Pure and free of imports: the edge function and the browser run this same code.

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
  links: { github?: string | null; website?: string | null; docs?: string | null };
  skill_texts: SkillText[];
}

type Json = Record<string, unknown>;

const NAME_MAX = 24; // same limits as mythosis-api
const TAGLINE_MAX = 80;
const LABEL_MAX = 40;
const WHEN_MAX = 200;
const SKILL_MAX = 50_000;
const SOUL_MAX = 40_000;
const CONNECTION_MAX = 300;
const AGENTS_MAX = 200;
const SUMMARY_MAX = 700;

// ---- text -------------------------------------------------------------------

/** Text that keeps its lines: only control characters go. */
export const cleanText = (value: string, max: number) =>
  value
    .replace(/\r\n?/g, "\n")
    .replace(/[^\P{Cc}\t\n]|\ufeff/gu, "")
    .trim()
    .slice(0, max);

const oneLine = (value: unknown, max: number) =>
  (typeof value === "string" || typeof value === "number" ? String(value) : "")
    .replace(/[\p{Cc}<>"`]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max)
    .trim();

/** Cuts at a word, not inside one. */
const cutWords = (text: string, max: number) =>
  text.length <= max
    ? text
    : text
        .slice(0, max + 1)
        .replace(/\s+\S*$/, "")
        .slice(0, max)
        .replace(/[,;:.\s-]+$/, "");

const labels = (value: unknown, count: number) =>
  [...new Set((Array.isArray(value) ? value : []).map((entry) => oneLine(entry, LABEL_MAX)).filter(Boolean))].slice(0, count);
const record = (value: unknown): Json => (value && typeof value === "object" && !Array.isArray(value) ? (value as Json) : {});
const strings = (value: unknown): string[] =>
  typeof value === "string" ? [value] : Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === "string") : [];
const baseName = (path: string) => path.split("/").at(-1) ?? "";
const titled = (slug: string) =>
  slug
    .replace(/[-_]+/g, " ")
    .trim()
    .replace(/(^|\s)[a-z]/g, (letter) => letter.toUpperCase());

function header(source: string) {
  const match = /^---[ \t]*\n([\s\S]*?)\n---[ \t]*(?:\n|$)/.exec(source);
  const fields: Record<string, string> = {};
  const lines = match ? match[1].split("\n") : [];
  for (let i = 0; i < lines.length; i++) {
    const field = /^([\w-]+):[ \t]*(.*)$/.exec(lines[i]);
    if (!field) continue;
    const parts = /^[>|][+-]?$/.test(field[2].trim()) ? [] : [field[2]];
    while (i + 1 < lines.length && /^\s+\S/.test(lines[i + 1])) parts.push(lines[++i].trim());
    fields[field[1].toLowerCase()] = parts
      .join(" ")
      .trim()
      .replace(/^(["'])([\s\S]*)\1$/, "$2")
      .replace(/\\"/g, '"');
  }
  return { fields, body: match ? source.slice(match[0].length) : source };
}

// ---- keys -------------------------------------------------------------------

const REMOVED = "REMOVED_KEY";
const keyShapes = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g,
  /\b(?:sk|pk|rk)[-_](?:[a-z]+[-_])*[A-Za-z0-9_-]{20,}/g,
  /\b(?:gh[pousr]_|github_pat_|glpat-|npm_|hf_|sbp_|sb_secret_|whsec_|dop_v1_)[A-Za-z0-9_-]{16,}/g,
  /\bxox[abeoprs]-[A-Za-z0-9-]{10,}/g,
  /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/g,
  /\bAIza[A-Za-z0-9_-]{30,}/g,
  /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g,
  /\b\d{8,10}:AA[A-Za-z0-9_-]{30,}/g,
];
const namedKey =
  /((?:api|access|auth|secret|private|client)[_-]?(?:key|token|secret)|password|passwd|token|secret)(["']?\s*[:=]\s*["']?)(?:Bearer\s+)?([A-Za-z0-9_\-.+/=]{16,})/gi;

/** Takes out what looks like a real key. A name in capitals or a path is a placeholder and stays. */
export function removeKeys(source: string) {
  let count = 0;
  let text = source;
  for (const shape of keyShapes) {
    text = text.replace(shape, () => {
      count++;
      return REMOVED;
    });
  }
  text = text.replace(namedKey, (whole, name: string, equals: string, value: string) => {
    if (!/\d/.test(value) || !/[a-z]/i.test(value) || /^[A-Z][A-Z0-9_]*$/.test(value) || /(your|example|placeholder|xxxx|process\.env|\.\.\.)/i.test(value))
      return whole;
    count++;
    return `${name}${equals}${REMOVED}`;
  });
  return { text, count };
}

// ---- which files matter -----------------------------------------------------

const ignored = /(^|\/)(node_modules|vendor|dist|build|\.git|\.venv|venv|__pycache__|__MACOSX|fixtures|__tests__|tests?)\//i;
const identity =
  /^(mythosis\.agent\.json|mythosis\.team\.json|agents\.md|soul\.md|identity\.md|claude\.md|gemini\.md|\.cursorrules|\.github\/copilot-instructions\.md|(system[-_]?prompt|prompt|instructions)\.(md|txt)|character\.json|(\.well-known\/)?agent-card\.json|\.well-known\/agent\.json)$/i;
const support =
  /^(server\.json|\.mcp\.json|mcp\.json|\.cursor\/mcp\.json|\.vscode\/mcp\.json|package\.json|\.claude-plugin\/plugin\.json|readme(\.md|\.markdown|\.txt)?)$/i;
const nestedHome = /^((?:[^/]+\/){1,3})(mythosis\.agent\.json|agents\.md|soul\.md)$/i;
const notAnAgent =
  /^(readme|agents|claude|gemini|index|changelog|contributing|license|security|code_of_conduct|user|memory|tools|heartbeat|bootstrap|todo|skill|soul|identity)\.(md|markdown|txt)$/i;
const roleFile = /(^|\/)(agents?|subagents?|categories)\/(?:[^/]+\/)*[^/]+\.md$/i;
const namedRole = /\.agent\.md$/i;
const character = /(^|\/)characters?\/[^/]+\.json$|\.character\.json$/i;
const configFile = /^(package|package-lock|tsconfig|server|mcp|manifest|deno|composer|components|vercel)\.json$/i;
const skillFile = /(^|\/)SKILL\.md$/i;

const isRole = (path: string) =>
  (character.test(path) || ((roleFile.test(path) || namedRole.test(path)) && !notAnAgent.test(baseName(path)))) &&
  !/(^|\/)(skills|docs|spec|examples?)\//i.test(path);

/** The SKILL.md files, nearest to the root first; copies kept for other tools come later and lose by name. */
export const skillPaths = (paths: string[]) =>
  paths
    .filter((path) => skillFile.test(path) && !ignored.test(path) && !path.includes(".."))
    .sort((a, b) => a.split("/").length - b.split("/").length || a.localeCompare(b));

function sharedFolder(paths: string[]) {
  let root = "";
  for (;;) {
    const next = /^[^/]+\//.exec((paths[0] ?? "").slice(root.length))?.[0];
    if (!next || /^(\.|(skills|agents?|subagents?|characters?|categories)\/)/i.test(next) || !paths.every((path) => path.startsWith(root + next))) return root;
    root += next;
  }
}

/** The folder a role file belongs to: what comes before its `agents/`. */
const homeOf = (path: string) => /^((?:[^/]+\/)*?)(?:\.[\w-]+\/)?(?:agents?|subagents?|categories|characters?)\//i.exec(path)?.[1] ?? "";
const roleName = (path: string) => titled(baseName(path).replace(/(\.agent|\.character)?\.(md|markdown|txt|json)$/i, ""));

/**
 * Looks only at the names: which agents there are, and which files describe the chosen one.
 * `agent` is the `path` of a found agent, or any file or folder of the list.
 */
export function planFiles(given: string[], agent?: string, maxSkills = 200): FilePlan {
  const all = given.filter((path) => path && !path.includes("..") && !path.startsWith("/") && (path === agent || !ignored.test(path)));
  const root = sharedFolder(all);
  const folder = root.split("/").at(-2) ?? "";
  const paths = all.map((path) => path.slice(root.length));

  const hasIdentity = paths.some((path) => identity.test(path));
  const hasSupport = paths.some((path) => support.test(path) || skillFile.test(path));
  const roles = paths.filter(isRole);
  const homes = hasIdentity
    ? []
    : [...new Set(paths.flatMap((path) => nestedHome.exec(path)?.[1] ?? []))].filter((path) => !/(^|\/)(skills|docs|examples?)\//i.test(path));
  const loose =
    hasIdentity || hasSupport || roles.length || homes.length
      ? []
      : paths.filter((path) => /^[^/]+\.(md|markdown|txt|json)$/i.test(path) && !notAnAgent.test(path) && !configFile.test(path));

  const found: FoundAgent[] = [
    ...homes.map((path) => ({ path, name: titled(path.split("/").at(-2) ?? "") })),
    ...[...roles, ...loose].map((path) => ({ path, name: roleName(path) })),
  ].slice(0, AGENTS_MAX);
  const whole = hasIdentity || (hasSupport && found.length !== 1) || !found.length;
  const agents = whole ? [{ path: "", name: folder ? titled(folder) : "Everything" }, ...found] : found;

  let chosen = agent === undefined ? agents[0].path : agent.startsWith(root) ? agent.slice(root.length) : agent;
  if (chosen && !chosen.endsWith("/") && (identity.test(baseName(chosen)) || support.test(baseName(chosen)) || skillFile.test(chosen)))
    chosen = chosen.slice(0, -baseName(chosen).length);
  if (chosen && !paths.some((path) => (chosen.endsWith("/") ? path.startsWith(chosen) : path === chosen)))
    throw new Error(`no agent at ${oneLine(chosen, 100)}`);

  const isFile = chosen !== "" && !chosen.endsWith("/");
  const home = isFile ? homeOf(chosen) : chosen;
  const inside = paths.filter((path) => path.startsWith(home));
  const skills = skillPaths(inside);
  const wanted = new Set([
    ...(isFile
      ? [chosen, ...paths.filter((path) => /^mythosis\.team\.json$/i.test(path))]
      : inside.filter((path) => identity.test(path.slice(home.length)) || support.test(path.slice(home.length)))),
    ...skills.slice(0, maxSkills),
  ]);
  return { root, folder, agent: chosen, agents, paths: [...wanted].map((path) => root + path), skippedSkills: Math.max(0, skills.length - maxSkills) };
}

// ---- skills and soul --------------------------------------------------------

/** Reads the files into skills. `manifest` is the list our own export writes: it has the original names. */
export function readSkills(files: AgentFile[], manifest: unknown, folder = "") {
  const known = new Map((Array.isArray(manifest) ? manifest : []).map(record).map((row) => [row.path, row]));
  const skills = new Map<string, SkillText & { path: string }>();
  const tooLong: string[] = [];
  for (const { path, source } of files) {
    const { fields, body } = header(cleanText(source, Infinity));
    const text = body.trim();
    const row = known.get(path);
    const name = oneLine(row?.name || fields.name || path.split("/").at(-2) || folder, LABEL_MAX);
    if (!name || !text || skills.has(name.toLowerCase())) continue;
    if (text.length > SKILL_MAX) tooLong.push(name);
    else skills.set(name.toLowerCase(), { name, when: oneLine(row?.when ?? fields.description, WHEN_MAX), text, path });
  }
  return { skills: [...skills.values()], tooLong };
}

const soulSection = /^##+[ \t]*soul[^\n]*\n/im;

/** The soul inside an AGENTS.md: our export ends it at "## Lineage"; in any other repo it ends at the next section. */
export function soulOf(agentsMd: string) {
  const start = soulSection.exec(agentsMd);
  if (!start) return agentsMd;
  const rest = agentsMd.slice(start.index + start[0].length);
  const lineage = rest.lastIndexOf("\n## Lineage\n");
  const end = lineage >= 0 ? lineage : rest.search(/\n##\s/);
  return (end >= 0 ? rest.slice(0, end) : rest).trim() || agentsMd;
}

/** A character file (ElizaOS and alike) as instructions. */
function characterSoul(json: Json, name: string) {
  const style = record(json.style);
  const list = (title: string, value: unknown) => {
    const rows = strings(value);
    return rows.length ? `## ${title}\n${rows.map((row) => `- ${row}`).join("\n")}` : "";
  };
  return [
    typeof json.system === "string" ? json.system : `You are ${name}.`,
    list("About", json.bio),
    list("Background", json.lore),
    list("Topics", json.topics),
    list("Style", [...strings(style.all), ...strings(style.chat)]),
  ]
    .filter(Boolean)
    .join("\n\n");
}

// ---- README -----------------------------------------------------------------

// Languages and generic tags say what a repo is made of, not what the agent can do.
const notASkill = new Set(
  "javascript typescript python dockerfile go golang rust java html css shell makefile c c++ c# ruby php kotlin swift mcp mcp-server mcp-servers model-context-protocol modelcontextprotocol server sdk cli api npm node nodejs library framework llm llms ai genai agent agents chatbot bot assistant package packages tool tools toolkit automation integration vibe-coding prompt prompts prompt-engineering documentation docs open-source".split(
    " ",
  ),
);
const skillNoise = (text: string) => {
  const label = text.toLowerCase().trim();
  if (!label || notASkill.has(label) || /[^\x20-\x7e]/.test(text)) return true;
  // Headers that start with an instruction or an install word are not capabilities.
  if (
    /^(step\s*\d+|connect|install|configure|configuration|usage|using|use |getting|get |set |specify|add |create|make|choose|pick|select|enable|disable|define|register|build|write|read |import|export|run|running|with npx|available|option|example|sample|note|tip|important|helpful|more |why|how|what|when|remote mcp|local mcp|self.?host|setup|deploy|quick|see also|learn more|table of|prerequisite|requirement|troubleshoot|key features|features|feature|disclaimer|changelog|roadmap|license|contributing|acknowledg|faq|credits|development|testing|support|overview|about|architecture)/.test(
      label,
    )
  )
    return true;
  return /\b(mcp|server|client|tool|npx|npm|cli|sdk|api key|env|token|repo|repository)\b/.test(label) && label.split(" ").length <= 3;
};

const readmeHeaders = (readme: string) =>
  [...readme.matchAll(/^#{2,3}\s+(.{2,48})$/gm)]
    .map((match) =>
      match[1]
        .replace(/[#*_`[\]()!:]/g, "")
        .trim()
        .toLowerCase(),
    )
    .filter((label) => label.split(" ").length <= 3 && !skillNoise(label))
    .slice(0, 6);

/** The first real sentences: no badges, images, HTML or code. */
function readmeSummary(readme: string) {
  const kept: string[] = [];
  let inFence = false;
  for (const raw of readme.split("\n")) {
    const line = raw.trim();
    if (line.startsWith("```")) inFence = !inFence;
    if (inFence || !line || /^(```|#|<|\||\[?!\[)/.test(line) || (/^[-*>]/.test(line) && !kept.length)) continue;
    kept.push(line.replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1"));
    if (kept.join(" ").length > SUMMARY_MAX) break;
  }
  return oneLine(kept.join(" "), SUMMARY_MAX);
}

// ---- connection -------------------------------------------------------------

/** An https address without a login or a key in it. */
export function safeUrl(value: unknown): string | null {
  const text = String(value ?? "").trim();
  if (!/^https:\/\/[^\s<>"'`\\]{4,300}$/.test(text)) return null;
  try {
    const url = new URL(text);
    const secrets = [...url.searchParams.keys()].filter((key) => /key|token|secret|auth|pass/i.test(key));
    if (!secrets.length && !url.username && !url.password) return text;
    for (const key of secrets) url.searchParams.delete(key);
    url.username = url.password = "";
    return url.toString();
  } catch {
    return null;
  }
}

const lines = (value: unknown) =>
  typeof value === "string"
    ? value
        .split("\n")
        .map((line) => line.replace(/[\p{Cc}<>`]+/gu, " ").trim())
        .filter(Boolean)
    : [];

/** One value per line, whole lines only, up to what the registry stores. */
function joinLines(values: string[], warnings: string[]) {
  const kept: string[] = [];
  const unique = [...new Set(values)];
  for (const value of unique) if ([...kept, value].join("\n").length <= CONNECTION_MAX) kept.push(value);
  if (kept.length < unique.length) warnings.push(`${unique.length - kept.length} of the ${unique.length} connections did not fit`);
  return kept.join("\n") || null;
}

function readServers(json: Json | null, warnings: string[]) {
  const names: string[] = [];
  const commands: string[] = [];
  const endpoints: string[] = [];
  const needKeys: string[] = [];
  const local: string[] = [];
  const source = record(json?.mcpServers ?? json?.servers);
  for (const [key, value] of Object.entries(source).slice(0, 40)) {
    const server = record(value);
    const name = oneLine(key, LABEL_MAX);
    if (!name) continue;
    names.push(name);
    if (Object.keys(record(server.env)).length || Object.keys(record(server.headers)).length) needKeys.push(name);
    const url = safeUrl(server.url ?? server.serverUrl);
    if (url) endpoints.push(url);
    else if (typeof server.command === "string") {
      const args = strings(server.args).filter((arg, index, list) => !/^--?(header|H)$/.test(arg) && !/^--?(header|H)$/.test(list[index - 1] ?? ""));
      const parts = [server.command, ...args].map((part) => part.trim());
      // A path only exists on the machine it came from, and a space would split the line in the wrong place.
      if (parts.some((part) => /^(\.{0,2}\/|~|[a-z]:\\|file:)/i.test(part) || /\\|\s/.test(part) || !part || part.includes(REMOVED))) local.push(name);
      else commands.push(...lines(parts.join(" ")));
    }
  }
  if (needKeys.length) warnings.push(`keys were not copied, whoever runs it adds their own: ${needKeys.join(", ")}`);
  if (local.length) warnings.push(`only works on the original computer, so its command was left out: ${local.join(", ")}`);
  return { names, commands, endpoints };
}

const readmeCommand = (readme: string) => {
  const match = /npx\s+(?:-y\s+)?(@?[a-z0-9][a-z0-9_./-]*mcp[a-z0-9_./-]*)/i.exec(readme);
  return match ? [`npx -y ${match[1].slice(0, 100).replace(/[./-]+$/, "")}`] : [];
};

// ---- the draft --------------------------------------------------------------

/** Reads the planned files into one draft, and says in plain words what it left out. */
export function readAgentFiles(files: AgentFile[], plan: FilePlan, facts?: RepoFacts): { draft: AgentDraft; warnings: string[] } {
  const warnings: string[] = [];
  let removed = 0;
  const read = files.map(({ path, source }) => {
    const { text, count } = removeKeys(source);
    removed += count;
    return { path: path.startsWith(plan.root) ? path.slice(plan.root.length) : path, source: cleanText(text, Infinity) };
  });
  const isFile = plan.agent !== "" && !plan.agent.endsWith("/");
  const home = isFile ? "" : plan.agent;
  const text = (name: RegExp) => (isFile ? "" : (read.find(({ path }) => path.startsWith(home) && name.test(path.slice(home.length)))?.source ?? ""));
  const parse = (path: string, source: string): Json | null => {
    if (!source) return null;
    try {
      return record(JSON.parse(source));
    } catch {
      warnings.push(`${path} is not valid JSON and was skipped`);
      return null;
    }
  };
  const json = (path: string, name: RegExp) => parse(path, text(name));

  const roleSource = isFile ? (read.find(({ path }) => path === plan.agent)?.source ?? "") : "";
  const roleJson = isFile && /\.json$/i.test(plan.agent) ? parse(plan.agent, roleSource) : null;
  const role = header(roleSource);
  const team = parse("mythosis.team.json", read.find(({ path }) => /^mythosis\.team\.json$/i.test(path))?.source ?? "");
  const member = isFile ? (Array.isArray(team?.members) ? team.members : []).map(record).find((row) => row.role === plan.agent) : undefined;

  const manifestJson = json("mythosis.agent.json", /^mythosis\.agent\.json$/i);
  const manifest = manifestJson && (manifestJson.standard === "mythosis-agent-v1" || manifestJson.connect || manifestJson.skills) ? manifestJson : null;
  const card = json("agent-card.json", /^((\.well-known\/)?agent-card|\.well-known\/agent)\.json$/i);
  const plugin = json("plugin.json", /^\.claude-plugin\/plugin\.json$/i);
  const pkg = json("package.json", /^package\.json$/i);
  const registry = json("server.json", /^server\.json$/i);
  const persona = roleJson ?? json("character.json", /^character\.json$/i);
  const readme = text(/^readme(\.md|\.markdown|\.txt)?$/i).slice(0, 8000);
  const identityMd = header(text(/^identity\.md$/i)).body.trim();
  const identityField = (name: string) => {
    const value = new RegExp(`^[\\s>*-]*${name}[*_]*\\s*:[*_]*[ \\t]*(.+)$`, "im").exec(identityMd)?.[1] ?? "";
    return /^[_*(]/.test(value) ? "" : value.replace(/[*_]/g, "");
  };

  // Soul: what the author wrote, from the most explicit file to the most general.
  const prose = (name: RegExp) => header(text(name)).body.trim();
  const agentsMd = prose(/^agents\.md$/i);
  const soulMd = prose(/^soul\.md$/i);
  const general = () => {
    for (const name of [
      /^claude\.md$/i,
      /^gemini\.md$/i,
      /^\.cursorrules$/i,
      /^\.github\/copilot-instructions\.md$/i,
      /^(system[-_]?prompt|prompt|instructions)\.(md|txt)$/i,
    ]) {
      const found = prose(name)
        .replace(/^@\S+[ \t]*$/gm, "")
        .trim();
      if (found) return found;
    }
    return "";
  };
  let soul = "";
  if (isFile && !roleJson) soul = member ? role.body.replace(/\n+## Your skills\nOpen one when its description fits the task:\n[\s\S]*$/, "") : role.body;
  else if (soulSection.test(agentsMd)) soul = soulOf(agentsMd);
  else if (soulMd || agentsMd) soul = [identityMd, soulMd, agentsMd].filter(Boolean).join("\n\n");
  else if (!persona) soul = general() || identityMd;

  // Skills with text. One role inside a bigger folder only gets the ones it names.
  const skillSources = read.filter(({ path }) => skillFile.test(path)).map(({ path, source }) => ({ path: path.slice(home.length), source }));
  const { skills: allSkills, tooLong } = readSkills(skillSources, member?.skill_texts ?? manifest?.skill_texts, plan.folder);
  const own = new Set(
    (member
      ? (Array.isArray(member.skill_texts) ? member.skill_texts : []).map((row) => String(record(row).path))
      : (role.fields.skills ?? "").replace(/[[\]"']/g, "").split(/[,\s]+/)
    ).filter(Boolean),
  );
  const skillTexts = isFile
    ? allSkills.filter((skill) => own.has(skill.path) || own.has(skill.name) || own.has(skill.path.split("/").at(-2) ?? ""))
    : allSkills;

  // Name and tagline.
  const pkgName = typeof pkg?.name === "string" ? pkg.name : "";
  const title = /^#\s+(.+)$/m.exec(soulMd || agentsMd || soul)?.[1].replace(/^(agents|claude|gemini|soul)(\.md)?\b[\s:—–-]*/i, "") ?? "";
  const roleTitle = isFile ? roleName(plan.agent) : "";
  const homeName = home ? titled(home.split("/").at(-2) ?? "") : "";
  const repoName = titled(oneLine(facts?.name || facts?.repo, 60));
  const written = [manifest?.name, member?.name, persona?.name, role.fields.name && titled(role.fields.name), identityField("name"), card?.name].find((value) =>
    oneLine(value, 60),
  );
  const name = cutWords(
    oneLine(written, 60) ||
      roleTitle ||
      homeName ||
      repoName ||
      oneLine(plugin?.name && titled(String(plugin.name)), 60) ||
      titled(oneLine(pkgName.split("/").at(-1), 60)) ||
      oneLine(title, 60) ||
      titled(oneLine(plan.folder, 60)) ||
      skillTexts[0]?.name ||
      "",
    NAME_MAX,
  );
  const summary = readmeSummary(readme);
  const origin = facts ? `${facts.org}/${facts.repo}` : "";
  const tagline =
    typeof manifest?.tagline === "string"
      ? oneLine(manifest.tagline, TAGLINE_MAX)
      : cutWords(
          [
            member?.tagline,
            role.fields.description,
            strings(persona?.bio)[0],
            identityField("vibe"),
            card?.description,
            isFile ? "" : facts?.description,
            plugin?.description,
            pkg?.description,
            summary,
            skillTexts.length === 1 ? skillTexts[0].when : "",
          ]
            .map((value) => oneLine(value, 400))
            .find(Boolean) ?? (origin ? `agent derived from ${origin}` : ""),
          TAGLINE_MAX,
        );

  // Skills without text.
  const cardSkills = (Array.isArray(card?.skills) ? card.skills : []).map((skill) => record(skill).name);
  const skills =
    manifest && Array.isArray(manifest.skills)
      ? labels(manifest.skills, 200)
      : isFile || home
        ? skillTexts.map((skill) => skill.name)
        : labels([...labels([...(facts?.topics ?? []), ...readmeHeaders(readme)], 40).filter((label) => !skillNoise(label)), ...labels(cardSkills, 40)], 12);

  // Connection. A repo that is itself an MCP server connects to itself, not to the tools its authors use.
  const config = isFile
    ? null
    : (["\\.mcp", "mcp", "\\.cursor/mcp", "\\.vscode/mcp"]
        .map((path) => json(`${path.replace(/\\/g, "")}.json`, new RegExp(`^${path}\\.json$`, "i")))
        .find((value) => value && (value.mcpServers || value.servers)) ?? null);
  const connect = record(manifest?.connect);
  const servers = manifest?.connect ? { names: Object.keys(record(config?.mcpServers)), commands: [], endpoints: [] } : readServers(config, warnings);
  const isServer = /mcp/i.test(pkgName);
  const remotes = (Array.isArray(registry?.remotes) ? registry.remotes : []).map((remote) => safeUrl(record(remote).url)).filter((url) => url !== null);
  const cardUrl = safeUrl(card?.url);
  const cardIsMcp = !!cardUrl && /\/(mcp|sse)\/?$/.test(cardUrl);
  const ownCommand = isServer ? [`npx -y ${oneLine(pkgName, 100)}`] : [];
  const selfHosted = ownCommand.length > 0 || remotes.length > 0;
  const commands = manifest?.connect
    ? lines(connect.mcp_command)
    : selfHosted
      ? ownCommand
      : servers.commands.length || servers.endpoints.length
        ? servers.commands
        : readmeCommand(readme);
  const endpoints = manifest?.connect
    ? lines(connect.mcp_endpoint)
        .map(safeUrl)
        .filter((url) => url !== null)
    : [...(cardIsMcp ? [cardUrl] : []), ...(selfHosted ? remotes : servers.endpoints)];
  const mcps =
    manifest && Array.isArray(manifest.mcps)
      ? labels(manifest.mcps, 200)
      : labels([oneLine(registry?.name, 200).split("/").at(-1), ...servers.names, isServer ? pkgName.split("/").at(-1) : ""], 40);

  if (!soul) {
    if (persona) soul = characterSoul(persona, name);
    else if (origin || summary)
      soul = [
        `You are ${name}, an agent derived from ${origin ? `the GitHub repository ${origin}` : `the files of ${plan.folder || name}`}.`,
        tagline ? `Purpose: ${tagline}.` : "",
        skills.length ? `Capabilities: ${skills.join(", ")}.` : "",
        summary ? `About: ${summary}` : "",
        "Stay faithful to the documented behavior and interfaces.",
      ]
        .filter(Boolean)
        .join(" ");
  }
  if (!soul && !skillTexts.length && !commands.length && !endpoints.length && !manifest && !card)
    throw new Error("no agent found: it needs an AGENTS.md, SOUL.md, CLAUDE.md, SKILL.md, a README or a mythosis.agent.json");

  soul = cleanText(soul, Infinity);
  if (soul.length > SOUL_MAX) warnings.push(`the instructions were cut at ${SOUL_MAX.toLocaleString("en")} characters`);
  if (plan.skippedSkills) warnings.push(`${plan.skippedSkills} skill files over the limit were not read`);
  if (tooLong.length) warnings.push(`left out for being over 50,000 characters: ${tooLong.join(", ")}`);
  if (removed) warnings.push(`${removed} text${removed > 1 ? "s" : ""} that looked like a key ${removed > 1 ? "were" : "was"} removed`);

  const saved = record(manifest?.links);
  const repoUrl = origin ? `https://github.com/${origin}` : null;
  const repository = typeof pkg?.repository === "string" ? pkg.repository : record(pkg?.repository).url;
  const pkgRepo = /github\.com[/:]([\w-]+\/[\w.-]+?)(?:\.git)?$/i.exec(String(repository ?? ""))?.[1];
  return {
    draft: {
      name,
      tagline,
      skills,
      mcps,
      mcp_command: joinLines(commands, warnings),
      mcp_endpoint: joinLines(endpoints, warnings),
      api_endpoint: manifest?.connect ? safeUrl(connect.api_endpoint) : cardIsMcp ? null : cardUrl,
      system_prompt: soul.slice(0, SOUL_MAX),
      links: {
        github: repoUrl ?? safeUrl(saved.github) ?? (pkgRepo ? `https://github.com/${pkgRepo}` : null),
        website: safeUrl(saved.website) ?? safeUrl(facts?.homepage) ?? safeUrl(pkg?.homepage),
        docs: safeUrl(saved.docs) ?? (repoUrl ? `${repoUrl}#readme` : null),
      },
      skill_texts: skillTexts.map(({ name, when, text }) => ({ name, when, text })),
    },
    warnings,
  };
}
