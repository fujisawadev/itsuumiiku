// 通知の送り先（端末ごと）を Upstash Redis に保存する
import crypto from "node:crypto";
import { Redis } from "@upstash/redis";

const redis = new Redis({
  url: process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL,
  token: process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN,
});
const KEY = "subs";
const idOf = (endpoint) => crypto.createHash("sha256").update(endpoint).digest("hex").slice(0, 32);

// 主要ブラウザの通知サーバー以外には送らない
const PUSH_HOSTS = [/\.push\.apple\.com$/, /^fcm\.googleapis\.com$/, /push\.services\.mozilla\.com$/, /\.notify\.windows\.com$/];
export function validSubscription(s) {
  try {
    const u = new URL(s.endpoint);
    return u.protocol === "https:" && PUSH_HOSTS.some((r) => r.test(u.hostname)) && s.keys?.p256dh && s.keys?.auth;
  } catch { return false; }
}

export const save = (sub, params) =>
  redis.hset(KEY, { [idOf(sub.endpoint)]: JSON.stringify({ sub, params, at: Date.now() }) });
export const remove = (endpoint) => redis.hdel(KEY, idOf(endpoint));
export async function all() {
  const h = (await redis.hgetall(KEY)) || {};
  return Object.entries(h).map(([id, v]) => ({ id, ...(typeof v === "string" ? JSON.parse(v) : v) }));
}
export const removeId = (id) => redis.hdel(KEY, id);
