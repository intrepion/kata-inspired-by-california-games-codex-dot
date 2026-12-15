import { describe,it,expect } from 'vitest';
import { Pipe,Bag,Surf,Skate,BMX,Disc,SPORTS,createRun,idle,type Input,type Key,type Run } from '../src/sports';
const input=(held:Key[]=[],pressed:Key[]=[],released:Key[]=[]):Input=>({held:new Set(held),pressed:new Set(pressed),released:new Set(released)});
function advance(r:Run,seconds:number,i:Input=idle):void{for(let n=0;n<seconds*60;n++)r.step(1/60,n===0?i:{held:i.held,pressed:new Set(),released:new Set()});}
describe('half-pipe',()=>{
 it('builds momentum with slope-aware pumping, loses it while coasting',()=>{const pump=new Pipe(),coast=new Pipe();for(let n=0;n<300;n++){pump.step(1/60,input([pump.ascending?'ArrowUp':'ArrowDown']));coast.step(1/60,idle);}expect(pump.energy).toBeGreaterThan(coast.energy+.3);});
 it('scores a lip turn once per crossing and penalizes low tricks',()=>{const r=new Pipe();r.energy=1;r.phase=Math.PI/2;r.step(1/60,input([],['Space']));expect(r.score).toBe(180);r.step(1/60,input([],['Space']));expect(r.score).toBe(180);r.phase=0;r.lipScored=false;r.step(1/60,input([],['Space']));expect(r.falls).toBe(1);});
 it('scores full-speed aerials and timed handplants, rejects bad releases',()=>{const air=new Pipe();air.energy=1.1;air.phase=Math.PI/2;air.step(1/60,input([],['Space']));expect(air.score).toBe(450);const p=new Pipe();p.energy=1;p.phase=Math.PI/2;p.step(1/60,input(['KeyX'],['KeyX']));advance(p,.3,input(['KeyX']));p.step(1/60,input([],[],['KeyX']));expect(p.score).toBeGreaterThan(300);const bad=new Pipe();bad.energy=1;bad.phase=Math.PI/2;bad.step(1/60,input(['KeyX'],['KeyX']));bad.step(1/60,input([],[],['KeyX']));expect(bad.falls).toBe(1);});
 it('ends at three falls and cannot score after completion',()=>{const r=new Pipe();for(let n=0;n<3;n++){r.cooldown=0;r.phase=0;r.step(1/60,input([],['Space']));}expect(r.done).toBe(true);const score=r.score;advance(r,10,input([],['Space']));expect(r.score).toBe(score);});
});
describe('footbag',()=>{
 it('requires a descending bag in reach, and distinguishes a header',()=>{const r=new Bag();r.y=380;r.vy=100;r.step(1/60,input([],['Space']));expect(r.contacts).toBe(1);expect(r.vy).toBeLessThan(0);const first=r.score;r.y=320;r.vy=100;r.step(1/60,input([],['ArrowUp']));expect(r.score-first).toBeGreaterThan(first);r.x=r.player+100;r.y=380;r.vy=100;r.step(1/60,input([],['Space']));expect(r.contacts).toBe(2);});
 it('rewards turn combinations once, and drops reset chain with time penalty',()=>{const r=new Bag();r.y=250;r.step(1/60,input([],['ArrowDown']));r.step(1/60,input([],['ArrowDown']));expect(r.facing).toBe(-1);r.y=380;r.vy=100;r.step(1/60,input([],['Space']));expect(r.score).toBe(125);const before=r.time;r.y=440;r.vy=100;r.step(1/60,idle);expect(r.combo).toBe(0);expect(r.time-before).toBeGreaterThan(1);advance(r,1);expect(r.reset).toBeLessThanOrEqual(0);expect(r.y).toBeLessThan(400);});
 it('movement brings a remote bag into reach',()=>{const r=new Bag();r.reset=2;const start=r.player;advance(r,.5,input(['ArrowRight']));expect(r.player).toBeGreaterThan(start+100);});
});
describe('surfing',()=>{
 it('rewards riding near the curl more than a safe straight ride',()=>{const near=new Surf(),far=new Surf();near.x=230;advance(near,1);advance(far,1);expect(near.score).toBeGreaterThan(far.score*2);});
 it('distinguishes sharp turns, cutbacks and dangerous flats',()=>{const r=new Surf(),sharp=new Surf();advance(r,.5,input(['ArrowRight']));advance(sharp,.5,input(['ArrowRight','Space']));expect(sharp.heading).toBeGreaterThan(r.heading);advance(r,.5,input(['ArrowRight']));expect(r.score).toBeGreaterThan(50);r.depth=1.01;r.step(1/60,idle);expect(r.falls).toBe(1);expect(r.depth).toBe(.55);});
 it('requires a downhill aerial re-entry and ends on three wipeouts',()=>{const good=new Surf();good.depth=.07;good.heading=-.5;good.step(1/60,idle);expect(good.air).toBe(1);good.heading=.7;advance(good,1.05);expect(good.score).toBeGreaterThanOrEqual(300);const bad=new Surf();for(let n=0;n<3;n++){bad.cooldown=0;bad.depth=.07;bad.heading=-.5;bad.step(1/60,idle);advance(bad,1.05);advance(bad,1);}expect(bad.falls).toBe(3);expect(bad.done).toBe(true);});
});
describe('roller skating',()=>{
 it('alternating strides accelerate; repeated same-foot input does not',()=>{const alternating=new Skate(),same=new Skate();for(let n=0;n<8;n++){alternating.step(1/60,input([], [n%2?'ArrowDown':'ArrowUp']));same.step(1/60,input([],['ArrowUp']));}expect(alternating.speed).toBeGreaterThan(same.speed+30);});
 it('crouches under balls; release jumps cracks; lane dodges earn less',()=>{const ball=new Skate();ball.obstacles=ball.obstacles.filter(o=>o.at===490);ball.distance=489;ball.step(.03,input(['Space']));expect(ball.score).toBe(40);const crack=new Skate();crack.distance=245;crack.step(1/60,input(['Space']));crack.step(.1,input([],[],['Space']));advance(crack,.2);expect(crack.score).toBe(80);const dodge=new Skate();dodge.obstacles=dodge.obstacles.filter(o=>o.at===720);dodge.distance=719;dodge.lane=2;dodge.step(.03,idle);expect(dodge.score).toBe(20);});
 it('collisions consume falls, finish earns time bonus',()=>{const crash=new Skate();for(const at of [260,490,940]){crash.cooldown=0;crash.distance=at-1;crash.step(.05,idle);}expect(crash.done).toBe(true);const finish=new Skate();finish.obstacles=[];finish.distance=2099;finish.step(.05,idle);expect(finish.done).toBe(true);expect(finish.score).toBeGreaterThan(400);});
});
describe('BMX',()=>{
 it('pedaling speeds up, braking slows, ramps launch and rocks require hops',()=>{const r=new BMX();r.step(.1,input([],['ArrowRight']));expect(r.speed).toBeGreaterThan(75);advance(r,.3,input(['ArrowLeft']));expect(r.speed).toBeLessThan(75);r.distance=649;r.step(.05,idle);expect(r.height).toBeGreaterThan(0);const rock=new BMX();rock.distance=379;rock.step(.05,idle);expect(rock.falls).toBe(1);const hop=new BMX();hop.distance=350;hop.step(1/60,input([],['Space']));advance(hop,.5);expect(hop.falls).toBe(0);expect(hop.score).toBeGreaterThanOrEqual(100);});
 it('rewards a level full flip, rejects off-angle landing',()=>{const flip=new BMX();flip.height=1;flip.vy=-1;flip.angle=Math.PI*2;flip.rotation=Math.PI*2;flip.step(.1,idle);expect(flip.score).toBe(500);const bad=new BMX();bad.height=1;bad.vy=-1;bad.angle=1.5;bad.step(.1,idle);expect(bad.falls).toBe(1);expect(bad.score).toBe(0);});
 it('does not award a flip for oscillating small tilts',()=>{const r=new BMX();r.distance=649;r.step(.03,idle);for(let n=0;n<144;n++)r.step(1/60,input([n%2?'ArrowUp':'ArrowDown']));advance(r,.2);expect(r.score).toBeLessThan(500);expect(Math.abs(r.rotation)).toBeLessThan(.1);});
 it('completes with remaining-time bonus, limits falls',()=>{const r=new BMX();r.distance=2399;r.nextRock=3000;r.step(.1,idle);expect(r.done).toBe(true);expect(r.score).toBeGreaterThan(600);const bad=new BMX();for(let n=0;n<3;n++){bad.cooldown=0;bad.distance=bad.nextRock-1;bad.step(.1,idle);}expect(bad.done).toBe(true);});
});
describe('flying disc',()=>{
 function toss(r:Disc,power=.72,release=.72):void{r.step(1/60,input([],['Space']));r.meter=power;r.step(1/60,input([],['Space']));r.meter=release;r.step(1/60,input([],['Space']));}
 it('separates backswing power and release accuracy, then switches to catcher',()=>{const good=new Disc(),bad=new Disc();toss(good);toss(bad,0,0);expect(good.stage).toBe('flight');expect(good.power).toBeGreaterThan(bad.power);expect(good.target).toBeGreaterThan(bad.target);const start=good.catcher;advance(good,.2,input(['ArrowLeft']));expect(good.catcher).toBeLessThan(start);});
 it('awards overhead and diving catches only when hands meet descending disc',()=>{const r=new Disc();toss(r);r.flight=2.8;r.catcher=150+(r.target-150)*(2.9/3.2);r.step(.1,input(['ArrowUp']));expect(r.catches).toBe(1);expect(r.score).toBeGreaterThan(400);const dive=new Disc();toss(dive);dive.flight=3.1;dive.catcher=dive.target;dive.step(.08,input([],['Space']));expect(dive.catches).toBe(1);expect(dive.score).toBeGreaterThan(r.score);});
 it('misses without hands; three attempts end the event, score cannot leak',()=>{const r=new Disc();for(let n=0;n<3;n++){toss(r);advance(r,3.3);expect(r.throws).toBe(n+1);advance(r,1.3);}expect(r.done).toBe(true);expect(r.score).toBe(0);expect(r.catches).toBe(0);});
});
describe('event lifecycle',()=>{
 for(const s of SPORTS)it(`${s.id} has a finite timer and freezes after completion`,()=>{const r=createRun(s.id);advance(r,s.duration+2);expect(r.done).toBe(true);const time=r.time,score=r.score;advance(r,5);expect(r.time).toBe(time);expect(r.score).toBe(score);});
});

describe('edge behavior and coaching cues',()=>{
 it('missed handplants cause only one fall during cooldown, and momentum marks both trick windows',()=>{
  const r=new Pipe();
  r.energy=.95;r.phase=Math.PI/2;
  expect(r.status).toContain('LIP WINDOW');
  r.energy=1.11;
  expect(r.status).toContain('AIR WINDOW');
  r.phase=0;
  r.step(1/60,input([],['KeyX']));
  expect(r.falls).toBe(1);
  r.bail('extra contact in same fall');
  r.step(1/60,input([],['KeyX']));
  expect(r.falls).toBe(1);
  expect(r.plant).toBe(-1);
 });
 it('turning the bag changes the displayed facing and a boundary rebound stays playable',()=>{
  const r=new Bag();r.y=250;r.x=880;r.vx=35;
  r.step(1/60,input([],['ArrowDown']));
  expect(r.status).toContain('back facing');
  expect(r.vx).toBe(-35);
  const edge=r.x;r.step(1/60,idle);
  expect(r.x).toBeLessThan(edge);
 });
 it('labels the curl and air and awards the higher cutback bonus near the curl',()=>{
  const near=new Surf(),open=new Surf();
  near.x=230;
  expect(near.status).toContain('NEAR THE CURL');
  expect(open.status).toContain('OPEN FACE');
  near.carve=open.carve=.65;
  near.step(1/60,input(['ArrowRight']));open.step(1/60,input(['ArrowRight']));
  expect(near.score-open.score).toBe(90);
  near.depth=.07;near.heading=-.5;
  near.step(1/60,idle);
  expect(near.status).toContain('AIR');
  open.x=148;open.step(1/60,idle);
  expect(open.message).toBe('Caught by the curl');
 });
 it('shows squat and jump distinctly, while a plain level BMX landing earns the smaller bonus',()=>{
  const skate=new Skate();skate.step(1/60,input(['Space']));
  expect(skate.status).toContain('SQUAT');
  skate.step(1/60,input([],[],['Space']));
  expect(skate.status).toContain('JUMP');
  const bike=new BMX();bike.height=1;bike.vy=-1;
  bike.step(.1,idle);expect(bike.score).toBe(60);
  expect(bike.message).toContain('level landing');
 });
 it('coaches the disc through both meters, marks the next throw, and moves the catcher both ways',()=>{
  const disc=new Disc();
  expect(disc.status).toContain('SPACE TO BEGIN');
  disc.step(1/60,input([],['Space']));expect(disc.status).toContain('POWER');
  disc.step(1/60,idle);expect(disc.stage).toBe('backswing');
  disc.step(1/60,input([],['Space']));expect(disc.status).toContain('RELEASE');
  disc.step(1/60,idle);expect(disc.stage).toBe('release');
  disc.step(1/60,input([],['Space']));expect(disc.status).toContain('CHASE');
  const original=disc.catcher;disc.step(1/60,input(['ArrowRight']));
  expect(disc.catcher).toBeGreaterThan(original);
  disc.step(.1,input(['ArrowLeft']));expect(disc.catcher).toBeLessThan(original);
  advance(disc,3.3);expect(disc.status).toContain('NEXT THROW');
 });
});

it('a nearly level BMX ramp landing can earn the intermediate rotation bonus on fixed steps',()=>{
 const bike=new BMX();
 bike.distance=649;bike.nextRock=920;
 bike.step(1/60,idle);
 expect(bike.height).toBeGreaterThan(0);
 for(let i=0;i<14;i++)bike.step(1/60,input(['ArrowDown']));
 for(let i=0;i<6;i++)bike.step(1/60,input(['ArrowUp']));
 expect(bike.angle).toBeCloseTo(.6,8);
 for(let i=0;i<200&&bike.height>0;i++)bike.step(1/60,idle);
 expect(bike.height).toBe(0);
 expect(bike.falls).toBe(0);
 expect(bike.score).toBe(150);
});
