/* Connects the two players. Messages go through two free public relays at once, so one can fail.
   Everything is encrypted with a key that exists only in the invite link. */
const RELAYS=['wss://broker.hivemq.com:8884/mqtt','wss://broker.emqx.io:8084/mqtt'];
const b64=u=>{let s='';u.forEach(x=>s+=String.fromCharCode(x));return btoa(s)};
const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const url64=u=>b64(u).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const newRoom=()=>({room:url64(crypto.getRandomValues(new Uint8Array(9))),key:url64(crypto.getRandomValues(new Uint8Array(16)))});

class Net{
  /* me: 'h' host or 'g' guest. getState returns this side's saved state; onState gets the other side's. */
  constructor({room,key,me,getState,onState,onChange}){
    Object.assign(this,{me,getState,onState,onChange,base:`country-city/${room}/`,known:0,seen:0,offset:0,rtt:1e9,up:0,closed:false});
    this.other=me==='h'?'g':'h';
    this.ready=crypto.subtle.importKey('raw',unb64(key.replace(/-/g,'+').replace(/_/g,'/')),'AES-GCM',false,['encrypt','decrypt']).then(k=>{
      this.k=k;if(this.closed)return;
      this.links=RELAYS.map(u=>{
        const c=mqtt.connect(u,{reconnectPeriod:1500,connectTimeout:8000,keepalive:20,clean:true});
        c.on('connect',()=>{c.subscribe(this.base+this.other+'/+',()=>{this.up=this.links.filter(x=>x.connected).length;this.sendState();this.ping();onChange()})});
        c.on('close',()=>{this.up=this.links.filter(x=>x.connected).length;onChange()});
        c.on('error',()=>{});
        c.on('message',(t,p)=>this.hear(t.split('/').pop(),p));
        return c});
      this.timer=setInterval(()=>this.ping(),3000);
    });
  }
  async send(kind,obj,retain=false){
    if(!this.links||this.closed) return;
    const iv=crypto.getRandomValues(new Uint8Array(12));
    const ct=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:new TextEncoder().encode(this.me+kind)},this.k,new TextEncoder().encode(JSON.stringify(obj))));
    const all=new Uint8Array(12+ct.length);all.set(iv);all.set(ct,12);
    const text=b64(all);
    this.links.forEach(c=>{if(c.connected)c.publish(this.base+this.me+'/'+kind,text,{retain})});
  }
  async hear(kind,payload){
    let d;
    try{
      const all=unb64(payload.toString());if(all.length<29) return;
      d=JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:all.slice(0,12),additionalData:new TextEncoder().encode(this.other+kind)},this.k,all.slice(12))));
    }catch(e){return}
    if(this.closed||!d||typeof d!=='object') return;
    if(kind==='s'){if(d.rev>this.known){this.known=d.rev;this.onState(d)}return}
    const was=this.online();this.seen=Date.now();
    if(kind==='p') this.send('q',{t:d.t,now:Date.now(),rev:this.rev()});
    if(kind==='q'){const rtt=Date.now()-d.t;if(rtt>=0&&rtt<=this.rtt+50){this.rtt=rtt;this.offset=d.now+rtt/2-Date.now()}}
    if(kind==='n') this.sendState();
    if((kind==='p'||kind==='q')&&d.rev>this.known) this.send('n',{});
    if(!was) this.onChange();
  }
  rev(){const s=this.getState();return s?s.rev:0}
  ping(){this.send('p',{t:Date.now(),rev:this.rev()})}
  sendState(){const s=this.getState();if(s) this.send('s',s,true)}
  online(){return Date.now()-this.seen<10000}
  /* Remove this room's stored messages from the relays, then disconnect */
  end(){(this.links||[]).forEach(c=>{if(c.connected)['h/s','g/s'].forEach(t=>c.publish(this.base+t,'',{retain:true}))});setTimeout(()=>this.close(),1200)}
  close(){this.closed=true;clearInterval(this.timer);(this.links||[]).forEach(c=>c.end())}
}
