import { readdir, readFile, realpath, stat } from "node:fs/promises";
import { basename, dirname, join, relative, sep } from "node:path";
import { planFiles, readAgentFiles } from "./agent-files.js";
const MAX_FILES = 5_000;
const MAX_FILE_SIZE = 1024 * 1024;
const SKIPPED = new Set(["node_modules", ".git", "vendor", "dist", "build", ".venv", "venv", "__pycache__", ".next"]);
/** Lists files breadth first, so the ones near the top are never the ones left out. Links are not followed. */
async function listFiles(folder) {
    const files = [];
    const folders = [folder];
    for (let current = folders.shift(); current !== undefined; current = folders.shift()) {
        for (const entry of await readdir(current, { withFileTypes: true })) {
            const path = join(current, entry.name);
            if (entry.isDirectory() && !SKIPPED.has(entry.name))
                folders.push(path);
            if (!entry.isFile())
                continue;
            if (files.length === MAX_FILES)
                return { files, cut: true };
            files.push(path);
        }
    }
    return { files, cut: false };
}
/** Reads an agent from a folder (or a single file) of this computer; nothing is sent anywhere. */
export async function importFolder(given, agent) {
    const start = await realpath(given);
    const isFolder = (await stat(start)).isDirectory();
    const { files, cut } = isFolder ? await listFiles(start) : { files: [start], cut: false };
    // Paths keep the folder's own name: it is the agent's name when no file gives one.
    const base = dirname(start);
    const onDisk = new Map(files.map((file) => [relative(base, file).split(sep).join("/"), file]));
    const plan = planFiles([...onDisk.keys()], agent);
    const sources = [];
    const tooBig = [];
    for (const path of plan.paths) {
        const file = onDisk.get(path);
        if (!file)
            continue;
        if ((await stat(file)).size > MAX_FILE_SIZE)
            tooBig.push(path);
        else
            sources.push({ path, source: await readFile(file, "utf8") });
    }
    const { draft, warnings } = readAgentFiles(sources, plan);
    if (cut)
        warnings.push(`the folder has more than ${MAX_FILES} files, only the ones nearest the top were looked at`);
    if (tooBig.length)
        warnings.push(`over 1 MB and not read: ${tooBig.join(", ")}`);
    return { draft, warnings, agents: plan.agents, agent: plan.agent, folder: basename(start) };
}
