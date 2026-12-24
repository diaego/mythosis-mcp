import { rest } from "./api.js";
import { AGENT_COLS } from "./config.js";
export const parentName = (parent) => typeof parent === "string" ? parent : typeof parent === "object" && parent !== null ? String(Reflect.get(parent, "name") ?? "") : "";
const LINEAGE_MAX_DEPTH = 5;
const LINEAGE_MAX_NODES = 200;
const newWalk = () => ({ seen: new Set(), budget: LINEAGE_MAX_NODES });
/** Walks an agent's ancestors up to `depth` generations, bounded by a node budget. */
export async function lineage(agent, depth, ctx = newWalk()) {
    const node = { id: agent.id, name: agent.name, generation: agent.generation ?? 0, breed_type: agent.breed_type || null };
    const pIds = (agent.parent_ids ?? []).filter(Boolean);
    const pNames = (Array.isArray(agent.parents) ? agent.parents : []).map(parentName).filter((name) => Boolean(name));
    if (!pIds.length && !pNames.length)
        return node;
    if (depth >= LINEAGE_MAX_DEPTH) {
        node.parents_truncated = pNames;
        return node;
    }
    node.parents = [];
    const refs = pIds.length ? pIds.map((id) => ({ by: "id", v: id })) : pNames.map((n) => ({ by: "name", v: n }));
    for (const ref of refs) {
        if (ctx.budget <= 0) {
            node.truncated = "node budget reached";
            break;
        }
        if (ref.by === "id" && ctx.seen.has(ref.v)) {
            node.parents.push({ id: ref.v, cycle: true });
            continue;
        }
        if (ref.by === "id")
            ctx.seen.add(ref.v);
        ctx.budget--;
        const q = ref.by === "id"
            ? `agents?id=eq.${ref.v}&select=${AGENT_COLS}`
            : `agents?name=eq.${encodeURIComponent(ref.v)}&select=${AGENT_COLS}&order=created_at.asc&limit=1`;
        const rows = await rest(q);
        node.parents.push(rows.length ? await lineage(rows[0], depth + 1, ctx) : { [ref.by]: ref.v, unresolved: true });
    }
    return node;
}
/** Walks an agent's descendants up to `depth` generations, bounded by a node budget. */
export async function descendants(agent, depth, ctx = newWalk()) {
    const node = { id: agent.id, name: agent.name, generation: agent.generation ?? 0, breed_type: agent.breed_type || null };
    if (depth >= LINEAGE_MAX_DEPTH) {
        node.children_truncated = true;
        return node;
    }
    if (ctx.seen.has(agent.id)) {
        node.cycle = true;
        return node;
    }
    ctx.seen.add(agent.id);
    const kids = await rest(`agents?parent_ids=cs.${encodeURIComponent(`{"${agent.id}"}`)}&select=${AGENT_COLS}&order=created_at.asc&limit=26`);
    if (!kids.length)
        return node;
    if (kids.length > 25) {
        node.children_truncated = true;
        kids.length = 25;
    }
    node.children = [];
    for (const k of kids) {
        if (ctx.budget <= 0) {
            node.truncated = "node budget reached";
            break;
        }
        ctx.budget--;
        node.children.push(await descendants(k, depth + 1, ctx));
    }
    return node;
}
