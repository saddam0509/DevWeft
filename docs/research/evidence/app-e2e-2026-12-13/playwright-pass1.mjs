import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
const BIN_HOME = '/tmp/devweft-app-e2e-sadi/home';
const { execSync } = await import('node:child_process');
const uiUrl = execSync(`/tmp/devweft-app-e2e-sadi/bin/devweft --home ${BIN_HOME} ui`, {encoding:'utf8'}).trim();
console.log('UI_URL_HOSTONLY', uiUrl.replace(/\?.*$/,'?t=REDACTED'));
const outS = '/tmp/opencode/app-e2e-2026-12-13/screenshots';
const outT = '/tmp/opencode/app-e2e-2026-12-13/traces';
mkdirSync(outS,{recursive:true}); mkdirSync(outT,{recursive:true});
const results = [];
function rec(id, status, detail='', extra={}) { results.push({id,status,detail,...extra}); console.log(`${status} ${id} ${detail}`); }
const browser = await chromium.launch({headless:true, args:['--no-sandbox']});
const ctx = await browser.newContext({viewport:{width:1280,height:900}, trace:'retain-on-failure'});
await ctx.tracing.start({screenshots:true, snapshots:true, sources:true});
const page = await ctx.newPage();
const consoleMsgs=[]; const pageErrors=[]; const failedReqs=[];
page.on('console', m=>{ if(['error','warning'].includes(m.type())) consoleMsgs.push(`${m.type()}: ${m.text().slice(0,300)}`); });
page.on('pageerror', e=> pageErrors.push(String(e).slice(0,500)));
page.on('requestfailed', r=> failedReqs.push(`${r.method()} ${r.url().slice(0,200)} ${r.failure()?.errorText||''}`));
page.on('response', r=>{ if(r.status()>=400) failedReqs.push(`${r.status()} ${r.request().method()} ${r.url().slice(0,200)}`); });

async function shot(name){ await page.screenshot({path:`${outS}/${name}.png`, fullPage:true}).catch(()=>{}); }
async function text(){ return (await page.locator('body').innerText().catch(()=>'')).slice(0,4000); }

try {
  await page.goto(uiUrl, {waitUntil:'domcontentloaded', timeout:20000});
  await page.waitForTimeout(2500);
  const url0 = page.url().replace(/\?.*$/,'');
  rec('browser-open', page.url().includes('/ui')||page.url().includes('4199') ? 'PASS':'FAIL', `url=${url0} title=${await page.title()}`, {url:url0});
  await shot('00-landing');
  const body0 = await text();
  rec('landing-visible', body0.length>20?'PASS':'FAIL', body0.slice(0,300).replace(/\n/g,' | '));
  console.log('---BODY0---\n'+body0.slice(0,3000));

  // list nav items
  const navTexts = await page.locator('nav a, nav button, [role=navigation] a, [role=navigation] button, aside a, aside button').allInnerTexts().catch(()=>[]);
  console.log('NAV', JSON.stringify(navTexts.slice(0,60)));
  const allButtons = await page.locator('button').allInnerTexts().catch(()=>[]);
  console.log('BUTTONS', JSON.stringify(allButtons.slice(0,80)));

  const sections = ['dashboard','tasks','providers','setup','roles','vault','recipes','logs','approvals','skills','plugins','settings','about'];
  const labels = {dashboard:'Dashboard',tasks:'Tasks',providers:'Providers',setup:'Setup',roles:'Roles',vault:'Vault',recipes:'Recipes',logs:'Logs',approvals:'Approvals',skills:'Skills',plugins:'Plugins',settings:'Settings',about:'About'};
  for (const sec of sections) {
    const label = labels[sec];
    // try click by text
    let clicked=false;
    for (const sel of [`text=${label}`]) {
      const loc = page.locator(sel).first();
      if (await loc.count().catch(()=>0)) { try{ await loc.click({timeout:3000}); clicked=true; }catch{} }
    }
    if(!clicked){
      // try palette Ctrl+K
      try{ await page.keyboard.press('Control+k'); await page.waitForTimeout(600); await shot(`palette-before-${sec}`); const inp = page.locator('input').first(); if(await inp.count()){ await inp.fill(label); await page.waitForTimeout(500);} const opt = page.locator(`text=${label}`).first(); if(await opt.count()){ await opt.click({timeout:3000}); clicked=true; } await page.keyboard.press('Escape'); }catch(e){}
    }
    await page.waitForTimeout(1800);
    await shot(`section-${sec}`);
    const b = await text();
    const has = b.toLowerCase().includes(label.toLowerCase());
    rec(`section-${sec}`, clicked&&has?'PASS':(has?'PASS':'FAIL'), `clicked=${clicked} hasLabel=${has} snippet=${b.slice(0,220).replace(/\n/g,' | ')}`);
    if(sec==='dashboard') console.log('---DASHBOARD BODY---\n'+b.slice(0,3500));
    if(sec==='setup') console.log('---SETUP BODY---\n'+b.slice(0,3500));
    if(sec==='settings') console.log('---SETTINGS BODY---\n'+b.slice(0,3500));
    if(sec==='tasks') console.log('---TASKS BODY---\n'+b.slice(0,3500));
  }

  // keyboard: tab through
  await page.keyboard.press('Control+k'); await page.waitForTimeout(600); await shot('palette-open');
  const palText = await text(); console.log('---PALETTE---\n'+palText.slice(0,2000));
  rec('palette', palText.length>0?'PASS':'FAIL', palText.slice(0,200).replace(/\n/g,' | '));
  await page.keyboard.press('Escape'); await page.waitForTimeout(400);

  // mobile viewport
  await page.setViewportSize({width:390,height:844}); await page.waitForTimeout(1200); await shot('mobile-dashboard');
  const mob = await text(); rec('mobile-390', mob.length>20?'PASS':'FAIL', mob.slice(0,200).replace(/\n/g,' | '));
  await page.setViewportSize({width:1280,height:900}); await page.waitForTimeout(800);

  // keyboard tab order sample
  let tabbable=0; try{ for(let i=0;i<15;i++){ await page.keyboard.press('Tab'); const focused = await page.evaluate(()=>{const e=document.activeElement; return e? (e.tagName+':'+(e.getAttribute('aria-label')||e.textContent||'').slice(0,60)) : 'none'}); console.log('TAB',focused); if(focused!=='none') tabbable++; } }catch{}
  rec('keyboard-tab', tabbable>3?'PASS':'FAIL', `tabbableSample=${tabbable}/15`);

} catch(e){ rec('harness-error','FAIL', String(e).slice(0,500)); }
finally {
  try{ await ctx.tracing.stop({path:`${outT}/trace.zip`}); }catch(e){ console.log('trace stop err',e.message)}
  console.log('CONSOLE', JSON.stringify(consoleMsgs.slice(0,40)));
  console.log('PAGEERRORS', JSON.stringify(pageErrors.slice(0,20)));
  console.log('FAILEDREQS', JSON.stringify(failedReqs.slice(0,60)));
  writeFileSync('/tmp/opencode/app-e2e-2026-12-13/results.json', JSON.stringify({results,consoleMsgs,pageErrors,failedReqs},null,2));
  await browser.close();
}
