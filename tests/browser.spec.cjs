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
