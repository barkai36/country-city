/* Decides whether an answer is right, fixes spelling, and spots answers that match.
   Uses LISTS (words.js, or words-he.js and so on) plus the computer player's own words (computer.js). */

const SPECIAL={'ł':'l','ø':'o','ı':'i','ß':'ss','æ':'ae','œ':'oe','đ':'d','ð':'d','þ':'th'};
const FINAL={'ם':'מ','ן':'נ','ץ':'צ','ף':'פ','ך':'כ'};
function norm(s){
  if(LANG==='he') return String(s||'').toLowerCase().replace(/\(.*?\)/g,'').replace(/[\u0591-\u05c7]/g,'').replace(/[םןץףך]/g,c=>FINAL[c]).replace(/[^א-ת0-9a-z]/g,'');
  s=String(s||'').toLowerCase().replace(/\(.*?\)/g,'').replace(/[łøıßæœđðþ]/g,c=>SPECIAL[c]).normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  s=s.trim();if(LANG==='en') s=s.replace(/^(the|an|a)\s+(?=\S)/,'').replace(/&/g,'and');
  return s.replace(/[^a-z0-9]/g,'');
}
/* How a word sounds, roughly: Sara = Sarah, Erik = Eric, Katy = Katie */
function sound(n){
  if(LANG==='he') return n.replace(/ט/g,'ת').replace(/ק/g,'כ').replace(/ע/g,'א').replace(/ס/g,'ש').replace(/([^א-ת]|.)\1+/g,'$1').replace(/(.)י(?=.)/g,'$1').replace(/(..)[הא]$/,'$1');
  if(LANG==='es') return n.replace(/ch/g,'x').replace(/h/g,'').replace(/v/g,'b').replace(/ll/g,'y').replace(/qu(?=[ei])/g,'k').replace(/g(?=[ei])/g,'j').replace(/c(?=[ei])|z/g,'s').replace(/[cq]/g,'k').replace(/y$/,'i').replace(/(.)\1+/g,'$1');
  if(LANG==='fr') return n.replace(/ph/g,'f').replace(/ch/g,'x').replace(/h/g,'').replace(/e?au/g,'o').replace(/ai|ei/g,'e').replace(/qu/g,'k').replace(/c(?=[eiy])/g,'s').replace(/[cq]/g,'k').replace(/y/g,'i').replace(/z/g,'s').replace(/(.)\1+/g,'$1').replace(/(...)(es|e|s|t|x|d)$/,'$1');
  return n.replace(/ph/g,'f').replace(/ck/g,'k').replace(/c(?![eih])/g,'k').replace(/(ie|ey|ee|y)$/,'i').replace(/(.{4,}[^aeiou])e$/,'$1').replace(/y/g,'i')
    .replace(/([^cst])h/g,'$1').replace(/z/g,'s').replace(/(.)\1+/g,'$1');
}
/* Letters that differ between two words, counting a swap of neighbours as one. Stops above max. */
function distance(a,b,max){
  if(Math.abs(a.length-b.length)>max) return max+1;
  let p2=[],p=[...Array(b.length+1).keys()];
  for(let i=1;i<=a.length;i++){
    const r=[i];let low=i;
    for(let j=1;j<=b.length;j++){
      let v=Math.min(p[j]+1,r[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));
      if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1]) v=Math.min(v,p2[j-2]+1);
      r[j]=v;if(v<low)low=v;
    }
    if(low>max) return max+1;
    p2=p;p=r;
  }
  return p[b.length];
}

/* "la vaca", "l'éléphant": the answer without its article */
const ARTICLE={es:/^(el|la|los|las|un|una)\s+(?=\S)/i,fr:/^(les?\s+|la\s+|l['’]\s*|une?\s+|des\s+)(?=\S)/i};
const bare=(s,c)=>{s=String(s||'').trim();return c<5&&ARTICLE[LANG]?s.replace(ARTICLE[LANG],''):s};
/* The same word in singular, plural or (Hebrew, Spanish) feminine */
function forms(n){
  if(n.length<4) return LANG==='he'?[n+'ימ',n+'ות']:[n+'s'];
  if(LANG==='he') return [n.replace(/(ימ|ות)$/,''),n.replace(/ות$/,'ה'),n.replace(/ה$/,''),n+'ימ',n+'ות',n+'ה'];
  if(LANG==='es') return [n.replace(/ces$/,'z'),n.replace(/s$/,''),n.replace(/es$/,''),n+'s',n+'es',n.replace(/a$/,'o'),n.replace(/a$/,'')];
  if(LANG==='fr') return [n.replace(/[sx]$/,''),n.replace(/aux$/,'al'),n+'s',n+'x'];
  return [n.replace(/ies$/,'y'),n.replace(/es$/,''),n.replace(/s$/,''),n+'s'];
}

const INDEX={};
/* All known words of one category, by first letter: normalised word -> {name, key, rank} */
function lookup(c,l){
  if(!LISTS) return new Map();
  if(!INDEX[c]){
    const by=INDEX[c]={};let rank=0;
    const put=(name,key,extra,as)=>{const n=norm(as||name),L=n[0];if(!as&&bare(name,c)!==name)put(name,key,extra,bare(name,c));if(!n)return;const m=by[L]||(by[L]=new Map());if(!m.has(n))m.set(n,{name,key,rank:rank++,extra:!!extra})};
    const lines=LISTS[c].split('\n').map(x=>x.split('='));
    (LANG==='en'?lines.filter(x=>x.length>1):lines).forEach(x=>x.forEach(w=>put(w,norm(x[0]))));
    AZ.forEach(L=>allWords(L,c).forEach(w=>put(w,norm(w))));
    lines.filter(x=>x.length===1).forEach(([w])=>put(w,norm(w)));
    /* A famous surname alone also counts, as in "Messi" */
    if(c===7) [...AZ.flatMap(L=>allWords(L,c)).map(w=>[w]),...lines.slice(0,6000)].forEach(([w])=>{const p=w.split(' ');if(p.length>1&&norm(p.at(-1)).length>3)put(p.at(-1),norm(w),w)});
    if(c===7) Object.values(by).forEach(m=>m.forEach(e=>{if(e.extra){const f=by[e.key[0]].get(e.key);if(f)e.name=f.name}}));
  }
  return INDEX[c][l]||new Map();
}

/* state: empty, letter (wrong first letter), ok, fix (spelling corrected), unsure (not on the list) */
const CACHE=new Map();
function check(text,letter,c){
  const k=letter+c+text;
  if(!CACHE.has(k)) CACHE.set(k,checkNow(text,letter,c));
  return CACHE.get(k);
}
const GOOD={ok:3,fix:2,unsure:1};
function checkNow(text,letter,c){
  const a=checkWord(text,letter,c), b=bare(text,c);
  if(a.state==='ok'||a.state==='empty'||b===String(text||'').trim()) return a;
  const d=checkWord(b,letter,c);
  return (GOOD[d.state]||0)>(GOOD[a.state]||0)?{...d,n:a.n,name:d.state==='unsure'?a.name:d.name}:a;
}
function checkWord(text,letter,c){
  const n=norm(text), l=letter.toLowerCase(), raw=String(text||'').trim();
  if(!n) return {state:'empty',n,name:'',key:''};
  /* A celebrity may match by surname: Lionel Messi for M */
  if(c===7&&n[0]!==l&&norm(raw.split(/\s+/).pop())[0]===l){const r=check(raw,n[0].toUpperCase(),7);if(r.state==='ok'||r.state==='fix') return r}
  if(n[0]!==l) return {state:'letter',n,name:raw,key:n};
  const m=lookup(c,l), as=(e,state)=>({state,n,name:e.name[0].toUpperCase()+e.name.slice(1),key:e.key});
  if(m.has(n)) return as(m.get(n),'ok');
  if(c>1&&c<5) for(const v of forms(n)) if(v!==n&&m.has(v)) return {...as(m.get(v),'ok'),name:raw};
  const unsure={state:'unsure',n,name:raw,key:n};
  /* A real word from another category is a wrong answer, not a typo */
  if([0,1,2,3,4].some(k=>{const e=k!==c&&lookup(k,l).get(n);return e&&e.rank<1100})) return unsure;
  const isName=c===5||c===6, tiny=n.length===3&&c!==1&&c<5&&LANG!=='he';   // three letters: only everyday words, so Tee = Tea
  const max=tiny?1:n.length<4?0:n.length<7||isName?1:2, s=sound(n);let best=null,cost=99,byEar=false;
  if(max) m.forEach((e,w)=>{
    if(e.extra&&w.length<5) return;
    if(tiny&&(e.rank>1000||w.length<3)) return;
    let d=distance(n,w,max)+(w.length===n.length?0:.1);
    if(sound(w)===s) d=Math.min(d,.5);
    if(d>max+.1) return;
    const k=(d||.1)+(e.extra?.6:0)+e.rank/1e6;
    if(k<cost){cost=k;best=e;byEar=sound(w)===s}
  });
  /* Names have many right spellings: Itay = Itai */
  if(best&&byEar&&(c===5||c===6)) return {...as(best,'ok'),name:raw};
  /* Close to an uncommon name: more likely a name we don't know than a typo, so keep it as written */
  if(best&&isName&&best.rank>900) return {...unsure,state:'ok'};
  return best?as(best,'fix'):unsure;
}

/* Same answer? Same dictionary word, or nearly the same letters when one of them isn't an exact word */
function same(a,b,c){
  if(!a.n||!b.n) return false;
  if(a.key===b.key||a.n===b.n) return true;
  if((c===5||c===6)&&sound(a.n)===sound(b.n)) return true;
  if(a.state==='ok'&&b.state==='ok') return false;
  return Math.min(a.n.length,b.n.length)>3&&distance(a.n,b.n,1)<=1;
}

/* round: {letter, ans:[host 8, guest 8], comp:8, wiki:[host {category: result}, guest], ov:{"cat-player":{right,pts}}} */
function judge(round){
  const rows=CATS.map((_,c)=>{
    const w=[round.ans[0][c],round.ans[1][c],round.comp[c]].map((t,p)=>{
      const by=p<2&&round.wiki&&round.wiki[p], found=by&&(by[c]||(c===7&&by.n?by:null));   // looked up by the host, see wiki.js
      return found&&found.n===norm(t)&&(found.state==='ok'||found.state==='fix')?{state:found.state,n:found.n,name:String(found.name).slice(0,60),key:String(found.key),wiki:true}:check(t,round.letter,c)});
    const ov=[0,1,2].map(p=>(round.ov||{})[c+'-'+p]||{});
    const right=w.map((x,p)=>ov[p].right!=null?ov[p].right&&x.state!=='empty':p===2?x.state!=='empty':x.state==='ok'||x.state==='fix');
    const count=right.filter(Boolean).length;
    const auto=w.map((x,p)=>!right[p]?0:w.some((y,q)=>q!==p&&right[q]&&same(x,y,c))?5:count===1?15:10);
    return {w,right,ov,auto,pts:auto.map((v,p)=>ov[p].pts!=null?ov[p].pts:v)};
  });
  return {rows,total:[0,1,2].map(p=>rows.reduce((t,r)=>t+r.pts[p],0))};
}

