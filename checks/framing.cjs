// Test geometry at actual stop times. The old close-ups passed tests of camera timing.
const V=THREE.Vector3, margins=[];
for(const [k,j,part] of [['5',1,'cup'],['7',1,'backup'],['28',0,'force'],['28',1,'force']]){
 const spec=activeSpec=map.get(catalog[k].id),v=spec.variants[j];
 const params={...Object.fromEntries((spec.params||[]).map(q=>[q.key,q.default])),...v.presetParams};
 const s={variantIndex:j,variantId:v.id,params,cutaway:!!spec.defaultCutaway,p:0,t:0};
 s.p=shotAt(s)[1]; s.t=s.p*(spec.period||10);
 const shot=shotAt(s),model=spec.mount(s);
 model.update(s);model.root.updateMatrixWorld(true);
 const cam=spec.camera,dist=new V(...cam.pos).distanceTo(new V(...cam.target));
 const [,,,factor,yaw,pitch,x,y,z]=shot;
 const aim=new V(x,y,z);
 const eye=aim.clone().addScaledVector(new V(Math.cos(pitch)*Math.sin(yaw),Math.sin(pitch),Math.cos(pitch)*Math.cos(yaw)),1.06*dist*(cam.pad||1)/factor);
 const lens=new THREE.PerspectiveCamera(cam.fov||36,1.7,.1,120);
 lens.position.copy(eye);lens.lookAt(aim);lens.updateMatrixWorld(true);
 const point=new V();let min=Infinity,max=-Infinity,total=0;
 model.root.traverseVisible(o=>{
   if(!o.isMesh || (part!=='force' && o.userData.partId!==part))return;
   const pos=o.geometry.attributes.position;
   for(let i=0;i<pos.count;i++){
    point.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld);
    if(part==='force' && point.y<2.65)continue;
    point.project(lens);total++;min=Math.min(min,point.y);max=Math.max(max,point.y)
   }
 });
 margins.push([k,j+1,part,total,min,max]);
 model.dispose?.()
}
console.error('vertical projection, [-1,1]',JSON.stringify(margins));
for(const row of margins)assert(row[3]>0 && row[4]>-.973 && row[5]<.973,JSON.stringify(row));
