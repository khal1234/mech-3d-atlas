const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path')
global.window=global
global.THREE=require(path.resolve('./vendor/three/build/three.cjs'))
require(path.resolve('./base/src/core/cad3d.js'))
vm.runInThisContext(fs.readFileSync(0,'utf8'))
let maxPerimeterError=0,minNipClearance=Infinity,maxDrawError=0,minRollMargin=Infinity,minRise=Infinity
let configs=0, frames=0
for(let b=15;b<=35;b++)for(let a=6;a<=20;a++){
 const line=filmLine({params:{bur:b/10,air:a/20}})
 const skin=line.root.getObjectByName('film').geometry.attributes.position
 const mark=line.root.getObjectByName('tracer')
 const rollers=['front roll','rear roll'].map(n=>line.root.getObjectByName(n))
 assert(Math.abs(line.R/.29-b/10)<1e-8)
 const start=line.rise(.000001)/.000001
 maxDrawError=Math.max(maxDrawError,Math.abs(line.V/start-6))
 for(let j=0;j<=128;j++){
  const y=skin.getY(j*129)
  if(y<line.frostY)continue
  let len=0
  for(let i=j*129;i<j*129+128;i++){
   const x=skin.getX(i),z=skin.getZ(i)
   len+=Math.hypot(x-skin.getX(i+1),z-skin.getZ(i+1))
   minRollMargin=Math.min(minRollMargin,1.65-Math.abs(x))
   for(const r of rollers)minNipClearance=Math.min(minNipClearance,Math.hypot(y-r.position.y,z-r.position.z)-.158)
  }
  maxPerimeterError=Math.max(maxPerimeterError,Math.abs(len/(2*Math.PI*line.R)-1))
 }
 let prev=-1
 for(let i=0;i<=40;i++){
  const p=.03+.94*i/40
  line.update(p)
  assert(mark.visible)
  const Y=mark.geometry.attributes.position.getY(129)
  minRise=Math.min(minRise,Y-prev)
  assert(Y>prev&&Math.abs(Y-line.rise(p-.03))<1e-5)
  prev=Y; frames++
 }
 assert(prev>line.nip)
 configs++
}
console.log(JSON.stringify({configs,frames,minRise,maxPerimeterError,minNipClearance,minRollMargin,maxDrawError}))
assert(minNipClearance>=-1e-6&&minRollMargin>0&&maxPerimeterError<.007&&maxDrawError<.001)
