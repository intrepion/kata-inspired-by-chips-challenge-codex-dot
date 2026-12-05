const a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),net=require('node:net'),{spawn}=require('node:child_process'),{once}=require('node:events'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'../..');
(async()=>{
 const sock=net.createServer();await new Promise(r=>sock.listen(0,'127.0.0.1',r)); const port=String(sock.address().port);await new Promise(r=>sock.close(r));
 const origin='http://127.0.0.1:'+port;
 const args=['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port',port,'--strictPort'];
 if(process.env.MEASURED)args.push('--outDir',path.join(process.env.LANTERN_REPORT_TMP,'instrumented'));
 const server=spawn(process.execPath,args,{cwd:root,stdio:'inherit'});let browser;
 try{
  let ok=false;for(let n=0;n<80;n++){try{ok=(await fetch(origin,{signal:AbortSignal.timeout(400)})).ok}catch{}if(ok)break;await new Promise(r=>setTimeout(r,150));}a.ok(ok);
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE || undefined});
  const cx=await browser.newContext({viewport:{width:1280,height:900}});
  await cx.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
  const page=await cx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(8000);
  await page.clock.install({time:new Date('2026-12-05T00:00:00Z')});
  await page.clock.pauseAt(new Date('2026-12-05T00:00:10Z'));
  await page.goto(origin);await page.getByText('Start trial',{exact:true}).waitFor();
  const action=name=>page.locator('[data-action="'+name+'"]').first(),stage=n=>page.locator('#dialog [data-level="'+n+'"]');
  await action('campaign').click();await action('stages').click();
  a.ok(await stage(1).isDisabled());await stage(0).click();
  await action('hint').click();a.ok(await page.locator('.hint').count()>0);
  await action('hint').click();a.equal(await page.locator('.hint').count(),0);
  const solution=JSON.parse(fs.readFileSync(path.join(root,'src/solutions.json'),'utf8'))[0], keys={U:'ArrowUp',D:'ArrowDown',L:'ArrowLeft',R:'ArrowRight'};
  for(const d of solution){await page.keyboard.down(keys[d]);await page.clock.runFor(25);await page.keyboard.up(keys[d]);await page.clock.runFor(275);}
  await page.getByText('CHAMBER RESTORED',{exact:false}).first().waitFor();
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('lantern-vault-v1')));
  a.deepEqual(saved.completed,[0]);a.equal(saved.best[0],solution.length);
  if(process.env.MEASURED)fs.writeFileSync(path.join(process.env.LANTERN_REPORT_TMP,'browser-moved.json'),JSON.stringify(await page.evaluate(()=>globalThis.__coverage__)));
  await page.reload();
  await action('campaign').click();await action('stages').click();a.equal(await stage(1).isDisabled(),false);
  await stage(1).click();a.ok(await page.getByText('02 OF 09 · PRACTICE',{exact:false}).isVisible());
  if(process.env.MEASURED)fs.writeFileSync(path.join(process.env.LANTERN_REPORT_TMP,'browser-restored.json'),JSON.stringify(await page.evaluate(()=>globalThis.__coverage__)));
  a.deepEqual(errors,[]);console.log('Lantern Vault localhost: Practice, hint toggles, keyboard solve, persisted result and next-chamber unlock passed.');
 }finally{if(browser)await browser.close();if(server.exitCode===null&&server.signalCode===null){const done=once(server,'exit');server.kill();await done;}}
})().catch(e=>{console.error(e);process.exitCode=1;});
