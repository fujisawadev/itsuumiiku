// 「今の内容で試しに送る」：その端末にだけ、今日の文面をすぐ送る
import { loadEngine } from "../lib/engine.js";
import { validSubscription } from "../lib/store.js";
import { send } from "../lib/push.js";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).end();
  const { subscription, params, delay = 0 } = req.body || {};
  if (!subscription || !validSubscription(subscription)) return res.status(400).json({ error: "bad subscription" });
  const msg = (await loadEngine()).digest(params);
  await new Promise((r) => setTimeout(r, Math.min(Math.max(+delay || 0, 0), 15) * 1000));
  try { await send(subscription, msg); res.json({ ok: true, msg }); }
  catch (e) { res.status(500).json({ error: e.statusCode || String(e) }); }
}
