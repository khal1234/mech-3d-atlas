const assert=require('node:assert/strict'),path=require('path');
global.window=global;global.demos={};
global.THREE=require(path.resolve('./vendor/three/build/three.cjs'));
require(path.resolve('./base/src/core/cad3d.js'));
require(path.resolve('src/film.js'));
const scene=demos.film(),node=name=>scene.root.getObjectByName(name);
const skin=node('film').geometry.attributes.position,front=node('front roll'),rear=node('rear roll');
let previous=0,maxDrift=0,minClearance=Infinity,progress=-1,hold,holds=0,moving=0;
for(let j=0;j<=128;j++){
  const k=j*129,y=skin.getY(k);
  let len=0;
  for(let i=k;i<k+128;i++){
    len+=Math.hypot(skin.getX(i+1)-skin.getX(i),skin.getZ(i+1)-skin.getZ(i));
    for(const roller of [front,rear]){
      const gap=Math.hypot(y-roller.position.y,skin.getZ(i)-roller.position.z)-.158;
      minClearance=Math.min(gap,minClearance);
    }
  }
  if(y>=1.5)maxDrift=Math.max(maxDrift,Math.abs(len/(2*Math.PI*.82)-1));
  else assert(len>=previous);
  previous=len;
}
assert(maxDrift<.01&&minClearance>=-1e-6);
const band=node('tracer'),p=band.geometry.attributes.position;
for(let i=0;i<=800;i++){
  const v=scene.update(i/800);
  assert(Math.abs(front.rotation.x+rear.rotation.x)<1e-7);
  if(i/800>=.06&&i/800<=.98)assert(band.visible);
  if(!band.visible)continue;
  const y=p.getY(129);
  assert(y>=progress);
  if(y>progress)moving++;
  if(v.hold){
    const state=[y,front.rotation.x,...v.target,v.span];
    if(!hold)hold=state;
    state.forEach((a,j)=>assert(Math.abs(a-hold[j])<1e-6));holds++;
  }
  progress=y;
}
assert(holds===80&&moving>600&&progress>5);
assert.equal(scene.update(0).span,scene.update(1).span);
console.log({frames:801,maxDrift,minClearance,moving,holds,progress});
