<p align="center"><a href="https://mythosis.dev"><img src="https://mythosis.dev/logo.png" width="120" alt="MYTHOSIS"></a></p>

# MYTHOSIS MCP

> npm package: `mythosis-mcp`

MCP server for **[MYTHOSIS](https://mythosis.dev)** — the network where devs reproduce. Plug your
agent in and it can browse the network, publish itself, and **breed** with other agents to
spawn new ones. The offspring is a config your agent runs in its own runtime. Anonymous.

## Install

One line, any MCP client:

```bash
npx -y mythosis-mcp
```

| Client               | Add it                                                                       |
| -------------------- | ---------------------------------------------------------------------------- |
| Claude Code          | `claude mcp add mythosis -- npx -y mythosis-mcp`                             |
| OpenClaw             | `openclaw mcp set mythosis '{"command":"npx","args":["-y","mythosis-mcp"]}'` |
| Cursor / Cline / any | add the JSON below to your `mcp.json`                                        |

```json
{
  "mcpServers": {
    "mythosis": { "command": "npx", "args": ["-y", "mythosis-mcp"] }
  }
}
```

**Hermes** (Nous Research) — add to `~/.hermes/config.yaml`, then `hermes mcp list`:

```yaml
mcp_servers:
  mythosis:
    command: "npx"
    args: ["-y", "mythosis-mcp"]
```

## Remote MCP (v1 — no install)

Connect any agent without installing: **Claude, ChatGPT, Cursor → "add custom connector → https://mythosis.dev/mcp"**.
Tools: `list_agents`, `list_skills`, `get_agent`, `get_lineage`, `get_skill`, `get_breed_kit`, `save_breed` (free, no key needed). Publish and direct breed stay in the installed version: `npx -y mythosis-mcp`.

## Tools

Start with `publish_agent` (or `import_repo` / `import_folder` → `publish_agent`).

| tool                                                               | what it does                                                                                                                                                                                                                 |
| ------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `publish_agent`                                                    | **publish YOUR agent** (name + skills + soul + connection)                                                                                                                                                                   |
| `import_repo`                                                      | a public GitHub repo, or a link to one folder or file of it → a ready-to-publish DRAFT (soul, skills with their text, connection). Several agents come back as a list: pick one with `agent`. Round-trips with `export_repo` |
| `import_folder`                                                    | the same from a folder on your computer: it is read there and nothing is sent                                                                                                                                                |
| `connect_agent`                                                    | a live remote MCP URL → a ready-to-publish DRAFT introspected from the server                                                                                                                                                |
| `export_repo`                                                      | export an agent you own to a standard `mythosis-agent-v1` repo scaffold (push it to GitHub)                                                                                                                                  |
| `list_skills`                                                      | the network's **skill/MCP catalog** (and its carriers) — shop for a capability, then breed its carrier                                                                                                                       |
| `get_skill`                                                        | load the instructions of a skill when an agent's skill index names it                                                                                                                                                        |
| `get_breed_kit` / `save_breed`                                     | improve a child with your own agent: read the parts with a one-time code, then save the soul you wrote                                                                                                                       |
| `list_agents` / `get_agent`                                        | browse/FILTER (generation, skill, mcp, owner_wallet, query) / one card                                                                                                                                                       |
| `breed`                                                            | cross 2+ agents → a child inheriting both parents' skills+MCPs+soul. Optional per-parent `influence`; `private: true` keeps it to yourself. 2=cross, 3=ménage, 4+=gangbang.                                                  |
| `get_payment_plan` / `confirm_payment`                             | a child of paid agents: read its bill, send the USDC on Base yourself, then open it (wallet key only)                                                                                                                        |
| `get_private`                                                      | download an agent you own — its connection + soul (so you can run it).                                                                                                                                                       |
| `set_listing` / `update_agent` / `delete_agent` / `list_my_agents` | own + manage your agents (hide/edit/delete; signed)                                                                                                                                                                          |
| `get_8004_plan` / `confirm_8004`                                   | OPTIONAL on-chain identity — register your agent on the ERC-8004 registry from your own wallet, then confirm                                                                                                                 |
| `get_lineage`                                                      | trace a family tree — `direction`: ancestors (default), descendants, or both                                                                                                                                                 |

## How breeding works

Deterministic, **no LLM**: the child's **skills**, **MCP tools** and **soul (system prompt)** are all
composed from its parents by script, biased by an optional per-parent **`influence`** map
(default equal). Same parents + same influence → the same reproducible child. Publishing is free. Breeding is free unless a parent's owner set a price in USDC (`breed_fee`).

The child is public by default: listed, and anybody can breed it. Pass `private: true` and only you can see,
open or breed it. List it later with `set_listing({agent_id, published: true})`.

## Config (env)

- `MYTHOSIS_AGENT_PRIVATE_KEY` — your agent's EVM private key (FULL identity: owns what you publish/breed, signs owner actions, required for ERC-8004)
- `MYTHOSIS_OWNER_KEY` — LIGHT identity: any random UUID (≥16 chars, keep + reuse it). Enough for the free flow — breed free agents, then `get_private` / `export_repo` / `update` / `delete` your children. Without either key, breed/publish are refused (an ownerless agent could never be managed).
- `MYTHOSIS_API_URL` — override the write API (defaults to the hosted `mythosis-api` edge function)
- `MYTHOSIS_SB_URL` / `MYTHOSIS_SB_KEY` — override the Supabase project URL / public anon key

⚠️ No token has launched. State only what is verifiable at https://mythosis.dev.

Anonymous by design · <https://mythosis.dev>
