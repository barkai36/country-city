/* Languages. A room has one language, chosen by the host: texts, letters, word lists and checking all follow it. */
const LANGS={en:{label:'English',dir:'ltr',
cats:['Country','City','Animal','Plant','Object','Boy','Girl','Celebrity'],
kids:{6:'Pip',12:'Max',18:'Zoe',30:'Dan',60:'Ruth'},
ui:{tablehint:"Tap a round to see its answers.",livemarks:"Marks: ✓ right, ✗ wrong letter, ? not on the lists, so it is checked after the round.",live:"Live view",live1:"Show how many answers the other player has written",live2:"Also show how many are right",live3:"Also show which categories they answered",livenote:"It works both ways: you each see the other. Right answers are counted from the word lists, so unusual ones only count after the round.",liveon:"{0} turned this on. During the round you each see how the other is doing, but not the answers.",livecount:"{0}: {1}/{2} answered",liveright:"right so far: {0}",timeleft:"seconds left",
lang:'Language',home:'Country, City, Animal…',intro:'One letter, eight categories, two players on any computer or phone, and a computer player to beat.',hostgame:'Host a game',roomtitle:'Room title',example:'Friday night game',yourname:'Your name',host:'Host',
s1:'Invite',s1t:'Host a room and send the invite link to the other player.',s2:'Write',s2t:'Get a letter and fill in the eight categories. When one of you presses Finished, 30 seconds are left.',s3:'Score',s3t:"Answers are checked for you. 5 points for a shared answer, 10 for your own, 15 if nobody else had one. Places, animals, plants and celebrities we don't know are looked up on Wikipedia.",
joinroom:'Join “{0}”',join:'Join the game',invited:'{0} invited you to play.',invitedanon:'Someone invited you to a word game.',enter:'Enter the room',tostart:'Go to the start page',invitelink:'Invite link',copy:'Copy',copied:'Copied',share:'Send with an app',sharetext:'Join my game “{0}”',
player2:'Player 2',hostname:'Host',online:'Online',offline:'Offline',nothere:'Not here yet',sendlink:'Send this link to the other player.',start:'Start the game',waitstart:"You're in. Waiting for {0} to start the game.",
round:'Round {0}',who3:'Who is the third player this round?',choosing:'{0} is choosing the third player',age:'Age {0}',pick:'Pick a letter',isoffline:'{0} is offline.',comeback:'They can come back with the same invite link.',getready:'The round starts when {0} picks a letter. Get ready to type.',used:'Used letters are crossed out.',tapletter:'Tap a letter to take it out or put it back.',
finished:'Finished',youfinished:'You finished',skip:'Skip this letter',timeup:'Time is up. Checking the answers…',canedit:'You can still edit until the time runs out. It ends sooner if {0} finishes too.',writing:'{0} is writing.',both:'You both finished',barme:'You finished. {0} has until the time runs out.',barother:'{0} finished! Write your last answers.',
results:'{0}: round {1} results',next:'Next round',hostcan:'{0} can correct scores, then starts the next round.',fixhelp:"If an answer was judged wrongly, mark it right or wrong and everyone's points update. This works for the computer too. Or set the score yourself.",pts:'{0} pts',auto:'Auto ({0})',points:'{0} points',scorefor:'Score for {0}, {1}',markright:'Mark right',markwrong:'Mark wrong',
mr:'Marked right by the host',mw:'Marked wrong by the host',noidea:'No idea',noanswer:'No answer',notletter:"Doesn't start with {0}",wikiok:'Found on Wikipedia',youwrote:'You wrote “{0}”',written:'Written as “{0}”',nowiki:'Not in the word list, and Wikipedia could not be reached. Host, please check.',notboth:'Not in the word list or on Wikipedia, so counted as wrong',notlist:'Not in the word list, so counted as wrong',sethost:'Score set by the host.',
table:'Score table',roundcol:'Round',computer:'Computer',total:'Total',norounds:'No rounds played yet.',close:'Close',end:'End the game',endsure:'Tap again to end the game',over:'Game over',tie:'{0} and {1} tie',wins:'{0} wins',beat:'But the computer beat you both with {0} points.',newgame:'New game',you:'(you)',
connecting:'Connecting…',looking:'Looking for the room.',entering:'Entering the room.',nohost:"The host isn't here yet",nohostt:"Keep this page open. You'll enter as soon as the host is online. If it takes long, ask them for a new link.",cant:"Can't connect",cantt:'Check your internet connection. This page keeps trying.',full:'This room is full',fullt:'Two players are already in this room.',fill:'Fill in a room title and your name.',loaderr:"Part of the game didn't load. Check your connection and reload the page.",https:'Open this page from its https address to play online.',letter:'The letter {0}'}}};

const WORDLISTS={};
let LANG='', LISTS=null;
/* Text in the current language. In Hebrew, inserted names are isolated so English names don't scramble the line. */
function t(k,...a){
  const s=LANGS[LANG].ui[k]||LANGS.en.ui[k];
  return s.replace(/\{(\d)\}/g,(m,i)=>LANGS[LANG].dir==='rtl'&&typeof a[i]!=='number'?'\u2068'+a[i]+'\u2069':a[i]);
}
const wordsReady=()=>!!WORDLISTS[LANG]&&(LANG==='he'||!!WORDLISTS.en);
/* Spanish and French also use the English lists of names and celebrities, which are mostly spelled the same */
function useWords(){
  const own=WORDLISTS[LANG];
  LISTS=!wordsReady()?null:LANG==='es'||LANG==='fr'?own.map((x,c)=>c<5?x:x+'\n'+WORDLISTS.en[c]):own;
}
function useLang(code){
  if(!Object.hasOwn(LANGS,code||"")) code='en';
  if(code!==LANG){
    LANG=code;const L=LANGS[code];
    CATS=L.cats;AGES.forEach(a=>KIDS[a]={name:L.kids[a]});
    WORDS=L.words||WORDS_EN;AZ=Object.keys(WORDS);
    Object.keys(INDEX).forEach(k=>delete INDEX[k]);CACHE.clear();
    if(typeof document!=='undefined'){document.documentElement.lang=code;document.documentElement.dir=L.dir;document.title=code==='en'?'Country City online':CATS[0]+' '+CATS[1]}
  }
  useWords();
}
/* The word lists are big, so only the ones in use are loaded */
const loading={}, langScript=typeof document!=='undefined'&&document.currentScript.src;
function loadWords(){
  const code=LANG, need=code==='he'?['he']:code==='en'?['en']:['en',code];
  return Promise.all(need.map(g=>WORDLISTS[g]?0:loading[g]||(loading[g]=new Promise((ok,no)=>{
    const s=document.createElement('script');s.src=langScript.replace('lang.js','words'+(g==='en'?'':'-'+g)+'.js');
    s.onload=()=>WORDLISTS[g]?ok():no(new Error('empty'));s.onerror=()=>{s.remove();no(new Error('not loaded'))};document.head.append(s);
  }).catch(e=>{delete loading[g];throw e})))).then(()=>{if(code===LANG)useWords()});
}
