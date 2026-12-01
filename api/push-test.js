// 通知の試作：届いた購読情報に、数秒後にテスト通知を1件だけ送る（保存はしない）
import webpush from "web-push";

webpush.setVapidDetails(
  "https://itsuumiiku.vercel.app",
  process.env.VAPID_PUBLIC_KEY,
  process.env.VAPID_PRIVATE_KEY
);

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).end();
  const { subscription, delay = 10 } = req.body || {};
  if (!subscription?.endpoint) return res.status(400).json({ error: "no subscription" });
  await new Promise(r => setTimeout(r, Math.min(Math.max(+delay || 0, 0), 30) * 1000));
  try {
    await webpush.sendNotification(subscription, JSON.stringify({
      title: "峰ヶ原、明日 6:00 が 86点",
      body: "これはテスト通知です。タップで開きます。",
      url: "/"
    }));
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.statusCode || String(e) });
  }
}
