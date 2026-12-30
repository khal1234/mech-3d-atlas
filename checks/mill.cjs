const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const src=path.resolve('src/mill.js');
global.window=global;global.THREE=require(path.resolve(path.dirname(src),'../vendor/three/build/three.cjs'));
vm.runInThisContext(fs.readFileSync(src,'utf8').replace('window.demos.mill=function(){','window.demos.mill=function(){').replace('    update(0);','    window.probe={paths,teeth,table,rotor,stock,chipHost};update(0);').replace('      const hold=u','      window.cur={U,p,k,phase,a,tip,level,shift,front,height};const hold=u'));
const {root,update}=window.demos.mill(),{paths,teeth,table,rotor,stock}=probe;
let worst=-Infinity,slot,worstReal=-Infinity,slotReal, last=null, conflicts=0;
for(let step=0;step<=1600;step++){
 const t=step/1600, info=update(t),{U,p,k,phase,a,tip,level,shift,front,height}=cur;
 root.updateMatrixWorld(true);
 const surface=stock.children[0].geometry.attributes.position;
 function real(x){
   const xx=x-table.position.x;let lo=0,hi=surface.count/2-1;
   while(hi>lo+1){const m=(hi+lo)>>1;if(surface.getX(2*m)<=xx)lo=m;else hi=m}
   const u=(xx-surface.getX(2*lo))/(surface.getX(2*hi)-surface.getX(2*lo)||1);
   return surface.getY(2*lo)*(1-u)+surface.getY(2*hi)*u;
 }
 const remaining=s=>height(s+table.position.x);
 let total=0;
 for(let i=0;i<361;i++){
    const x=-3.6+i*.02, y=remaining(x);total+=y*.02;
    if(last&&step!==800&&y>last[i]+1e-5)conflicts++;
    if(!last)last=[];
    last[i]=y;
 }
 if([0,.11,.18,.21,.27,.33,.35,.49,.5,.61,.67,.72,.75,.8,.85,1].includes(t))console.log(t,info.title,'k',k,'tip',tip.toFixed(3),level.toFixed(3),'h',Math.max(0,p.before(front)-level).toFixed(3),'total',total.toFixed(5));
 const v=new THREE.Vector3();
 teeth.forEach((tooth,i)=>tooth.children.slice(0,2).forEach(obj=>{
   const pos=obj.geometry.attributes.position;
   for(let j=0;j<pos.count;j++){
     const e0=new THREE.Vector3().fromBufferAttribute(pos,j).applyMatrix4(obj.matrixWorld);
     const e1=new THREE.Vector3().fromBufferAttribute(pos,3*Math.floor(j/3)+(j+1)%3).applyMatrix4(obj.matrixWorld);
     if(Math.min(e0.y,e1.y)>.001)continue;
     for(let z=0;z<9;z++){
     v.lerpVectors(e0,e1,z/9);
     const d=height(v.x)-v.y;
     if(d>worst){worst=d;slot=[t,i,j,v.x,v.y]}
     const a=real(v.x)-v.y;
     if(a>worstReal){worstReal=a;slotReal=[t,i,j,v.x,v.y]}
     }
   }
 }));
}
console.log({worst,slot,worstReal,slotReal,conflicts});
assert(worst<.0001&&worstReal<.0001&&conflicts===0);
