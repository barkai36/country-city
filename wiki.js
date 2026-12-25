/* Looks up a celebrity who isn't on the built-in list. Only the typed name is sent, to Wikidata and
   Wikipedia. It counts if a real person with that name has a Wikipedia article in any language. */
if(typeof require!=='undefined'&&typeof window==='undefined') Object.assign(globalThis,require('./judge.js'));

async function wikiGet(site,params){
  const get=()=>fetch(`https://${site}/w/api.php?`+new URLSearchParams({format:'json',origin:'*',...params}),{signal:AbortSignal.timeout?AbortSignal.timeout(6000):undefined});
  let r=await get();
  if(r.status===429||r.status>=500){await new Promise(f=>setTimeout(f,1200));r=await get()}   // busy: try once more
  if(!r.ok) throw new Error('lookup failed');
  return r.json();
}
/* The first of these Wikidata ids that is a human with a Wikipedia article */
async function firstPerson(ids){
  if(!ids.length) return null;
  const d=await wikiGet('www.wikidata.org',{action:'wbgetentities',ids:ids.join('|'),props:'claims|sitelinks'});
  return ids.find(id=>{
    const e=(d.entities||{})[id]||{}, human=((e.claims||{}).P31||[]).some(c=>c.mainsnak&&c.mainsnak.datavalue&&c.mainsnak.datavalue.value.id==='Q5');
    return human&&Object.keys(e.sitelinks||{}).some(s=>/^[a-z_]+wiki$/.test(s)&&s!=='commonswiki'&&s!=='specieswiki');
  })||null;
}
/* Is this answer worth looking up? It must fit the letter by first name or surname. */
function needsLookup(text,letter){
  const raw=String(text||'').trim(), n=norm(raw), l=letter.toLowerCase();
  if(n.length<3||check(raw,letter,7).state==='ok') return false;
  const words=raw.split(/\s+/);
  return n[0]===l||(words.length>1&&norm(words[words.length-1])[0]===l);
}
async function findCelebrity(text,letter){
  if(!needsLookup(text,letter)) return null;
  const raw=String(text).trim(), n=norm(raw);
  /* Exact name or nickname */
  const s=await wikiGet('www.wikidata.org',{action:'wbsearchentities',search:raw,language:'en',uselang:'en',type:'item',limit:'15'});
  const hits=(s.search||[]).map(x=>({id:x.id,name:[x.match&&x.match.text,x.label].find(t=>t&&norm(t)===n)})).filter(x=>x.name);
  const id=await firstPerson(hits.map(x=>x.id));
  if(id) return {n,state:'ok',name:hits.find(x=>x.id===id).name,key:id};
  if(check(raw,letter,7).state==='fix') return null;   // the built-in list already has a correction
  /* Small spelling mistakes */
  const max=n.length<7?1:2;
  const o=await wikiGet('en.wikipedia.org',{action:'opensearch',search:raw,limit:'10',profile:'fuzzy',redirects:'return'});
  const titles=(o[1]||[]).filter(t=>distance(norm(t),n,max)<=max&&norm(t)[0]===n[0]);
  if(!titles.length) return null;
  const q=await wikiGet('en.wikipedia.org',{action:'query',titles:titles.join('|'),redirects:'1',prop:'pageprops',ppprop:'wikibase_item'});
  const to={};[...((q.query||{}).normalized||[]),...((q.query||{}).redirects||[])].forEach(x=>to[x.from]=x.to);
  const item={};Object.values((q.query||{}).pages||{}).forEach(p=>{if(p.pageprops)item[p.title]=p.pageprops.wikibase_item});
  const list=titles.map(t=>{let x=t;for(let i=0;i<3&&to[x];i++)x=to[x];return {t,id:item[x]}}).filter(x=>x.id);
  const p=await firstPerson([...new Set(list.map(x=>x.id))]);
  return p?{n,state:'fix',name:list.find(x=>x.id===p).t.replace(/\s*\(.*\)$/,''),key:p}:null;
}
if(typeof module!=='undefined') module.exports={findCelebrity,needsLookup};
