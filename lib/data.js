/* Where the data comes from. Nothing is worked out here.

   app    the files the density app saves next to itself, several times a day
   model  the files of NBA_Schedule_XGBoost_Classifier: win chances, player scores, track record
   page   the numbers of the back-to-back page
   api    airball API. Only for what the others don't have: older seasons, a newer injury
          report and players' trips. It can be asleep, so it is asked last. */
export const BASE = {
  app: process.env.APP_BASE || "https://josedv82.github.io/NBA-Game-Density-App/web/data/",
  model: process.env.MODEL_BASE || "https://josedv82.github.io/NBA_Schedule_XGBoost_Classifier/app/",
  page: process.env.PAGE_BASE || "https://josedv82.github.io/NBA-Back-To-Back-Impact/",
  api: process.env.API_BASE || "https://airball-api.onrender.com",
};
export const now = () => (process.env.NOW ? Date.parse(process.env.NOW) : Date.now());

const MINUTE = 60000, saved = new Map();

/* What the person who asks can do something about. Its words are shown as they are. */
export class Problem extends Error {}

async function ask(url, ms) {
  const r = await fetch(url, { signal: AbortSignal.timeout(ms), headers: { "user-agent": "airball-mcp" } });
  if (!r.ok) throw new Error("HTTP " + r.status + " from " + url);
  return r.json();
}

/* The answer from url, kept for some minutes. If a newer one doesn't come, the last good one is used. */
export async function get(url, { minutes = 15, ms = 20000 } = {}) {
  const old = saved.get(url);
  if (old?.value !== undefined && Date.now() - old.at < minutes * MINUTE) return old.value;
  if (old?.coming) return old.coming;
  const entry = old || {};
  entry.coming = ask(url, ms)
    .then((value) => { saved.set(url, { value, at: Date.now() }); return value; })
    .catch((e) => {
      if (entry.value !== undefined) { saved.set(url, { value: entry.value, at: Date.now() - (minutes - 2) * MINUTE }); return entry.value; }
      saved.delete(url);
      throw e;
    });
  saved.set(url, entry);
  return entry.coming;
}

const list = (p, key) => (Array.isArray(p) ? p : p?.[key] || p?.data?.[key] || (Array.isArray(p?.data) ? p.data : null));

export const appFile = (name, o) => get(BASE.app + name, o);
export const modelFile = (name, o) => get(BASE.model + name, o);
export const pageFile = (name, o) => get(BASE.page + name, { minutes: 60, ...o });
export async function api(path, o) {
  try { return await get(BASE.api + path, { ms: 45000, ...o }); }
  catch (e) {
    throw new Problem("The airball API did not answer. It sleeps when nobody uses it, so try again in a minute.");
  }
}
/* A file of the app, or the API's own answer if the app doesn't have it. */
export async function appOrApi(name, path, key) {
  let p;
  if (name) p = await appFile(name).catch(() => null);
  const v = p && list(p, key);
  if (v?.length) return { rows: v, made: p.made || null };
  const q = await api(path, { minutes: name ? 15 : 1440 });
  return { rows: list(q, key) || [], made: q?.meta?.generated_at || null };
}
