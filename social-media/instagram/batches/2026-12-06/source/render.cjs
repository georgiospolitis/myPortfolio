// Exact-size local renderer, adapted from the inspected graphic-design render workflow.
const {chromium}=require('C:/Users/gpolitis/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs');const path=require('node:path');const {pathToFileURL}=require('node:url');
// Optional alternate artwork root enables isolated revision previews without touching V1.
const root=process.argv[2]?path.resolve(process.argv[2]):path.resolve(__dirname,'..');
const sourceRoot=path.join(root,'source');
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 const report=[];
 for(const type of ['posts','stories']) {
 if(!fs.existsSync(path.join(sourceRoot,type)))continue;
 fs.mkdirSync(path.join(root,type),{recursive:true});
 for(const file of fs.readdirSync(path.join(sourceRoot,type)).filter(n=>n.endsWith('.html'))){
  const height=type==='posts'?1350:1920;
  const page=await browser.newPage({viewport:{width:1080,height},deviceScaleFactor:1});
  await page.goto(pathToFileURL(path.join(sourceRoot,type,file)).href,{waitUntil:'load'});
  await page.evaluate(()=>document.fonts.ready);
  await page.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));
  const metrics=await page.evaluate(({height,type})=>{
   const texts=[...document.querySelectorAll('[data-critical]')].map(e=>{
    const r=e.getBoundingClientRect();const rects=[];const walk=document.createTreeWalker(e,NodeFilter.SHOW_TEXT);
    while(walk.nextNode()){const range=document.createRange();range.selectNodeContents(walk.currentNode);for(const rr of range.getClientRects())if(rr.width&&rr.height)rects.push({x:rr.x,y:rr.y,right:rr.right,bottom:rr.bottom});}
    return {text:e.innerText,x:r.x,y:r.y,right:r.right,bottom:r.bottom,rects,font:getComputedStyle(e).fontFamily,size:getComputedStyle(e).fontSize,color:getComputedStyle(e).color};
   });
   return {width:innerWidth,height,overflow:document.documentElement.scrollWidth>1080||document.documentElement.scrollHeight>height,texts,
    safe:texts.every(r=>r.x>=60&&r.right<=1020&&r.y>=(type==='stories'?250:60)&&r.bottom<=(type==='stories'?1670:1290))};
  },{height,type});
  const out=path.join(root,type,file.replace('.html','.png'));
  await page.screenshot({path:out});
  report.push({file,type,...metrics});console.log(file,metrics.safe?'safe':'CHECK SAFE AREA');
  await page.close();
 }}
 fs.writeFileSync(path.join(root,'source/render-checks.json'),JSON.stringify(report,null,2));
 await browser.close();
 if(report.some(r=>r.overflow||!r.safe))process.exitCode=2;
})().catch(e=>{console.error(e);process.exit(1)});
