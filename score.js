// 予報の取得と点数の計算。index.html（<script src>）と api/daily.js（vm で読み込み）の両方で使う
const COORDS = {minegahara:[35.303,139.508]};
const NAMES = {minegahara:"峰ヶ原"};
const DEFAULTS = {
  minegahara:{facing:195,sizeMin:.8,sizeMax:2.0,tide:.5,onTol:2.5,eastLimit:125,bestDir:215,wTide:.7,wWind:1,wSize:1.1,wDir:.7,wPer:.6,wWx:.6,
    note:"七里ヶ浜のリーフ混じりのポイント。サイズがある日に良くなり、潮の影響はビーチより小さめという想定。"}
};
const PKEYS = Object.keys(NAMES);
let P = loadParams();
let state = {point:"minegahara", sel:null};

function loadParams(){
  const base = JSON.parse(JSON.stringify(DEFAULTS));
  try{ const s = JSON.parse(localStorage.getItem("shiodoki-params-v2")||"null"); if(s) for(const k of PKEYS) Object.assign(base[k], s[k]||{}); }catch(e){}
  return base;
}
function saveParams(){ try{ localStorage.setItem("shiodoki-params-v2", JSON.stringify(P)); }catch(e){} }

const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const DIR16=["北","北北東","北東","東北東","東","東南東","南東","南南東","南","南南西","南西","西南西","西","西北西","北西","北北西"];
const dir16=d=>DIR16[Math.round(((d%360)+360)%360/22.5)%16];
const angDiff=(a,b)=>{let d=Math.abs(((a-b)%360+360)%360);return d>180?360-d:d};
function sizeLabel(h){
  if(h<.3) return "膝下"; if(h<.45) return "膝"; if(h<.6) return "腿"; if(h<.8) return "腰"; if(h<.95) return "腹";
  if(h<1.2) return "胸"; if(h<1.4) return "肩"; if(h<1.8) return "頭"; if(h<2.3) return "頭オーバー"; return "ダブル級";
}
function swellLabel(d){ return dir16(d); } // うねりが来る向き（16方位）
const DAYS = ["日","月","火","水","木","金","土"];
function wxKind(c){
  if(c<=1) return "sun"; if(c===2) return "partly"; if(c===3) return "cloud"; if(c===45||c===48) return "fog";
  if(c>=51&&c<=57) return "drizzle"; if(c===65||c===67||c===82) return "heavy"; if((c>=61&&c<=67)||(c>=80&&c<=82)) return "rain";
  if((c>=71&&c<=77)||c===85||c===86) return "snow"; if(c>=95) return "thunder"; return "cloud";
}
const WXLABEL={0:"快晴",1:"晴れ",2:"晴れ時々曇り",3:"曇り",45:"霧",48:"霧",51:"弱い霧雨",53:"霧雨",55:"強い霧雨",56:"霧雨",57:"霧雨",61:"小雨",63:"雨",65:"強い雨",66:"冷たい雨",67:"冷たい強い雨",71:"小雪",73:"雪",75:"大雪",77:"雪",80:"にわか雨",81:"にわか雨",82:"激しいにわか雨",85:"にわか雪",86:"にわか雪",95:"雷雨",96:"雷雨",99:"激しい雷雨"};
const wxLabel=c=>WXLABEL[c]||"曇り";
function wxIcon(kind,size=22){
  const cloudHi='<path d="M7.6 15.5h9.6a3.6 3.6 0 0 0 .4-7.18A5.1 5.1 0 0 0 7.8 8.9a3.3 3.3 0 0 0-.2 6.6z" fill="var(--cloud)"/>';
  const cloudHiDk='<path d="M7.6 15.5h9.6a3.6 3.6 0 0 0 .4-7.18A5.1 5.1 0 0 0 7.8 8.9a3.3 3.3 0 0 0-.2 6.6z" fill="var(--cloud-dk)"/>';
  const rays=(cx,cy,r1,r2)=>[0,45,90,135,180,225,270,315].map(a=>{const t=a*Math.PI/180;return `<line x1="${(cx+r1*Math.cos(t)).toFixed(1)}" y1="${(cy+r1*Math.sin(t)).toFixed(1)}" x2="${(cx+r2*Math.cos(t)).toFixed(1)}" y2="${(cy+r2*Math.sin(t)).toFixed(1)}"/>`}).join("");
  const drops=(n,len)=>{let o="";const xs=n===2?[10,15]:n===3?[8.5,12.5,16.5]:[7.5,10.8,14.1,17.4];for(const x of xs)o+=`<line x1="${x}" y1="17.5" x2="${x-1.2}" y2="${17.5+len}"/>`;return `<g stroke="var(--rain)" stroke-width="1.8" stroke-linecap="round">${o}</g>`;};
  const g={
    sun:`<circle cx="12" cy="12" r="4.4" fill="var(--sun)"/><g stroke="var(--sun)" stroke-width="1.8" stroke-linecap="round">${rays(12,12,6.8,9.2)}</g>`,
    partly:`<circle cx="9" cy="8.5" r="3.4" fill="var(--sun)"/><g stroke="var(--sun)" stroke-width="1.6" stroke-linecap="round">${rays(9,8.5,5.2,6.9)}</g><path d="M9.6 19h8a3.2 3.2 0 0 0 .35-6.38A4.5 4.5 0 0 0 9.8 13.1a2.95 2.95 0 0 0-.2 5.9z" fill="var(--cloud)"/>`,
    cloud:`<path d="M7 18.5h10.5a4 4 0 0 0 .45-7.98A5.6 5.6 0 0 0 7.2 11.1a3.7 3.7 0 0 0-.2 7.4z" fill="var(--cloud)"/>`,
    fog:`<g stroke="var(--cloud-dk)" stroke-width="2" stroke-linecap="round"><line x1="4" y1="8" x2="20" y2="8"/><line x1="6" y1="12" x2="18" y2="12"/><line x1="4" y1="16" x2="20" y2="16"/></g>`,
    drizzle:cloudHi+drops(2,2.2),
    rain:cloudHi+drops(3,3.6),
    heavy:cloudHiDk+drops(4,4.6),
    snow:cloudHi+'<g fill="var(--rain)"><circle cx="9" cy="19" r="1.2"/><circle cx="13" cy="20.5" r="1.2"/><circle cx="16.5" cy="18.8" r="1.2"/></g>',
    thunder:cloudHiDk+'<path d="M12.6 15.2 9.4 19.6h2.8l-1.3 3.4 4.2-5.2h-2.8l1.4-2.6z" fill="var(--bolt)"/>'
  };
  return `<svg class="wxi" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true" style="flex:0 0 auto;vertical-align:middle">${g[kind]||g.cloud}</svg>`;
}
function dayWx(k,day){
  const d=DATA.points[k]; const cnt={}; let tmax=-99, hasThunder=false;
  for(let h=0;h<24;h++){ const i=day*24+h; if(!isDaylight(k,i)) continue; const kd=wxKind(d.wc[i]); if(kd==="thunder") hasThunder=true; cnt[kd]=(cnt[kd]||0)+1; tmax=Math.max(tmax,d.tt[i]); }
  let best="cloud",bn=-1; for(const x in cnt) if(cnt[x]>bn){bn=cnt[x];best=x;}
  return {kind:hasThunder?"thunder":best, tmax};
}
function dayInfo(i){ const t=DATA.times[i]; const dt=new Date(t+":00+09:00"); return {md:`${+t.slice(5,7)}/${+t.slice(8,10)}`, dow:DAYS[dt.getUTCDay()===undefined?0:new Date(t.slice(0,10)+"T12:00:00+09:00").getUTCDay()], hour:+t.slice(11,13)}; }

const tideRange = {};
function computeTideRange(){ for(const k of PKEYS){ const a=DATA.points[k].tide; tideRange[k]=[Math.min(...a),Math.max(...a)]; } }
async function loadLive(){
  const get=async u=>{ const r=await fetch(u); if(!r.ok) throw new Error(r.status); return r.json(); };
  const res=await Promise.all(PKEYS.map(async k=>{
    const [la,lo]=COORDS[k];
    const [m,w]=await Promise.all([
      get(`https://marine-api.open-meteo.com/v1/marine?latitude=${la}&longitude=${lo}&hourly=wave_height,swell_wave_height,swell_wave_direction,swell_wave_period,wind_wave_height,sea_level_height_msl,sea_surface_temperature&timezone=Asia/Tokyo&forecast_days=7`),
      get(`https://api.open-meteo.com/v1/forecast?latitude=${la}&longitude=${lo}&hourly=wind_speed_10m,wind_direction_10m,wind_gusts_10m,precipitation,temperature_2m,weather_code,precipitation_probability&daily=sunrise,sunset&wind_speed_unit=ms&timezone=Asia/Tokyo&forecast_days=7`)
    ]);
    const a=m.hourly,b=w.hourly;
    if(a.time.length!==b.time.length) throw new Error("time mismatch");
    return [k,{wh:a.wave_height,sh:a.swell_wave_height,sd:a.swell_wave_direction,sp:a.swell_wave_period,ww:a.wind_wave_height,tide:a.sea_level_height_msl,sst:a.sea_surface_temperature,ws:b.wind_speed_10m,wd:b.wind_direction_10m,wg:b.wind_gusts_10m,pr:b.precipitation,tt:b.temperature_2m,wc:b.weather_code,pp:b.precipitation_probability,sunrise:w.daily.sunrise,sunset:w.daily.sunset,grid:[m.latitude,m.longitude]},a.time];
  }));
  const pts={}; for(const [k,v] of res) pts[k]=v;
  for(const k of PKEYS) for(const f of ["wh","sd","sp","ww","tide","ws","wd","wg","pr","tt","wc"]) if(pts[k][f].some(x=>x==null)) throw new Error("missing "+f);
  const now=new Date(); const hhmm=now.toLocaleString("ja-JP",{timeZone:"Asia/Tokyo",month:"numeric",day:"numeric",hour:"2-digit",minute:"2-digit"});
  return {fetched:hhmm,live:true,times:res[0][2],points:pts};
}

function isDaylight(k,i){
  const pt=DATA.points[k], day=Math.floor(i/24), h=i%24;
  const sr=pt.sunrise[day], ss=pt.sunset[day];
  const srh=+sr.slice(11,13)+ +sr.slice(14,16)/60, ssh=+ss.slice(11,13)+ +ss.slice(14,16)/60;
  return h+1>srh+0.25 && h<ssh-0.25;
}

function evalHour(k,i){
  const p=P[k], d=DATA.points[k];
  const h=d.wh[i], sd=d.sd[i], sp=d.sp[i], ws=d.ws[i], wd=d.wd[i], lvl=d.tide[i];
  const [tmin,tmax]=tideRange[k];
  const tn=(lvl-tmin)/(tmax-tmin);
  const prev=d.tide[Math.max(0,i-1)], next=d.tide[Math.min(d.tide.length-1,i+1)];
  const dl=next-prev; const trend = dl>0.05?"上げ":dl<-0.05?"下げ":"潮止まり";
  // 潮：引いているほど良い。下げ潮はわずかに加点
  let fT = clamp(1 - p.tide*Math.pow(tn,1.1) + (trend==="下げ"?0.05:0), 0.05, 1);
  // 風：オフショア成分と風速
  const off = Math.cos(angDiff(wd,(p.facing+180)%360)*Math.PI/180);
  let wtype, fW;
  if(off>0.35){ wtype="オフショア"; fW = ws<=7?1:clamp(1-(ws-7)*0.12,0.35,1); }
  else if(off<-0.35){ wtype="オンショア"; fW = ws<=p.onTol ? 0.85-0.3*(ws/p.onTol) : clamp(0.55-(ws-p.onTol)*0.13,0.06,1); }
  else { wtype="サイド"; fW = ws<=3?0.85:clamp(0.85-(ws-3)*0.12,0.2,1); }
  // サイズ：腰〜頭が1。小さい・大きいほど下がる
  let fS;
  if(h<p.sizeMin) fS = clamp((h-0.25)/(p.sizeMin-0.25),0.04,1);
  else if(h>p.sizeMax) fS = clamp(1-(h-p.sizeMax)/0.8,0.05,1);
  else fS = 1;
  // うねりの向き：東うねりはダンパー
  let fD;
  // 東うねりはダンパーで大きく減点。それより南は、いちばんいい向き（既定は南西寄り）に近いほど高く、なめらかに変える
  if(sd<p.eastLimit) fD=0.35;
  else if(sd<=p.bestDir){ const t=clamp((sd-p.eastLimit)/Math.max(p.bestDir-p.eastLimit,1)); fD=0.55+0.45*t*t*(3-2*t); }
  else fD=clamp(1-0.18*Math.pow((sd-p.bestDir)/55,2),0.6,1);
  // 周期：長いほどうねりにパワーとまとまりがある
  const fP = clamp((sp-4)/4,0.2,1);
  // 天気：晴れは減点なし。雨は降水量で段階的に下げ、雷は安全のため大きく下げる
  const wc=d.wc[i], pr=d.pr[i], kind=wxKind(wc);
  let fX = {sun:1,partly:.97,cloud:.92,fog:.85,drizzle:.85,rain:.75,heavy:.55,snow:.6,thunder:.05}[kind];
  if(kind!=="thunder" && pr>0) fX = Math.min(fX, pr<0.5?.88:pr<1?.8:pr<3?.68:pr<8?.5:.35);
  const f={tide:fT,wind:fW,size:fS,dir:fD,per:fP,wx:fX};
  const w={tide:p.wTide,wind:p.wWind,size:p.wSize,dir:p.wDir,per:p.wPer,wx:p.wWx};
  let num=0; for(const x in f){ num+=w[x]*Math.log(Math.max(f[x],0.02)); }
  const score = Math.round(100*Math.exp(num));
  return {score,f,w,raw:{h,sd,sp,ws,wd,wg:d.wg[i],lvl,tn,trend,wtype,ww:d.ww[i],sst:d.sst[i],pr,wc,kind,tt:d.tt[i],pp:d.pp[i]}};
}
function bucket(s){ return s>=85?5:s>=72?4:s>=60?3:s>=45?2:s>=30?1:0; }
function verdict(s){ return s>=80?"入るべき":s>=65?"アリ":s>=45?"微妙":"見送り"; }
function confidence(i){ const d=Math.floor(i/24); return d<=1?"予報の確度：高":d<=3?"予報の確度：中":"予報の確度：低"; }
const FNAME={tide:"潮",wind:"風",size:"サイズ",dir:"うねりの向き",per:"周期",wx:"天気"};

function reasonText(e){
  const r=e.raw; const tdesc=r.tn<.33?"引き目":r.tn<.66?"中くらい":"満ち目";
  const parts=[`${r.trend}・潮は${tdesc}`, `${dir16(r.wd)}の風 ${r.ws.toFixed(1)}m/s（${r.wtype}）`, `${swellLabel(r.sd)}うねり ${sizeLabel(r.h)}・${r.sp.toFixed(1)}秒`];
  let weakest=null,wv=1; for(const x in e.f){ if(e.f[x]<wv){wv=e.f[x];weakest=x;} }
  return {parts, weakest: wv<0.75?weakest:null};
}

function isPast(i){
  const now=new Date(Date.now()+9*3600e3).toISOString().slice(0,13);
  return DATA.times[i].slice(0,13) < now;
}
function bestWindows(){
  const res=[];
  for(const k of PKEYS){
    for(let day=0; day<7; day++){
      let best=-1,bi=-1; const sc={};
      for(let h=0;h<24;h++){ const i=day*24+h; if(!isDaylight(k,i)||isPast(i)) continue; sc[i]=evalHour(k,i).score; if(sc[i]>best){best=sc[i];bi=i;} }
      if(bi<0) continue;
      let s=bi,e=bi; const th=Math.max(best-8,50);
      while(sc[s-1]!==undefined && sc[s-1]>=th) s--;
      while(sc[e+1]!==undefined && sc[e+1]>=th) e++;
      res.push({k,day,s,e,peak:best,bi});
    }
  }
  res.sort((a,b)=>b.peak-a.peak);
  const out=[],used=new Set();
  for(const r of res){ if(used.has(r.day)) continue; used.add(r.day); out.push(r); if(out.length===3) break; }
  return out;
}

function windowWx(r){
  const d=DATA.points[r.k]; let tmin=99,tmax=-99,prmax=0;
  for(let i=r.s;i<=r.e;i++){ tmin=Math.min(tmin,d.tt[i]); tmax=Math.max(tmax,d.tt[i]); prmax=Math.max(prmax,d.pr[i]); }
  const a=Math.round(tmin), b=Math.round(tmax);
  const k1=wxKind(d.wc[r.s]), k2=wxKind(d.wc[r.e]);
  const icons = k1===k2 ? wxIcon(k1,24) : `${wxIcon(k1,24)}<span class="conf">→</span>${wxIcon(k2,24)}`;
  const label = k1===k2 ? wxLabel(d.wc[r.s]) : `${wxLabel(d.wc[r.s])}のち${wxLabel(d.wc[r.e])}`;
  return `<span class="wx">${icons}${label}<span class="tmp">${a===b?a:`${a}〜${b}`}℃</span>${prmax>0?`<span class="conf">最大${prmax.toFixed(1)}mm/h</span>`:""}</span>`;
}

// 毎朝の通知の文面。ブラウザとサーバー（api/daily.js）で共用する
function digest(k){
  k=k||PKEYS[0];
  const days=[];
  for(let d=0;d<7;d++){
    let b=null;
    for(let h=0;h<24;h++){ const i=d*24+h; if(i>=DATA.times.length) break; if(isPast(i)||!isDaylight(k,i)) continue; const e=evalHour(k,i); if(!b||e.score>b.e.score) b={i,e,d}; }
    if(b) days.push(b);
  }
  if(!days.length) return null;
  const top=days.reduce((a,b)=>b.e.score>a.e.score?b:a), s=top.e.score, r=top.e.raw;
  const dname=x=>x.d===0?"今日":x.d===1?"明日":dayInfo(x.i).dow+"曜";
  const tod=x=>{ const h=dayInfo(x.i).hour; return h<9?"朝":h<12?"午前":h<15?"昼":"夕方"; };
  const at=x=>`${dname(x)} ${dayInfo(x.i).hour}時`;
  const wind=r.ws<1.5?"ほぼ無風":r.wtype==="オフショア"?(r.ws>7?"強めのオフショア":"オフショア"):r.wtype==="オンショア"?`オンショア${r.ws.toFixed(0)}m`:`サイド${r.ws.toFixed(0)}m`;
  const tide=r.tn<.33?"引き目":r.tn<.66?"中くらい":"満ち目";
  const cond=`${sizeLabel(r.h)}の${swellLabel(r.sd)}うねり、${wind}、潮は${tide}`;
  const others=days.filter(x=>x!==top), good=days.filter(x=>x.e.score>=65);
  const PH={size:x=>x.e.raw.h<P[k].sizeMin?"波が小さい":"波が大きすぎる",per:()=>"うねりにまとまりがない",wind:()=>"風が合わない",tide:()=>"潮が満ちている",dir:()=>"うねりの向きが悪い",wx:()=>"天気が崩れる"};
  const why=list=>{ const c={}; let best=null,n=0; for(const x of list){ const w=reasonText(x.e).weakest; if(!w) continue; const t=PH[w](x); c[t]=(c[t]||0)+1; if(c[t]>n){n=c[t];best=t;} } return best; };
  let title, body;
  if(s<45){
    const w=why(days);
    title="今週は休みでよさそう";
    body=`${w?`今週はずっと${w}。`:""}いちばんマシなのは${at(top)}（${s}点）。`;
  }else{
    if(s<65) title=`今週は微妙。入るなら${dname(top)}の${tod(top)}`;
    else if(good.length>=3) title=`今週は入れる日が多い。いちばんは${dname(top)}の${tod(top)}`;
    else if(good.length===2) title=`${dname(top)}の${tod(top)}が今週いちばん`;
    else title=top.d<=1?`${dname(top)}の${tod(top)}が今週のチャンス`:`今週は${dname(top)}の${tod(top)}だけ`;
    const goodOthers=others.filter(x=>x.e.score>=65).map(dname);
    const w=why(others.filter(x=>x.e.score<65));
    const tail=goodOthers.length?`ほかに${goodOthers.join("・")}もアリ。`:w?`ほかの日は${w}。`:"";
    body=`${at(top)}が${s}点（${verdict(s)}）。${cond}。${tail}`;
  }
  return {title, body, url:`/?t=${DATA.times[top.i]}`};
}
