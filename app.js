"use strict";
const API="https://prices.runescape.wiki/api/v1/osrs/";
const START=[4151,13652,11832,11802,12934,385,561,2,536,20997,2434,257,12924,13239,19553,1513,565,11806];
const NO_TAX=new Set(["Old school bond","Chisel","Gardening trowel","Glassblowing pipe","Hammer","Needle","Pestle and mortar","Rake","Saw","Secateurs","Seed dibber","Shears","Spade"]);
const $=id=>document.getElementById(id),N=90;
const store={get(k,d){try{return JSON.parse(localStorage.getItem("ge-"+k))??d}catch(e){return d}},set(k,v){try{localStorage.setItem("ge-"+k,JSON.stringify(v))}catch(e){}}};
const calm=matchMedia("(prefers-reduced-motion: reduce)");
let watch=store.get("watch",START),names=new Map(),latest={},items=new Map(),sel=+location.hash.slice(1)||0,cur=null,raf=0,times=[];

const full=n=>Math.round(n).toLocaleString("en-US");
function coins(n){const a=Math.abs(n),s=n<0?"-":"",f=(v,u)=>s+(v>=100?Math.round(v):v.toFixed(v>=10?1:2))+u;return a<1e5?s+Math.round(a).toLocaleString("en-US"):a<1e6?f(a/1e3,"K"):a<1e9?f(a/1e6,"M"):f(a/1e9,"B")}
const stack=n=>n<=0?"#ff9d8a":n<1e5?"#ffee32":n<1e7?"#ffffff":"#3df59a";
const get=async p=>{const r=await fetch(API+p);if(!r.ok)throw new Error("HTTP "+r.status);return r.json()};

async function series(id){
  const day=new Date().toISOString().slice(0,10),c=store.get("s"+id,null);
  if(c&&c.day===day)return c.d;
  try{
    const d=(await get("timeseries?timestep=24h&id="+id)).data.slice(-N).map(x=>[x.timestamp,((x.avgHighPrice||x.avgLowPrice)+(x.avgLowPrice||x.avgHighPrice))/2]).filter(x=>x[1]>0);
    store.set("s"+id,{day,d});return d;
  }catch(e){if(c)return c.d;throw e}
}
function build(id,d){
  const m=names.get(id),l=latest[id];if(!m||!l||d.length<5)return null;
  const now=l.low||l.high;if(!now)return null;
  const p=d.map(x=>x[1]),s=[...p].sort((a,b)=>a-b),q=f=>s[Math.round(f*(s.length-1))];
  const lo=q(.1),hi=q(.9),min=Math.min(s[0],now),max=Math.max(s[s.length-1],now),span=max-min||1;
  const y=v=>.06+.88*(1-(v-min)/span),h=[],t=[];
  for(let i=0;i<N;i++){const f=i/(N-1)*(p.length-1),a=Math.floor(f),b=Math.min(p.length-1,a+1);h.push(p[a]+(p[b]-p[a])*(f-a));t.push(d[Math.round(f)][0])}
  const tax=NO_TAX.has(m.name)?0:Math.min(5e6,Math.floor(Math.round(hi)*.02)),keep=Math.round(hi)-tax-now;
  return{id,name:m.name,limit:m.limit||0,now,lo,hi,keep,pos:(now-lo)/(hi-lo||1),h,t,v:[...h.map((n,i)=>y(i&&i<N-1?(h[i-1]+n+h[i+1])/3:n)),y(now),y(lo),y(hi),now,lo,hi,keep,keep*(m.limit||0)]};
}
function path(ys,W,H){let d="M0 "+(ys[0]*H).toFixed(1);for(let i=1;i<ys.length;i++){const a=(i-1)*W/(ys.length-1),b=i*W/(ys.length-1),m=((a+b)/2).toFixed(1);d+="C"+m+" "+(ys[i-1]*H).toFixed(1)+" "+m+" "+(ys[i]*H).toFixed(1)+" "+b.toFixed(1)+" "+(ys[i]*H).toFixed(1)}return d}
function draw(v,x){
  cur=v;const pc=k=>(v[k]*100).toFixed(2)+"%";
  $("line").setAttribute("d",path(v.slice(0,N+1),1000,360));
  $("dot").style.top=pc(N);
  $("band").style.top=pc(N+2);$("band").style.bottom=((1-v[N+1])*100).toFixed(2)+"%";
  const [now,lo,hi,keep,total]=v.slice(N+3);
  $("now").textContent=full(now);$("now").style.color=stack(now);
  
  for(const [k,n] of [["hi",hi],["keep",keep],["total",total]]){$(k).textContent=k==="total"&&!x.limit?"No limit listed":coins(n);$(k).style.color=k==="total"&&!x.limit?"#c9c3b8":stack(n)}
}
function show(id,first){
  const x=items.get(id);if(!x)return;sel=id;history.replaceState(null,"","#"+id);
  $("name").textContent=x.name;document.title=x.name+", GE Trader";
  $("phrase").textContent=(x.pos<0?"Below":x.pos<=.25?"Near the low end of":x.pos<.75?"Inside":x.pos<=1?"Near the high end of":"Above")+" its usual range, "+coins(x.lo)+" to "+coins(x.hi);
  $("limL").textContent=x.limit?"Profit on "+full(x.limit)+(x.limit>1?" (one buy limit)":""):"Profit on a full limit";
  times=x;cancelAnimationFrame(raf);
  if(first||!cur||calm.matches){draw(x.v,x);if(first){$("line").classList.add("in");setTimeout(()=>$("line").classList.remove("in"),1600)}}
  else{const from=cur,to=x.v,t0=performance.now();const go=t=>{const k=Math.max(0,Math.min(1,(t-t0)/750)),e=1-Math.pow(1-k,4);draw(k<1?to.map((n,i)=>from[i]+(n-from[i])*e):to,x);if(k<1)raf=requestAnimationFrame(go)};raf=requestAnimationFrame(go)}
  list();
}
const rows=new Map();
function list(){
  const q=$("q").value.trim().toLowerCase(),L=$("list");
  const all=[...items.values()].filter(x=>watch.includes(x.id)).sort((a,b)=>a.pos-b.pos),vis=all.filter(x=>x.name.toLowerCase().includes(q));
  for(const [id,el] of rows)if(!vis.some(x=>x.id===id)){el.remove();rows.delete(id)}
  vis.forEach((x,i)=>{
    let el=rows.get(x.id);
    if(!el){el=document.createElement("div");el.className="row";el.innerHTML='<button class="go"><span class="n"></span><svg viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true"><path/></svg><span class="p"></span></button>';el.querySelector(".n").textContent=x.name;el.querySelector(".n").title=x.name;el.querySelector("button").onclick=()=>{show(x.id);if(innerWidth<=900)scrollTo({top:0,behavior:calm.matches?"auto":"smooth"})};rows.set(x.id,el)}
    if(L.children[i]!==el)L.insertBefore(el,L.children[i]||null);
    el.style.transform="translateY("+i*46+"px)";el.classList.toggle("on",x.id===sel);el.querySelector("button").setAttribute("aria-pressed",x.id===sel);
    el.querySelector("path").setAttribute("d",path(x.h.filter((_,j)=>j%3===0).map(n=>{const a=Math.min(...x.h),b=Math.max(...x.h);return .1+.8*(1-(n-a)/(b-a||1))}),100,30));
    const p=el.querySelector(".p");p.textContent=coins(x.now);p.style.color=stack(x.now);
  });
  L.style.height=vis.length*46+"px";
  const F=$("found");F.textContent="";
  if(q.length>1){
    const hit=[...names.values()].filter(m=>!watch.includes(m.id)&&m.name.toLowerCase().includes(q)&&latest[m.id]).sort((a,b)=>a.name.toLowerCase().indexOf(q)-b.name.toLowerCase().indexOf(q)||a.name.length-b.name.length).slice(0,12);
    for(const m of hit){const b=document.createElement("button"),n=document.createElement("span"),a=document.createElement("span");n.textContent=m.name;a.textContent="Add";b.append(n,a);b.onclick=()=>add(m.id,b);F.append(b)}
    if(!hit.length&&!vis.length){const p=document.createElement("p");p.textContent="No tradeable item matches that name.";F.append(p)}
  }else if(watch.includes(sel)&&watch.length>1&&items.has(sel)){const b=document.createElement("button");b.className="drop";b.style.cssText="width:auto;padding:0 14px;display:block";b.textContent="Remove "+items.get(sel).name;b.onclick=()=>{watch=watch.filter(i=>i!==sel);store.set("watch",watch);const n=[...items.values()].filter(x=>watch.includes(x.id)).sort((a,b)=>a.pos-b.pos)[0];if(n)show(n.id);else list()};F.append(b)}
}
async function add(id,b){
  b.lastChild.textContent="Adding";
  try{const x=build(id,await series(id));if(!x){b.lastChild.textContent="Not enough price history";return}
    items.set(id,x);watch.push(id);store.set("watch",watch);$("q").value="";show(id)}
  catch(e){b.lastChild.textContent="Failed, try again"}
}
const stamp=()=>{$("stamp").textContent="Prices from the OSRS Wiki, read at "+new Date().toLocaleTimeString([],{hour:"numeric",minute:"2-digit"})+"."};
async function refresh(){
  if(document.hidden)return;
  try{latest=(await get("latest")).data;for(const id of items.keys()){const c=store.get("s"+id,null),old=items.get(id),x=build(id,c?c.d:old.t.map((t,i)=>[t,old.h[i]]));if(x)items.set(id,x)}stamp();if(items.has(sel))show(sel)}catch(e){}
}
async function start(){
  try{
    const [map,l]=await Promise.all([get("mapping"),get("latest")]);
    names=new Map(map.map(m=>[m.id,m]));latest=l.data;stamp();
    const want=sel,ids=[...new Set([sel,...watch])].filter(i=>names.has(i));let first=true,i=0,done=0;
    const work=async()=>{while(i<ids.length){const id=ids[i++];try{const x=build(id,await series(id));if(x)items.set(id,x)}catch(e){}done++;
      if(want&&first&&items.has(want)){first=false;show(want,true)}else if(!first)list();else $("phrase").textContent="Reading 90 days of prices, "+done+" of "+ids.length}};
    await Promise.all([work(),work(),work(),work()]);
    if(!items.size)throw new Error("no items");
    if(first)show([...items.values()].sort((a,b)=>a.pos-b.pos)[0].id,true);
    setInterval(refresh,60000);document.addEventListener("visibilitychange",refresh);
  }catch(e){$("name").textContent="Prices didn’t load";$("phrase").textContent="The OSRS Wiki didn’t answer. Check your connection, then ";const b=document.createElement("button");b.className="drop";b.textContent="try again";b.onclick=()=>location.reload();$("phrase").append(b)}
}
const C=$("chart");
C.addEventListener("pointermove",e=>{if(!times.h)return;const r=$("svg").getBoundingClientRect(),c=C.getBoundingClientRect(),f=Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),i=Math.round(f*(N-1)),x=r.left-c.left+f*r.width;C.classList.add("scrub");$("cross").style.left=x+"px";const T=$("tip");T.textContent=new Date(times.t[i]*1000).toLocaleDateString("en-GB",{day:"numeric",month:"long",timeZone:"UTC"})+", "+full(times.h[i]);T.style.left=Math.max(0,Math.min(c.width-T.offsetWidth-8,x-T.offsetWidth/2))+"px"});
C.addEventListener("pointerleave",()=>C.classList.remove("scrub"));
$("q").addEventListener("input",list);
start();
