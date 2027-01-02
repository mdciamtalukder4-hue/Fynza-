const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:360,height:780},deviceScaleFactor:2});const p=await ctx.newPage();
await p.goto('file:///tmp/wt/intro2/intro2.html');await p.waitForTimeout(800);
const FPS=30,DUR=14.5,N=Math.round(FPS*DUR);fs.mkdirSync('/tmp/wt/intro2/frames',{recursive:true});
const t0=Date.now();
for(let i=0;i<N;i++){await p.evaluate(t=>render(t),i/FPS);await p.screenshot({path:`/tmp/wt/intro2/frames/${String(i).padStart(4,'0')}.png`});}
console.log('frames',N,'secs',(Date.now()-t0)/1000);await b.close();})();
