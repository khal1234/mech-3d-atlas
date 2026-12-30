counts.wear=counts.milling=counts.lash=counts.hob=counts.rows=0;
const xyz=(g,i)=>new THREE.Vector3().fromBufferAttribute(g.attributes.position,i);
for(let gamma=4;gamma<=12;gamma++)for(let vc=60;vc<=240;vc+=10){
 const a=state(20,0,{gamma,vc}),m=a.mount(),mesh=m.root.getObjectByName('Insert'),chip=m.root.getObjectByName('Chip');
 const end=m.root.getObjectByName('Workpiece');
 for(const p of [0,.09,.25,.44,.49,.62,.74,.87,1,.34]){
  a.s.p=p;m.update(a.s);m.root.updateMatrixWorld(true);
  const u=Math.min(1,Math.max(0,(p-.155)/.335)),w=u*u*(3-2*u)*vc/240;
  const h=.04*w,land=h/Math.tan(gamma*PI/180);
  const r=a.read();close(r[0],(320/vc)**4,.051);close(r[1],land,.000501);close(r[3],.08*w,.000501);close(r[4],h,.000501);
  const g=mesh.geometry,pt=g.attributes.position;
  let xmax=0,depth=0;
  for(let i=0;i<g.drawRange.count;i++){
    const x=pt.getX(i),y=pt.getY(i);
    assert(y>=h*2.35-.00001);
    if(y<h*2.35+.00001)xmax=Math.max(xmax,x);
    if(Math.abs(y-.79)<.00001&&x<.3)depth=Math.max(depth,x);
  }
  close(xmax,land*2.35);close(depth,.08*w*2.35);
  if(p>.08&&p<=.49){
   assert(chip.visible&&end.visible);
   const v=chip.localToWorld(xyz(chip.geometry,0));close(v.x,0);close(v.y,0);
   const corner=mesh.localToWorld(xyz(g,0));close(corner.x,0);close(corner.y,0);
  }
  if(p===.74||p===.87){
    const name=p===.74?'VB':'KT',mark=m.root.getObjectByName(name);
    assert(mark.visible&&!chip.visible&&!end.visible);
    const rod=mark.children.find(o=>o.geometry.type==='CylinderGeometry');
    close(rod.geometry.parameters.height,2.35*(p===.74?land:.08*w));
  }
  counts.wear++;
 }
}
for(let i=0;i<=1;i++)for(let L=0;L<=25;L++){
 const a=state(23,i,{ap:.55,lash:L*.01},.42),m=a.mount();
 const g=m.root.getObjectByName('flank'),nut=g.parent.children;
 const dist=n=>Math.abs(g.position.x-n.position.x)-(g.geometry.parameters.width+n.geometry.parameters.width)*.5;
 close(dist(nut[1+i]),0);close(dist(nut[2-i]),L*.0192);counts.lash++;
}
let under=0,underCase=null;
for(let i=0;i<=1;i++)for(let A=20;A<=80;A+=5){
 const ap=A/100,a=state(23,i,{ap,lash:.15}),m=a.mount();
 const rotor=m.root.getObjectByName('slab-mill'),bed=m.root.getObjectByName('feed-table'),slab=m.root.getObjectByName('slab');
 const teeth=rotor.children.filter(c=>c.userData.edge);
 assert.equal(teeth.length,6);
 const sample=m.paths[i].sample;
 let old=Infinity,prev=null,thick=0;
 for(let k=0;k<=100;k++){
   const p=k/100;a.s.p=p;m.update(a.s);m.root.updateMatrixWorld(true);
   const d=m.root.userData.cut,pos=slab.children[2].geometry.attributes.position;
   const angle=rotor.rotation.z;
   assert(bed.position.x<old);old=bed.position.x;
   close(bed.position.x,-(i?-1:1)*angle*.44*3/PI);
   close(rotor.position.y-1.72,-ap*.49);
   const center=teeth[(d.k+6)%6].localToWorld(new THREE.Vector3(0,-1.72,0));
   close(d.tip,center.x);close(d.level,center.y);
   if(k===55)assert(d.contact&&d.thickness>.0001,JSON.stringify([i,A,d]));
   if(d.contact){close(d.stockY,center.y,.00002);thick=Math.max(thick,d.thickness)}
   const surface=sample(d.U).height;
   const values=Array.from({length:121},(_,j)=>surface(-2.4+.04*j+old));
   if(prev)values.forEach((h,j)=>assert(h<=prev[j]+.0001,JSON.stringify([i,A,k,j,h,prev[j]])));
   prev=values;
   for(let j=0;j<pos.count;j+=2){
     const h=pos.getY(j);
     assert(h<=.00001&&h>=-ap*.49-.00004);
   }
   for(const tooth of teeth){
    const edge=tooth.userData.edge,geo=edge.geometry;
    for(let j=0;j<geo.attributes.position.count;j+=3){
     const v=edge.localToWorld(xyz(geo,j));
     if(v.y>=0)continue;
     const delta=surface(v.x)-v.y;
     if(delta>under){under=delta;underCase=[i,A,k,v.x,v.y]}
    }
   }
   counts.milling++;
 }
 assert(thick>ap*.03)
}
counts.maxCutOverlap=under;counts.worst=underCase;
counts.form=0;let maxInside=0,baseGap=Infinity,blockGap=Infinity;
for(let teeth=10;teeth<=18;teeth+=2){
 const a=state(24,1,{teeth},0),m=a.mount();
 let mesh;
 m.root.traverse(v=>{if(v.geometry?.attributes.position.count===49*(40*teeth+1))mesh=v});
 for(let k=0;k<=160;k++){
  a.s.p=k/160;m.update(a.s);
  const f=m.root.userData.form,v=mesh.geometry.attributes.position;
  const y=f.h+f.blankBotY,R=f.R;
  const zdist=f.C+f.retract;
  baseGap=Math.min(baseGap,y-R-(f.deck+.235));
  blockGap=Math.min(blockGap,zdist-R-.48);
  if(f.u>=.76){assert(y-R>f.blankBotY+f.fw)}
  close(mesh.rotation.y,f.angle);
  for(let i=0;i<v.count;i++){
    const x=v.getX(i)*cos(f.angle)+v.getZ(i)*sin(f.angle),z=v.getZ(i)*cos(f.angle)-v.getX(i)*sin(f.angle);
    if(x<zdist-R||Math.abs(z)>f.side)continue;
    const limit=R-Math.max(0,Math.abs(z)-f.tip)/Math.tan(20*PI/180);
    maxInside=Math.max(maxInside,limit-hypot(x-zdist,v.getY(i)-f.h));
  }
  counts.form++
 }
}
assert(baseGap>0&&blockGap>0&&maxInside<.00002,JSON.stringify({baseGap,blockGap,maxInside}));
Object.assign(counts,{baseGap,blockGap,maxInside});
let minGap=10,miss=0,skip=0;
for(let Z=10;Z<=18;Z+=2)for(const f of (Z===14?[5,6,7,8,9,10,11,12,13,14,15]:[5,10,15])){
 const a=state(24,0,{teeth:Z,feedRate:f/10},0),m=a.mount();
 const rotor=m.root.getObjectByName('Hob'),stock=m.root.getObjectByName('cut-blank'),table=stock.parent;
 const step=2*PI,turns=1.55+24.5/f,out=1.2+2.4/Z;
 let low=Infinity;
 const spindle=[];
 for(const c of table.children)if(c.geometry?.type==='CylinderGeometry'){
  const g=c.geometry.parameters;spindle.push(Math.max(g.radiusTop,g.radiusBottom))
 }
 let old=null,finished=null,seek=null;
 for(const p of [0,.07,.18,.35,.55,.71,.84,.91,.95,1,.55]){
  a.s.p=p;m.update(a.s);m.root.updateMatrixWorld(true);
  const d=m.root.userData.hob,pt=stock.geometry.attributes.position;
  close(rotor.rotation.z,Z*table.rotation.y);
  close(table.rotation.y/step,Math.min(1,p/.91)*turns,.000105);
  const n=table.rotation.y/step,axis=rotor.getWorldPosition(new THREE.Vector3());
  close(axis.y,n<.55?1.22-.82*n/.55:Math.max(-.4,.4-.8*(n-.55)*f/24.5));
  minGap=Math.min(minGap,axis.x-d.toolTip-Math.max(...spindle));
  if(p===1)assert(axis.x-d.toolTip>out);
  const cur=Array.from({length:d.N*(d.M+1)},(_,j)=>hypot(pt.getX(j),pt.getZ(j)));
  if(!p)cur.forEach(r=>close(r,out));
  if(old&&p!==.55)cur.forEach((r,j)=>assert(r<=old[j]+.000001));
  if(p===.55){if(!seek)seek=cur;else assert.deepEqual(cur,seek)}
  if(p===.91){
    finished=cur;
    for(let l=0;l<=d.M;l++){
      const row=cur.slice(l*d.N,(l+1)*d.N);
      const grooves=row.filter((r,j)=>r<1.2&&row[(j+d.N-1)%d.N]>=1.2).length;
      if(grooves!==Z){
        if(!miss)console.error({Z,f,l,grooves,min:Math.min(...row),max:Math.max(...row)});
        miss++
      }
      counts.rows++;
    }
  }
  if(p>.91)assert.deepEqual(cur,finished);
  old=cur;counts.hob++;
 }
}
counts.badRows=miss;counts.minimumSpindleGap=minGap;
assert(minGap>0&&under<.00001&&miss===0);
console.log(JSON.stringify(counts));
