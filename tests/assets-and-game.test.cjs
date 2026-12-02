const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.join(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const html=read('index.html');
const scripts=[...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
test('all scripts exist and parse',()=>{
 for(const [,attrs,body] of scripts){
  const src=attrs.match(/\bsrc="([^"]+)"/);
  new vm.Script(src?read(src[1]):body,{filename:src?src[1]:'index-inline.js'});
 }
});
function load(files){
 const window={};
 for(const file of files)vm.runInNewContext(read(file),{window});
 return window;
}
function jpeg(value){
 assert.match(value,/^data:image\/jpeg;base64,/);
 const b=Buffer.from(value.split(',')[1],'base64');
 assert.equal(b.readUInt16BE(0),0xffd8);
 assert.equal(b.readUInt16BE(b.length-2),0xffd9);
 let i=2;
 while(i+4<b.length){
  if(b[i++]!==255)break;
  while(b[i]===255)i++;
  const marker=b[i++];
  if(marker===0xda||marker===0xd9)break;
  const length=b.readUInt16BE(i);
  if([0xc0,0xc1,0xc2,0xc3].includes(marker)){
   assert.ok(b.readUInt16BE(i+3)>0);
   assert.ok(b.readUInt16BE(i+5)>0);
   return;
  }
  assert.ok(length>=2);
  i+=length;
 }
 assert.fail('JPEG dimensions not found');
}
test('all fourteen room backgrounds and twenty inventory photographs exist',()=>{
 const w=load(['melina-photos.js','club-photos.js','final-room-photos-1.js','final-room-photos-2.js','inventory-photos.js']);
 const f=w.RR_FINAL_PHOTOS,m=w.RR_MELINA_PHOTOS,c=w.RR_NEW_ROOM_PHOTOS;
 const original=html.match(/data:image\/jpeg;base64,[A-Za-z0-9+/=]+/);
 assert.ok(original);
 const rooms=[m[0],f.rudera||m[1],c[0],c[1],c[2],c[3],original[0],f.red_room_ii,f.vip_i,f.vip_ii,f.penthouse_i,f.penthouse_ii,f.elita_i,f.elita_ii];
 assert.equal(rooms.length,14);
 rooms.forEach(jpeg);
 assert.equal(Object.keys(w.RR_ITEM_PHOTOS).length,20);
 Object.values(w.RR_ITEM_PHOTOS).forEach(jpeg);
});
test('all fifteen offline audio recordings exist with Ogg signatures',()=>{
 const w=load(['audio/samples.js',...['city_wet_road','rain_soft','crowd','cafe','fire_hearth','waves_calm'].map(k=>'audio/amb-'+k+'.js')]);
 for(const k of ['card','shuffle','flip','chip','coin','paper','metal','object','heavy',...['city_wet_road','rain_soft','crowd','cafe','fire_hearth','waves_calm'].map(k=>'amb_'+k)]){
  const v=w.RR_AUDIO_SAMPLES[k];
  assert.match(v,/^data:audio\/ogg;base64,/);
  const bytes=Buffer.from(v.split(',')[1],'base64');
  assert.equal(bytes.subarray(0,4).toString(),'OggS');
  assert.ok(bytes.length>100);
 }
});
test('2000 simulated rounds in solo and group modes finish consistently',()=>{
 const script=scripts.find(x=>x[2].includes('class Blackjack'));
 const module={exports:{}};
 vm.runInNewContext(script[2],{module});
 const {Blackjack,score}=module.exports;
 for(let i=0;i<2000;i++){
  const g=new Blackjack({balance:100000,bet:50,group:i%2===0});
  assert.equal(g.start(),true);
  let n=0;
  while(g.phase==='play'&&n++<30){
   if(g.canSplit()&&i%3===0)g.split();
   else if(g.canDouble()&&i%5===0)g.double();
   else if(score(g.hands[g.active])<17)g.hit();
   else g.stand();
  }
  assert.equal(g.phase,'result');
  assert.equal(g.rounds,1);
  assert.ok(g.balance>=0&&Number.isSafeInteger(g.balance));
  if(g.group)for(const stat of Object.values(g.npcStats))assert.equal(stat.wins+stat.losses+stat.pushes,1);
 }
});
