import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { test } from "node:test";

const server = new URL("../dist/index.js", import.meta.url).pathname;

function request(messages) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [server], { stdio: ["pipe", "pipe", "ignore"] });
    let output = "";
    child.stdout.on("data", (chunk) => {
      output += chunk;
      const lines = output.split("\n").filter(Boolean);
      if (output.endsWith("\n") && lines.length >= messages.filter((message) => "id" in message).length) {
        child.kill();
        resolve(lines.map((line) => JSON.parse(line)));
      }
    });
    child.on("error", reject);
    for (const message of messages) child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", ...message })}\n`);
  });
}

test("the server lists its tools over stdio", async () => {
  const [init, list] = await request([
    { id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "test", version: "0" } } },
    { method: "notifications/initialized" },
    { id: 2, method: "tools/list" },
  ]);
  assert.equal(init.result.serverInfo.name, "mythosis-mcp");
  assert.match(init.result.instructions, /MYTHOSIS/);
  const names = list.result.tools.map((tool) => tool.name);
  assert.ok(names.includes("breed") && names.includes("list_agents") && names.includes("export_repo"));
  assert.equal(new Set(names).size, names.length);
});

test("every tool is registered with annotations and JSON input schemas", async () => {
  const [, list] = await request([
    { id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "test", version: "0" } } },
    { method: "notifications/initialized" },
    { id: 2, method: "tools/list" },
  ]);
  const tools = list.result.tools;
  assert.equal(tools.length, 22);
  for (const tool of tools) {
    assert.equal(tool.inputSchema.type, "object", tool.name);
    assert.equal(typeof tool.annotations?.readOnlyHint, "boolean", tool.name);
    assert.equal(typeof tool.annotations?.openWorldHint, "boolean", tool.name);
  }
  assert.doesNotMatch(JSON.stringify(list.result), /\$MTSS|\$BNKR/);
  const byName = Object.fromEntries(tools.map((tool) => [tool.name, tool]));
  for (const name of ["list_agents", "list_skills", "get_agent", "get_lineage", "list_my_agents"])
    assert.equal(byName[name].annotations.readOnlyHint, true, name);
  assert.equal(byName.get_skill.annotations.readOnlyHint, true);
  for (const name of ["get_breed_kit", "save_breed"]) assert.equal(byName[name].annotations.readOnlyHint, false, name);
  assert.deepEqual(byName.get_skill.inputSchema.required, ["agent_id", "skill"]);
  assert.deepEqual(byName.save_breed.inputSchema.required, ["code", "system_prompt"]);
  assert.ok(byName.publish_agent.inputSchema.properties.skill_texts);
  assert.deepEqual(byName.confirm_payment.inputSchema.required, ["child_id", "tx_hashes"]);
  for (const name of ["publish_agent", "set_listing"]) assert.match(byName[name].inputSchema.properties.breed_fee.description, /USDC/, name);
  assert.equal(byName.delete_agent.annotations.destructiveHint, true);
  assert.equal(byName.breed.annotations.readOnlyHint, false);
  assert.deepEqual(byName.breed.inputSchema.required, ["parent_ids"]);
  assert.equal(byName.breed.inputSchema.properties.private.type, "boolean");
  assert.ok(byName.list_agents.outputSchema, "list_agents declares an outputSchema");
});

test("invalid arguments are rejected by schema validation before any network call", async () => {
  const [, bad, missing] = await request([
    { id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "test", version: "0" } } },
    { method: "notifications/initialized" },
    { id: 2, method: "tools/call", params: { name: "breed", arguments: { parent_ids: ["only-one"] } } },
    { id: 3, method: "tools/call", params: { name: "list_agents", arguments: { generation: "two", owner_wallet: "nope" } } },
  ]);
  for (const response of [bad, missing]) {
    const text = response.error?.message ?? response.result?.content?.[0]?.text ?? "";
    assert.ok(response.error || response.result?.isError, JSON.stringify(response));
    assert.match(text, /validation/i);
  }
});

test("REMOTE_TOOLS = read-only tools + get_skill, get_breed_kit, save_breed, all registered", async () => {
  const { REMOTE_TOOLS, READ_ONLY_TOOLS, TOOLS } = await import("../dist/tools.js");
  assert.deepEqual(REMOTE_TOOLS, [...READ_ONLY_TOOLS, "get_skill", "get_breed_kit", "save_breed"]);
  const names = TOOLS.map((t) => t.name);
  for (const n of REMOTE_TOOLS) assert.ok(names.includes(n), n);
});

test("an exported repo names each server after its service", async () => {
  const { hostLabel } = await import("../dist/export-repo.js");
  const names = [
    "https://mcp.exa.ai/mcp",
    "https://mcp.context7.com/mcp",
    "https://www.api.stripe.com",
    "https://foo.vercel.app/sse",
    "http://localhost:3000",
    "nope",
  ];
  assert.deepEqual(names.map(hostLabel), ["exa", "context7", "stripe", "foo", "localhost", "remote"]);
});
