// 通知の登録・設定の更新（POST）と解除（DELETE）
import { save, remove, validSubscription } from "../lib/store.js";

export default async function handler(req, res) {
  const { subscription, params } = req.body || {};
  if (!subscription || !validSubscription(subscription)) return res.status(400).json({ error: "bad subscription" });
  if (req.method === "POST") {
    const p = params && JSON.stringify(params).length < 4000 ? params : {};
    await save({ endpoint: subscription.endpoint, keys: subscription.keys }, p);
    return res.json({ ok: true });
  }
  if (req.method === "DELETE") { await remove(subscription.endpoint); return res.json({ ok: true }); }
  res.status(405).end();
}
