// score.js（ブラウザと同じ点数計算）をサーバーで動かす
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const SRC = fs.readFileSync(path.join(process.cwd(), "score.js"), "utf8");

export async function loadEngine() {
  const ctx = vm.createContext({ console, fetch, localStorage: undefined });
  vm.runInContext(SRC, ctx);
  ctx.DATA = await vm.runInContext("loadLive()", ctx);
  vm.runInContext("computeTideRange()", ctx);
  return {
    // その人の「いい」の定義で、毎朝の文面を作る
    digest(userParams) {
      ctx.__u = userParams && typeof userParams === "object" ? userParams : {};
      return vm.runInContext(
        "P=JSON.parse(JSON.stringify(DEFAULTS));for(const k of PKEYS)for(const [n,v] of Object.entries(__u[k]||{}))if(typeof v==='number'&&n in P[k])P[k][n]=v;digest()",
        ctx
      );
    },
  };
}
