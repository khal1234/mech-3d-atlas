const {resolve}=require('path');
global.window={THREE:require(resolve('./vendor/three/build/three.cjs'))};
const T=window.THREE;require(resolve('src/hob.js'));
console.time("make")
const demo=window.demos.hob(),root=demo.root,stock=root.getObjectByName('Solid blank'),rotor=root.getObjectByName('Hob'),table=stock.parent;
console.timeEnd("make");
const p=stock.geometry.attributes.position;
const N=640,M=40,rs=()=>Array.from({length:N*(M+1)},(_,i)=>Math.hypot(p.getX(i),p.getZ(i)));
let radii=rs(), prev=null, max=0, nc=0, mm=-1e3, penetration=0,intersections=0,fast=0;
const clipped=[];
console.time("test")
for(let q=0;q<=200;q++) {
 const t=q/200,view=demo.update(t);root.updateMatrixWorld(true);radii=rs();
 const maxinc=prev?Math.max(...radii.map((r,i)=>r-prev[i])):0;
 if(maxinc>1e-5)throw Error('material grows');
 if(Math.abs(rotor.rotation.z-16*table.rotation.y)>1e-6)throw Error('sync');
 if(q===86)fast=JSON.stringify(view);
 if(q>=86&&q<=106&&JSON.stringify(view)!==fast)throw Error('hold');
 const depths=[];
 for(const y of [0,.25,.5,.75,1]){
  const row = radii.slice(y*M*N,y*M*N+N);
  let centres=0;row.forEach((r,i)=>{if(r<1.22&&row[(i+1)%N]>=1.22)centres++})
  depths.push([centres,+Math.min(...row).toFixed(3),+Math.max(...row).toFixed(3)])
 }
 if(q===200&&depths.some(row=>row[0]!==16))throw Error('unfinished tooth');
 if(q%20===0||q===86)console.log(t,view.anchor,depths);
 prev=radii;
 const v=new T.Vector3(),inv=stock.matrixWorld.clone().invert();
 root.getObjectByName('Carriage').traverse(m=>{
 if(!m.isMesh)return;
 const pp=m.geometry.attributes.position; const mmatrix=inv.clone().multiply(m.matrixWorld);
 for(let j=0;j<pp.count;j++){
 v.fromBufferAttribute(pp,j).applyMatrix4(mmatrix);
 const r=Math.hypot(v.x,v.z);
 if(v.y<-.74)mm=Math.max(mm,1.03-r);if(v.y<-.96)mm=Math.max(mm,1.08-r);
 if(v.y<-.4)mm=Math.max(mm,.92-r);
 if(Math.abs(v.y)>.4) continue;
 if(m.name!=='Cutting tooth'){nc=Math.max(nc,1.35-r);continue;}
 const i=Math.round((Math.atan2(v.z,v.x)/Math.PI/2+1)*N)%N;
 const k=Math.round((v.y+.4)*M/.8);
 const delta=radii[k*N+i]-r;
 if(delta>.01)intersections++;
 if(delta>penetration){penetration=delta;max={t,i,k,r,v:v.clone(),edge:j}}
 }
 })
}
const end=radii;
demo.update(.57);demo.update(1);
console.log('deterministic',rs().every((r,i)=>r===end[i]),'noncutting',nc,'deck',mm,'edgePen',penetration,'bad',intersections,max);
console.timeEnd("test")
if(!rs().every((r,i)=>r===end[i])||nc>0||mm>0||penetration>.001) throw new Error('geometry');
