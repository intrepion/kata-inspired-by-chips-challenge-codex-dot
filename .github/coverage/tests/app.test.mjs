import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
class El{
 listeners={};dataset={};attrs={};nodes=[];focus(){document.activeElement=this;}
 addEventListener(name,fn){this.listeners[name]=fn;}
 emit(name,patch={}){this.listeners[name]?.({target:this,preventDefault(){},...patch});}
 matches(s){return this.tag===s||s.split(',').includes(this.tag)||s.startsWith('.')&&this.attrs.class?.split(' ').includes(s.slice(1))||s.startsWith('[')&&this.matchesAttr(s);}
 matchesAttr(s){const [,k,v]=s.match(/^\[([^=\]]+)(?:="([^"]+)")?\]$/)??[];return k in this.attrs&&(v===undefined||this.attrs[k]===v);}
 closest(s){return this.matches(s)?this:null;}
 set innerHTML(s){this.html=s;this.nodes=Array.from(s.matchAll(/<(button|dialog|a|div)\b([^>]*)>/g),m=>{const e=new El();e.tag=m[1];for(const [,k,v] of m[2].matchAll(/([\w-]+)="([^"]*)"/g)){e.attrs[k]=v;if(k.startsWith('data-'))e.dataset[k.slice(5)]=v;}for(const k of ['data-close','data-reset-progress','disabled'])if(new RegExp('(?:^|\\s)'+k+'(?:\\s|$)').test(m[2]))e.attrs[k]='';e.disabled='disabled'in e.attrs;return e;});}
 get innerHTML(){return this.html;}
 querySelectorAll(s){return this.nodes.filter(e=>s.startsWith('#')?e.attrs.id===s.slice(1):e.matches(s));}
 querySelector(s){return this.querySelectorAll(s)[0];}
 showModal(){this.open=true;}
 close(){this.open=false;}
 setPointerCapture(id){this.captured=id;}
}
const app=new El(), doc=new El(), win=new El();
doc.querySelector=s=>s==='#app'?app:app.querySelector(s);
let stored=null, blocked=false, next, now=0;
const tones=[];
Object.assign(globalThis,{document:doc,HTMLElement:El,addEventListener:win.addEventListener.bind(win),requestAnimationFrame:f=>{next=f;},
localStorage:{getItem(){throw Error('read denied');},setItem(k,v){assert.equal(k,'lantern-vault-v1');if(blocked)throw Error('denied');stored=JSON.parse(v);}},
AudioContext:class{currentTime=1;destination={};resume(){}createOscillator(){return{frequency:{},connect(){},start(){tones.push(this.frequency.value);},stop(){}};}createGain(){return{gain:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){}};}}});
registerHooks({resolve(s,c,n){if(s==='./style.css'&&c.parentURL?.endsWith('/src/main.ts'))return n('data:text/javascript,export {}',c);return n(s,c);}});
const get=s=>{const e=app.querySelector(s);assert.ok(e,s);return e;};
const action=name=>app.emit('click',{target:get('[data-action="'+name+'"]')});
const key=(key,code=key,patch={})=>doc.emit('keydown',{target:new El(),key,code,...patch});
const tick=ms=>next(now+=ms);
test('trial interruption, practice completion and persisted stage unlock through actual app handlers',async()=>{
 await import('../../../src/main.ts');
 assert.match(app.innerHTML,/Start trial/);tick(0);
 action('pause');assert.match(app.innerHTML,/EXPLORE THE ARCHIVE/);
 app.emit('pointerdown',{target:get('[data-dir="right"]'),button:0,pointerId:12});
 assert.equal(app.captured,12);doc.emit('pointercancel',{pointerId:12});
 win.emit('blur');assert.match(app.innerHTML,/Paused after focus loss/);
 key(' ','Space');tick(300);assert.match(app.innerHTML,/Paused after an interrupted frame/);
 key(' ','Space');doc.hidden=true;doc.emit('visibilitychange');assert.match(app.innerHTML,/Paused while this tab was hidden/);doc.hidden=false;
 action('campaign');assert.match(app.innerHTML,/Practice board preserved|TURN/);
 action('stages');let dialog=get('#dialog');
 assert.equal(dialog.open,true);assert.equal(dialog.querySelector('[data-level="1"]').disabled,true);
 dialog.querySelector('[data-level="0"]').onclick();assert.match(app.innerHTML,/TURN 00/);
 action('hint');assert.match(app.innerHTML,/class="hint"/);action('hint');assert.doesNotMatch(app.innerHTML,/class="hint"/);
 action('guide');dialog=get('#dialog');assert.match(dialog.innerHTML,/Fanglings follow|Teeth-style/);dialog.oncancel({preventDefault(){}});key(' ','Space');
 key('d','KeyD',{ctrlKey:true});assert.match(app.innerHTML,/TURN 00/);
 const keys={U:'ArrowUp',D:'ArrowDown',L:'ArrowLeft',R:'ArrowRight'};
 const solution=JSON.parse(readFileSync(new URL('../../../src/solutions.json',import.meta.url),'utf8'))[0];
 for(const d of solution){key(keys[d]);doc.emit('keyup',{code:keys[d]});tick(200);}
 assert.match(app.innerHTML,/CHAMBER RESTORED/);assert.deepEqual(stored.completed,[0]);assert.equal(stored.best[0],solution.length);assert.ok(tones.includes(660));
 action('undo');assert.doesNotMatch(app.innerHTML,/CHAMBER RESTORED/);
 key('r');assert.match(app.innerHTML,/TURN 00/);
 action('stages');dialog=get('#dialog');assert.equal(dialog.querySelector('[data-level="1"]').disabled,false);
 dialog.querySelector('[data-reset-progress]').onclick();assert.deepEqual(stored.completed,[]);
 blocked=true;action('sound');assert.deepEqual(stored.completed,[]);
 action('trial');assert.match(app.innerHTML,/Start trial/);
});
