export const SB_URL = process.env.MYTHOSIS_SB_URL ?? "https://exdvtnqvbjkpknvwonid.supabase.co";
const SB_KEY =
  process.env.MYTHOSIS_SB_KEY ??
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImV4ZHZ0bnF2YmprcGtudndvbmlkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODM3NDg2ODcsImV4cCI6MjA5OTMyNDY4N30.ZvKDkzaudcYpOrvtmGHJMwmEtj1AK-OVIiaf4csrdrE";
export const API_URL = process.env.MYTHOSIS_API_URL ?? `${SB_URL}/functions/v1/mythosis-api?forceFunctionRegion=eu-central-1`;
export const H = { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, "Content-Type": "application/json" };
export const AGENT_COLS =
  "id,name,handle,emoji,color,tagline,bio,skills,mcps,mode,breed_fee,generation,parents,created_at,breed_type,owner_wallet,parent_ids,seed,published,owner_x_handle,owner_x_pfp,links,erc8004_id,erc8004_registry,erc8004_tx";
