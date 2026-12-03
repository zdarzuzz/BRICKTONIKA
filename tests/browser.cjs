// Run with PLAYWRIGHT_PATH pointing to playwright and CHROMIUM_PATH if needed.
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const assert = require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
 const page=await browser.newPage({viewport:{width:1280,height:1100}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://cdn.jsdelivr.net/**',r=>r.abort());
 await page.goto('http://127.0.0.1:8765',{waitUntil:'domcontentloaded'});
 assert.equal(await page.locator('#guide-card').isVisible(),true);
 await page.locator('#guide-next').click();
 assert.match(await page.locator('#guide-title').textContent(),/Запустите голос/);
 await page.locator('#guide-skip').click();
 assert.equal(await page.locator('#guide-card').isVisible(),false);
 await page.locator('#instructions').click();
 await page.locator('[data-auto-recipe="day"]').click();
 await page.waitForTimeout(800);
 assert.ok(await page.locator('#auto-panel').isVisible());
 assert.equal(await page.locator('#auto-section').textContent(),'Вступление');
 assert.ok(await page.locator('[data-id="voice1"] .step.active').count()>0);
 assert.equal(await page.locator('[data-id="bass"] .step.active').count(),0);
 await page.locator('#auto-manual').click();
 const manualCount=await page.locator('.step.active').count();
 assert.equal(await page.locator('#auto-panel').isVisible(),false);
 await page.waitForTimeout(2300);
 assert.equal(await page.locator('.step.active').count(),manualCount);
 await page.locator('#clear').click();
 await page.locator('#instructions').click();
 await page.locator('[data-recipe="morning"]').click();
 assert.equal(await page.locator('#guide-next').isDisabled(),true);
 await page.locator('#guide-apply').click();
 await page.locator('#guide-next').click();
 assert.ok(await page.locator('.guide-needed').count()>0);
 for(const cell of await page.locator('.guide-needed').all())await cell.click();
 assert.equal(await page.locator('#guide-next').isDisabled(),false);
 await page.locator('#guide-skip').click();
 await page.locator('#clear').click();
 assert.equal(await page.locator('.step.active').count(),0);
 for(const id of ['voice1','voice2'])assert.equal(await page.locator('[data-id="'+id+'"] .note-cell').count(),64);
 const fixedLabels=await page.locator('[data-note-label]').allTextContents();
 assert.equal(await page.locator('.track .controls:visible').count(),0);
 await page.locator('[data-disc="voice1"]').click();
 await page.waitForTimeout(850);
 assert.match(await page.locator('#status').textContent(),/ВОСПРОИЗВЕДЕНИЕ/);
 assert.equal(await page.locator('[data-id="voice1"] .step.active').count(),4);
 assert.equal(await page.locator('[data-disc="voice1"]').getAttribute('aria-pressed'),'true');
 assert.equal(await page.locator('[data-id="voice2"] .step.active').count(),0);
 await page.waitForTimeout(2500);
 assert.deepEqual(await page.locator('[data-note-label]').allTextContents(),fixedLabels);
 await page.locator('[data-disc="voice2"]').click();
 assert.equal(await page.locator('[data-disc="voice2"]').getAttribute('aria-pressed'),'true');
 await page.locator('[data-disc="voice1"]').click();
 assert.equal(await page.locator('[data-disc="voice1"]').getAttribute('aria-pressed'),'false');
 assert.equal(await page.locator('[data-disc="voice2"]').getAttribute('aria-pressed'),'true');
 await page.locator('[data-preset="morning"]').click();
 const peaks=[];
 async function peak(){let max=0;for(let i=0;i<60;i++){const txt=await page.locator('#db').inputValue();const n=parseFloat(txt);if(Number.isFinite(n))max=Math.max(max,10**(n/20));await page.waitForTimeout(55)}return max}
 for(const id of ['voice1','voice2','bass','lead','chords','arp','drums','texture']){
  await page.locator('[data-id="'+id+'"] [data-action="solo"]').click();
  const p=await peak();assert.ok(p>.0004,id+' silent');peaks.push([id,p]);await page.locator('[data-id="'+id+'"] [data-action="solo"]').click();
 }
 const mix=await peak();assert.ok(mix>.0004&&mix<1);
 for(const id of ['morning','day','evening']){await page.locator('[data-preset="'+id+'"]').click();await page.waitForTimeout(650);assert.match(await page.locator('#status').textContent(),/ВОСПРОИЗВЕДЕНИЕ/)}
 await page.locator('#pause').click();assert.match(await page.locator('#status').textContent(),/ПАУЗА/);
 await page.locator('#play').click();await page.waitForTimeout(350);
 for(let i=0;i<3;i++){await page.locator('#stop').click();assert.equal(await page.locator('#clock').textContent(),'00 / 08');await page.locator('#play').click();await page.waitForTimeout(350)}
 await page.locator('#stop').click();
 await page.locator('#key').selectOption('G');await page.locator('#mode').selectOption('dorian');
 await page.locator('#bpm').fill('110');await page.locator('#bpm').press('Tab');
 await page.locator('#random').click();assert.ok(await page.locator('.step.active').count()>0);
 await page.locator('#clear').click();assert.equal(await page.locator('.step.active').count(),0);
 await page.locator('[data-preset="morning"]').click();
 for(const el of await page.locator('[data-fx]').all())await el.click();
 for(const el of await page.locator('input[type=range]:visible').all())await el.fill('36');
 await page.locator('[data-track="arp"][data-param="direction"]').selectOption('down');
 await page.locator('[data-track="arp"][data-param="speed"]').selectOption('4');
 await page.locator('#bpmUp').click();await page.locator('#bpmDown').click();
 await page.locator('[data-track="voice1"][data-wave="square"]').click();
 assert.equal(await page.locator('[data-wave-name="voice1"]').textContent(),'Меандр');
 await page.locator('[data-track="voice1"][data-param="octave"]').selectOption('3');
 await page.locator('[data-track="bass"][data-step="0"][data-degree="4"]').click();
 await page.reload();assert.equal(await page.locator('.step.active').count(),0);
 assert.ok(await page.locator('#guide-card').isVisible());
 assert.equal(await page.locator('#guide-spotlight').evaluate(el=>getComputedStyle(el).borderTopStyle),'dashed');
 await page.locator('#guide-skip').click();
 assert.equal(await page.locator('.track .controls:visible').count(),0);
 await page.locator('[data-preset="morning"]').click();
 for(const width of [1280,768,390]){
  await page.setViewportSize({width,height:1100});
  const layout=await page.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth,positions:[...document.querySelectorAll('.track')].map(t=>t.querySelector('[data-step="0"]').getBoundingClientRect().left)}));
  assert.ok(!layout.overflow,'overflow at '+width);assert.ok(layout.positions.every(p=>Math.abs(p-layout.positions[0])<1),'steps misaligned at '+width);
 }
 await page.setViewportSize({width:1280,height:1100});await page.screenshot({path:'../BRICKTONICA-preview.png',fullPage:true});
 assert.deepEqual(errors,[]);console.log(JSON.stringify({peaks,mix,errors,layout:'1280/768/390 passed',controls:'passed',transport:'passed',clock:'Web Audio fallback'},null,2));await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
