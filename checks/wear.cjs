const {resolve}=require('path');
global.window={THREE:require(resolve('./vendor/three/build/three.cjs'))};
const T=window.THREE;require(resolve('src/wear.js'));
const {root,update}=window.demos.wear(), item=n=>root.getObjectByName(n);
const solid=item('Insert'), work=item('Workpiece'), chip=item('Chip'),guide=item('Original profile');
const positions=m=>m.geometry.attributes.position;
let previous=Infinity,growth=0,contact=0,section=[],calc=0,chipBad=0,maxGap=0;
const z=0;
for(let i=0;i<=400;i++){
 let t=i/400,v=update(t);root.updateMatrixWorld(true);
 if(t>=.65&&(!guide.visible||item('KT').visible===item('VB').visible))throw Error('guides');
 let volume=0;const P=positions(solid),A=new T.Vector3(),B=A.clone(),C=B.clone();
 for(let j=0;j<solid.geometry.drawRange.count;j+=3){
  A.fromBufferAttribute(P,j);B.fromBufferAttribute(P,j+1);C.fromBufferAttribute(P,j+2);
  volume+=A.dot(B.cross(C))/6;
 }
 if(!isFinite(volume))throw Error('nonfinite');
 if(volume>previous+1e-6)growth++;
 previous=volume;
 if(t>=.10&&t<=.50&&!chip.visible)throw Error('chip missing');
 if(chip.visible){
 if(chip.geometry.drawRange.count<12||!chip.geometry.groups.length)throw Error('empty chip draw range');
  const arr=positions(chip);let x=arr.getX(0),y=arr.getY(0);
  if(t<.503){contact++;if(Math.hypot(x,y)>.000001)chipBad++;}
 }
 if(t===.70||t===.90){
 const V=new T.Vector3(),points=[];
 for(let j=0;j<solid.geometry.drawRange.count;j++){
 V.fromBufferAttribute(P,j);
 if(Math.abs(V.z)<.00001)points.push(V.clone());
 }
 const angle=.235,s=Math.sin(angle),c=Math.cos(angle);
 const h=Math.min(...points.map(v=>v.y)), flat=points.filter(v=>Math.abs(v.y-h)<.00001).map(v=>v.x);
 const VB=Math.max(...flat)-Math.min(...flat);
 const KT=Math.max(...points.filter(v=>Math.abs(v.x*s+v.y*c-.79)<1e-5).map(v=>v.x*c-v.y*s));
 console.log('section',t,VB,KT);
 const witness=item(t===.70?'VB':'KT').children.find(o=>o.geometry.type==='CylinderGeometry');
 const len=witness.geometry.parameters.height;
 if(Math.abs((t===.70?VB:KT)-len)>1e-5)throw Error('dimension');
 if(t===.90&&Math.abs(new T.Vector3(0,1,0).applyQuaternion(witness.quaternion).dot(new T.Vector3(s,c,0)))>1e-6)throw Error('KT normal');
 }
 if(i%40===0)console.log(t,v.tag,volume,chip.visible,work.visible,v.anchor);
}
console.log({growth,contact,chipBad});if(chipBad||growth)throw Error('wear');

