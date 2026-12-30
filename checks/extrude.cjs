const fs=require('fs'),p=require('path'),assert=require('node:assert/strict'),crypto=require('crypto');
global.window=global;global.demos={};global.THREE=require(p.resolve('./vendor/three/build/three.cjs'));
const src=p.resolve('src/extrude.js');require(p.resolve('./base/src/core/cad3d.js'));require(src);
const demo=demos.extrude(),T=THREE,find=n=>demo.root.getObjectByName(n);
const work=find('flow'),mesh=work.geometry,attr=mesh.attributes.position,colors=mesh.attributes.color,index=mesh.index.array;
const vec=()=>new T.Vector3(),a=vec(),b=vec(),c=vec();
const report={sha256:crypto.createHash('sha256').update(fs.readFileSync(src)).digest('hex'),frames:0,maxVolumeDrift:0,maxDiePenetration:0,maxDispError:0,hold:0,minPistonClearance:1e5};
const bounds=obj=>new T.Box3().setFromObject(obj,true);
const radius=(x)=>x<=-.50?.80:x>=.46?.4:.8-(x+.50)*.4/.96;
demo.update(1);demo.root.updateMatrixWorld(true);
for(const name of ['die-bore','liner']){
 const o=find(name).children[0],verts=o.geometry.attributes.position;
 for(let i=0;i<verts.count;i++){
  const q=o.localToWorld(a.fromBufferAttribute(verts,i));
  assert.ok(Math.hypot(q.y,q.z)>=radius(q.x)-1e-6,'inverted die geometry');
 }
}
find('ram').traverse(obj=>{
 if(!obj.isMesh)return;
 const pos=obj.geometry.attributes.position;
 for(let j=0;j<pos.count;j++){
   const q=obj.localToWorld(a.fromBufferAttribute(pos,j));
   if(q.x>=-3.02)assert.ok(Math.hypot(q.y,q.z)<.80);
 }
});
let vol0,tip0,finalTip,lastTip=-Infinity,lastBand=-Infinity,pose,firstBand,finalBand;
for(let k=0;k<=800;k++){
 const t=k/800,view=demo.update(t);demo.root.updateMatrixWorld(true);
 const rear=bounds(find('ram')).max.x;
 let v=0,x0=1e4,x1=-1e4,b0=1e4,b1=-1e4;
 // volume of all signed tetrahedra with origin and individual surface triangles
 for(let j=0;j<index.length;j+=3){
  a.fromBufferAttribute(attr,index[j]);b.fromBufferAttribute(attr,index[j+1]);c.fromBufferAttribute(attr,index[j+2]);
  v+=a.dot(b.cross(c))/6;
 }
 vol0??=v;
 report.maxVolumeDrift=Math.max(report.maxVolumeDrift,Math.abs(v/vol0-1));
 for(let i=0;i<attr.count;i++){
  a.fromBufferAttribute(attr,i);
  const {x,y,z}=a;
  x0=Math.min(x0,x);x1=Math.max(x1,x);
  if(colors.getY(i)>.65){b0=Math.min(b0,x);b1=Math.max(b1,x);}
  report.maxDiePenetration=Math.max(report.maxDiePenetration,Math.hypot(y,z)-radius(x));
 }
 assert.ok(v>0&&b0<b1&&x1>=lastTip-1e-6&&b0>=lastBand-1e-6);
 lastTip=x1;lastBand=b0;
 tip0??=x1;finalTip=x1;firstBand??=b1-b0;finalBand=b1-b0;
 assert.ok(rear<=x0+1e-6);
 if(t>=.13)assert.ok(Math.abs(rear-x0)<1e-6);
 report.maxDispError=Math.max(report.maxDispError,Math.abs((x1-.76)-4*(x0+2.35)));
 report.minPistonClearance=Math.min(report.minPistonClearance,-.50-rear);
 if(view.hold){
   const state=JSON.stringify([rear,x0,x1,b0,b1,view.pos,view.target,view.anchor,view.span]);
   pose??=state;assert.equal(state,pose);report.hold++;
 }
 report.frames++;
}
report.volumeInitial=vol0;report.bandStretch=finalBand/firstBand;report.outputLengthIncreaseMM=(finalTip-tip0)*10;
assert.ok(Math.abs(report.bandStretch-4)<1e-5&&Math.abs(report.outputLengthIncreaseMM-48)<1e-4);
assert.ok(report.maxDispError<1e-6&&report.maxVolumeDrift<1e-6&&report.maxDiePenetration<1e-6&&report.minPistonClearance>.64);
console.log(report);