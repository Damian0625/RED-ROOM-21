const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
function extract(name){
 const start=source.indexOf('function '+name+'(');
 assert.ok(start>=0,'Missing '+name);
 const end=source.indexOf('\nfunction ',start+10);
 assert.ok(end>start);
 return source.slice(start,end);
}
const {M,C,I}=vm.runInNewContext(extract('careerModel')+'\n'+extract('collateralModel')+'\n'+extract('inventoryModel')+'\n;({M:careerModel(),C:collateralModel(careerModel()),I:inventoryModel()})');
test('14 exact career thresholds and wallet conservation',()=>{
 assert.equal(M.tiers.length,14);
 for(let i=0;i<M.tiers.length;i++){
  const t=M.tiers[i];
  assert.equal(M.tier(t.min),i);
  if(i)assert.equal(M.tier(t.min-1),i-1);
  for(const n of [0,1,49,50,51,100,499,500,501,t.min,t.maxBet]){
   const w=M.wallet(n,i);
   assert.equal(w.reduce((a,x)=>a+x.qty*x.price,0),n);
  }
 }
});
test('all 12 asset purchases and sales preserve wealth and restrictions',()=>{
 assert.equal(M.assets.length,12);
 for(let i=0;i<M.assets.length;i++){
  const [name,price,room]=M.assets[i];
  assert.equal(M.exchange(price,[],i,true,room-1),null);
  assert.equal(M.exchange(price-1,[],i,true,room),null);
  assert.equal(M.exchange(price,[],i,false,room),null);
  const buy=M.exchange(price,[],i,true,room);
  assert.equal(buy.balance,0);
  assert.equal(M.value(buy.owned),price);
  const sell=M.exchange(0,buy.owned,i,false,room);
  assert.equal(sell.balance,price);
  assert.equal(M.value(sell.owned),0);
  assert.ok(I.categories.some(([id])=>id===I.category(name)));
 }
});
test('collateral in every eligible room: loss, push, win and natural',()=>{
 for(let i=0;i<M.assets.length;i++){
  const [,price,room]=M.assets[i];
  const owned=[];owned[i]=1;
  for(let r=0;r<M.tiers.length;r++){
   const eligible=r>=room&&price<=M.tiers[r].maxBet;
   assert.equal(C.eligible(i,owned,r),eligible);
   if(!eligible){assert.equal(C.reserve(i,owned,123,r),null);continue;}
   const res=C.reserve(i,owned,123,r);
   assert.equal(res.balance,123+price);
   assert.equal(res.owned[i],0);
   for(const payout of [0,price,price*2,price+Math.floor(price*1.5)]){
    const out=C.finish(res.escrow,res.owned,123+payout);
    assert.equal(out.balance+M.value(out.owned),123+payout);
    assert.equal(out.returned,payout>=price);
    assert.equal(out.owned[i],payout>=price?1:0);
   }
  }
 }
});
