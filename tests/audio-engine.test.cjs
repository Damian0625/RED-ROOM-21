const test = require('node:test');
const assert = require('node:assert/strict');
const {create,normalize} = require('../audio-engine.js');

function fixture({deferResume=false}={}) {
 const gains=[], intervals=new Set(), resumes=[], sources=[];
 const param=()=>({value:1,setTargetAtTime(v){this.value=v},setValueAtTime(){},exponentialRampToValueAtTime(){}});
 const node=()=>({connect(to){this.target=to;return to},start(t){this.startAt=t},stop(t){if(t===undefined)this.cancelled=true},disconnect(){this.disconnected=true}});
 class Context {
  constructor(){this.state='suspended';this.currentTime=0;this.sampleRate=100;this.destination={}}
  createGain(){const g={...node(),gain:param()};gains.push(g);return g}
  createBuffer(){return {getChannelData:()=>new Float32Array(300)}}
  createBufferSource(){const n=node();sources.push(n);return n}
  createBiquadFilter(){return {...node(),frequency:param(),Q:param()}}
  createOscillator(){const n={...node(),frequency:param()};sources.push(n);return n}
  resume(){if(!deferResume){this.state='running';return Promise.resolve()}
   return new Promise(resolve=>resumes.push(()=>{this.state='running';resolve()}))}
  suspend(){this.state='suspended';return Promise.resolve()}
 }
 let n=0;
 const env={AudioContext:Context,localStorage:{getItem:()=>null,setItem(){}},
  setInterval(){intervals.add(++n);return n},clearInterval(i){intervals.delete(i)}};
 return {audio:create(env),gains,intervals,resumes,sources};
}
test('coin gain bypasses item gain while master controls both',async()=>{
 const {audio,gains}=fixture();
 assert.equal(await audio.unlock(),true);
 const [master,music,ambient,cards,items,coins]=gains;
 assert.equal(coins.target,master);
 assert.equal(items.target,master);
 audio.set('items',0);audio.set('coins',80);
 assert.equal(items.gain.value,0);assert.equal(coins.gain.value,.8);
 audio.set('mute',true);assert.equal(master.gain.value,0);
 audio.pause();
});
test('pause during unlock does not start obsolete intervals or block a new unlock',async()=>{
 const {audio,intervals,resumes}=fixture({deferResume:true});
 const first=audio.unlock();audio.pause();
 const second=audio.unlock();
 assert.notEqual(first,second);
 assert.equal(resumes.length,2);
 resumes[0]();assert.equal(await first,false);
 assert.equal(intervals.size,0);
 resumes[1]();assert.equal(await second,true);
 assert.equal(intervals.size,1);
 audio.changeRoom(1);assert.equal(intervals.size,1);
 audio.pause();assert.equal(intervals.size,0);
});
test('corrupt saved settings fall back to defaults',()=>{
 assert.equal(normalize(null).coins,55);
 assert.equal(normalize({master:200,coins:-10}).master,100);
 assert.equal(normalize({coins:-10}).coins,0);
});

test('delayed card and coin sources are cancelled on pause, mute or room switch',async()=>{
 const {audio,sources}=fixture();
 assert.equal(await audio.unlock(),true);
 for(const stop of [()=>audio.pause(),()=>audio.set('mute',true),()=>audio.changeRoom(1)]){
  if(!audio.active)await audio.unlock();
  audio.set('mute',false);
  const from=sources.length;
  audio.play('card',2);
  audio.play('coin',3);
  const delayed=sources.slice(from);
  assert.ok(delayed.length>0);
  assert.ok(delayed.every(n=>n.startAt>=2));
  stop();
  assert.ok(delayed.every(n=>n.cancelled&&n.disconnected));
 }
 audio.pause();
});
test('muting coins does not schedule coin effects or cancel card effects',async()=>{
 const {audio,sources}=fixture();
 await audio.unlock();
 const from=sources.length;
 audio.play('card',2);
 const cards=sources.slice(from);
 audio.set('coins',0);
 const count=sources.length;
 audio.play('coin',2);
 assert.equal(sources.length,count);
 assert.ok(cards.every(n=>!n.cancelled));
 audio.pause();
});

test('soundtrack level normalization preserves headroom and equalizes quiet and loud tracks',()=>{
 const {musicGain}=require('../audio-engine.js');
 const buf=(a)=>({numberOfChannels:1,getChannelData:()=>Float32Array.from(a)});
 for(const amplitude of [.048,.12,.24,.325]){
  const b=buf([amplitude,-amplitude,amplitude,-amplitude]);
  assert.ok(Math.abs(musicGain(b)*amplitude-.045)<.000001);
 }
 const impulse=Array(1000).fill(0);impulse[0]=1.2;
 assert.ok(musicGain(buf(impulse))*1.2<=.750001);
 assert.equal(musicGain(buf([0,0])),0);
 assert.equal(musicGain(buf([.001,-.001])),1);
});
