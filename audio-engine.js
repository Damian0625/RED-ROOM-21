/* RED ROOM 21 — offline audio, original procedural sounds. Optional CC0 recordings in audio/samples.js. */
(function(root){
"use strict";
const defaults={master:80,music:35,ambient:65,cards:90,items:65,coins:55,mute:false};
const rooms=[
 ["hum",65,48],["rain",72,45],["vent",90,48],["vent",100,50],["club",118,45],["club",132,43],["room",76,48],["room",82,50],["fire",72,53],["room",94,55],["fire",64,48],["city",60,52],["fire",58,50],["waves",78,48]
];
const musicKeys=["music_dusk","music_dusk","music_dusk","music_dusk","music_club","music_club","jazz","jazz","jazz","jazz","music_lounge","music_lounge","music_lounge","music_lounge"];
const ambienceKeys=["city_wet_road","rain_soft","crowd","cafe","crowd","crowd","cafe","cafe","fire_hearth","cafe","fire_hearth","city_wet_road","fire_hearth","waves_calm"];
function normalize(x={}){if(!x||typeof x!=="object")x={};const y={...defaults};for(const k of Object.keys(defaults))if(k!=="mute"&&typeof x[k]==="number"&&Number.isFinite(x[k]))y[k]=Math.max(0,Math.min(100,x[k]));y.mute=x.mute===true;return y}
function itemType(n){n=String(n).toLowerCase();if(/monet|grosz|kapsel/.test(n))return "coin";if(/banknot|dokument|akt własności|udział/.test(n))return "paper";if(/żeton/.test(n))return "chip";if(/plakiet|sztab/.test(n))return "heavy";if(/zegarek|pierścion/.test(n))return "metal";return "object"}
// Keep different soundtrack recordings at a similar RMS while preserving headroom.
function musicGain(buffer){
 if(!buffer||!Number.isInteger(buffer.numberOfChannels)||buffer.numberOfChannels<1)return .25;
 let sum=0,peak=0,n=0;
 for(let c=0;c<buffer.numberOfChannels;c++){
  const data=buffer.getChannelData(c);
  for(let i=0;i<data.length;i++){const v=data[i];if(!Number.isFinite(v))return .25;sum+=v*v;peak=Math.max(peak,Math.abs(v));n++}
 }
 if(!n||peak<.0001)return 0;
 const rms=Math.sqrt(sum/n);
 return Math.min(1,.045/rms,.75/peak);
}
function create(env=root){
 let settings=normalize(),ctx=null,buses={},noise=null,room=0,loop=null,beat=0,ambient=null,started=false;
 try{settings=normalize(JSON.parse(env.localStorage.getItem("rr21-audio-v1")||"{}"))}catch(e){}
 const samples=()=>env.RR_AUDIO_SAMPLES||{},decoded=new Map(),pending=new Map(),musicLevels=new WeakMap();
 const transients=new Map();
 function track(source,bus,...nodes){const cleanup=()=>{transients.delete(source);for(const n of [source,...nodes])try{n.disconnect()}catch(e){}};transients.set(source,{bus,cleanup});source.onended=cleanup;}
 function stopTransients(busesToStop=null){for(const [source,entry] of [...transients]){if(busesToStop&&!busesToStop.includes(entry.bus))continue;try{source.stop()}catch(e){}entry.cleanup();}}
 function apply(){if(!ctx)return;for(const k of ["master","music","ambient","cards","items","coins"]){const v=k==="master"&&settings.mute?0:settings[k]/100;buses[k].gain.setTargetAtTime(v,ctx.currentTime,.035)}}
 function set(k,v){if(!(k in defaults))return;settings=normalize({...settings,[k]:v});apply();if(settings.mute||settings.master===0)stopTransients();else if(k!=="master"&&settings[k]===0)stopTransients([k]);try{env.localStorage.setItem("rr21-audio-v1",JSON.stringify(settings))}catch(e){}}
 function init(){if(ctx)return true;const C=env.AudioContext||env.webkitAudioContext;if(!C)return false;try{ctx=new C();for(const k of ["master","music","ambient","cards","items","coins"])buses[k]=ctx.createGain();buses.master.connect(ctx.destination);for(const k of ["music","ambient","cards","items"])buses[k].connect(buses.master);buses.coins.connect(buses.master);noise=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate);const a=noise.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1;apply();return true}catch(e){ctx=null;return false}}
 function tone(bus,hz,duration,amp,type="sine",delay=0,end=hz){if(!ctx)return;const t=ctx.currentTime+delay,o=ctx.createOscillator(),g=ctx.createGain();o.type=type;o.frequency.setValueAtTime(hz,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,end),t+duration);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0002,amp),t+.009);g.gain.exponentialRampToValueAtTime(.0001,t+duration);o.connect(g);g.connect(buses[bus]);track(o,bus,g);o.start(t);o.stop(t+duration+.01)}
 function hiss(bus,frequency,duration,amp,delay=0,q=.8){if(!ctx)return;const t=ctx.currentTime+delay,o=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain();o.buffer=noise;f.type="bandpass";f.frequency.value=frequency;f.Q.value=q;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0002,amp),t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+duration);o.connect(f);f.connect(g);g.connect(buses[bus]);track(o,bus,f,g);o.start(t,Math.random()*2);o.stop(t+duration+.01)}
 async function loadSample(key){if(decoded.has(key))return decoded.get(key);if(pending.has(key))return pending.get(key);const data=samples()[key];if(!ctx||typeof data!=="string"||!/^data:audio\//.test(data))return null;const p=(async()=>{try{const bytes=Uint8Array.from(env.atob(data.split(",")[1]),c=>c.charCodeAt(0));const b=await ctx.decodeAudioData(bytes.buffer);decoded.set(key,b);return b}catch(e){return null}})();pending.set(key,p);const b=await p;pending.delete(key);return b}
 function recorded(key,bus,delay=0){const buffer=decoded.get(key);if(!buffer){void loadSample(key);return false}const source=ctx.createBufferSource();source.buffer=buffer;const g=ctx.createGain();g.gain.value=.5;source.connect(g);g.connect(buses[bus]);track(source,bus,g);source.start(ctx.currentTime+delay);return true}
 function play(key,delay=0){if(!started||!ctx||ctx.state!=="running"||settings.mute)return;const bus=key==="coin"?"coins":/^(card|shuffle|flip)$/.test(key)?"cards":"items";if(settings.master===0||settings[bus]===0)return;if(recorded(key,bus,delay))return;
 if(key==="card"||key==="flip"){hiss(bus,2600,.13,.12,delay);hiss(bus,850,.065,.09,delay+.04)}
 else if(key==="shuffle"){for(let j=0;j<5;j++)hiss(bus,1700+j*140,.10,.055,delay+j*.045)}
 else if(key==="coin"){for(const [j,h] of [2400,3700,5100].entries())tone(bus,h,.10+j*.03,.027,"sine",delay+j*.022,h*.75);hiss(bus,1300,.05,.035,delay)}
 else if(key==="chip"){tone(bus,850,.08,.08,"triangle",delay,260);hiss(bus,2100,.06,.065,delay+.035)}
 else if(key==="paper"){hiss(bus,1450,.19,.075,delay);hiss(bus,3200,.12,.04,delay+.04)}
 else if(key==="heavy"){tone(bus,160,.17,.13,"sine",delay,45);hiss(bus,600,.08,.06,delay)}
 else if(key==="metal"){tone(bus,1800,.13,.045,"triangle",delay,1000);hiss(bus,1000,.065,.04,delay)}
 else if(key==="object"){tone(bus,240,.12,.07,"triangle",delay,75);hiss(bus,750,.07,.045,delay)}
 }
 let ambientEpoch=0,ambientRecorded=false;
 function stopAmbient(){ambientEpoch++;ambientRecorded=false;stopTransients(["ambient"]);if(ambient){try{ambient.stop()}catch(e){}ambient=null}}
 function background(){if(!ctx||!started||ctx.state!=="running")return;stopAmbient();const [kind]=rooms[room];const src=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain();src.buffer=noise;src.loop=true;f.type="lowpass";f.frequency.value={hum:160,rain:2300,vent:350,club:180,room:520,fire:850,city:260,waves:540}[kind];g.gain.value={hum:.035,rain:.035,vent:.045,club:.04,room:.02,fire:.024,city:.03,waves:.055}[kind];src.connect(f);f.connect(g);g.connect(buses.ambient);src.start();ambient=src;const token=ambientEpoch;void loadSample('amb_'+ambienceKeys[room]).then(buffer=>{if(!buffer||token!==ambientEpoch||!started||ctx.state!=='running')return;try{ambient.stop()}catch(e){}const a=ctx.createBufferSource(),gain=ctx.createGain();a.buffer=buffer;a.loop=true;gain.gain.value=.18;a.connect(gain);gain.connect(buses.ambient);a.start();ambient=a;ambientRecorded=true})}
 let musicSource=null,musicPending=0,musicActive=false;
 function stopMusic(){musicPending++;musicActive=false;stopTransients(["music"]);if(musicSource){try{musicSource.stop()}catch(e){}musicSource=null}}
 async function musicRecording(){stopMusic();const token=musicPending;const buffer=await loadSample(musicKeys[room]);if(!buffer||token!==musicPending||!started||ctx.state!=="running")return;const src=ctx.createBufferSource(),g=ctx.createGain();src.buffer=buffer;src.loop=true;if(!musicLevels.has(buffer))musicLevels.set(buffer,musicGain(buffer));g.gain.value=musicLevels.get(buffer);src.connect(g);g.connect(buses.music);src.start();musicSource=src;musicActive=true}
 function tick(){if(!started||ctx.state!=="running"||settings.mute)return;const [kind,bpm,base]=rooms[room];const step=beat++,degree=[0,3,7,10,7,5,3,0][step%8],f=440*Math.pow(2,(base+degree-69)/12),dur=60/bpm;
 if(!musicActive){if(step%4===0)tone("music",f/2,dur*.85,.045,"sine");tone("music",f,dur*.65,room>=6?.022:.016,room>=6?"sine":"triangle");if(room===4||room===5)tone("music",65,.17,.09,"sine",0,35)}
 if(ambientRecorded)return;if(kind==="fire"&&step%3===0)hiss("ambient",2500,.08,.024);if(kind==="rain"&&step%4===0)hiss("ambient",1800,.12,.025);if(kind==="waves"&&step%4===0)hiss("ambient",420,dur*1.7,.045);if(kind==="hum"&&step%8===0)tone("ambient",52,.7,.018,"sine");}
 function restart(){if(loop!==null)env.clearInterval(loop);loop=null;if(!started)return;beat=0;background();void musicRecording();loop=env.setInterval(tick,60000/rooms[room][1]);tick()}
 let unlocking=null,epoch=0;
 function unlock(){
  if(unlocking)return unlocking;
  if(started&&ctx?.state==="running")return Promise.resolve(true);
  if(!init())return Promise.resolve(false);
  const current=epoch;
  const task=(async()=>{try{
   await ctx.resume();
   if(ctx.state!=="running"||current!==epoch)return false;
   await Promise.all(["card","shuffle","flip","chip","coin","paper","metal","object","heavy"].map(loadSample));
   if(current!==epoch||ctx.state!=="running")return false;
   started=true;restart();return true;
  }catch(e){return false}})();
  unlocking=task;
  void task.finally(()=>{if(unlocking===task)unlocking=null});
  return task;
 }
 function changeRoom(i){if(!Number.isInteger(i)||!rooms[i]||i===room)return;room=i;stopTransients();if(started)restart()}
 function pause(){epoch++;unlocking=null;if(loop!==null)env.clearInterval(loop);loop=null;stopAmbient();stopMusic();stopTransients();started=false;if(ctx&&ctx.state!=="closed")void ctx.suspend().catch(()=>{})}
 return {get settings(){return {...settings}},get active(){return started},set,unlock,play,changeRoom,pause};
}
const api={create,normalize,itemType,rooms,defaults,ambienceKeys,musicKeys,musicGain};if(typeof module!=="undefined")module.exports=api;else root.RR_AUDIO=api;
})(globalThis);
