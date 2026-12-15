import {test,expect,vi} from 'vitest';
const observations=vi.hoisted(()=>({run:null}));
vi.mock('../../src/sports',async(original)=>{
 const sports=await original();
 return {...sports,createRun(id){const run=sports.createRun(id);observations.run=run;return run;}};
});
test('the coast opens every event and preserves the pause and resume flow',async()=>{
 let raf;let nodes=[],focus,draws=0;
 function events(o={}){const m=new Map();return Object.assign(o,{addEventListener(k,fn){m.set(k,fn)},emit(k,v={}){const fn=m.get(k);if(!fn)throw Error('Missing event '+k);return fn({preventDefault(){},...v});}});}
 const ctx=new Proxy({}, {get:(o,key)=>o[key]??(()=>{draws++;})});
 const app={set innerHTML(s){this.markup=s;nodes=[...s.matchAll(/<([a-z][\w-]*)(\s[^<>]*?)?>/gi)].map(([,tag,a=''])=>{
   const att=Object.fromEntries([...a.matchAll(/([\w-]+)="([^"]*)"/g)].map(([,k,v])=>[k,v]));
   const n=events({tag,id:att.id,hidden:a.trim().split(/\s+/).includes('hidden'),dataset:{},setPointerCapture(){},getContext:()=>ctx,focus(){focus=n.id},setAttribute(k,v){att[k]=v}});
   for(const [k,v] of Object.entries(att))if(k.startsWith('data-'))n.dataset[k.slice(5)]=v;
   return n;
 });}};
 const doc=events({hidden:false,getElementById:id=>nodes.find(n=>n.id===id),querySelector(q){if(q==='#app')return app;if(q.startsWith('#'))return this.getElementById(q.slice(1));return nodes.find(n=>n.tag===q)},querySelectorAll(q){const key=q.slice(6,-1);return nodes.filter(n=>Object.hasOwn(n.dataset,key));}});
 const window=events(), saved=new Map();let storageBlocked=false;
 vi.stubGlobal('window',window);vi.stubGlobal('document',doc);vi.stubGlobal('localStorage',{getItem:k=>saved.get(k)??null,setItem:(k,v)=>{if(storageBlocked)throw Error('Storage quota');saved.set(k,v)}});vi.stubGlobal('requestAnimationFrame',f=>{raf=f});
 try {
  await import('../../src/main.ts');
  const sports=doc.querySelectorAll('[data-sport]').map(n=>n.dataset.sport);expect(sports).toHaveLength(6);expect(draws).toBeGreaterThan(0);
  const key=(code,repeat=false)=>window.emit('keydown',{code,repeat});
  let clock=100;
  for(const sport of sports){
    const prior=draws;
    doc.querySelectorAll('[data-sport]').find(n=>n.dataset.sport===sport).emit('click');
    expect(doc.getElementById('brief-art')).toBeTruthy();key('Enter');expect(focus).toBe('game');
    expect(doc.getElementById('score').textContent).toBe('0');
    const buttons=doc.querySelectorAll('[data-key]');expect(buttons.length).toBeGreaterThan(0);
    buttons[0].emit('pointerdown',{pointerId:1});raf(clock+=100);buttons[0].emit('pointercancel');
    window.emit('blur');expect(doc.getElementById('pause-overlay').hidden).toBe(false);
    const time=doc.getElementById('time').textContent;raf(clock+=1000);expect(doc.getElementById('time').textContent).toBe(time);
    key('KeyP',true);expect(doc.getElementById('pause-overlay').hidden).toBe(false);
    key('KeyP');expect(doc.getElementById('pause-overlay').hidden).toBe(true);
    key('ArrowRight');raf(clock+=100);window.emit('keyup',{code:'ArrowRight'});
    expect(draws).toBeGreaterThan(prior);key('Escape');
  }
  expect(doc.querySelectorAll('[data-sport]')).toHaveLength(6);
  const click=id=>doc.getElementById(id).emit('click');
  const complete=()=>{for(let i=0;i<1200&&!doc.getElementById('continue');i++)raf(clock+=100);expect(doc.getElementById('continue')).toBeTruthy();};
  click('sound');
  expect(doc.getElementById('sound').textContent).toBe('Sound on');
  click('sound');
  expect(doc.getElementById('sound').textContent).toBe('Sound off');
  const beforePractice=saved.get('tideline-six:v1');
  doc.querySelectorAll('[data-sport]').find(n=>n.dataset.sport==='bag').emit('click');
  click('begin');doc.hidden=true;doc.emit('visibilitychange');expect(doc.getElementById('pause-overlay').hidden).toBe(false);
  doc.hidden=false;click('resume');
  const touch=doc.querySelectorAll('[data-key]')[0];
  touch.emit('pointerdown',{pointerId:2});touch.emit('pointerup');
  complete();expect(app.markup).toContain('Practice complete');
  expect(saved.get('tideline-six:v1')).toBe(beforePractice);
  click('continue');expect(doc.getElementById('brief-art')).toBeTruthy();key('Escape');
  click('sound');click('home');
  expect(app.markup).toContain('Sound on');
  click('sound');
  window.emit('blur');doc.hidden=true;doc.emit('visibilitychange');doc.hidden=false;
  key('ArrowRight');window.emit('keyup',{code:'ArrowRight'});
  for(const [threshold,medal] of [[400,'Bronze'],[1000,'Silver'],[1800,'Gold']]){
    doc.querySelectorAll('[data-sport]').find(n=>n.dataset.sport==='pipe').emit('click');
    click('begin');
    key('KeyP');
    click('restart');
    expect(doc.getElementById('brief-art')).toBeTruthy();
    click('begin');
    const pipe=observations.run;
    for(let i=0;i<500&&!doc.getElementById('continue');i++){
      if(pipe.score<threshold){
        const pump=pipe.ascending?'ArrowUp':'ArrowDown';
        key(pump);key(pump,true);
        const turning=Math.abs(pipe.position)>.9&&!pipe.lipScored;
        if(turning)key('Space');
        raf(clock+=100);
        if(turning)window.emit('keyup',{code:'Space'});
        window.emit('keyup',{code:pump});
      }else raf(clock+=100);
    }
    expect(pipe.score).toBeGreaterThanOrEqual(threshold);
    expect(app.markup).toContain(medal+' on the coast.');
    click('back');
  }
  click('compete');
  for(let i=0;i<6;i++){
    click('begin');complete();expect(app.markup).toContain('meet total');
    click('continue');
  }
  expect(app.markup).toContain('FINAL RESULTS');
  expect(Object.keys(JSON.parse(saved.get('tideline-six:v1')).records).sort()).toEqual([...sports].sort());
  click('again');expect(doc.getElementById('brief-art')).toBeTruthy();key('Escape');
  storageBlocked=true;click('compete');click('begin');complete();
  expect(app.markup).toContain('Storage unavailable');
  click('back');storageBlocked=false;click('reset');
  expect(doc.getElementById('reset-note').textContent).toContain('reset');
  expect(JSON.parse(saved.get('tideline-six:v1')).records).toEqual({});
 }finally{vi.unstubAllGlobals();}
});

test('the canvas presents each flying-disc phase and the airborne and crouched silhouettes',async()=>{
 const {draw}=await import('../../src/render.ts');
 const {Disc,Pipe,Surf,Skate,idle}=await import('../../src/sports.ts');
 const labels=[], turns=[], ellipses=[];
 const ctx=new Proxy({
  fillText(text){labels.push(text);},
  rotate(value){turns.push(value);},
  ellipse(...args){ellipses.push(args);},
 },{get:(o,key)=>o[key]??(()=>{})});
 const show=(r)=>{labels.length=turns.length=ellipses.length=0;draw(ctx,r);return labels.join(' ');};
 const keys=(held=[],pressed=[],released=[])=>({held:new Set(held),pressed:new Set(pressed),released:new Set(released)});
 const disc=new Disc();
 expect(show(disc)).toMatch(/three throws/i);
 disc.step(1/60,keys([],['Space']));expect(show(disc)).toMatch(/set power/i);
 disc.step(1/60,keys([],['Space']));expect(show(disc)).toMatch(/release/i);
 disc.step(1/60,keys([],['Space']));expect(show(disc)).toMatch(/chase the marker/i);
 expect(ellipses.some(([x,y,w,h])=>x===disc.x&&y===disc.y&&w===18&&h===5)).toBe(true);
 disc.step(1/60,keys([],['Space']));show(disc);expect(turns).toContain(1.2);
 for(let i=0;i<200;i++)disc.step(1/60,idle);
 expect(show(disc)).toMatch(/three throws/i);
 const pipe=new Pipe();pipe.energy=1;pipe.phase=Math.PI/2;
 pipe.step(1/60,keys(['KeyX'],['KeyX']));show(pipe);expect(turns).toContain(Math.PI);
 const surf=new Surf();surf.heading=-.5;surf.depth=.07;surf.step(1/60,idle);
 expect(surf.air).toBeGreaterThan(0);show(surf);
 const skate=new Skate();skate.step(1/60,keys(['Space']));
 expect(skate.squat).toBe(true);show(skate);
 skate.step(1/60,keys([],[],['Space']));expect(skate.jump).toBeGreaterThan(0);show(skate);
});
