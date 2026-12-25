/* Second check for answers that aren't on the built-in lists: country, city, animal, plant, celebrity.
   Only the typed words are sent, to Wikipedia and Wikidata. All of a round's words go in one request,
   because Wikipedia allows only about ten requests a minute. */

/* Outside English the lists of objects are shorter, so objects are looked up too */
const wikiCats=()=>LANG==='en'?[0,1,2,3,7]:[0,1,2,3,4,7];
const NOT_REAL=/\b(fiction\w*|character|film|movie|song|album|band|novel|book|series|episode|game|company|brand|manufacturer|team|club|surname|name|disambiguation|topics|painting|ship|disease|magazine|newspaper|restaurant|dish|station|power|factory|myth\w*|legendary|list)\b/i;
/* What the English one-line description of an article must say for each category */
const KIND={
  4:d=>/\b(tools?|devices?|instruments?|utensils?|furniture|garments?|clothing|containers?|vehicles?|machines?|equipment|appliances?|accessor(y|ies)|toys?|weapons?|jewell?ery|footwear|headgear|headwear|vessels?|implements?|apparatus|textiles?|fabrics?|material|objects?|items?|foods?|drinks?|beverages?|stationery|sweets?|confectionery)\b/i.test(d),
  0:(d,place)=>place&&/^([\w-]+ ){0,3}(country|sovereign state|city-state|microstate)\b( (in|of|on|within|spanning|located|comprising)\b|$|,)/i.test(d)&&!/former|histor|\d{3}/i.test(d),
  1:(d,place)=>place&&/\b(city|town|village|municipality|settlement|commune|comune|capital|borough|suburb|kibbutz|moshav|community|township|hamlet|local council|census-designated place|megacity|metropolis|port)\b/i.test(d)&&!/former|ancient|\b(airport|university|school|museum|building|stadium|river|mountain|hotel)\b/i.test(d),
  2:d=>/\b(animals?|mammals?|birds?|fish|fishes|insects?|reptiles?|amphibians?|crustaceans?|mollus[ck]s?|gastropods?|bivalves?|cephalopods?|arachnids?|spiders?|sharks?|snakes?|lizards?|turtles?|frogs?|toads?|butterfl\w+|moths?|beetles?|bees?|ants?|wasps?|fl(y|ies)|rodents?|primates?|monkeys?|marsupials?|carnivor\w+|worms?|dinosaurs?|cetaceans?|whales?|dolphins?|antelopes?|deer|bovines?|canines?|felines?|cats?|dogs?|horses?|cattle|equines?|zebras?|livestock|sheep|goats?|pigs?|chickens?|ducks?|parrots?|invertebrates?|arthropods?|cnidarians?|echinoderms?|breed)\b/i.test(d),
  3:d=>/\b(plants?|trees?|shrubs?|flowers?|flowering|fruits?|vegetables?|herbs?|grass(es)?|cact(us|i)|ferns?|moss(es)?|conifers?|crops?|berr(y|ies)|nuts?|legumes?|palms?|orchids?|cultivars?|spices?|succulents?|vines?|weeds?|cereals?|grains?|fung(us|i)|mushrooms?|seaweeds?|algae?)\b/i.test(d)&&!/\b(species|genus|family|order) of (insect|bird|moth|beetle|mammal|fish|spider|butterfly)/i.test(d)
};

async function wikiGet(site,params){
  const get=()=>fetch(`https://${site}/w/api.php?`+new URLSearchParams({format:'json',origin:'*',...params}),{signal:AbortSignal.timeout?AbortSignal.timeout(6000):undefined});
  let r=await get();
  if(r.status===429||r.status>=500){await new Promise(f=>setTimeout(f,1200));r=await get()}   // busy: try once more
  if(!r.ok) throw new Error('lookup failed');
  return r.json();
}
/* Which of these Wikidata ids are humans with a Wikipedia article */
/* In other languages: the English description of each article, whether it's a place, and whether it's a person */
async function facts(ids){
  ids=[...new Set(ids)].slice(0,30);if(!ids.length) return {};
  const d=await wikiGet('www.wikidata.org',{action:'wbgetentities',ids:ids.join('|'),props:'claims|descriptions',languages:'en'}), out={};
  ids.forEach(id=>{const e=(d.entities||{})[id]||{}, cl=e.claims||{};out[id]={about:((e.descriptions||{}).en||{}).value||'',place:!!cl.P625,human:(cl.P31||[]).some(c=>c.mainsnak&&c.mainsnak.datavalue&&c.mainsnak.datavalue.value.id==='Q5')}});
  return out;
}
async function people(ids){
  ids=[...new Set(ids)].slice(0,50);if(!ids.length) return new Set();
  const d=await wikiGet('www.wikidata.org',{action:'wbgetentities',ids:ids.join('|'),props:'claims|sitelinks'});
  return new Set(ids.filter(id=>{
    const e=(d.entities||{})[id]||{}, human=((e.claims||{}).P31||[]).some(c=>c.mainsnak&&c.mainsnak.datavalue&&c.mainsnak.datavalue.value.id==='Q5');
    return human&&Object.keys(e.sitelinks||{}).some(s=>/^[a-z_]+wiki$/.test(s)&&s!=='commonswiki'&&s!=='specieswiki');
  }));
}
/* Fetch articles by title. Returns a function: title -> {title, about, place, id} or null */
async function articles(titles){
  titles=[...new Set(titles.map(t=>t.replace(/[|#<>[\]{}_]/g,' ').trim()).filter(Boolean))].slice(0,50);
  if(!titles.length) return ()=>null;
  const q=(await wikiGet(LANG+'.wikipedia.org',{action:'query',titles:titles.join('|'),redirects:'1',prop:'pageprops|description|coordinates',colimit:'max'})).query||{};
  const to={},page={};
  [...(q.normalized||[]),...(q.redirects||[])].forEach(x=>to[x.from]=x.to);
  Object.values(q.pages||{}).forEach(p=>{if(p.missing==null&&p.invalid==null){const pp=p.pageprops||{};page[p.title]={title:p.title,about:'disambiguation' in pp?'':p.description||'',mixed:'disambiguation' in pp,place:!!p.coordinates,id:pp.wikibase_item}}});
  return t=>{t=t.replace(/[|#<>[\]{}_]/g,' ').trim();for(let i=0;i<4&&to[t];i++)t=to[t];return page[t]||null};
}
const fits=(a,c)=>!!a&&!NOT_REAL.test(a.about)&&KIND[c](a.about,a.place);
/* The same thing under another name should match the built-in list: Tzfat = Safed */
function keyFor(title,c){const n=norm(title),e=n&&lookup(c,n[0]).get(n);return e?e.key:n}

function needsLookup(text,letter,c){
  const raw=String(text||'').trim(), n=norm(raw), l=letter.toLowerCase();
  if(n.length<2||!wikiCats().includes(c)||check(raw,letter,c).state==='ok') return false;
  const words=raw.split(/\s+/);
  return n[0]===l||norm(bare(raw,c))[0]===l||(c===7&&words.length>1&&norm(words[words.length-1])[0]===l);
}
const titleCase=s=>s.toLowerCase().replace(/(^|[\s-])(\S)/g,(m,a,b)=>a+b.toUpperCase());

/* answers: [host's 8, guest's 8]. Returns for each player {category: {n,state,name,key} or {failed:true}} */
async function lookupAnswers(answers,letter){
  const out=[{},{}], items=[];
  answers.forEach((ans,p)=>wikiCats().forEach(c=>{
    if(!needsLookup(ans[c],letter,c)) return;
    const full=ans[c].trim().replace(/\s+/g,' '), id=norm(full), raw=c===7||id[0]===letter.toLowerCase()?full:bare(full,c), n=norm(raw), same=items.find(x=>x.c===c&&x.id===id);
    if(same) same.who.push(p); else items.push({c,raw,n,id,who:[p],listed:check(full,letter,c).state==='fix'});
  }));
  const give=(x,r)=>{x.done=true;x.who.forEach(p=>out[p][x.c]=r)};
  const accept=(x,a,matched)=>give(x,{n:x.id,state:norm(matched)===x.n?'ok':'fix',name:norm(matched)===x.n?titleCase(x.raw)===matched?matched:x.raw[0].toUpperCase()+x.raw.slice(1):matched.replace(/\s*\(.*\)$/,''),key:keyFor(a.title.replace(/\s*\(.*\)$/,''),x.c)});
  /* pairs: [item, article, matched title], best first */
  const settle=async pairs=>{
    if(LANG!=='en'){
      const f=await facts(pairs.filter(([x,a])=>a.id&&!a.mixed).map(([,a])=>a.id));
      pairs.forEach(([x,a,t])=>{const y=f[a.id];if(!x.done&&y&&(x.c===7?y.human:!y.human&&fits(y,x.c)))accept(x,a,t)});
      return;
    }
    const human=await people(pairs.filter(([x,a])=>x.c===7&&a.id).map(([,a])=>a.id));
    pairs.forEach(([x,a,t])=>{if(!x.done&&(x.c===7?human.has(a.id):fits(a,x.c)))accept(x,a,t)});
  };
  try{
    /* 1. The words as typed, including other names that Wikipedia redirects */
    if(items.length){
      const forms=x=>[x.raw,titleCase(x.raw),x.raw[0].toUpperCase()+x.raw.slice(1).toLowerCase()];
      const find=await articles(items.flatMap(forms)), pairs=[];
      items.forEach(x=>forms(x).forEach(t=>{const a=find(t);if(a){if(a.mixed)x.mixed=true;else x.known=true;pairs.push([x,a,t])}}));
      await settle(pairs);
    }
    /* 2. Titles spelled almost the same, or with an explanation in brackets */
    const left=items.filter(x=>!x.done&&!x.listed&&x.n.length>2&&!(x.known&&!x.mixed));   // a real article about something else is not a typo
    const near=await Promise.all(left.map(async x=>{
      try{
        const max=x.n.length<4?0:x.n.length<7?1:2;
        const o=await wikiGet(LANG+'.wikipedia.org',{action:'opensearch',search:x.raw,limit:'10',profile:'fuzzy',redirects:'return'});
        return (o[1]||[]).map(t=>[x,t,distance(norm(t),x.n,max)]).filter(([,t,d])=>d<=max&&norm(t)[0]===x.n[0]).sort((a,b)=>a[2]-b[2]).slice(0,5);
      }catch(e){x.failed=true;return []}
    }));
    const cand=near.flat();
    if(cand.length){const find=await articles(cand.map(([,t])=>t));await settle(cand.map(([x,t])=>[x,find(t),t]).filter(([,a])=>a))}
    /* 3. People without an English article, or known by a nickname */
    for(const x of items.filter(x=>!x.done&&!x.listed&&x.c===7&&x.n.length>2&&!(x.known&&!x.mixed))){
      try{
        const s=await wikiGet('www.wikidata.org',{action:'wbsearchentities',search:x.raw,language:LANG,uselang:LANG,type:'item',limit:'10'});
        const hits=(s.search||[]).map(h=>({id:h.id,title:h.label||x.raw,name:[h.match&&h.match.text,h.label].find(t=>t&&norm(t)===x.n)})).filter(h=>h.name);
        const human=await people(hits.map(h=>h.id)), h=hits.find(h=>human.has(h.id));
        if(h) accept(x,h,h.name); else x.failed=false;
      }catch(e){x.failed=true}
    }
  }catch(e){items.forEach(x=>{if(!x.done&&!x.listed)x.failed=true})}
  items.forEach(x=>{if(!x.done&&x.failed)give(x,{failed:true})});
  return out;
}

