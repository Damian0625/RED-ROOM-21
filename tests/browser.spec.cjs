const { test, expect } = require('@playwright/test');
const path = require('node:path');
const url = 'file://' + path.resolve(__dirname, '../index.html');
const key = 'rr21-career-v04';
async function state(page) { return page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key); }
async function seed(page, data) {
 await page.goto(url);
 await page.evaluate(({k,data})=>localStorage.setItem(k,JSON.stringify(data)),{k:key,data});
 await page.reload();
 await expect(page.locator('#runtimeNotice')).toBeHidden();
}
test('new career, fourteen room previews, deal and reload',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(url);
 await expect(page.locator('#runtimeNotice')).toBeHidden();
 expect((await state(page)).game.balance).toBe(500);
 await expect(page.locator('.stakeitems')).toContainText('Kapsel');
 await page.locator('#navRooms').click();
 await page.getByRole('button',{name:'Podgląd',exact:true}).first().click();
 await expect(page.locator('.roompreview')).toBeVisible();
 expect((await state(page)).game.balance).toBe(500);
 await page.locator('#closeSettings').click();
 await page.locator('#deal').click();
 await expect(page.locator('#dealer .card').first()).toBeVisible();
 const a=await state(page);await page.reload();expect((await state(page)).game.balance).toBe(a.game.balance);
 if(a.game.phase==='play') await expect(page.locator('#hit')).toBeVisible();
 expect(errors).toEqual([]);
});
for(const [i,balance] of [500,50000,100000,250000,500000,1500000,2500000,5000000,10000000,25000000,50000000,200000000,1000000000,2500000000].entries()){
 test('room '+i,async({page})=>{
 await seed(page,{owned:[],peak:balance,game:{balance,bet:50}});
 await expect(page.locator('#scene')).toHaveAttribute('data-room',String(i));
 if(i!==6){const img=page.locator('.careerroom img');await expect(img).toBeVisible();await expect.poll(()=>img.evaluate(e=>e.complete&&e.naturalWidth>0)).toBe(true);}
 else await expect(page.locator('.careerroom')).toBeHidden();
 await page.locator('#deal').click();await expect(page.locator('#dealer .card').first()).toBeVisible();
 });
}
test('owned car can be wagered and saved',async({page})=>{
 const owned=Array(12).fill(0);owned[6]=1;
 await seed(page,{owned,peak:10750000,game:{balance:3250000,bet:50}});
 await page.locator('#navPlayers').click();
 await page.getByRole('button',{name:'Postaw rzecz',exact:true}).click();
 await expect(page.locator('.stakeitems')).toContainText('Samochód');
 await page.locator('#deal').click();
 let a=await state(page);
 if(a.game.phase==='play'){
 expect(a.owned[6]).toBe(0);expect(a.escrow.id).toBe(6);
 await page.reload();
 await expect(page.locator('#double')).toBeDisabled();
 await expect(page.locator('#split')).toBeDisabled();
 await page.locator('#stand').click();
 }
 a=await state(page);expect(a.escrow).toBeNull();
 expect([0,1]).toContain(a.owned[6]);
});

test('legacy manual room migrates once without losing assets or money',async({page})=>{
 const owned=Array(12).fill(0);owned[6]=1;
 await seed(page,{room:3,owned,peak:10750000,game:{balance:3250000,bet:50}});
 await expect(page.locator('#scene')).toHaveAttribute('data-room','6');
 let a=await state(page);expect(a.schema).toBe(7);expect(a.room).toBe(6);expect(a.owned[6]).toBe(1);expect(a.game.balance).toBe(3250000);
 await page.reload();a=await state(page);expect(a.room).toBe(6);expect(a.game.balance).toBe(3250000);
});

test('schema 5 manual club migrates to first club',async({page})=>{
 await seed(page,{schema:5,room:3,owned:[],peak:2500000,game:{balance:2500000,bet:50}});
 await expect(page.locator('#scene')).toHaveAttribute('data-room','4');
 let a=await state(page);expect(a.schema).toBe(7);expect(a.room).toBe(4);expect(a.game.balance).toBe(2500000);
 await page.reload();expect((await state(page)).room).toBe(4);
});

test('schema 6 rooms migrate once and retain owned assets',async({page})=>{
 const owned=Array(12).fill(0);owned[6]=1;
 for(const [old,target] of [[7,8],[8,10],[9,12]]){
 await seed(page,{schema:6,room:old,owned,peak:2500000000,game:{balance:2500000000,bet:50}});
 await expect(page.locator('#scene')).toHaveAttribute('data-room',String(target));
 let a=await state(page);expect(a.schema).toBe(7);expect(a.room).toBe(target);expect(a.game.balance).toBe(2500000000);expect(a.owned[6]).toBe(1);
 await page.reload();expect((await state(page)).room).toBe(target);
 }
});

test('all fourteen previews are available and do not change career',async({page})=>{
 test.setTimeout(90000);
 await page.setViewportSize({width:1280,height:720});
 await seed(page,{schema:7,owned:[],peak:500,game:{balance:500,bet:50}});
 const before=await state(page);
 await page.locator('#navRooms').click();
 const buttons=page.getByRole('button',{name:'Podgląd',exact:true});
 await expect(buttons).toHaveCount(14);
 for(let i=0;i<14;i++){
   await buttons.nth(i).click();
   await expect(page.locator('.roompreview')).toBeVisible();
   if(i===6){
     const preview=page.locator('.original-room-preview');
     await expect(preview).toBeVisible();
     expect(await preview.evaluate(e=>getComputedStyle(e).backgroundImage.startsWith('url("data:image/'))).toBe(true);
   }else{
     const img=page.locator('.roompreview img');
     await expect.poll(()=>img.evaluate(e=>e.complete&&e.naturalWidth>0)).toBe(true);
   }
   expect((await state(page)).game.balance).toBe(before.game.balance);
   expect((await state(page)).room).toBe(before.room);
 }
});
for(const size of [{width:1280,height:720},{width:844,height:390},{width:390,height:844}]){
 test('all rooms fit the play area '+size.width+'x'+size.height,async({page})=>{
   test.setTimeout(120000);
   await page.setViewportSize(size);
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   for(const [i,balance] of [500,50000,100000,250000,500000,1500000,2500000,5000000,10000000,25000000,50000000,200000000,1000000000,2500000000].entries()){
     await seed(page,{schema:7,owned:[],peak:balance,game:{balance,bet:50}});
     await expect(page.locator('#scene')).toHaveAttribute('data-room',String(i));
     await page.locator('#deal').click();
     await expect(page.locator('#dealer .card').first()).toBeVisible();
     const bounds=await page.evaluate(()=>{
       const frame=document.querySelector('#scene').getBoundingClientRect();
       return [...document.querySelectorAll('.controls button:not([hidden]),.surface .card,.betbar,.balanceBox')].filter(e=>e.getClientRects().length).map(e=>{
         const r=e.getBoundingClientRect();
         return {name:e.id||e.className,inside:r.left>=frame.left-2&&r.right<=frame.right+2&&r.top>=frame.top-2&&r.bottom<=frame.bottom+2};
       });
     });
     expect(bounds.filter(e=>!e.inside)).toEqual([]);
     if(size.width===1280){
       await expect.poll(()=>page.locator('.surface .card').evaluateAll(es=>es.every(e=>Number(getComputedStyle(e).opacity)===1))).toBe(true);
       await page.screenshot({path:test.info().outputPath('room-'+String(i+1).padStart(2,'0')+'.png'),animations:'disabled'});
     }
   }
   expect(errors).toEqual([]);
 });
}

test('inventory categories and owned asset cards preserve wealth',async({page})=>{
 const owned=Array(12).fill(0);owned[0]=2;owned[4]=1;owned[6]=1;
 const balance=15000000;
 await seed(page,{schema:7,owned,peak:balance,game:{balance,bet:50}});
 const before=await state(page);
 await page.locator('#navPlayers').click();
 await expect(page.locator('.inv-summary .inv-total')).toHaveCount(4);
 await page.getByRole('button',{name:'Pojazdy',exact:true}).click();
 await expect(page.locator('.inv-item')).toHaveCount(1);
 await expect(page.locator('.inv-item')).toContainText('Samochód');
 await page.getByRole('button',{name:'Elektronika',exact:true}).click();
 await expect(page.locator('.inv-item')).toHaveCount(1);
 await expect(page.locator('.inv-item')).toContainText('Stary telefon');
 await page.getByRole('button',{name:'Wszystko',exact:true}).click();
 const carImage=page.locator('.inv-item[data-category="vehicles"] img.item-photo');await expect(carImage).toBeVisible();await expect.poll(()=>carImage.evaluate(e=>e.complete&&e.naturalWidth===160)).toBe(true);
 expect((await state(page)).game.balance).toBe(before.game.balance);
 expect((await state(page)).owned).toEqual(before.owned);
 await page.locator('#closeSettings').click();
 await page.locator('#navGallery').click();
 await page.getByRole('button',{name:'Elektronika',exact:true}).click();
 const card=page.locator('.inv-item[data-item="Stary telefon"]');
 await card.getByRole('button',{name:'Kup',exact:true}).click();
 let after=await state(page);expect(after.owned[0]).toBe(3);expect(after.game.balance).toBe(balance-15000);
 await card.getByRole('button',{name:'Sprzedaj',exact:true}).click();
 after=await state(page);expect(after.owned[0]).toBe(2);expect(after.game.balance).toBe(balance);
 await page.locator('#closeSettings').click();
 await page.reload();expect((await state(page)).owned).toEqual(before.owned);
});
test('inventory supports a narrow phone viewport',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await seed(page,{schema:7,owned:[],peak:500,game:{balance:500,bet:50}});
 await page.locator('.rr-mobile-menu').click();
 await page.locator('#navPlayers').click();
 await expect(page.locator('.inv-item')).toContainText('Kapsel');
 const panel=page.locator('#settings');expect(await panel.evaluate(e=>e.scrollWidth<=e.clientWidth+2)).toBe(true);
 await page.getByRole('button',{name:'Postaw 1 szt.',exact:true}).click();
 expect((await state(page)).game.bet).toBe(50);
});

test('photographic inventory stake loads and keeps its value',async({page})=>{
 await seed(page,{schema:7,owned:[],peak:500,game:{balance:500,bet:50}});
 const stake=page.locator('.stakeitems .item-photo').first();
 await expect(stake).toBeVisible();await expect.poll(()=>stake.evaluate(e=>e.complete&&e.naturalWidth===160)).toBe(true);
 await page.locator('#navPlayers').click();
 const cap=page.locator('.inv-item[data-item="Kapsel"]');
 await expect(cap.locator('img')).toBeVisible();
 await expect(cap).toContainText('0,50');
 await cap.getByRole('button',{name:'Postaw 1 szt.',exact:true}).click();
 expect((await state(page)).game.bet).toBe(50);
 expect((await state(page)).game.balance).toBe(500);
});

test('denominations use separate readable artwork',async({page})=>{
 await seed(page,{schema:7,owned:[],peak:38800,game:{balance:38800,bet:50}});
 const art=await page.evaluate(()=>['Banknot 10 zł','Banknot 20 zł','Banknot 50 zł','Banknot 100 zł','Banknot 200 zł','Banknot 500 zł','Moneta 1 zł','Moneta 2 zł','Moneta 5 zł','Grosz','Żeton 100 zł','Żeton 500 zł','Żeton 1000 zł','Plakietka 25 000 zł'].map(n=>denominationArt(n,8)));
 expect(new Set(art).size).toBe(art.length);
 expect(art.every(x=>x.startsWith('<svg'))).toBe(true);
 await page.locator('#navPlayers').click();
 const coin=page.locator('.inv-item img.denom-photo').first();
 await expect(coin).toBeVisible();
 await expect.poll(()=>coin.evaluate(e=>e.complete&&e.naturalWidth>0)).toBe(true);
});
test('group AI strategies and persistent results',async({page})=>{
 await seed(page,{schema:7,owned:[],peak:50000,game:{balance:50000,bet:50,group:true}});
 await page.locator('#deal').click();
 if((await state(page)).game.phase==='play')await page.locator('#stand').click();
 const a=await state(page);
 expect(a.game.npcs).toHaveLength(3);
 expect(a.game.npcs.map(p=>p.style)).toEqual(['Ostrożna','Taktyczna','Ryzykowna']);
 expect(Object.values(a.game.npcStats).every(x=>x.wins+x.losses+x.pushes===1)).toBe(true);
 await page.reload();
 expect((await state(page)).game.npcStats).toEqual(a.game.npcStats);
});
test('ambient scene effects change and can be disabled persistently',async({page})=>{
 await seed(page,{schema:7,owned:[],peak:50000,game:{balance:50000,bet:50}});
 await expect(page.locator('.rr-fx-smoke')).toHaveCount(1);
 await expect(page.locator('.rr-fx-rain')).toHaveCount(1);
 await page.locator('#navSettings').click();
 await page.getByRole('button',{name:'Animacje otoczenia: włączone',exact:true}).click();
 await expect(page.locator('.rr-ambient')).toBeHidden();
 await page.reload();await expect(page.locator('.rr-ambient')).toBeHidden();
 await page.locator('#navSettings').click();
 await page.getByRole('button',{name:'Animacje otoczenia: wyłączone',exact:true}).click();
 await expect(page.locator('.rr-ambient')).toBeVisible();
 await page.locator('#closeSettings').click();
 await page.locator('#navRooms').click();
 await page.getByRole('button',{name:'Wejdź',exact:true}).first().click();
 await expect(page.locator('#scene')).toHaveAttribute('data-room','0');
 await expect(page.locator('.rr-fx-bulb')).toHaveCount(1);
 await expect(page.locator('.rr-fx-rain')).toHaveCount(0);
});

test('audio settings and independent coin control survive reload',async({page})=>{
 await seed(page,{schema:7,owned:[],peak:500,game:{balance:500,bet:50}});
 await page.locator('#navSettings').click();
 await expect(page.locator('.audio-row input')).toHaveCount(6);
 const coins=page.getByRole('slider',{name:'Monety i kapsle'});
 await coins.fill('0');
 await page.getByRole('button',{name:'Odsłuch monet',exact:true}).click();
 await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('rr21-audio-v1')).coins)).toBe(0);
 await page.getByRole('checkbox',{name:'Wycisz wszystko'}).check();
 await expect(coins).toBeDisabled();
 await page.reload();await page.locator('#navSettings').click();
 await expect(page.getByRole('checkbox',{name:'Wycisz wszystko'})).toBeChecked();
 await page.getByRole('checkbox',{name:'Wycisz wszystko'}).uncheck();
 await expect(page.getByRole('slider',{name:'Monety i kapsle'})).toHaveValue('0');
});

test('dealer reveals the hidden card on stand without replaying on reload',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 await seed(page,{schema:7,owned:[],peak:500,game:{
  balance:450,bet:50,phase:'play',dealer:[['10','♣'],['7','♦']],
  hands:[[['10','♠'],['8','♥']]],wagers:[50],shoe:[['2','♣']],active:0,roundStart:500
 }});
 await expect(page.locator('#dealer .card.back')).toHaveCount(1);
 await page.locator('#stand').click();
 await expect(page.locator('#dealer .card.back')).toHaveCount(0);
 await expect(page.locator('#dealer .card.rr-reveal')).toHaveCount(1);
 await expect(page.locator('#dealer .card').nth(1)).toContainText('7');
 await expect(page.locator('#deal')).toBeEnabled();
 expect((await state(page)).game.balance).toBe(550);
 await page.reload();
 await expect(page.locator('#dealer .rr-reveal')).toHaveCount(0);
 expect((await state(page)).game.balance).toBe(550);
});

test('room image is retained during stake changes and replaced only on room switch',async({page})=>{
 await seed(page,{schema:7,owned:[],peak:50000,game:{balance:50000,bet:50}});
 const image=page.locator('.careerroom img');
 await expect(image).toBeVisible();
 await image.evaluate(e=>e.dataset.stabilityProbe='yes');
 await page.locator('#plus').click();
 await expect(image).toHaveAttribute('data-stability-probe','yes');
 await page.locator('#navRooms').click();
 await page.getByRole('button',{name:'Wejdź',exact:true}).first().click();
 await expect(page.locator('#scene')).toHaveAttribute('data-room','0');
 await expect(page.locator('.careerroom img')).toBeVisible();
 await expect(page.locator('.careerroom img')).not.toHaveAttribute('data-stability-probe','yes');
});

test('all pawn assets can be bought and sold without wealth loss',async({page})=>{
 test.setTimeout(120000);
 await seed(page,{schema:7,owned:[],peak:10000000000,game:{balance:10000000000,bet:50}});
 const original=(await state(page)).game.balance;
 await page.locator('#navGallery').click();
 const assets=page.locator('.inv-item');
 await expect(assets).toHaveCount(12);
 for(let i=0;i<12;i++){
  const item=assets.nth(i);
  await item.getByRole('button',{name:'Kup',exact:true}).click();
  expect((await state(page)).owned[i]).toBe(1);
  await item.getByRole('button',{name:'Sprzedaj',exact:true}).click();
  const saved=await state(page);
  expect(saved.owned[i]).toBe(0);
  expect(saved.game.balance).toBe(original);
 }
 await page.reload();
 expect((await state(page)).game.balance).toBe(original);
});
test('all navigation panels open and return without changing saved wealth',async({page})=>{
 await seed(page,{schema:7,owned:[],peak:500,game:{balance:500,bet:50}});
 for(const [id,title] of [['navRooms','KARIERA'],['navPlayers','EKWIPUNEK'],['navGallery','LOMBARD'],['navStats','OSIĄGNIĘCIA'],['navSettings','USTAWIENIA'],['navExit','PAUZA']]){
  await page.locator('#'+id).click();
  await expect(page.locator('#settings')).toBeVisible();
  await expect(page.locator('#dialogTitle')).toContainText(title);
  await page.locator('#closeSettings').click();
  await expect(page.locator('#settings')).toBeHidden();
  expect((await state(page)).game.balance).toBe(500);
 }
});

test('all fourteen ambient scenes match room and respect reduced motion',async({page})=>{
 test.setTimeout(120000);
 await page.emulateMedia({reducedMotion:'reduce'});
 const balances=[500,50000,100000,250000,500000,1500000,2500000,5000000,10000000,25000000,50000000,200000000,1000000000,2500000000];
 const effects=[['smoke','bulb'],['smoke','rain','tv'],['neon'],['neon'],['club'],['club'],['neon','candle'],['neon','candle'],['fire'],['candle'],['fire','city'],['fire','city'],['fire','water'],['water','city']];
 for(let i=0;i<balances.length;i++){
  const balance=balances[i];
  await seed(page,{schema:7,owned:[],peak:balance,game:{balance,bet:50}});
  await expect(page.locator('#scene')).toHaveAttribute('data-room',String(i));
  const layers=page.locator('.rr-ambient i');
  await expect(layers).toHaveCount(effects[i].length);
  expect(await layers.evaluateAll(es=>es.map(e=>e.className))).toEqual(effects[i].map(k=>'rr-fx-'+k));
  expect(await layers.evaluateAll(es=>es.every(e=>getComputedStyle(e).animationName==='none'))).toBe(true);
 }
});

test('dealer head-motion layer reacts to a deterministic win and can be disabled',async({page})=>{
 await page.emulateMedia({reducedMotion:'no-preference'});
 await seed(page,{schema:7,owned:[],peak:500,game:{
  balance:450,bet:50,phase:'play',dealer:[['10','♣'],['7','♦']],
  hands:[[['10','♠'],['8','♥']]],wagers:[50],shoe:[['2','♣']],active:0,roundStart:500
 }});
 await expect.poll(()=>page.locator('.careerroom img').evaluate(e=>e.complete&&e.naturalWidth>0)).toBe(true);
 await page.locator('#stand').click();
 const layer=page.locator('.rr-dealer-motion');
 await expect(layer).toHaveAttribute('data-cue','win',{timeout:1000});
 await expect(layer.locator('img')).toHaveCount(1);
 expect((await state(page)).game.balance).toBe(550);
 await expect(layer).toBeHidden();
 await page.locator('#navSettings').click();
 await page.getByRole('button',{name:'Ruch krupierki: włączony',exact:true}).click();
 await expect(page.getByRole('button',{name:'Ruch krupierki: wyłączony',exact:true})).toBeVisible();
 await page.reload();
 await page.locator('#navSettings').click();
 await expect(page.getByRole('button',{name:'Ruch krupierki: wyłączony',exact:true})).toBeVisible();
});
test('dealer movement stays hidden under reduced motion',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 await seed(page,{schema:7,owned:[],peak:500,game:{
  balance:450,bet:50,phase:'play',dealer:[['10','♣'],['7','♦']],
  hands:[[['10','♠'],['8','♥']]],wagers:[50],shoe:[['2','♣']],active:0,roundStart:500
 }});
 await page.locator('#stand').click();
 await expect(page.locator('.rr-dealer-motion')).toBeHidden();
 expect((await state(page)).game.balance).toBe(550);
});

test('all four embedded soundtrack MP3s decode in the browser offline',async({page})=>{
 test.setTimeout(60000);
 await page.goto(url);
 const results=await page.evaluate(async()=>{
  const C=window.AudioContext||window.webkitAudioContext;
  const ctx=new C(),out=[];
  try{
   for(const key of ['music_dusk','music_club','jazz','music_lounge']){
    const data=window.RR_AUDIO_SAMPLES[key];
    if(!data){out.push({key,ok:false});continue}
    const bytes=Uint8Array.from(atob(data.split(',')[1]),x=>x.charCodeAt(0));
    const b=await ctx.decodeAudioData(bytes.buffer);
    out.push({key,ok:b.duration>=5&&b.numberOfChannels>=1&&b.sampleRate>0});
   }
   return out;
  }finally{await ctx.close()}
 });
 expect(results).toEqual(['music_dusk','music_club','jazz','music_lounge'].map(key=>({key,ok:true})));
 const map=await page.evaluate(()=>RR_AUDIO.musicKeys.slice());
 expect(map).toEqual(['music_dusk','music_dusk','music_dusk','music_dusk','music_club','music_club','jazz','jazz','jazz','jazz','music_lounge','music_lounge','music_lounge','music_lounge']);
});

test('all nine effects and six ambient loops decode offline in browser',async({page})=>{
 test.setTimeout(60000);
 await page.goto(url);
 const results=await page.evaluate(async()=>{
  const keys=['card','shuffle','flip','chip','coin','paper','metal','object','heavy','amb_city_wet_road','amb_rain_soft','amb_crowd','amb_cafe','amb_fire_hearth','amb_waves_calm'];
  const ctx=new (window.AudioContext||window.webkitAudioContext)();
  try{return await Promise.all(keys.map(async key=>{
   try{
    const data=window.RR_AUDIO_SAMPLES[key];
    const bytes=Uint8Array.from(atob(data.split(',')[1]),x=>x.charCodeAt(0));
    const b=await ctx.decodeAudioData(bytes.buffer);
    return {key,ok:b.duration>0&&b.numberOfChannels>=1};
   }catch(e){return {key,ok:false,error:String(e)}}
  }));}finally{await ctx.close()}
 });
 expect(results.filter(x=>!x.ok)).toEqual([]);
 expect(results).toHaveLength(15);
});

test('group roster shows three distinct photographic portraits before and after the round',async({page})=>{
 await seed(page,{schema:7,owned:[],peak:500,game:{balance:500,bet:50,group:true}});
 const roster=page.locator('.rrgroup .rr-ai-player');
 await expect(roster).toHaveCount(3);
 const imgs=page.locator('.rr-ai-portrait img');
 await expect(imgs).toHaveCount(3);
 await expect.poll(()=>imgs.evaluateAll(es=>es.every(e=>e.complete&&e.naturalWidth>0))).toBe(true);
 expect(await imgs.evaluateAll(es=>new Set(es.map(e=>e.src)).size)).toBe(3);
 await page.locator('#deal').click();
 if((await state(page)).game.phase==='play')await page.locator('#stand').click();
 await expect(roster).toHaveCount(3);
 expect(Object.values((await state(page)).game.npcStats).every(x=>x.wins+x.losses+x.pushes===1)).toBe(true);
 await page.reload();
 await expect(roster).toHaveCount(3);
 await expect.poll(()=>imgs.evaluateAll(es=>es.every(e=>e.complete&&e.naturalWidth>0))).toBe(true);
});
test('iPhone sized touch session retains group portraits and saves a completed round',async({browser})=>{
 const ctx=await browser.newContext({viewport:{width:844,height:390},hasTouch:true,deviceScaleFactor:2,isMobile:true});
 const page=await ctx.newPage();
 try{
  await page.emulateMedia({reducedMotion:'reduce'});
  await seed(page,{schema:7,owned:[],peak:500,game:{balance:450,bet:50,phase:'play',group:true,dealer:[['10','♣'],['7','♦']],hands:[[['10','♠'],['8','♥']]],wagers:[50],shoe:[['2','♣']],active:0,roundStart:500}});
  await expect(page.locator('.rr-ai-portrait img')).toHaveCount(3);
  await page.locator('#stand').tap();
  expect((await state(page)).game.balance).toBe(550);
  await expect(page.locator('#deal')).toBeEnabled();
  const bounds=await page.locator('.rrgroup').boundingBox();
  expect(bounds.x).toBeGreaterThanOrEqual(0);
  expect(bounds.x+bounds.width).toBeLessThanOrEqual(844.5);
  await page.reload();
  expect((await state(page)).game.balance).toBe(550);
  await expect(page.locator('.rrgroup .rr-ai-player')).toHaveCount(3);
 }finally{await ctx.close()}
});
test('all 19 decoded recordings contain non-silent audio',async({page})=>{
 test.setTimeout(60000);
 await page.goto(url);
 const result=await page.evaluate(async()=>{
  const keys=['card','shuffle','flip','chip','coin','paper','metal','object','heavy','amb_city_wet_road','amb_rain_soft','amb_crowd','amb_cafe','amb_fire_hearth','amb_waves_calm','music_dusk','music_club','jazz','music_lounge'];
  const ctx=new (window.AudioContext||window.webkitAudioContext)();
  try{
   const out=[];
   for(const key of keys){
    const bytes=Uint8Array.from(atob(window.RR_AUDIO_SAMPLES[key].split(',')[1]),x=>x.charCodeAt(0));
    const b=await ctx.decodeAudioData(bytes.buffer);
    let sum=0,peak=0,n=0;
    for(let c=0;c<b.numberOfChannels;c++){const a=b.getChannelData(c);for(let i=0;i<a.length;i++){sum+=a[i]*a[i];peak=Math.max(peak,Math.abs(a[i]));n++}}
    out.push({key,peak,rms:Math.sqrt(sum/n),duration:b.duration});
   }
   return out;
  }finally{await ctx.close()}
 });
 expect(result).toHaveLength(19);
 expect(result.filter(x=>!Number.isFinite(x.rms)||x.rms<0.0001||x.peak<0.001||x.duration<=0)).toEqual([]);
 console.log('RR21_AUDIO_SIGNAL',JSON.stringify(result));
});

test('all four real soundtracks have matched output level and peak headroom',async({page})=>{
 test.setTimeout(60000);
 await page.goto(url);
 const levels=await page.evaluate(async()=>{
  const ctx=new (window.AudioContext||window.webkitAudioContext)();
  try{
   const out=[];
   for(const key of ['music_dusk','music_club','jazz','music_lounge']){
    const bytes=Uint8Array.from(atob(window.RR_AUDIO_SAMPLES[key].split(',')[1]),x=>x.charCodeAt(0));
    const b=await ctx.decodeAudioData(bytes.buffer),gain=RR_AUDIO.musicGain(b);
    let sum=0,n=0,peak=0;
    for(let c=0;c<b.numberOfChannels;c++){const a=b.getChannelData(c);for(let i=0;i<a.length;i++){const v=a[i]*gain;sum+=v*v;n++;peak=Math.max(peak,Math.abs(v))}}
    out.push({key,rms:Math.sqrt(sum/n),peak});
   }
   return out;
  }finally{await ctx.close()}
 });
 expect(levels).toHaveLength(4);
 expect(levels.filter(x=>x.rms<.04||x.rms>.046||x.peak>.751)).toEqual([]);
});

test('bankruptcy offers explicit restart after losing last wager and resets career',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 await seed(page,{schema:7,owned:[],peak:500,game:{balance:0,bet:50,phase:'play',dealer:[['10','♣'],['9','♦']],hands:[[['10','♠'],['7','♥']]],wagers:[50],shoe:[['2','♣']],active:0,roundStart:50}});
 await page.locator('#stand').click();
 await expect(page.locator('.rr-recovery')).toBeVisible();
 await expect(page.locator('.rr-recovery')).toContainText('KONIEC KARIERY');
 await expect(page.locator('#status')).toContainText('Przegrana');
 await expect(page.locator('#status')).toContainText('Koniec kariery');
 expect((await state(page)).game.balance).toBe(0);
 await page.reload();
 await expect(page.locator('.rr-recovery')).toBeVisible();
 page.once('dialog',d=>d.accept());
 await page.getByRole('button',{name:'Zacznij nową karierę',exact:true}).click();
 await expect(page.locator('.rr-recovery')).toBeHidden();
 await expect(page.locator('#deal')).toBeEnabled();
 expect((await state(page)).game.balance).toBe(500);
 expect((await state(page)).game.rounds).toBe(0);
});
test('zero cash with assets offers pawn shop rather than wiping career',async({page})=>{
 const owned=Array(12).fill(0);owned[0]=1;
 await seed(page,{schema:7,owned,peak:15000,game:{balance:0,bet:50}});
 await expect(page.locator('.rr-recovery')).toContainText('Brak gotówki');
 await page.getByRole('button',{name:'Przejdź do lombardu',exact:true}).click();
 await expect(page.locator('#dialogTitle')).toContainText('LOMBARD');
 expect((await state(page)).owned[0]).toBe(1);
});
test('larger cards, full viewport, wager physically within the table, clear round result',async({page})=>{
 await page.setViewportSize({width:1366,height:768});
 await page.emulateMedia({reducedMotion:'reduce'});
 await seed(page,{schema:7,owned:[],peak:500,game:{balance:450,bet:50,phase:'play',dealer:[['10','♣'],['7','♦']],hands:[[['10','♠'],['8','♥']]],wagers:[50],shoe:[['2','♣']],active:0,roundStart:500}});
 await expect(page.locator('#hands .card').first().locator('.rr-pips i')).toHaveCount(10);
 await expect(page.locator('#dealer .back')).toHaveCount(1);
 const info=await page.evaluate(()=>{
  const rect=s=>document.querySelector(s).getBoundingClientRect();
  const scene=rect('#scene'),table=rect('.surface'),stake=rect('.stakeitems'),card=rect('#hands .card');
  return {scene:[scene.width,scene.height],stakeInside:stake.left>=table.left&&stake.right<=table.right+1&&stake.top>=table.top&&stake.bottom<=table.bottom+1,cardWidth:card.width};
 });
 expect(info.scene[0]).toBeCloseTo(768*1648/928,0);
 expect(info.scene[1]).toBeCloseTo(768,0);
 expect(info.stakeInside).toBe(true);
 expect(info.cardWidth).toBeGreaterThan(44);
 await expect(page.locator('.rr-deck')).toBeVisible();
 await page.locator('#stand').click();
 await expect(page.locator('#status')).toContainText('Wygrana');
 await expect(page.locator('#status')).toContainText('+0,50');
 await expect(page.locator('.stakeitems')).toContainText('STAWKA ZAKOŃCZONEGO ROZDANIA');
 expect((await state(page)).game.balance).toBe(550);
 await page.reload();
 await expect(page.locator('#status')).toContainText('Ostatnie rozdanie');
});

test('table and active hand have no artificial panel; upright illustrated cards',async({page})=>{
 await page.setViewportSize({width:1280,height:720});
 await page.emulateMedia({reducedMotion:'reduce'});
 await seed(page,{schema:7,owned:[],peak:500,game:{balance:450,bet:50,phase:'play',dealer:[['Q','♣'],['7','♦']],hands:[[['K','♠'],['8','♥']]],wagers:[50],shoe:[['2','♣']],active:0,roundStart:500}});
 const info=await page.evaluate(()=>{
  const t=document.querySelector('.surface'),h=document.querySelector('.hand.active'),card=h.querySelector('.card'),r=card.getBoundingClientRect();
  const s=getComputedStyle(t),a=getComputedStyle(h);
  return {table:s.backgroundImage,fill:s.backgroundColor,border:s.borderTopWidth,hand:a.backgroundColor,handBorder:a.borderTopWidth,ratio:r.width/r.height,figure:!!card.querySelector('.rr-court svg')};
 });
 expect(info.table).toBe('none');expect(info.fill).toBe('rgba(0, 0, 0, 0)');expect(info.border).toBe('0px');expect(info.hand).toBe('rgba(0, 0, 0, 0)');expect(info.handBorder).toBe('0px');expect(info.ratio).toBeGreaterThan(.64);expect(info.ratio).toBeLessThan(.76);expect(info.figure).toBe(true);
 await page.screenshot({path:test.info().outputPath('table-v0418-melina.png')});
});

for(const viewport of [{width:375,height:667},{width:390,height:844},{width:414,height:896}]){
 test('portrait iPhone '+viewport.width+'x'+viewport.height+' fits actual screen and separates hands',async({browser})=>{
  const ctx=await browser.newContext({viewport,deviceScaleFactor:2,isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  const page=await ctx.newPage();
  try{
   await seed(page,{schema:7,owned:[],peak:500,game:{balance:450,bet:50,phase:'play',dealer:[['Q','♣'],['7','♦']],hands:[[['10','♠'],['8','♥']]],wagers:[50],shoe:[['2','♣']],active:0,roundStart:500}});
   const m=await page.evaluate(()=>{
    const r=s=>document.querySelector(s).getBoundingClientRect();
    const dealer=r('#dealer'),player=r('#hands'),card=r('#hands .card'),deck=r('.rr-deck'),stake=r('.stakeitems'),stage=r('#scene');
    return {viewport:innerWidth,scrollWidth:document.documentElement.scrollWidth,stageWidth:stage.width,zoom:visualViewport?.scale??1,ratio:card.width/card.height,cardWidth:card.width,playerCenterError:Math.abs((player.left+player.right)/2-(stage.left+stage.right)/2),dealerAbove:dealer.bottom<=player.top,deckAboveStake:deck.bottom<=stake.top,stakeSeparate:stake.left>=player.right-1,controlsFit:[...document.querySelectorAll('.controls button:not([hidden])')].every(e=>{const b=e.getBoundingClientRect();return b.left>=0&&b.right<=innerWidth+1&&b.width>40}),visibleAmount:document.querySelector('.stakecaption span:last-child').textContent};
   });
   expect(m.viewport).toBe(viewport.width);expect(m.scrollWidth).toBeLessThanOrEqual(viewport.width+1);expect(m.stageWidth).toBe(viewport.width);expect(m.zoom).toBeCloseTo(1);expect(m.ratio).toBeGreaterThan(.67);expect(m.ratio).toBeLessThan(.76);expect(m.cardWidth).toBeGreaterThan(37);expect(m.playerCenterError).toBeLessThan(2);expect(m.dealerAbove).toBe(true);expect(m.deckAboveStake).toBe(true);expect(m.stakeSeparate).toBe(true);expect(m.controlsFit).toBe(true);expect(m.visibleAmount).toContain('0,50');
   await expect(page.locator('.stakeitems .itemname').first()).toHaveCSS('clip-path','inset(50%)');
   await expect(page.locator('#navPlayers')).toBeHidden();
   await page.screenshot({path:test.info().outputPath('iphone-'+viewport.width+'-round.png'),fullPage:true,animations:'disabled'});
   await page.locator('.rr-mobile-menu').tap();
   await expect(page.locator('#navPlayers')).toBeVisible();
   await page.locator('#navPlayers').tap();
   await expect(page.locator('#settings')).toBeVisible();
   await page.locator('#closeSettings').tap();
   await page.locator('#stand').tap();
   await expect(page.locator('#status')).toContainText('Wygrana');
   expect((await state(page)).game.balance).toBe(550);
   await page.screenshot({path:test.info().outputPath('iphone-'+viewport.width+'-result.png'),fullPage:true,animations:'disabled'});
  }finally{await ctx.close()}
 });
}

test('player cards are centered on desktop and stay centered after drawing',async({page})=>{
 await page.setViewportSize({width:1280,height:720});
 await page.emulateMedia({reducedMotion:'reduce'});
 await seed(page,{schema:7,owned:[],peak:500,game:{balance:450,bet:50,phase:'play',dealer:[['10','♣'],['7','♦']],hands:[[['3','♠'],['4','♥']]],wagers:[50],shoe:[['2','♣']],active:0,roundStart:500}});
 const centerError=()=>page.evaluate(()=>{
  const stage=document.querySelector('#scene').getBoundingClientRect();
  const cards=[...document.querySelectorAll('#hands .card')].map(e=>e.getBoundingClientRect());
  return Math.abs((Math.min(...cards.map(r=>r.left))+Math.max(...cards.map(r=>r.right)))/2-(stage.left+stage.right)/2);
 });
 expect(await centerError()).toBeLessThan(2);
 await page.locator('#hit').click();
 await expect(page.locator('#hands .card')).toHaveCount(3);
 expect(await centerError()).toBeLessThan(2);
 await page.screenshot({path:test.info().outputPath('centered-player-desktop.png'),animations:'disabled'});
});

for(const viewport of [{width:844,height:338},{width:844,height:390},{width:1366,height:768}]){
 test('landscape '+viewport.width+'x'+viewport.height+' card labels and wager never intersect',async({page})=>{
  await page.setViewportSize(viewport);
  await page.emulateMedia({reducedMotion:'reduce'});
  await seed(page,{schema:7,owned:[],peak:500,game:{balance:450,bet:50,phase:'play',dealer:[['5','♠'],['7','♠'],['6','♦']],hands:[[['10','♥'],['2','♦'],['5','♣']]],wagers:[50],shoe:[['2','♣']],active:0,roundStart:500}});
  await page.locator('#stand').click();
  const layout=await page.evaluate(()=>{
   const r=s=>document.querySelector(s).getBoundingClientRect();
   const overlap=(a,b)=>a.left<b.right-1&&a.right>b.left+1&&a.top<b.bottom-1&&a.bottom>b.top+1;
   const d=r('#dealer'),p=r('#hands'),dt=r('#dealerTitle'),pt=r('.surface>div:last-child>.lane-title'),deck=r('.rr-deck'),stake=r('.stakeitems'),stage=r('#scene');
   const all=[...document.querySelectorAll('#dealer .card,#hands .card')].map(e=>e.getBoundingClientRect());
   return {dealerAbove:d.bottom<=p.top-2,labelsClear:all.every(c=>!overlap(c,dt)&&!overlap(c,pt)),deckClear:!overlap(deck,stake),playerCenter:Math.abs((p.left+p.right)/2-(stage.left+stage.right)/2),noCardOverlap:all.every((a,i)=>all.every((b,j)=>i===j||!overlap(a,b))),cornerColor:[...document.querySelectorAll('#hands .corner small')].every(e=>getComputedStyle(e).textShadow==='none')};
  });
  expect(layout.dealerAbove).toBe(true);
  expect(layout.labelsClear).toBe(true);
  expect(layout.deckClear).toBe(true);
  expect(layout.playerCenter).toBeLessThan(2);
  expect(layout.noCardOverlap).toBe(true);
  expect(layout.cornerColor).toBe(true);
  await page.screenshot({path:test.info().outputPath('landscape-'+viewport.width+'x'+viewport.height+'-fixed.png'),animations:'disabled'});
 });
}

for(const viewport of [{width:844,height:338},{width:844,height:390},{width:1366,height:768}]){
 test('original scene frame '+viewport.width+'x'+viewport.height+' contains artwork and controls',async({page})=>{
  test.setTimeout(120000);
  await page.setViewportSize(viewport);
  await page.emulateMedia({reducedMotion:'reduce'});
  for(const [i,balance] of [500,50000,100000,250000,500000,1500000,2500000,5000000,10000000,25000000,50000000,200000000,1000000000,2500000000].entries()){
   await seed(page,{schema:7,owned:[],peak:balance,game:{balance,bet:50}});
   await expect(page.locator('#scene')).toHaveAttribute('data-room',String(i));
   const metrics=await page.evaluate(()=>{
    const stage=document.querySelector('#scene'),r=stage.getBoundingClientRect();
    const inside=(b,a=r)=>b.left>=a.left-1&&b.right<=a.right+1&&b.top>=a.top-1&&b.bottom<=a.bottom+1;
    const elements=[...stage.querySelectorAll('.nav button,.controls button:not([hidden]),.balanceBox,.careerbadge,.stats,.betbar,.betbar button,.status')].filter(e=>e.getClientRects().length);
    const art=stage.querySelector('.careerroom.roomart');
    const ar=art.getBoundingClientRect();
    const direct=art.querySelector(':scope > img');
    const fullArt=art.hidden||[Math.abs(ar.left-r.left),Math.abs(ar.top-r.top),Math.abs(ar.width-r.width),Math.abs(ar.height-r.height)].every(n=>n<1);
    const photo=direct?{fit:getComputedStyle(direct).objectFit,full:Math.abs(direct.getBoundingClientRect().width-r.width)<1&&Math.abs(direct.getBoundingClientRect().height-r.height)<1}:null;
    const nav=stage.querySelector('.nav').getBoundingClientRect();
    return {ratio:r.width/r.height,fit:inside(r,{left:0,top:0,right:innerWidth,bottom:innerHeight}),fullArt,photo,overflow:elements.filter(e=>!inside(e.getBoundingClientRect())).map(e=>e.id||e.className),navOverflow:[...stage.querySelectorAll('.nav button')].some(e=>!inside(e.getBoundingClientRect(),nav)),border:getComputedStyle(stage).borderTopWidth};
   });
   expect(metrics.ratio).toBeCloseTo(1648/928,2);expect(metrics.fit).toBe(true);expect(metrics.fullArt).toBe(true);expect(metrics.overflow).toEqual([]);expect(metrics.navOverflow).toBe(false);expect(metrics.border).toBe('0px');
   if(metrics.photo){expect(metrics.photo.full).toBe(true);expect(metrics.photo.fit).toBe('cover')}
   if(i===0||i===6||i===13){
    await page.locator('#deal').click();
    await page.screenshot({path:test.info().outputPath('frame-'+viewport.width+'x'+viewport.height+'-room-'+i+'.png'),animations:'disabled'});
   }
  }
 });
}

for(const [kind,player,dealer,expected,amount] of [
 ['win',[['10','♠'],['8','♥']],[['10','♣'],['7','♦']],550,'+0,50'],
 ['loss',[['10','♠'],['7','♥']],[['10','♣'],['9','♦']],450,'-0,50'],
 ['draw',[['10','♠'],['8','♥']],[['10','♣'],['8','♦']],500,'0,00']
]){
 test('centered '+kind+' outcome replaces sidebar and does not replay',async({page})=>{
  await page.setViewportSize({width:1280,height:720});
  await page.emulateMedia({reducedMotion:'no-preference'});
  await seed(page,{schema:7,owned:[],peak:500,game:{balance:450,bet:50,phase:'play',dealer,hands:[player],wagers:[50],shoe:[['2','♣']],active:0,roundStart:500}});
  await expect(page.locator('#scene')).not.toHaveAttribute('data-outcome',/./);
  await expect(page.locator('#status')).toHaveCSS('clip-path','inset(50%)');
  await page.locator('#stand').click();
  await expect(page.locator('#scene')).toHaveAttribute('data-outcome',kind);
  await expect(page.locator('#scene')).toHaveClass(/rr-result-fresh/);
  const result=page.locator('.rr-result-main');
  await expect(result.locator('b')).toContainText(amount);
  await expect(page.locator('#reaction')).toHaveCSS('clip-path','inset(50%)');
  const g=await page.evaluate(()=>{
   const stage=document.querySelector('#scene').getBoundingClientRect(),r=document.querySelector('#status').getBoundingClientRect(),dealer=document.querySelector('#dealer').getBoundingClientRect();
   const player=document.querySelector('#hands').getBoundingClientRect();return {center:Math.abs((r.left+r.right-stage.left-stage.right)/2),between:r.top>=dealer.bottom-1&&r.bottom<=player.top+1,anim:getComputedStyle(document.querySelector('#hands')).animationName};
  });
  expect(g.center).toBeLessThan(2);expect(g.between).toBe(true);
  if(kind==='win')expect(g.anim).toBe('rrWinningHand');
  if(kind==='loss')expect(g.anim).toBe('rrLosingHand');
  expect((await state(page)).game.balance).toBe(expected);
  await expect(page.locator('#scene')).not.toHaveClass(/rr-result-fresh/);
  await page.screenshot({path:test.info().outputPath('outcome-'+kind+'.png'),animations:'disabled'});
  await page.reload();
  await expect(page.locator('#scene')).not.toHaveClass(/rr-result-fresh/);
  await expect(page.locator('.rr-result-main')).toHaveCount(0);
  expect((await state(page)).game.balance).toBe(expected);
 });
}

test('portrait suit corners inherit actual card color without a glow',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.emulateMedia({reducedMotion:'reduce'});
 await seed(page,{schema:7,owned:[],peak:500,game:{balance:450,bet:50,phase:'play',dealer:[['10','♣'],['7','♦']],hands:[[['10','♠'],['8','♥']]],wagers:[50],shoe:[['2','♣']],active:0,roundStart:500}});
 expect(await page.locator('#hands .corner small,#hands .cornerBottom small').evaluateAll(es=>es.every(e=>getComputedStyle(e).textShadow==='none'&&getComputedStyle(e).color===getComputedStyle(e.closest('.card')).color))).toBe(true);
 await page.locator('#stand').click();
 await page.screenshot({path:test.info().outputPath('portrait-outcome-v0424.png'),animations:'disabled'});
});
for(const size of [{width:844,height:338},{width:844,height:390}]){
 test('landscape result fits the space between both hands '+size.height,async({page})=>{
  await page.setViewportSize(size);await page.emulateMedia({reducedMotion:'reduce'});
  await seed(page,{schema:7,owned:[],peak:500,game:{balance:450,bet:50,phase:'play',dealer:[['5','♠'],['7','♠'],['6','♦']],hands:[[['10','♥'],['2','♦'],['5','♣']]],wagers:[50],shoe:[['2','♣']],active:0,roundStart:500}});
  await page.locator('#stand').click();
  const g=await page.evaluate(()=>{const r=s=>document.querySelector(s).getBoundingClientRect();return {gap:r('#status').top>=r('#dealer').bottom-1&&r('#status').bottom<=r('#hands').top+1}});
  expect(g.gap).toBe(true);
  await page.screenshot({path:test.info().outputPath('landscape-outcome-v0424-'+size.height+'.png'),animations:'disabled'});
 });
}

for(const viewport of [{width:390,height:844},{width:844,height:390},{width:1280,height:720}]){
 test('enlarged physical wager stays clear of cards and deck '+viewport.width,async({page})=>{
  await page.setViewportSize(viewport);await page.emulateMedia({reducedMotion:'reduce'});
  await seed(page,{schema:7,owned:[],peak:500,game:{balance:450,bet:50,phase:'play',dealer:[['10','♣'],['7','♦']],hands:[[['10','♠'],['8','♥']]],wagers:[50],shoe:[['2','♣']],active:0,roundStart:500}});
  const m=await page.evaluate(()=>{
   const r=s=>document.querySelector(s).getBoundingClientRect();
   const token=r('.stakeitems .item-photo'),stake=r('.stakeitems'),deck=r('.rr-deck'),stage=r('#scene');
   const overlap=(a,b)=>a.left<b.right-1&&a.right>b.left+1&&a.top<b.bottom-1&&a.bottom>b.top+1;
   return {size:token.height,width:token.width,stageWidth:stage.width,clear:!overlap(stake,deck)&&[...document.querySelectorAll('.surface .card')].every(e=>!overlap(stake,e.getBoundingClientRect())),inside:stake.left>=stage.left&&stake.right<=stage.right&&stake.top>=stage.top&&stake.bottom<=stage.bottom};
  });
  expect(m.size).toBeGreaterThanOrEqual(viewport.width===390?43:m.stageWidth*.036);
  expect(m.width).toBeGreaterThanOrEqual(viewport.width===390?40:m.stageWidth*.05);
  expect(m.clear).toBe(true);expect(m.inside).toBe(true);
  await page.screenshot({path:test.info().outputPath('larger-wager-'+viewport.width+'.png'),animations:'disabled'});
 });
}

test('actual Red Room casino chip has a larger readable face',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.emulateMedia({reducedMotion:'reduce'});
 await seed(page,{schema:7,room:6,owned:[],peak:3000000,game:{balance:2900000,bet:100000,phase:'play',dealer:[['10','♣'],['7','♦']],hands:[[['10','♠'],['8','♥']]],wagers:[100000],shoe:[['2','♣']],active:0,roundStart:3000000}});
 const chip=page.locator('.stakeitems .physical').first();
 await expect(chip).toHaveAttribute('title',/Żeton 1000 zł/);
 await expect(chip.locator('img')).toBeVisible();
 expect((await chip.locator('img').boundingBox()).height).toBeGreaterThanOrEqual(44);
 await page.screenshot({path:test.info().outputPath('red-room-large-chip.png'),animations:'disabled'});
});
