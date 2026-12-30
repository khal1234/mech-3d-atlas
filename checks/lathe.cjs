// Run from the demo directory.
const path=require('path'),fs=require('fs'),crypto=require('crypto'),assert=require('node:assert/strict');
global.window=global;global.demos={};global.THREE=require(path.resolve('./vendor/three/build/three.cjs'));
const src=path.resolve('src/lathe.js');
require(path.resolve('./base/src/core/cad3d.js'));require(src);
const demo=demos.lathe(),T=THREE,tau=Math.PI*2;
const find=n=>demo.root.getObjectByName(n);
const stock=find('thread'),chuck=find('chuck'),saddle=find('saddle'),insert=find('insert'),spindle=find('spindle'),shank=find('shank');
const bounds=obj=>new T.Box3().setFromObject(obj);
const delta=(p,q)=>Math.max(...p.map((v,i)=>Math.abs(v-q[i])));
const pos=stock.geometry.attributes.position;
const record={sha256:crypto.createHash('sha256').update(fs.readFileSync(src)).digest('hex'),frames:0,minGap:{},pitchError:0,hold:0,finalEnvelopeError:0};
let prev=null,nCut=0,initial,hold,oldRadii=[],contactSamples=0;
const save=(name,gap)=>{assert.ok(gap>1e-6,name+' collision '+gap);record.minGap[name]=Math.min(record.minGap[name]??Infinity,gap*10)};
const inspect=(t)=>{
  const r=demo.update(t);demo.root.updateMatrixWorld(true);
  const world=new T.Vector3(0,0,0).applyMatrix4(insert.matrixWorld);
  assert.ok(delta(r.anchor,world.toArray())<1e-9);
  const c=bounds(chuck),b=bounds(saddle),g=bounds(insert),q=bounds(shank);
  save('chuckToSaddleAxial',b.min.x-c.max.x);
  save('chuckToInsertAxial',g.min.x-c.max.x);
  save('shoulderToInsertAxial',g.min.x+1.322);
  save('holderAboveOD',q.min.z-.56);
  save('insertAboveRelief',g.min.z-.35);
  if(t>=.765)save('returnAboveOD',g.min.z-.56);
  if(t>=.65&&t<=.765)assert.ok(Math.abs(world.x+1.1)<1e-10);
  if(r.hold){
    const sample=JSON.stringify([r.pos,r.target,r.anchor,r.span,spindle.rotation.x]);
    hold??=sample;assert.equal(hold,sample);record.hold++;
  }
  if(t>=.16&&t<=.54){
    const err=Math.abs(world.x+spindle.rotation.x/tau*.3-1.60);
    record.pitchError=Math.max(record.pitchError,err);
    if(world.x>=-.95&&world.x<=1.45){contactSamples++;const tip=insert.worldToLocal(world.clone());assert.ok(Math.abs(world.z-.41)<1e-8);const theta=stock.worldToLocal(world.clone());const phase=(world.x+.95)/.3-.5-Math.atan2(-theta.y,theta.z)/tau;const residual=Math.abs(phase-Math.round(phase));record.flankPhaseResidual=Math.max(record.flankPhaseResidual||0,residual);assert.ok(residual<1e-8);}
  }
  const buf=pos.array;
  const stride=323;
  // Monotonic radius at every material vertex, sampled every fourth frame.
  if(record.frames%4===0){
    const next=[];
    for(let i=0;i<pos.count;i++){
      const radius=Math.sqrt(buf[3*i+1]**2+buf[3*i+2]**2);
      if(oldRadii.length)assert.ok(radius<=oldRadii[i]+1e-7);
      next.push(radius);
      if(t===1&&i%stride!==0&&i%stride!==stride-1){
        const x=buf[3*i],theta=Math.atan2(-buf[3*i+1],buf[3*i+2]);
        const phi=(x+.95)/.30-.5-theta/tau;
        const d=.3*Math.abs(phi-Math.round(phi));
        const desired=Math.min(.56,.41+d*Math.sqrt(3));
        record.finalEnvelopeError=Math.max(record.finalEnvelopeError,Math.abs(radius-desired));
        if(radius<.559)nCut++;
      }
    }
    oldRadii=next;
  }
  if(prev&&t>.765&&world.x>prev.x+1e-7)assert.ok(world.z>.79999);
  prev=world;record.frames++;
};
for(let k=0;k<=800;k++)inspect(k/800);
const fullHash=()=>crypto.createHash('sha256').update(Buffer.from(pos.array.buffer)).digest('hex');
const a=fullHash();demo.update(.1);const blank=fullHash();demo.update(.58);
assert.equal(a,fullHash());assert.notEqual(a,blank);assert.ok(nCut>1000&&contactSamples>120);
assert.ok(record.finalEnvelopeError<1e-6&&record.pitchError<1e-8);
record.nCut=nCut;record.contactSamples=contactSamples;record.scrub=true;
console.log(record);

