/* The game. The host's browser holds the official state and sends it to the guest.
   The guest only sends a name, answers, and "finished". */
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const clean=(s,n)=>String(s==null?'':s).replace(/\s+/g,' ').trim().slice(0,n);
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
const nameOf=i=>i===2?`${KIDS[H.age].name} (${H.age})`:H.names[i]||(i?'Player 2':'Host');
const key=k=>`cc-${k}-${room.room}`;
const now=()=>Date.now()+(host()?0:net.offset);
const nextRev=s=>s.rev=Math.max((s.rev||0)+1,Date.now());

/* ---------- saving and sending ---------- */
function saveH(){nextRev(H);store.set(key('h'),H);net.sendState();render()}
function saveG(){nextRev(G);store.set(key('g'),G);net.sendState()}
function saveMine(){store.set(key('m'+role),mine)}
function link(r){return location.href.split('#')[0]+'#'+r+'.'+room.room+'.'+room.key}

function connect(){
  joinedAt=Date.now();
  net=new Net({...room,me:role,getState:()=>host()?H:G,onState:host()?fromGuest:fromHost,onChange:render});
}

/* ---------- host ---------- */
function hostGame(title,name){
  room=newRoom();role='h';
  H={rev:0,title,names:[name,''],gid:null,phase:'lobby',age:12,out:[],n:0,round:null,rounds:[]};
  history.replaceState(null,'','#h.'+room.room+'.'+room.key);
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
  if(scoring) return;
  const r=H.round, g=G&&G.n===H.n?G.ans:BLANK();
  r.ans=[(mine&&mine.n===H.n?mine.ans:BLANK()).map(x=>clean(x,40)),g];
  r.comp=CATS.map((_,c)=>kidAnswer(r.letter,c,r.age));
  r.ov={};r.wiki=[null,null];scoring=true;
  /* Unknown celebrities are looked up first. Slow answers are added when they arrive. */
  let open=true;
  const show=()=>{if(!open)return;open=false;scoring=false;if(H.round===r&&H.phase==='collect'){H.phase='results';saveH()}};
  Promise.all([0,1].map(p=>findCelebrity(r.ans[p][7],r.letter).then(x=>{if(x){r.wiki[p]=x;if(!open&&H.phase!=='over')saveH()}}).catch(()=>{r.wiki[p]={failed:true};if(!open&&H.phase!=='over')saveH()}))).then(show);
  setTimeout(show,4000);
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
let draft=0;
document.addEventListener('input',e=>{
  if(e.target.dataset.c==null||!mine||timeUp()) return;
  mine.ans[+e.target.dataset.c]=e.target.value.slice(0,40);saveMine();
  /* Send a hidden copy now and then, so a lost connection doesn't lose the round */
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
      $('secs').textContent=Math.ceil(left/1000);$('fill').style.width=left/EXTRA*100+'%';$('bar').className=left<10000?'late':'';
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
const sheet=(l,pop)=>`<svg class="sheet" viewBox="20 10 370 390" role="img" aria-label="${l==='?'?'A sheet of paper':'The letter is '+l}"><g transform="rotate(-4 200 200)"><path d="M42 32h316v340H42z" fill="#231942" opacity=".22" transform="translate(12 12)"/><path d="M42 32h316v300l-40 40H42z" fill="#fff"/><path d="M358 332l-40 40v-40z" fill="#d5d8e8"/><path d="M42 92h316M42 132h316M42 172h316M42 212h316M42 252h316M42 292h316M42 332h276" stroke="#a9cdf2" stroke-width="2"/><path d="M86 32v340" stroke="#f28aa8" stroke-width="2.5"/><g fill="#231942" opacity=".75"><circle cx="63" cy="82" r="8"/><circle cx="63" cy="202" r="8"/><circle cx="63" cy="322" r="8"/></g><g ${pop?'class="pop" style="transform-origin:218px 200px"':''}><text x="218" y="292" text-anchor="middle" font-family="Fredoka,'Trebuchet MS',sans-serif" font-weight="700" font-size="250" fill="#231942">${l}</text></g></g><g transform="translate(290 385) rotate(-68) scale(.85)"><path d="M0 15L48-4v38z" fill="#f3cfa0"/><path d="M0 15l17-7v14z" fill="#231942"/><path d="M48-4h170v13H48z" fill="#ff7a9f"/><path d="M48 9h170v13H48z" fill="#e93a6d"/><path d="M48 22h170v12H48z" fill="#b51849"/><path d="M218-4h24v38h-24z" fill="#c3c8d6"/><path d="M242-4h18q14 0 14 19t-14 19h-18z" fill="#6fb7f5"/></g></svg>`;
const hero=(left,right,below='')=>`<section class="band hero"><div class="two"><div>${left}</div><div>${right}</div></div>${below}</section>`;
const online=i=>i===P()?net.up>0:net.online();
const dot=i=>`<span class="dot ${i===1&&!H.names[1]?'none':online(i)?'on':''}"></span>`;

function homeView(){
  return hero(sheet('?'),`<h1>Country, City, Animal…</h1><p>One letter, eight categories, two players on any computer or phone, and a computer player to beat.</p>
  <form id="hostform" class="card"><h2>Host a game</h2><label>Room title<input id="rtitle" maxlength="30" required autocomplete="off" placeholder="Friday night game"></label><label>Your name<input id="hname" maxlength="16" required autocomplete="off"></label><button class="go">Host</button>${error?`<p class="err" role="alert">${esc(error)}</p>`:''}</form>`)+
  `<section class="band"><ul class="steps"><li><b>Invite</b>Host a room and send the invite link to the other player.</li><li><b>Write</b>Get a letter and fill in the eight categories. When one of you presses Finished, 30 seconds are left.</li><li><b>Score</b>Answers are checked for you. 5 points for a shared answer, 10 for your own, 15 if nobody else had one. Celebrities we don't know are looked up on Wikipedia.</li></ul></section>`;
}
function joinView(){
  return hero(sheet('?'),`<h1>${H?'Join “'+esc(H.title)+'”':'Join the game'}</h1><p>${H?esc(nameOf(0))+' invited you to play.':'Someone invited you to a word game.'}</p>
  <form id="joinform" class="card"><label>Your name<input id="gname" maxlength="16" required autocomplete="off"></label><button class="go">Enter the room</button></form>`);
}
function noticeView(h,p){return hero(sheet('?'),`<h1>${h}</h1><p>${p}</p><button data-do="home">Go to the start page</button>`)}
const inviteBox=()=>`<div class="invite"><label>Invite link<input id="invite" readonly value="${esc(link('j'))}"></label><button data-do="copy">${copied?'Copied':'Copy'}</button></div>${navigator.share?'<p style="margin:10px 0 0"><button data-do="share">Send with an app</button></p>':''}`;

function lobbyView(){
  const here=!!H.names[1]&&net.online();
  return hero(sheet('?'),`<h1>${esc(H.title)}</h1><div class="card">
  <div class="players">${[0,1].map(i=>`<div><b>${H.names[i]?esc(H.names[i]):'Player 2'}</b>${dot(i)}${i===1&&!H.names[1]?'Not here yet':online(i)?'Online':'Offline'}</div>`).join('')}</div>
  ${host()?`${here?'':`<p>Send this link to the other player.</p>`}${inviteBox()}<p style="margin:16px 0 0"><button class="go" data-do="start" ${here?'':'disabled'}>Start the game</button></p>`
  :`<p style="margin:0">You're in. Waiting for ${esc(nameOf(0))} to start the game.</p>`}</div>`);
}
function setupView(){
  const h=host();
  return hero(sheet('?'),`<h1>Round ${H.n+1}</h1><h3>${h?'Who is the third player this round?':esc(nameOf(0))+' is choosing the third player'}</h3>
  <div id="levels">${AGES.map(a=>`<button id="lv${a}" data-age="${a}" aria-pressed="${a===H.age}" ${h?'':'disabled'}>${face(a)}${KIDS[a].name}<small>Age ${a}</small></button>`).join('')}</div>
  ${h?`<button class="go" data-do="pick">Pick a letter</button>${net.online()?'':`<p style="margin-top:12px"><b>${esc(nameOf(1))} is offline.</b> They can come back with the same invite link.</p>${inviteBox()}`}`:`<p>The round starts when ${esc(nameOf(0))} picks a letter. Get ready to type.</p>`}`,
  `<div id="az">${AZ.map(l=>`<button data-l="${l}" id="az${l}" aria-pressed="${!H.out.includes(l)}" ${h?'':'disabled'}>${l}</button>`).join('')}</div><p class="small" style="margin:8px 0 0">Used letters are crossed out.${h?' Tap a letter to take it out or put it back.':''}</p>`);
}
function playView(){
  const r=H.round;
  return `<section class="band hero"><div class="play"><div>${sheet(r.letter,true)}</div><form id="form" autocomplete="off">
  ${CATS.map((c,i)=>`<label>${c}<input id="a${i}" data-c="${i}" maxlength="40" autocomplete="off" autocorrect="off" autocapitalize="words" spellcheck="false" enterkeyhint="${i<7?'next':'done'}"></label>`).join('')}
  <button type="button" class="go" id="fin" data-do="finish">Finished</button><p id="who" role="status"></p>${host()?'<div><button type="button" id="skip" data-do="skip">Skip this letter</button></div>':''}</form></div></section>`;
}
function resultsView(){
  const r=H.round, j=judge(r), kid=KIDS[r.age].name;
  const why=(x,p,row)=>{
    const forced=row.ov[p].right!=null&&x.state!=='empty';
    if(forced) return row.right[p]?'Marked right by the host':'Marked wrong by the host';
    return {empty:p===2?'No idea':'No answer',letter:`Doesn't start with ${r.letter}`,ok:x.wiki?'Found on Wikipedia':'',fix:`You wrote “${esc(clean(r.ans[p]&&r.ans[p][row.c],40))}”`,unsure:row.c===7&&r.wiki&&r.wiki[p]&&r.wiki[p].failed?'Not in the word list, and Wikipedia could not be reached. Host, please check.':row.c===7&&r.wiki?'Not in the word list or on Wikipedia, so counted as wrong':'Not in the word list, so counted as wrong'}[p===2&&x.state!=='empty'?'ok':x.state].replace('You wrote',p===P()?'You wrote':'Written as')};
  const cell=(row,p)=>{
    const x=row.w[p], o=row.ov[p], ok=row.right[p];
    return `<div class="cell ${x.state==='empty'||ok?'':'bad'} ${x.state==='unsure'&&!ok&&o.right==null&&p<2?'unsure':''}"><div class="top"><span>${p===2?kid:esc(nameOf(p))}</span><b>${+row.pts[p]} pts</b></div>
    <div class="big">${x.state==='empty'?'–':esc(x.name)}</div><p class="why">${why(x,p,row)}${o.pts!=null?' Score set by the host.':''}</p>
    ${host()?`<div class="fix">${x.state==='empty'?'':`<button id="r${row.c}${p}" data-right="${row.c}-${p}">Mark ${ok?'wrong':'right'}</button>`}<select id="s${row.c}${p}" data-pts="${row.c}-${p}" aria-label="Score for ${esc(nameOf(p))}, ${CATS[row.c]}"><option value="">Auto (${row.auto[p]})</option>${[0,5,10,15].map(v=>`<option value="${v}" ${o.pts===v?'selected':''}>${v} points</option>`).join('')}</select></div>`:''}</div>`};
  return `<section class="band hero"><h1>${r.letter}: round ${H.n} results</h1><div class="sum">${[0,1,2].map(p=>`<div>${p===2?kid:esc(nameOf(p))}<div class="big">${+j.total[p]}</div></div>`).join('')}</div>
  ${host()?'<button class="go" data-do="next">Next round</button>':`<p>${esc(nameOf(0))} can correct scores, then starts the next round.</p>`}</section>
  <section class="band">${host()?'<p>If an answer was judged wrongly, mark it right or wrong and everyone\'s points update. This works for the computer too. Or set the score yourself.</p>':''}
  ${j.rows.map((row,c)=>{row.c=c;return `<div class="res"><h3>${CATS[c]}</h3><div>${[0,1,2].map(p=>cell(row,p)).join('')}</div></div>`}).join('')}
  ${host()?'<p style="margin-top:22px"><button class="go" data-do="next">Next round</button></p>':''}</section>`;
}
function totals(){
  const list=[...H.rounds,...(H.phase==='results'?[H.round]:[])].map(r=>({r,t:judge(r).total}));
  return {list,sum:[0,1,2].map(p=>list.reduce((s,x)=>s+x.t[p],0))};
}
function tableHtml(){
  const {list,sum}=totals();
  return list.length?`<table><thead><tr><th>Round</th><th>${esc(nameOf(0))}</th><th>${esc(nameOf(1))}</th><th>Computer</th></tr></thead><tbody>${list.map(({r,t},i)=>`<tr><td><b>${i+1}. ${r.letter}</b></td><td>${t[0]}</td><td>${t[1]}</td><td>${t[2]} <span class="soft">${KIDS[r.age].name}</span></td></tr>`).join('')}</tbody><tfoot><tr><td>Total</td>${sum.map(x=>`<td>${x}</td>`).join('')}</tr></tfoot></table>`:'<p>No rounds played yet.</p>';
}
function overView(){
  const {list,sum}=totals(), top=Math.max(sum[0],sum[1]);
  const win=!list.length?'Game over':sum[0]===sum[1]?`${esc(nameOf(0))} and ${esc(nameOf(1))} tie`:`${esc(nameOf(sum[0]===top?0:1))} wins`;
  return hero(sheet('?'),`<h1>${win}</h1>${list.length&&sum[2]>top?`<p>But the computer beat you both with ${sum[2]} points.</p>`:''}<div class="card">${tableHtml()}<button class="go" data-do="home">New game</button></div>`);
}

function view(){
  if(!role) return homeView();
  if(role==='g'){
    if(H&&H.phase==='over') return overView();
    if(!G) return joinView();
    if(!H) return Date.now()-joinedAt>12000?noticeView(net.up?'The host isn\'t here yet':'Can\'t connect',net.up?'Keep this page open. You\'ll enter as soon as the host is online. If it takes long, ask them for a new link.':'Check your internet connection. This page keeps trying.'):noticeView('Connecting…','Looking for the room.');
    if(H.gid!==G.id) return H.gid&&net.online()&&Date.now()-joinedAt>4000?noticeView('This room is full','Two players are already in this room.'):noticeView('Connecting…','Entering the room.');
  }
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
  if(render.phase!==phase){render.phase=phase;scrollTo(0,0);if(writing&&$('table').open)$('table').close()}
  if(writing){
    const r=H.round, me=P(), iFin=r.fin[me]||(!host()&&G.n===H.n&&G.fin), up=timeUp();
    $('fin').disabled=iFin||up;$('fin').textContent=iFin?'You finished':'Finished';
    $('who').textContent=up?'Time is up. Collecting the answers…':iFin?`You can still edit until the time runs out. It ends sooner if ${nameOf(1-me)} finishes too.`:r.fin[1-me]?'':online(1-me)?`${nameOf(1-me)} is writing.`:`${nameOf(1-me)} is offline.`;
    if($('skip')) $('skip').hidden=!!r.endsAt||up;
    $('barmsg').textContent=r.fin[0]&&r.fin[1]?'You both finished':r.fin[me]?`You finished. ${nameOf(1-me)} has until the time runs out.`:`${nameOf(1-me)} finished! Write your last answers.`;
    lockInputs();
  }
  $('bar').hidden=!(writing&&H.phase==='play'&&H.round.endsAt);document.body.classList.toggle('timed',!$('bar').hidden);
  const head=inRoom?`<b>${esc(H.title)}</b>${[0,1].map(i=>H.names[i]?`<span>${dot(i)}${esc(nameOf(i))}${i===P()?' (you)':''}</span>`:'').join('')}${writing?'':'<button data-do="table" id="tb">Score table</button>'}`:'';
  $('head').hidden=!inRoom;
  if(head!==lastHead){const f=document.activeElement&&document.activeElement.id==='tb';$('head').innerHTML=lastHead=head;if(f&&$('tb'))$('tb').focus()}
  if($('table').open) drawTable();
  if(inRoom&&H.phase==='play') tick();
}
let lastTable='';
function drawTable(){
  const t=`<h2 id="tabletitle">Score table</h2>${tableHtml()}<div class="row"><button data-do="closetable">Close</button>${host()?`<button data-do="end">${armed?'Tap again to end the game':'End the game'}</button>`:''}</div>`;
  if(t!==lastTable||!$('table').innerHTML) $('table').innerHTML=lastTable=t;
}
/* Keep the countdown in sight when a phone keyboard moves the page */
if(window.visualViewport){const f=()=>{$('bar').style.transform=`translateY(${Math.max(0,visualViewport.offsetTop)}px)`};visualViewport.addEventListener('scroll',f);visualViewport.addEventListener('resize',f)}

/* ---------- actions ---------- */
const ACT={
  home(){location.href=location.href.split('#')[0]},
  async copy(){
    try{await navigator.clipboard.writeText(link('j'))}catch(e){$('invite').select();document.execCommand('copy')}
    copied=true;render();setTimeout(()=>{copied=false;render()},2500)},
  share(){navigator.share({title:'Country City',text:`Join my game “${H.title}”`,url:link('j')}).catch(()=>{})},
  start(){H.phase='setup';saveH()},
  pick(){pickLetter()},
  skip(){if(H.phase==='play'&&!H.round.endsAt){H.phase='setup';H.round=null;saveH()}},
  finish(){
    if(timeUp()) return;
    if(host()) finished(0); else if(!G.fin||G.n!==H.n){clearTimeout(draft);G.n=H.n;G.fin=true;G.ans=mine.ans;saveG();render()}},
  next(){closeRound();H.phase='setup';saveH()},
  table(){armed=false;drawTable();$('table').showModal()},
  closetable(){$('table').close()},
  end(){
    if(!armed){armed=true;drawTable();return}
    $('table').close();closeRound();H.phase='over';saveH();store.del(key('h'));store.del(key('mh'));history.replaceState(null,'',location.href.split('#')[0]);setTimeout(()=>net.end(),1500)}
};
document.addEventListener('click',e=>{
  if(e.target===$('table')) return $('table').close();
  const b=e.target.closest('button');if(!b||b.disabled) return;
  const d=b.dataset;
  if(d.do) ACT[d.do]();
  else if(!host()) return;
  else if(d.age){H.age=+d.age;saveH()}
  else if(d.l){const i=H.out.indexOf(d.l);i<0?H.out.push(d.l):H.out.splice(i,1);saveH()}
  else if(d.right){const [c,p]=d.right.split('-').map(Number);H.round.ov[d.right]={right:!judge(H.round).rows[c].right[p]};saveH()}
});
document.addEventListener('change',e=>{
  const k=e.target.dataset.pts;if(!k||!host()) return;
  const o={...H.round.ov[k]};if(e.target.value==='') delete o.pts; else o.pts=+e.target.value;
  H.round.ov[k]=o;saveH();
});
document.addEventListener('submit',e=>{
  e.preventDefault();
  if(e.target.id==='hostform'){
    const t=clean($('rtitle').value,30), n=clean($('hname').value,16);
    if(!t||!n){error='Fill in a room title and your name.';return render()}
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
  if(typeof mqtt==='undefined'){error="Part of the game didn't load. Check your connection and reload the page.";return false}
  if(!crypto.subtle){error='Open this page from its https address to play online.';return false}
  return true;
}
(function boot(){
  const m=location.hash.match(/^#([hj])\.([\w-]{12})\.([\w-]{22})$/);
  if(m&&ready()){
    room={room:m[2],key:m[3]};
    const saved=m[1]==='h'&&store.get(key('h'));
    if(saved){role='h';H=saved;connect()}
    else{role='g';const g=store.get(key('g'));if(g&&g.name) G=g;connect()}
  }
  render();
})();
