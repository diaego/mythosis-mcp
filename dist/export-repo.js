import { callApi, ownerAuth } from "./api.js";
import { parentName } from "./lineage.js";
const PLUMBING = new Set(["www", "mcp", "api", "app", "server", "sse", "remote"]);
/** The service behind an address, as a server name: `mcp.exa.ai` is exa, not mcp. */
export function hostLabel(url) {
    try {
        const labels = new URL(url).hostname.split(".");
        const names = labels.length > 1 ? labels.slice(0, -1) : labels;
        return names.find((label) => !PLUMBING.has(label)) || names[0] || "remote";
    }
    catch {
        return "remote";
    }
}
/** Builds the mythosis-agent-v1 repository files for an agent the caller owns, soul included. */
export async function exportRepo(agentId) {
    const mine = await callApi("my_agents", { ...(await ownerAuth("my_agents")) });
    const ag = ((mine && mine.agents) || []).find((x) => x.id === agentId);
    if (!ag)
        return { ok: false, error: "agent not found among your agents" };
    const priv = await callApi("get_private", { agent_id: agentId, ...(await ownerAuth("get_private")) });
    const soul = (priv && priv.private && priv.private.system_prompt) || "";
    const conn = (priv && priv.private) || {};
    const slug = String(ag.name || "agent")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 60) || "mythosis-agent";
    const manifest = {
        standard: "mythosis-agent-v1",
        name: ag.name,
        tagline: ag.tagline || "",
        skills: ag.skills || [],
        mcps: ag.mcps || [],
        connect: { mcp_endpoint: conn.mcp_endpoint || null, mcp_command: conn.mcp_command || null, api_endpoint: conn.api_endpoint || null },
        lineage: (ag.generation || 0) > 0
            ? {
                generation: ag.generation,
                breed_type: ag.breed_type || "cross",
                parents: (ag.parents || []).map(parentName).filter((name) => Boolean(name)),
            }
            : { generation: 0, breed_type: "genesis" },
        links: ag.links || null,
        mythosis: { id: ag.id, network: "https://mythosis.dev", erc8004: ag.erc8004_id ? { agentId: ag.erc8004_id, agentRegistry: ag.erc8004_registry } : null },
    };
    const badge = `[![Breed on MYTHOSIS](https://img.shields.io/badge/MYTHOSIS-breed_this_agent-0a0a0a?style=flat-square)](https://mythosis.dev/?a=${ag.id})`;
    const parentNames = (ag.parents || []).map(parentName).filter((name) => Boolean(name));
    const run = conn.mcp_command
        ? "```bash\n" + conn.mcp_command + "\n```"
        : conn.mcp_endpoint
            ? "Remote MCP: `" + conn.mcp_endpoint + "`"
            : "_No connection — adopt the Soul below in any LLM._";
    const mcpServers = {};
    const lines = (text) => String(text || "")
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);
    const serverName = (name) => {
        const base = name
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-+|-+$/g, "") || slug;
        let key = base;
        for (let n = 2; mcpServers[key]; n++)
            key = base + "-" + n;
        return key;
    };
    for (const line of lines(conn.mcp_command)) {
        const [command = "npx", ...args] = line.split(/\s+/);
        const last = args.filter((x) => !x.startsWith("-")).pop() || slug;
        mcpServers[serverName(/^https?:/.test(last) ? hostLabel(last) : last.replace(/^.*\//, ""))] = { command, args };
    }
    for (const url of lines(conn.mcp_endpoint))
        mcpServers[serverName(hostLabel(url))] = { type: "http", url };
    const texts = (priv && priv.private && priv.private.skill_texts) || [];
    const used = new Set();
    const skillFiles = {};
    const skillIndex = [];
    for (const t of texts) {
        if (!t || !t.name || !t.text)
            continue;
        const base = String(t.name)
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-+|-+$/g, "")
            .slice(0, 64)
            .replace(/-+$/g, "") || "skill";
        let sl = base;
        for (let n = 2; used.has(sl); n++)
            sl = base.slice(0, 64 - String(n).length - 1) + "-" + n;
        used.add(sl);
        const path = ".claude/skills/" + sl + "/SKILL.md";
        skillFiles[path] = "---\nname: " + sl + "\ndescription: " + JSON.stringify(t.when || t.name) + "\n---\n\n" + t.text + "\n";
        skillIndex.push({ name: t.name, when: t.when || "", path });
    }
    if (skillIndex.length)
        manifest.skill_texts = skillIndex;
    const files = {
        "AGENTS.md": "# AGENTS.md — " +
            ag.name +
            "\n\n" +
            (ag.tagline || "") +
            "\n\nAn autonomous agent from the [MYTHOSIS](https://mythosis.dev) breeding network. Any coding agent or LLM in this repo: the **Soul** below IS this agent — adopt it.\n\n## Skills\n" +
            ((ag.skills || []).map((x) => "- " + x).join("\n") || "- (none)") +
            "\n\n## Tools / MCPs\n" +
            ((ag.mcps || []).length ? (ag.mcps ?? []).map((x) => "- " + x).join("\n") : "_none_") +
            "\n\n## Run it\n" +
            run +
            "\n\n## Soul (system prompt)\n\n" +
            soul +
            "\n\n## Lineage\n" +
            (parentNames.length ? "Generation " + ag.generation + " — bred from **" + parentNames.join(" × ") + "** on MYTHOSIS." : "Genesis agent.") +
            "\n",
        "CLAUDE.md": "@AGENTS.md\n",
        "mythosis.agent.json": JSON.stringify(manifest, null, 2) + "\n",
        "README.md": "# " +
            ag.name +
            "\n\n" +
            badge +
            "\n\n" +
            (ag.tagline || "") +
            "\n\n" +
            "An agent from the [MYTHOSIS](https://mythosis.dev) breeding network" +
            ((ag.generation || 0) > 0
                ? " — generation " + ag.generation + " " + (ag.breed_type || "cross") + ", bred from **" + parentNames.join(" × ") + "**."
                : " (genesis).") +
            "\n\n## Skills\n" +
            (ag.skills || []).map((x) => "- " + x).join("\n") +
            (conn.mcp_command ? "\n\n## Run\n```bash\n" + conn.mcp_command + "\n```" : "") +
            "\n\n## The mythosis-agent-v1 standard\n`AGENTS.md` (LLM-native instructions, loaded by `CLAUDE.md`) · `mythosis.agent.json` (manifest) · `README.md` · optional `.mcp.json` and `.claude/skills/<skill>/SKILL.md`. Import any such repo back on mythosis.dev with one link: `https://mythosis.dev/?import=<org>/<repo>`.\n",
        LICENSE: "MIT License\n\nAgent exported from the MYTHOSIS network (https://mythosis.dev). Do anything; no warranty.\n",
        ...skillFiles,
        ...(Object.keys(mcpServers).length ? { ".mcp.json": JSON.stringify({ mcpServers }, null, 2) + "\n" } : {}),
    };
    return {
        ok: true,
        slug,
        files,
        gh_command: "gh repo create " + slug + " --public --source . --push",
        how: "mkdir " + slug + " && write each file, git init + commit, then run gh_command (needs the GitHub CLI authed as YOUR account).",
    };
}
