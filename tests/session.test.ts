import { expect,it } from 'vitest';
import { Meet,medal } from '../src/session';
import { SPORTS } from '../src/sports';
import { SAVE_KEY,freshSave,loadSave,writeSave,type StoragePort } from '../src/save';
it('maps published thresholds to medal points',()=>{for(const s of SPORTS){expect(medal(s.id,s.targets[0]-1)).toBe(0);expect(medal(s.id,s.targets[0])).toBe(1);expect(medal(s.id,s.targets[1])).toBe(3);expect(medal(s.id,s.targets[2])).toBe(5);}});
it('progresses all six events once and totals medal points',()=>{const meet=new Meet('competition');for(const s of SPORTS){expect(meet.current).toBe(s.id);meet.complete(s.id,s.targets[2],0);}expect(meet.done).toBe(true);expect(meet.total).toBe(30);expect(()=>meet.complete('disc',10,0)).toThrow();expect(new Meet('competition').results).toHaveLength(0);});
it('practice ends after its chosen event, rejects out-of-order completion',()=>{const meet=new Meet('practice','bag');expect(()=>meet.complete('pipe',100,0)).toThrow();meet.complete('bag',300,0);expect(meet.done).toBe(true);expect(meet.results).toHaveLength(1);});
it('round trips validated records without touching other keys',()=>{const values=new Map<string,string>([['other-project','precious save']]);const storage:StoragePort={getItem:k=>values.get(k)??null,setItem:(k,v)=>{values.set(k,v);}};const save=freshSave();save.records.surf=1234;save.bestMeet=12;expect(writeSave(storage,save)).toBe(true);expect(loadSave(storage)).toEqual(save);expect(values.get('other-project')).toBe('precious save');expect([...values.keys()]).toEqual(['other-project',SAVE_KEY]);});
it('rejects corrupted, wrong-version, nonfinite and untrusted saves',()=>{for(const raw of ['oops','null','{"version":2}','[]'])expect(loadSave({getItem:()=>raw,setItem:()=>{}})).toEqual(freshSave());const r=loadSave({getItem:()=>'{"version":1,"records":{"pipe":-1,"surf":1e99,"bag":100.8,"x":99},"bestMeet":31,"sound":"yes"}',setItem:()=>{}});expect(r.records).toEqual({bag:100});expect(r.bestMeet).toBe(0);expect(r.sound).toBe(false);});
it('storage denial is recoverable',()=>{const denied:StoragePort={getItem:()=>{throw Error('denied');},setItem:()=>{throw Error('quota');}};expect(loadSave(denied)).toEqual(freshSave());expect(writeSave(denied,freshSave())).toBe(false);});
it('a settings-only save keeps sound, and a completed meet retains the final event as its terminal current event',()=>{
 const loaded=loadSave({getItem:()=>JSON.stringify({version:1,sound:true}),setItem:()=>{}});
 expect(loaded).toEqual({...freshSave(),sound:true});
 const meet=new Meet('competition');
 for(const sport of SPORTS)meet.complete(sport.id,0,0);
 expect(meet.done).toBe(true);
 expect(meet.current).toBe('disc');
});
