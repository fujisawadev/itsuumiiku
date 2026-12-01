// 毎朝6時台（Vercel Cron）に、登録している全員へ今週の見通しを送る
import { loadEngine } from "../lib/engine.js";
import { all, removeId } from "../lib/store.js";
import { send } from "../lib/push.js";

export const config = { maxDuration: 300 };

export default async function handler(req, res) {
  if (req.headers.authorization !== `Bearer ${process.env.CRON_SECRET}`) return res.status(401).end();
  const engine = await loadEngine();
  const subs = await all();
  let sent = 0, gone = 0, failed = 0;
  for (let i = 0; i < subs.length; i += 20) {
    await Promise.all(subs.slice(i, i + 20).map(async (s) => {
      try {
        const msg = engine.digest(s.params);
        if (!msg) return;
        await send(s.sub, msg); sent++;
      } catch (e) {
        if (e.statusCode === 404 || e.statusCode === 410) { await removeId(s.id); gone++; } else { failed++; console.error(e.statusCode, e.body || e.message); }
      }
    }));
  }
  res.json({ subs: subs.length, sent, gone, failed });
}
