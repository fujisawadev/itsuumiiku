import webpush from "web-push";
webpush.setVapidDetails("https://itsuumiiku.vercel.app", process.env.VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY);
export const send = (sub, msg) => webpush.sendNotification(sub, JSON.stringify(msg), { TTL: 6 * 3600, urgency: "normal" });
