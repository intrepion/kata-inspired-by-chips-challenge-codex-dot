const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{pathToFileURL}=require('node:url'),{execFileSync}=require('node:child_process');
const here=__dirname,root=path.resolve(here,'../..'),coverage=path.join(root,'.github/coverage');
const {createCoverageMap}=require(path.join(coverage,'node_modules/istanbul-lib-coverage'));
const work=fs.mkdtempSync(path.join(os.tmpdir(),'lantern-vault-browser-'));
const run=(args,extra={})=>execFileSync(process.execPath,args,{cwd:root,env:{...process.env,LANTERN_REPORT_TMP:work,...extra},stdio:'inherit',timeout:120000});
const read=file=>JSON.parse(fs.readFileSync(path.join(work,file),'utf8'));
const summarize=map=>{const {lines,branches}=map.getCoverageSummary().toJSON();return {lines,branches}};
try{
 assert.ok(fs.existsSync(path.join(root,'dist/index.html')),'Build the published bundle before running this report.');
 run([path.join(coverage,'run.mjs'),path.join(work,'fixtures.json')]);
 const plugin=path.join(work,'vite.config.mjs');
 fs.writeFileSync(plugin,`
  import path from 'node:path';
  import fs from 'node:fs';
  import {createInstrumenter} from ${JSON.stringify(pathToFileURL(path.join(coverage,'node_modules/istanbul-lib-instrument/src/index.js')).href)};
  const {scope}=JSON.parse(fs.readFileSync(${JSON.stringify(path.join(coverage,'scope.json'))},'utf8'));
  export default {plugins:[{name:'lantern-vault-loopback',enforce:'pre',transform(code,id){
    const name=path.relative(process.cwd(),id).split(path.sep).join('/');
    if(!Object.hasOwn(scope,name))return;
    return {code:createInstrumenter({esModules:true,parserPlugins:['typescript'],compact:false,coverageGlobalScope:'globalThis',coverageGlobalScopeFunc:false}).instrumentSync(code,name),map:null};
  }}]};
 `);
 run([path.join(root,'node_modules/vite/bin/vite.js'),'build','--config',plugin,'--configLoader','native','--outDir',path.join(work,'instrumented')]);
 run([path.join(here,'smoke.cjs')],{MEASURED:''});
 run([path.join(here,'smoke.cjs')],{MEASURED:'1'});
 const base=read('fixtures.json'),combined=createCoverageMap(base),browser=createCoverageMap({});
 for(const file of ['browser-moved.json','browser-restored.json']){
  const c=read(file);
  for(const name of Object.keys(c)){
   assert.ok(Object.hasOwn(base,name),name);
   for(const key of ['statementMap','fnMap','branchMap'])assert.deepEqual(c[name][key],base[name][key],name+' '+key);
  }
  browser.merge(c);
 }
 assert.deepEqual(browser.files().sort(),Object.keys(base).sort());
 const fixtures=summarize(combined);combined.merge(browser);
 console.log(JSON.stringify({scope:combined.files(),fixtures,browser:summarize(browser),combined:summarize(combined)}));
}finally{fs.rmSync(work,{recursive:true,force:true});}
