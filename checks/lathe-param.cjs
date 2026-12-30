const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path')
global.window=global
global.THREE=require(path.resolve('./vendor/three/build/three.cjs'))
require(path.resolve('./base/src/core/cad3d.js'))
vm.runInThisContext(fs.readFileSync(0,'utf8'))
const box=m=>new THREE.Box3().setFromObject(m)
const gaps={},eps=1e-6
function gap(k,v){assert(v>eps,k+' '+v);gaps[k]=Math.min(gaps[k]??Infinity,v/.045)}
let frames=0,configs=0,maxPhaseError=0
for(let pitch=1.5;pitch<=4;pitch+=.5)for(let passes=1;passes<=4;passes++){
 const lab=atlasThread({params:{pitch,passes}}),find=n=>lab.root.getObjectByName(n)
 const spindle=find('spindle'),saddle=find('saddle'),slide=find('radial-slide'),insert=find('insert')
 const P=pitch*.045,R=.54+.32476*P,D=.6134*P
 configs++
 let prev=null
 for(let i=0;i<=passes*100;i++){
   const p=i/(passes*100)
   lab.update({p});lab.root.updateMatrixWorld(true)
   let g=box(find('chuck')),b=box(saddle),tip=box(insert),h=box(find('shank')),x=saddle.position.x,z=slide.position.z
   gap('chuckSaddle',b.min.x-g.max.x);gap('chuckTool',tip.min.x-g.max.x)
   gap('shoulderTool',tip.min.x+1.322);gap('holderStock',h.min.z-R)
   gap('pilotAndRelief',tip.min.z-.35)
   const err=Math.abs((1.60-x)/.045-spindle.rotation.x*pitch/(2*Math.PI))
   assert(err<eps);maxPhaseError=Math.max(maxPhaseError,err)
   if(prev&&x>prev.x+eps)gap('returnClear',Math.min(prev.z,z)-R)
   if(i%100===78){
     const pos=find('thread').geometry.getAttribute('position')
     let r=R,L=pos.count/73
     for(let j=0;j<pos.count;j++)if(j%L!==0&&j%L!==L-1)r=Math.min(r,Math.hypot(pos.getY(j),pos.getZ(j)))
     assert(Math.abs(R-r-D*(Math.floor(i/100)+1)/passes)<.00045,'penetration '+r)
   }
   prev={x,z};frames++
 }
}
console.log(JSON.stringify({configs,frames,minClearanceMM:gaps,maxPhaseErrorMM:maxPhaseError}))
