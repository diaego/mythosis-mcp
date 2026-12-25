import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { handle } from "../dist/handle.js";

async function withFolder(files, run) {
  const root = await mkdtemp(join(tmpdir(), "mythosis-import-"));
  try {
    for (const [path, text] of Object.entries(files)) {
      await mkdir(dirname(join(root, path)), { recursive: true });
      await writeFile(join(root, path), text);
    }
    await run(root);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

test("import_folder reads an agent without the network and leaves secrets out", async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = () => assert.fail("import_folder used the network");
  try {
    await withFolder(
      {
        "nova/AGENTS.md": "You are Nova.\nOPENAI_API_KEY=sk-proj-abcdefghijklmnopqrstuvwx12",
        "nova/.env": "SECRET=hidden-value",
        "nova/skills/ship/SKILL.md": "---\nname: ship\ndescription: Use it to ship.\n---\nShip it.",
        "secret.txt": "hidden-value",
      },
      async (root) => {
        await symlink(join(root, "secret.txt"), join(root, "nova/SOUL.md"));
        const result = await handle("import_folder", { folder: join(root, "nova") });
        assert.equal(result.ok, true, JSON.stringify(result));
        assert.match(result.draft.system_prompt, /You are Nova\./);
        assert.deepEqual(result.draft.skill_texts, [{ name: "ship", when: "Use it to ship.", text: "Ship it." }]);
        assert.doesNotMatch(JSON.stringify(result), /hidden-value|sk-proj/);
      },
    );
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("import_folder lists several agents and reads the chosen one", async () => {
  await withFolder({ "crew/agents/ada.md": "---\nname: Ada\n---\nYou are Ada.", "crew/agents/bo.md": "---\nname: Bo\n---\nYou are Bo." }, async (root) => {
    const folder = join(root, "crew");
    const { agents } = await handle("import_folder", { folder });
    const bo = agents.find((agent) => agent.name === "Bo");
    const { draft } = await handle("import_folder", { folder, agent: bo.path });
    assert.equal(draft.system_prompt, "You are Bo.");
  });
});

test("import_folder says what is wrong with a folder it cannot use", async () => {
  await withFolder({ "photo.png": "x" }, async (root) => {
    assert.match((await handle("import_folder", { folder: root })).error, /no agent found/);
    assert.match((await handle("import_folder", { folder: join(root, "nope") })).error, /ENOENT/);
  });
});

test("the reader is the same one the website and the edge function use", async (t) => {
  const shared = new URL("../../../supabase/functions/_shared/agent-files.ts", import.meta.url);
  const source = await readFile(shared, "utf8").catch(() => null);
  if (source === null) return t.skip("outside the monorepo");
  const copy = await readFile(new URL("../src/agent-files.ts", import.meta.url), "utf8");
  assert.ok(copy === source, "src/agent-files.ts is out of date: npm run sync:reader");
});
