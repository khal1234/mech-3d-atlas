const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
global.window=global;global.THREE=require('./vendor/three/build/three.cjs')
require('./base/src/core/cad3d.js')
require('./base/src/core/diagram2d.js')
let spec;global.registerScene=s=>{if(s.id==='fin-conduction-viewfactor')spec=s}
vm.runInThisContext(fs.readFileSync(0,'utf8'))
let before=1,errors=0,frames=0,shift=0
const state={variantId:'rad',variantIndex:1,params:{lw:1,hVal:55},p:0}
const lab=spec.mount(state),find=n=>lab.root.getObjectByName(n)
const rays=lab.root.children.filter(t=>t.name==='ray path')
assert.equal(rays.length,12)
const data=[]
for(let i=8;i<=50;i++){
 const w=state.params.lw=i/20,H=2*w
 let n=[]
 for(let j=0;j<=48;j++){
  state.p=j/48
  lab.update(state)
  frames++
  const x1=find('emitter').position.x+.07,x2=find('receiver').position.x-.07
  assert(Math.abs(x2-x1-H)<1e-6)
  let hits=0
  for(const ray of rays){
    const [a,b,c,x,y,z]=ray.geometry.attributes.position.array
    assert(Math.abs(a-x1)<1e-6)
    assert(Math.abs(b-(state.p<.5?.05:.85))<1e-6)
    if(x<=a+1e-6)continue
    const t=(x2-a)/(x-a)
    const hit=Math.abs(b+(y-b)*t-.05)<=1+1e-6&&Math.abs(z*t)<=1+1e-6
    if(hit)assert(x<x2+1e-6)
    if(j===23||j===48){
     assert(x>=x2-1e-6)
     assert.equal(hit,ray.userData.arrived)
     if(hit)hits++
    }
  }
  if(j===23||j===48)n.push(hits)
 }
 if(w===.9){assert(n[0]>n[1]);shift=n[0]-n[1]}
 // Independent diffuse exchange integral over pairs of unit squares (midpoint quadrature).
 let f=0,N=320
 for(let k=0;k<N;k++)for(let j=0;j<N;j++){
  const dy=(k+.5)/N,dz=(j+.5)/N
  f+=4*(1-dy)*(1-dz)*w*w/(Math.PI*(w*w+dy*dy+dz*dz)**2*N*N)
 }
 const val=Number(spec.readout(state)[1][1])
 assert(val<before&&Math.abs(val-f)<.00051)
 before=val;errors=Math.max(errors,Math.abs(val-f))
 data.push({w,n,val,integral:f})
}
console.log(JSON.stringify({frames,errors,shift,data}))
