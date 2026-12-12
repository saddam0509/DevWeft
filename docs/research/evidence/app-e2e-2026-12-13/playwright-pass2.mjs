import { chromium } from 'playwright';
import { execSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
const HE='/tmp/devweft-app-e2e-sadi/home';
const uiUrl = execSync(`/tmp/devweft-app-e2e-sadi/bin/devweft --home ${HE} ui`, {encoding:'utf8'}).trim();
const outS='/tmp/opencode/app-e2e-2026-12-13/screenshots';
const res=[];
function rec(id,s,d=''){res.push({id,status:s,detail:d});console.log(`${s} ${id} ${d}`)}
const browser = await chromium.launch({headless:true,args:['--no-sandbox']});
const ctx = await browser.newContext({viewport:{width:1280,height:900}});
await ctx.tracing.start({screenshots:true,snapshots:true,sources:true});
const page = await ctx.newPage();
const fails=[]; page.on('response',r=>{if(r.status()>=400)fails.push(`${r.status()} ${r.request().method()} ${r.url().slice(0,180)}`)});
page.on('pageerror',e=>fails.push('PAGEERR '+String(e).slice(0,300)));
async function shot(n){await page.screenshot({path:`${outS}/${n}.png`,fullPage:true}).catch(()=>{})}
async function body(){return (await page.locator('body').innerText().catch(()=>'')).slice(0,4000)}
await page.goto(uiUrl,{waitUntil:'domcontentloaded'}); await page.waitForTimeout(2500);
await shot('p2-landing-with-project');
console.log('P2 landing:\n'+(await body()).slice(0,2500));
// click project switcher / No projects yet?
const projBtns = page.locator('button').filter({hasText:/project/i});
console.log('projBtnCount', await projBtns.count());
for(let i=0;i<await projBtns.count();i++) console.log('projBtn',i,(await projBtns.nth(i).innerText()).slice(0,120));
// Go Tasks
await page.locator('text=Tasks').first().click().catch(()=>{});
await page.waitForTimeout(2000); await shot('p2-tasks'); console.log('P2 tasks:\n'+(await body()).slice(0,3000));
// try New task
for(const t of ['New task','New Task','Create task','Add task']){
  const b=page.locator('button').filter({hasText:t}).first();
  if(await b.count()){ console.log('clicking',t); await b.click().catch(()=>{}); await page.waitForTimeout(1200); break; }
}
await shot('p2-newtask-dialog'); console.log('P2 dialog:\n'+(await body()).slice(0,3000));
const inputs = await page.locator('input, textarea, select').allInnerTexts().catch(()=>[]);
console.log('inputs sample', JSON.stringify(inputs.slice(0,20)));
const labels = await page.locator('label').allInnerTexts().catch(()=>[]);
console.log('labels', JSON.stringify(labels.slice(0,30)));
await page.keyboard.press('Escape'); await page.waitForTimeout(500);
// Dashboard with project
await page.locator('text=Dashboard').first().click().catch(()=>{}); await page.waitForTimeout(2000); await shot('p2-dashboard'); console.log('P2 dash:\n'+(await body()).slice(0,2500));
// About detail
await page.locator('text=About').first().click().catch(()=>{}); await page.waitForTimeout(1500); await shot('p2-about'); console.log('P2 about:\n'+(await body()).slice(0,2500));
// Providers detail
await page.locator('text=Providers').first().click().catch(()=>{}); await page.waitForTimeout(1800); await shot('p2-providers'); console.log('P2 providers:\n'+(await body()).slice(0,3000));
// Approvals
await page.locator('text=Approvals').first().click().catch(()=>{}); await page.waitForTimeout(1500); await shot('p2-approvals'); console.log('P2 approvals:\n'+(await body()).slice(0,2500));
// Vault
await page.locator('text=Vault').first().click().catch(()=>{}); await page.waitForTimeout(1500); await shot('p2-vault'); console.log('P2 vault:\n'+(await body()).slice(0,2500));
console.log('P2 FAILS', JSON.stringify(fails));
writeFileSync('/tmp/opencode/app-e2e-2026-12-13/results2.json', JSON.stringify({fails},null,2));
try{await ctx.tracing.stop({path:'/tmp/opencode/app-e2e-2026-12-13/traces/trace2.zip'})}catch{}
await browser.close();
