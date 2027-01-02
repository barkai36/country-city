/* The game. The host's browser holds the official state and sends it to the guest.
   The guest only sends a name, answers, and "finished". */
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const clean=(s,n)=>String(s==null?'':s).replace(/\s+/g,' ').trim().slice(0,n);
const T=(k,...a)=>esc(t(k,...a));   // text for HTML
const store={get(k){try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}},del(k){try{localStorage.removeItem(k)}catch(e){}}};
const BLANK=()=>CATS.map(()=>'');
const EXTRA=30000, WAIT=5000;

let role=null;      // 'h', 'g' or null on the start page
let room=null;      // {room, key}
let net=null;
let H=null;         // the official state (host writes it, guest receives it)
let G=null;         // the guest's own message (guest writes it, host receives it)
let mine=null;      // {n, ans, fin}: what this player is typing now
let error='', armed=false, copied=false, joinedAt=0, collectAt=0, lastHtml='', lastHead='';

const host=()=>role==='h';
const P=()=>host()?0:1;
const nameOf=i=>i===2?`${KIDS[H.age].name} (${H.age})`:H.names[i]||(i?t('player2'):t('hostname'));
const key=k=>`cc-${k}-${room.room}`;
const now=()=>Date.now()+(host()?0:net.offset);
const nextRev=s=>s.rev=Math.max((s.rev||0)+1,Date.now());

/* ---------- saving and sending ---------- */
function saveH(){nextRev(H);store.set(key('h'),H);net.sendState();render()}
function saveG(){nextRev(G);store.set(key('g'),G);net.sendState()}
function saveMine(){store.set(key('m'+role),mine)}
function link(r){return location.href.split('#')[0]+'#'+r+'.'+room.room+'.'+room.key+(LANG==='en'?'':'.'+LANG)}

/* Load the current language's word lists; until they arrive the results wait */
let wordsError=false;
function getWords(){
  if(wordsReady()) return Promise.resolve();
  return loadWords().then(()=>{wordsError=false;render()}).catch(()=>{wordsError=true;render();setTimeout(()=>{if(role)getWords()},4000)});
}

function connect(){
  joinedAt=Date.now();getWords();
  net=new Net({...room,me:role,getState:()=>host()?H:G,onState:host()?fromGuest:fromHost,onChange:render});
}

/* ---------- host ---------- */
function hostGame(title,name){
  room=newRoom();role='h';
  H={rev:0,lang:LANG,title,opt:store.get('cc-live')||{},names:[name,''],gid:null,phase:'lobby',age:12,out:[],n:0,round:null,rounds:[]};
  history.replaceState(null,'',link('h'));
  connect();saveH();
}
function fromGuest(d){
  const id=clean(d.id,40), name=clean(d.name,16);
  if(!id||!name) return;
  if(H.gid!==id){
    if(H.gid&&G&&net.guestSeen&&Date.now()-net.guestSeen<12000){net.sendState();return}   // seat taken
    H.gid=id;H.names[1]=name;G=null;
  }
  net.guestSeen=Date.now();
  const ans=BLANK().map((_,i)=>clean((d.ans||[])[i],40));
  G={id,n:+d.n||0,fin:!!d.fin,lock:!!d.lock,ans};
  if(H.names[1]!==name) H.names[1]=name;
  if(H.phase==='play'&&G.n===H.n&&G.fin&&!H.round.fin[1]) return finished(1);
  if(H.phase==='collect') tick();
  if(H.known!==id+name){H.known=id+name;saveH()}else render();
}
function pickLetter(){
  let pool=AZ.filter(l=>!H.out.includes(l));
  if(!pool.length){H.out=[];pool=AZ}
  const letter=pool[Math.floor(Math.random()*pool.length)];
  H.out.push(letter);H.n++;H.phase='play';
  H.round={letter,age:H.age,fin:[false,false],endsAt:0};
  saveH();
}
function finished(p){
  H.round.fin[p]=true;
  if(!H.round.endsAt) H.round.endsAt=Date.now()+EXTRA;
  if(H.round.fin[0]&&H.round.fin[1]) collect(); else saveH();
}
function collect(){H.phase='collect';collectAt=Date.now();saveH()}
let scoring=false;
function score(){
  if(scoring||!wordsReady()) return;
  const r=H.round, g=G&&G.n===H.n?G.ans:BLANK();
  r.ans=[(mine&&mine.n===H.n?mine.ans:BLANK()).map(x=>clean(x,40)),g];
  r.comp=CATS.map((_,c)=>kidAnswer(r.letter,c,r.age));
  r.ov={};r.wiki=[{},{}];scoring=true;
  /* Answers that aren't on our lists are looked up first. Slow answers are added when they arrive. */
  let open=true;
  const show=()=>{if(!open)return;open=false;scoring=false;if(H.round===r&&H.phase==='collect'){H.phase='results';saveH()}};
  lookupAnswers(r.ans,r.letter).then(w=>{r.wiki=w;if(!open&&H.phase!=='over')saveH()}).catch(()=>{}).then(show);
  setTimeout(show,6000);
}
function closeRound(){if(H.phase==='results'){H.rounds.push(H.round);H.round=null}}

/* ---------- guest ---------- */
function joinGame(name){
  const old=store.get(key('g'));
  G={rev:0,n:0,fin:false,lock:false,ans:BLANK(),...old,name};
  if(!G.id) G.id=url64(crypto.getRandomValues(new Uint8Array(12)));
  joinedAt=Date.now();saveG();render();
}
function fromHost(d){
  if(!Array.isArray(d.names)||!Array.isArray(d.rounds)||!KIDS[d.age]) return;
  if((d.lang||'en')!==LANG){useLang(d.lang);getWords()}
  if(d.round&&!AZ.includes(d.round.letter)) return;
  H=d;
  if(G&&H.phase==='collect') lock();
  render();
}
function lock(){
  if(!G||(G.n===H.n&&G.lock)) return;
  G.n=H.n;G.lock=true;G.ans=mine&&mine.n===H.n?mine.ans:BLANK();saveG();
}

/* ---------- typing ---------- */
function startTyping(){
  if(mine&&mine.n===H.n) return;
  const old=store.get(key('m'+role));
  mine=old&&old.n===H.n&&old.letter===H.round.letter?old:{n:H.n,letter:H.round.letter,ans:BLANK()};
  if(!host()&&G&&G.n!==H.n){G.n=H.n;G.fin=G.lock=false;G.ans=mine.ans;saveG()}
}
/* ---------- live view: how the other player is doing, if the host turned it on ---------- */
const live=k=>!!(H.opt&&H.opt.n&&(k==='n'||H.opt[k]));   // n: how many, r: how many are right, c: which categories
/* Only what the settings allow, never the answers themselves. Right means right by the word lists. */
function progress(ans){
  const d=ans.map(x=>x.trim()?1:0), p={n:H.n,count:d.reduce((a,b)=>a+b,0)};
  const marks=live('r')&&wordsReady()?ans.map((x,c)=>({ok:'y',fix:'y',letter:'n',unsure:'q'})[check(x,H.round.letter,c).state]||0):null;   // y right, n wrong letter, q not on the lists
  if(marks) p.right=marks.filter(m=>m==='y').length;
  if(live('c')) p.cats=marks||d;
  return p;
}
const theirs=()=>host()?progress(G&&G.n===H.n?G.ans:BLANK()):H.live&&H.live.n===H.n?H.live:{count:0,right:0};
function drawLive(){
  const on=live('n'), p=on?theirs():{}, who=nameOf(1-P());
  $('live').hidden=!on;
  if(on) $('live').textContent=t('livecount',who,+p.count||0,CATS.length)+(live('r')&&p.right!=null?' · '+t('liveright',+p.right||0):'');
  CATS.forEach((_,i)=>{const m=$('m'+i);m.hidden=!(live('c')&&p.cats&&p.cats[i]);if(m.textContent!==who)m.textContent=who;const s=!m.hidden&&['y','n','q'].includes(p.cats[i])?p.cats[i]:'';if(m.className!==s)m.className=s});
}

let draft=0;
document.addEventListener('input',e=>{
  if(e.target.dataset.c==null||!mine||timeUp()) return;
  mine.ans[+e.target.dataset.c]=e.target.value.slice(0,40);saveMine();
  /* Send a hidden copy now and then, so a lost connection doesn't lose the round */
  if(host()&&live('n')){clearTimeout(draft);draft=setTimeout(()=>{if(H.phase==='play'){H.live=progress(mine.ans);saveH()}},700)}
  if(!host()){clearTimeout(draft);draft=setTimeout(()=>{if(H.phase==='play'&&G.n===H.n&&!G.lock){G.ans=mine.ans;saveG()}},900)}
});
const timeUp=()=>H.phase!=='play'||(H.round.endsAt>0&&now()>=H.round.endsAt);

/* ---------- clock ---------- */
function tick(){
  if(!H||!net) return;
  if(H.phase==='play'){
    const end=H.round.endsAt;
    if(end){
      const left=Math.max(0,Math.min(EXTRA,end-now()));
      $('secs').textContent=Math.ceil(left/1000);if($('tsecs'))$('tsecs').textContent=Math.ceil(left/1000);$('fill').style.width=left/EXTRA*100+'%';$('bar').className=left<10000?'late':'';
      if(!left){if(host()) return collect(); if(G) lock()}
    }
    lockInputs();
  }
  if(host()&&H.phase==='collect'){
    if(!collectAt) collectAt=Date.now();
    if((G&&G.n===H.n&&G.lock)||Date.now()-collectAt>WAIT) score();
  }
}
function lockInputs(){const up=timeUp();document.querySelectorAll('#form input').forEach(i=>{if(i.disabled!==up)i.disabled=up})}
setInterval(tick,200);
setInterval(()=>{if(net){if(net.online()&&host())net.guestSeen=Date.now();render()}},1000);

/* ---------- views ---------- */
const sheet=(l,pop)=>`<svg class="sheet" viewBox="20 10 370 390" role="img" ${l==='?'?'aria-hidden="true"':`aria-label="${T('letter',l)}"`}><g transform="rotate(-4 200 200)"><path d="M42 32h316v340H42z" fill="#231942" opacity=".22" transform="translate(12 12)"/><path d="M42 32h316v300l-40 40H42z" fill="#fff"/><path d="M358 332l-40 40v-40z" fill="#d5d8e8"/><path d="M42 92h316M42 132h316M42 172h316M42 212h316M42 252h316M42 292h316M42 332h276" stroke="#a9cdf2" stroke-width="2"/><path d="M86 32v340" stroke="#f28aa8" stroke-width="2.5"/><g fill="#231942" opacity=".75"><circle cx="63" cy="82" r="8"/><circle cx="63" cy="202" r="8"/><circle cx="63" cy="322" r="8"/></g><g ${pop?'class="pop" style="transform-origin:218px 200px"':''}><text x="218" y="292" text-anchor="middle" font-family="Fredoka,'Trebuchet MS',sans-serif" font-weight="700" font-size="250" fill="#231942">${l}</text></g></g><g transform="translate(290 385) rotate(-68) scale(.85)"><path d="M0 15L48-4v38z" fill="#f3cfa0"/><path d="M0 15l17-7v14z" fill="#231942"/><path d="M48-4h170v13H48z" fill="#ff7a9f"/><path d="M48 9h170v13H48z" fill="#e93a6d"/><path d="M48 22h170v12H48z" fill="#b51849"/><path d="M218-4h24v38h-24z" fill="#c3c8d6"/><path d="M242-4h18q14 0 14 19t-14 19h-18z" fill="#6fb7f5"/></g></svg>`;
const hero=(left,right,below='')=>`<section class="band hero"><div class="two"><div>${left}</div><div>${right}</div></div>${below}</section>`;
const online=i=>i===P()?net.up>0:net.online();
const dot=i=>`<span class="dot ${i===1&&!H.names[1]?'none':online(i)?'on':''}"></span>`;

function homeView(){
  return hero(sheet('?'),`<div id="langs" role="group" aria-label="${T('lang')}">${Object.keys(LANGS).map(g=>`<button id="lang${g}" data-lang="${g}" lang="${g}" aria-pressed="${g===LANG}">${LANGS[g].label}</button>`).join('')}</div><h1>${T('home')}</h1><p>${T('intro')}</p>
  <form id="hostform" class="card"><h2>${T('hostgame')}</h2><label>${T('roomtitle')}<input id="rtitle" maxlength="30" required autocomplete="off" placeholder="${T('example')}"></label><label>${T('yourname')}<input id="hname" maxlength="16" required autocomplete="off"></label><button class="go">${T('host')}</button>${error?`<p class="err" role="alert">${T(error)}</p>`:''}</form>`)+
  `<section class="band"><ul class="steps">${[1,2,3].map(i=>`<li><b>${T('s'+i)}</b>${T('s'+i+'t')}</li>`).join('')}</ul></section>`;
}
function joinView(){
  return hero(sheet('?'),`<h1>${H?T('joinroom',H.title):T('join')}</h1><p>${H?T('invited',nameOf(0)):T('invitedanon')}</p>
  <form id="joinform" class="card"><label>${T('yourname')}<input id="gname" maxlength="16" required autocomplete="off"></label><button class="go">${T('enter')}</button></form>`);
}
function noticeView(h,p){return hero(sheet('?'),`<h1>${T(h)}</h1><p>${T(p)}</p><button data-do="home">${T('tostart')}</button>`)}
const inviteBox=()=>`<div class="invite"><label>${T('invitelink')}<input id="invite" dir="ltr" readonly value="${esc(link('j'))}"></label><button data-do="copy">${T(copied?'copied':'copy')}</button></div>${navigator.share?'<p style="margin:10px 0 0"><button data-do="share">'+T('share')+'</button></p>':''}`;

function lobbyView(){
  const here=!!H.names[1]&&net.online();
  return hero(sheet('?'),`<h1>${esc(H.title)}</h1><div class="card">
  <div class="players">${[0,1].map(i=>`<div><b>${H.names[i]?esc(H.names[i]):T('player2')}</b>${dot(i)}${i===1&&!H.names[1]?T('nothere'):T(online(i)?'online':'offline')}</div>`).join('')}</div>
  ${host()?`${here?'':`<p>${T('sendlink')}</p>`}${inviteBox()}<p style="margin:16px 0 0"><button class="go" data-do="start" ${here?'':'disabled'}>${T('start')}</button></p>`
  :`<p style="margin:0">${T('waitstart',nameOf(0))}</p>`}</div>`);
}
function liveOptions(){
  const o=H.opt||{}, row=(k,text)=>`<label class="opt"><input type="checkbox" id="opt${k}" data-opt="${k}" ${o[k]?'checked':''}><span>${T(text)}</span></label>`;
  if(!host()) return o.n?`<p class="small"><b>${T('live')}:</b> ${T('liveon',nameOf(0))}${o.r&&o.c?' '+T('livemarks'):''}</p>`:'';
  return `<fieldset class="opts"><legend>${T('live')}</legend>${row('n','live1')}${o.n?`<div class="sub">${row('r','live2')}${row('c','live3')}</div><p class="small">${T('livenote')}${o.r&&o.c?' '+T('livemarks'):''}</p>`:''}</fieldset>`;
}
function setupView(){
  const h=host();
  return hero(sheet('?'),`<h1>${T('round',H.n+1)}</h1><h3>${h?T('who3'):T('choosing',nameOf(0))}</h3>
  <div id="levels">${AGES.map(a=>`<button id="lv${a}" data-age="${a}" aria-pressed="${a===H.age}" ${h?'':'disabled'}>${face(a)}${KIDS[a].name}<small>${T('age',a)}</small></button>`).join('')}</div>
  ${h?`${liveOptions()}<button class="go" data-do="pick">${T('pick')}</button>${net.online()?'':`<p style="margin-top:12px"><b>${T('isoffline',nameOf(1))}</b> ${T('comeback')}</p>${inviteBox()}`}`:`<p>${T('getready',nameOf(0))}</p>${liveOptions()}`}`,
  `<div id="az" style="--n:${AZ.length}">${AZ.map(l=>`<button data-l="${l}" id="az${l}" aria-pressed="${!H.out.includes(l)}" ${h?'':'disabled'}>${l}</button>`).join('')}</div><p class="small" style="margin:8px 0 0">${T('used')}${h?' '+T('tapletter'):''}</p>`);
}
function playView(){
  const r=H.round;
  return `<section class="band hero"><div class="play"><div>${sheet(r.letter,true)}</div><form id="form" autocomplete="off"><p id="live" hidden></p>
  ${CATS.map((c,i)=>`<label><span class="cat">${c}<i id="m${i}" hidden></i></span><input id="a${i}" data-c="${i}" maxlength="40" autocomplete="off" autocorrect="off" autocapitalize="words" spellcheck="false" enterkeyhint="${i<7?'next':'done'}"></label>`).join('')}
  <button type="button" class="go" id="fin" data-do="finish">${T('finished')}</button><p id="who" role="status"></p>${host()?'<div><button type="button" id="skip" data-do="skip">'+T('skip')+'</button></div>':''}</form></div></section>`;
}
function resultsView(){
  const r=H.round, j=judge(r), kid=KIDS[r.age].name;
  const why=(x,p,row)=>{
    const forced=row.ov[p].right!=null&&x.state!=='empty';
    if(forced) return T(row.right[p]?'mr':'mw');
    return {empty:T(p===2?'noidea':'noanswer'),letter:T('notletter',r.letter),ok:x.wiki?T('wikiok'):'',fix:T(p===P()?'youwrote':'written',clean(r.ans[p]&&r.ans[p][row.c],40)),unsure:r.wiki&&r.wiki[p]&&(r.wiki[p][row.c]||{}).failed?T('nowiki'):T(wikiCats().includes(row.c)&&r.wiki?'notboth':'notlist')}[p===2&&x.state!=='empty'?'ok':x.state]};
  const cell=(row,p)=>{
    const x=row.w[p], o=row.ov[p], ok=row.right[p];
    return `<div class="cell p${+row.pts[p]} ${x.state==='empty'||ok?'':'bad'} ${x.state==='unsure'&&!ok&&o.right==null&&p<2?'unsure':''}"><div class="top"><span>${p===2?kid:esc(nameOf(p))}</span><b>${T('pts',+row.pts[p])}</b></div>
    <div class="big">${x.state==='empty'?'–':esc(x.name)}</div><p class="why">${why(x,p,row)}${o.pts!=null?' '+T('sethost'):''}</p>
    ${host()?`<div class="fix">${x.state==='empty'?'':`<button id="r${row.c}${p}" data-right="${row.c}-${p}">${T(ok?'markwrong':'markright')}</button>`}<select id="s${row.c}${p}" data-pts="${row.c}-${p}" aria-label="${T('scorefor',nameOf(p),CATS[row.c])}"><option value="">${T('auto',row.auto[p])}</option>${[0,5,10,15].map(v=>`<option value="${v}" ${o.pts===v?'selected':''}>${T('points',v)}</option>`).join('')}</select></div>`:''}</div>`};
  return `<section class="band hero"><h1>${T('results',r.letter,H.n)}</h1><div class="sum">${[0,1,2].map(p=>`<div>${p===2?kid:esc(nameOf(p))}<div class="big">${+j.total[p]}</div></div>`).join('')}</div>
  ${host()?`<button class="go" data-do="next">${T('next')}</button>`:`<p>${T('hostcan',nameOf(0))}</p>`}</section>
  <section class="band">${host()?`<p>${T('fixhelp')}</p>`:''}
  ${j.rows.map((row,c)=>{row.c=c;return `<div class="res"><h3>${CATS[c]}</h3><div>${[0,1,2].map(p=>cell(row,p)).join('')}</div></div>`}).join('')}
  ${host()?'<p style="margin-top:22px"><button class="go" data-do="next">'+T('next')+'</button></p>':''}</section>`;
}
function totals(){
  const list=[...H.rounds,...(H.phase==='results'?[H.round]:[])].map(r=>({r,t:judge(r).total}));
  return {list,sum:[0,1,2].map(p=>list.reduce((s,x)=>s+x.t[p],0))};
}
/* One round's answers, under each player's column */
let openRound=-1;
function answerRows(r){
  return judge(r).rows.map((row,c)=>`<tr class="ans"><th scope="row">${esc(CATS[c])}</th>${row.w.map((x,p)=>`<td class="p${+row.pts[p]}">${x.state==='empty'?'–':row.right[p]?esc(x.name):`<s>${esc(x.name)}</s>`} <small>${+row.pts[p]}</small></td>`).join('')}</tr>`).join('');
}
function tableHtml(){
  if(!wordsReady()) return `<p>${T(wordsError?'loaderr':'connecting')}</p>`;
  const {list,sum}=totals();
  return list.length?`<p class="small">${T('tablehint')}</p><table><thead><tr><th>${T('roundcol')}</th><th>${esc(nameOf(0))}</th><th>${esc(nameOf(1))}</th><th>${T('computer')}</th></tr></thead><tbody>${list.map(({r,t},i)=>`<tr class="rnd" data-round="${i}"><td><button id="rd${i}" aria-expanded="${i===openRound}">${i+1}. ${r.letter}</button></td><td>${t[0]}</td><td>${t[1]}</td><td>${t[2]} <span class="soft">${KIDS[r.age].name}</span></td></tr>${i===openRound?answerRows(r):''}`).join('')}</tbody><tfoot><tr><td>${T('total')}</td>${sum.map(x=>`<td>${x}</td>`).join('')}</tr></tfoot></table>`:`<p>${T('norounds')}</p>`;
}
function overView(){
  const {list,sum}=totals(), top=Math.max(sum[0],sum[1]);
  const win=!list.length?T('over'):sum[0]===sum[1]?T('tie',nameOf(0),nameOf(1)):T('wins',nameOf(sum[0]===top?0:1));
  return hero(sheet('?'),`<h1>${win}</h1>${list.length&&sum[2]>top?`<p>${T('beat',sum[2])}</p>`:''}<div class="card">${tableHtml()}<button class="go" data-do="home">${T('newgame')}</button></div>`);
}

function view(){
  if(!role) return homeView();
  if(role==='g'){
    if(H&&H.phase==='over') return overView();
    if(!G) return joinView();
    if(!H) return Date.now()-joinedAt>12000?noticeView(net.up?'nohost':'cant',net.up?'nohostt':'cantt'):noticeView('connecting','looking');
    if(H.gid!==G.id) return H.gid&&net.online()&&Date.now()-joinedAt>4000?noticeView('full','fullt'):noticeView('connecting','entering');
  }
  if(H.phase==='results'&&!wordsReady()) return noticeView('connecting',wordsError?'loaderr':'timeup');
  return {lobby:lobbyView,setup:setupView,play:playView,collect:playView,results:resultsView,over:overView}[H.phase]();
}
function render(){
  const inRoom=role&&H&&(host()||G&&H.gid===G.id)&&H.phase!=='over', writing=inRoom&&(H.phase==='play'||H.phase==='collect');
  if(writing) startTyping();
  const html=view(), v=$('view');
  if(html!==lastHtml){
    const id=document.activeElement&&document.activeElement.id, val={};
    if(!writing) v.querySelectorAll('input[id]').forEach(i=>{if(!i.readOnly)val[i.id]=i.value});
    v.innerHTML=lastHtml=html;
    Object.keys(val).forEach(k=>{if($(k)&&!$(k).readOnly)$(k).value=val[k]});
    if(writing){mine.ans.forEach((a,i)=>$('a'+i).value=a);scrollTo(0,0);if(H.phase==='play')$('a0').focus({preventScroll:true})}
    else if(id&&$(id)) $(id).focus({preventScroll:true});
  }
  const phase=inRoom?H.phase+H.n:'';
  if(render.phase!==phase){render.phase=phase;scrollTo(0,0);if(inRoom&&H.phase==='play'&&$('table').open)$('table').close()}
  if(writing){
    const r=H.round, me=P(), iFin=r.fin[me]||(!host()&&G.n===H.n&&G.fin), up=timeUp();
    $('fin').disabled=iFin||up;$('fin').textContent=t(iFin?'youfinished':'finished');
    $('who').textContent=up?t('timeup'):iFin?t('canedit',nameOf(1-me)):r.fin[1-me]?'':t(online(1-me)?'writing':'isoffline',nameOf(1-me));
    if($('skip')) $('skip').hidden=!!r.endsAt||up;
    $('barmsg').textContent=r.fin[0]&&r.fin[1]?t('both'):t(r.fin[me]?'barme':'barother',nameOf(1-me));
    lockInputs();drawLive();
  }
  $('bar').hidden=!(writing&&H.phase==='play'&&H.round.endsAt);document.body.classList.toggle('timed',!$('bar').hidden);
  const head=inRoom?`<b>${esc(H.title)}</b>${[0,1].map(i=>H.names[i]?`<span>${dot(i)}${esc(nameOf(i))}${i===P()?' '+T('you'):''}</span>`:'').join('')}<button data-do="table" id="tb">${T('table')}</button>`:'';
  $('head').hidden=!inRoom;
  if(head!==lastHead){const f=document.activeElement&&document.activeElement.id==='tb';$('head').innerHTML=lastHead=head;if(f&&$('tb'))$('tb').focus()}
  if($('table').open) drawTable();
  if(inRoom&&H.phase==='play') tick();
}
let lastTable='';
function drawTable(){
  const t=`<h2 id="tabletitle">${T('table')}</h2><p id="tleft" hidden><b id="tsecs"></b> <span>${T('timeleft')}</span></p>${tableHtml()}<div class="row"><button data-do="closetable">${T('close')}</button>${host()?`<button data-do="end">${T(armed?'endsure':'end')}</button>`:''}</div>`;
  if(t!==lastTable||!$('table').innerHTML) $('table').innerHTML=lastTable=t;
  $('tleft').hidden=!(H.phase==='play'&&H.round.endsAt);if(!$('tleft').hidden)tick();
}
/* Keep the countdown in sight when a phone keyboard moves the page */
if(window.visualViewport){const f=()=>{$('bar').style.transform=`translateY(${Math.max(0,visualViewport.offsetTop)}px)`};visualViewport.addEventListener('scroll',f);visualViewport.addEventListener('resize',f)}

/* ---------- actions ---------- */
const ACT={
  home(){location.href=location.href.split('#')[0]},
  async copy(){
    try{await navigator.clipboard.writeText(link('j'))}catch(e){$('invite').select();document.execCommand('copy')}
    copied=true;render();setTimeout(()=>{copied=false;render()},2500)},
  share(){navigator.share({title:document.title,text:t('sharetext',H.title),url:link('j')}).catch(()=>{})},
  start(){H.phase='setup';saveH()},
  pick(){pickLetter()},
  skip(){if(H.phase==='play'&&!H.round.endsAt){H.phase='setup';H.round=null;saveH()}},
  finish(){
    if(timeUp()) return;
    if(host()) finished(0); else if(!G.fin||G.n!==H.n){clearTimeout(draft);G.n=H.n;G.fin=true;G.ans=mine.ans;saveG();render()}},
  next(){closeRound();H.phase='setup';saveH()},
  table(){armed=false;openRound=-1;drawTable();$('table').showModal()},
  closetable(){$('table').close()},
  end(){
    if(!armed){armed=true;drawTable();return}
    $('table').close();closeRound();H.phase='over';saveH();store.del(key('h'));store.del(key('mh'));history.replaceState(null,'',location.href.split('#')[0]);setTimeout(()=>net.end(),1500)}
};
document.addEventListener('click',e=>{
  if(e.target===$('table')) return $('table').close();
  const row=e.target.closest('tr[data-round]');
  if(row){
    const i=+row.dataset.round, box=$('table').open?$('table'):$('view');
    openRound=openRound===i?-1:i;render();
    return box.querySelector('#rd'+i).focus({preventScroll:true});
  }
  const b=e.target.closest('button');if(!b||b.disabled) return;
  const d=b.dataset;
  if(d.lang&&!role){error='';useLang(d.lang);store.set('cc-lang',LANG);loadWords().catch(()=>{});return render()}
  if(d.do) ACT[d.do]();
  else if(!host()) return;
  else if(d.age){H.age=+d.age;saveH()}
  else if(d.l){const i=H.out.indexOf(d.l);i<0?H.out.push(d.l):H.out.splice(i,1);saveH()}
  else if(d.right){const [c,p]=d.right.split('-').map(Number);H.round.ov[d.right]={right:!judge(H.round).rows[c].right[p]};saveH()}
});
document.addEventListener('change',e=>{
  const opt=e.target.dataset.opt;
  if(opt&&host()&&H.phase==='setup'){H.opt={...H.opt,[opt]:e.target.checked};store.set('cc-live',H.opt);return saveH()}
  const k=e.target.dataset.pts;if(!k||!host()) return;
  const o={...H.round.ov[k]};if(e.target.value==='') delete o.pts; else o.pts=+e.target.value;
  H.round.ov[k]=o;saveH();
});
document.addEventListener('submit',e=>{
  e.preventDefault();
  if(e.target.id==='hostform'){
    const t=clean($('rtitle').value,30), n=clean($('hname').value,16);
    if(!t||!n){error='fill';return render()}
    if(!ready()) return render();
    hostGame(t,n);
  }
  if(e.target.id==='joinform'){const n=clean($('gname').value,16);if(n) joinGame(n)}
});
/* Enter moves to the next category */
document.addEventListener('keydown',e=>{
  const c=e.target.dataset&&e.target.dataset.c;if(c==null||e.key!=='Enter') return;
  e.preventDefault();const n=$('a'+(+c+1));n?n.focus():e.target.blur();
});
addEventListener('hashchange',()=>location.reload());
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&net){net.ping();render()}});

function ready(){
  if(typeof mqtt==='undefined'){error='loaderr';return false}
  if(!crypto.subtle){error='https';return false}
  return true;
}
(function boot(){
  const m=location.hash.match(/^#([hj])\.([\w-]{12})\.([\w-]{22})(?:\.(he|es|fr))?$/);
  const like=(navigator.languages||[navigator.language||'en']).map(x=>x.slice(0,2).replace('iw','he')).find(x=>LANGS[x]);
  useLang(m?m[3+1]||'en':store.get('cc-lang')||like||'en');
  if(m&&ready()){
    room={room:m[2],key:m[3]};
    const saved=m[1]==='h'&&store.get(key('h'));
    if(saved){role='h';H=saved;useLang(H.lang);connect()}
    else{role='g';const g=store.get(key('g'));if(g&&g.name) G=g;connect()}
  }
  render();
})();
