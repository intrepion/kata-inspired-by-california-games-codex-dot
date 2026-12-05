import assert from 'node:assert/strict';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
import lib from 'istanbul-lib-coverage';

const here=path.dirname(fileURLToPath(import.meta.url));
const root=path.resolve(here,'../..');
const work=fs.mkdtempSync(path.join(os.tmpdir(),'tideline-browser-coverage-'));
const raw=path.join(work,'raw');
fs.mkdirSync(raw);
const vite=path.join(root,'node_modules/vite/bin/vite.js');
const env={...process.env,KATA_COVERAGE_RAW:raw,KATA_COVERAGE_CONFIG:path.join(here,'scope.json')};
delete env.KATA_COVERAGE_RUN;
const run=(args,cwd=root,extra={})=>execFileSync(process.execPath,args,{cwd,env:{...env,...extra},stdio:'inherit',timeout:360000});
try {
  const baselinePath=path.join(work,'baseline.json');
  run([path.join(root,'node_modules/vitest/vitest.mjs'),'run','--config',path.join(here,'vitest.mjs')]);
  run([path.join(here,'report.mjs'),raw,baselinePath]);
  const instrumented=path.join(work,'instrumented');
  const plugin=path.join(work,'vite.config.mjs');
  fs.writeFileSync(plugin,`
    import path from 'node:path';
    import fs from 'node:fs';
    import {createInstrumenter} from ${JSON.stringify(pathToFileURL(path.join(here,'node_modules/istanbul-lib-instrument/src/index.js')).href)};
    const {scope}=JSON.parse(fs.readFileSync(${JSON.stringify(path.join(here,'scope.json'))}));
    export default {plugins:[{name:'tideline-browser-authored',enforce:'pre',transform(code,id){
      const name=path.relative(process.cwd(),id).split(path.sep).join('/');
      if(!Object.hasOwn(scope,name))return;
      const ins=createInstrumenter({esModules:true,parserPlugins:['typescript'],compact:false,coverageGlobalScope:'globalThis',coverageGlobalScopeFunc:false});
      return {code:ins.instrumentSync(code,name),map:null};
    }}]};
  `);
  run([vite,'build','--config',plugin,'--configLoader','native','--outDir',instrumented]);
  const specPath=path.join(root,'tests/browser/game.spec.ts');
  const playwright=path.join(root,'node_modules/@playwright/test/index.mjs');
  const stock=fs.readFileSync(specPath,'utf8');
  assert.equal(stock.split("'@playwright/test'").length,2);
  fs.writeFileSync(path.join(work,'coverage.spec.ts'),stock.replace("'@playwright/test'",JSON.stringify(playwright))+`
import fs from 'node:fs';
test.beforeEach(async({page})=>{
  const origin=process.env.TIDELINE_COVERAGE_ORIGIN!;
  await page.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort());
  await page.addInitScript(()=>addEventListener('pagehide',()=>{
    const counters=(globalThis as any).__coverage__;
    if(counters)sessionStorage.setItem('__tidelineCoveragePrivate',JSON.stringify(counters));
  }));
});
test.afterEach(async({page},info)=>{
  if(info.status!=='passed')return;
  const [before,after]=await page.evaluate(()=>[
    JSON.parse(sessionStorage.getItem('__tidelineCoveragePrivate')??'{}'),
    JSON.parse(JSON.stringify((globalThis as any).__coverage__??{}))
  ]);
  for(const [name,counts] of [['before',before],['after',after]]){
    fs.writeFileSync(info.outputPath(name+'.json'),JSON.stringify(counts));
  }
});
  `);
  const sock=net.createServer();
  await new Promise((resolve,reject)=>sock.once('error',reject).listen(0,'127.0.0.1',resolve));
  const port=sock.address().port,origin='http://127.0.0.1:'+port;
  await new Promise(resolve=>sock.close(resolve));
  const output=path.join(work,'results');
  const command=[process.execPath,vite,'preview','--host','127.0.0.1','--port',String(port),'--strictPort','--outDir',instrumented].map(v=>JSON.stringify(v)).join(' ');
  const config=path.join(work,'playwright.config.cjs');
  fs.writeFileSync(config,'module.exports='+JSON.stringify({
    testDir:work,testMatch:'coverage.spec.ts',outputDir:output,workers:1,timeout:150000,expect:{timeout:5000},reporter:'list',
    use:{baseURL:origin,headless:true,viewport:{width:1280,height:900},launchOptions:{executablePath:process.env.CHROMIUM_EXECUTABLE||undefined}},
    webServer:{cwd:root,command,url:origin,reuseExistingServer:false,timeout:30000}
  }));
  run([path.join(root,'node_modules/@playwright/test/cli.js'),'test','--config',config],work,{TIDELINE_COVERAGE_ORIGIN:origin});
  const baseline=JSON.parse(fs.readFileSync(baselinePath,'utf8'));
  const all=lib.createCoverageMap(baseline), browser=lib.createCoverageMap({});
  const snapshots=fs.readdirSync(output,{recursive:true}).filter(n=>/(^|[\\/])(before|after)\.json$/.test(n));
  assert.ok(snapshots.filter(n=>n.endsWith('after.json')).length>=8,'all current browser cases must report');
  assert.equal(snapshots.length%2,0);
  for(const name of snapshots){
    const c=JSON.parse(fs.readFileSync(path.join(output,name),'utf8'));
    for(const file of Object.keys(c)){
      assert.ok(Object.hasOwn(baseline,file),file);
      for(const key of ['statementMap','fnMap','branchMap'])assert.deepEqual(c[file][key],baseline[file][key],file+' '+key);
    }
    browser.merge(c);
  }
  assert.deepEqual(browser.files().sort(),Object.keys(baseline).sort());
  const summarize=m=>{const {lines,branches}=m.getCoverageSummary().toJSON();return {lines,branches};};
  const fixtures=summarize(all);
  all.merge(browser);
  console.log(JSON.stringify({scope:all.files(),fixtures,browser:summarize(browser),combined:summarize(all)}));
} finally {
  fs.rmSync(work,{recursive:true,force:true});
}
