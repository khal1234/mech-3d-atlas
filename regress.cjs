const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict')
const vm=require('node:vm')
const html=fs.readFileSync('기계공학-3D-도감-통합판.html','utf8')
global.window=global
global.THREE=require('./vendor/three/build/three.cjs')
const scenes=new Map();global.registerScene=s=>scenes.set(s.id,s)
for(const moduleSource of JSON.parse(fs.readFileSync(0,'utf8')).modules){
 assert(html.includes(moduleSource));vm.runInThisContext(moduleSource)
}
function state(id,i,params,p){
 const spec=scenes.get(id),v=spec.variants[i],s={variantIndex:i,variantId:v.id,cutaway:false,p,t:spec.period*p,params:{...Object.fromEntries((spec.params||[]).map(q=>[q.key,q.default])),...v.presetParams,...params}}
 return {spec,s}
}
const out={bolt:[],shaft:[],ring:[]}
for(let i=0;i<2;i++)for(const fi of [14,16,32])for(const pLoad of [18,19,20,21,32])for(const p of [.70,1]){
 const {spec,s}=state('bolt-preload-stiffness',i,{fi,pLoad,kmkb:4},p)
 const load=p===1?0:pLoad,force=Math.max(fi+.2*load,load)
 const diagram=spec.render2D(s)
 const data=spec.readout(s).map(r=>parseFloat(r[1]))
 const expected='ΔFb = '+(load>=fi/.8?'P−Fi':'C·P')+' = '+(force-fi).toFixed(1)
 assert(diagram.includes(expected),expected)
 assert(Math.abs(force-data[2])<1e-6&&Math.abs(force-load-data[3])<1e-6)
 out.bolt.push({i,fi,load,force,expected})
}
for(let i=0;i<2;i++){
 const {spec,s}=state('shaft-fatigue-keyway',i,{},0),view=spec.mount(s)
 for(let k=0;k<=24;k++){
  s.p=k/24;s.t=s.p*spec.period;view.update(s);view.root.updateMatrixWorld(true)
  const a=view.anchors(s).ptA
  const pts=[];view.root.traverseVisible(m=>{if(m.isMesh&&m.userData.partId==='ptA')pts.push(m.getWorldPosition(new THREE.Vector3()))})
  const actual=pts.find(v=>v.distanceTo(new THREE.Vector3(...a))<1e-5)
  assert(actual,'3D point different from label '+a+' '+JSON.stringify(pts))
  const rot=2*Math.PI*s.p
  assert(Math.abs(actual.y+.41*Math.cos(rot))<1e-5&&Math.abs(actual.z+.41*Math.sin(rot))<1e-5)
  out.shaft.push({i,k,y:actual.y,z:actual.z})
 }
}
for(const dr of [.15,.20,.25,.30,.35,.40,.45])for(const cut of [false,true]){
 const {spec,s}=state('seamless-ring-rolling',1,{dr},0)
 s.cutaway=cut
 const model=spec.mount(s)
 let base,previous
 for(let k=0;k<=32;k++){
  s.p=k/32;s.t=s.p*spec.period;model.update(s);model.root.updateMatrixWorld(true)
  let body;model.root.traverseVisible(m=>{if(m.isMesh&&m.userData.partId==='workpiece'&&!body)body=m})
  const c=body.getWorldPosition(new THREE.Vector3()),attr=body.geometry.attributes.position
  let max=0,min=Infinity
  for(let j=0;j<attr.count;j++){
    const point=new THREE.Vector3().fromBufferAttribute(attr,j).applyMatrix4(body.matrixWorld).sub(c),r=Math.hypot(point.x,point.z)
    max=Math.max(max,r);min=Math.min(min,r)
  }
  const t=max-min,D=max+min
  if(!k)base={t,D}
  assert(!k||t<=previous+.00001)
  assert(Math.abs(t*D/(base.t*base.D)-1)<.00001)
  if(k===32)assert(Math.abs(t/base.t-(1-dr))<.00001)
  const get=name=>model.root.getObjectByName(name)
  const [outer,inner,bot,top,post,bed]=['drive','mandrel','lower-idler','upper-idler','roller-post','ring-bed'].map(get);
  const [a,b,g]=model.root.userData.rolling, eps=1e-5
  const x=c.x,mean=D/2;
  assert(Math.abs(outer.position.x+.75-(x-max))<eps)
  assert(Math.abs(inner.position.x-.28-(x-min))<eps)
  const free=post.position.x-.10-(x+max),gap=bot.position.y-.17-(bed.position.y+.07)
  assert(free>.15&&gap>.05,JSON.stringify({free,gap,dr,k,x,max,post:post.position.x}))
  assert(Math.abs(top.position.x-x-mean)<eps&&Math.abs(bot.position.x-x-mean)<eps)
  assert(Math.abs(top.position.y-bot.position.y-2*.17-.82)<eps)
  const before=model.root.userData.rolling;
  const phase=s.p;
  const h=1/3840;
  const rot=p=>{model.update({...s,p,t:p*spec.period});return [outer.rotation.y,model.root.userData.rolling[0],inner.rotation.y,bot.rotation.x,top.rotation.x]};
  const lo=Math.max(0,phase-h),hi=Math.min(1,phase+h),left=rot(lo),right=rot(hi);
  const [om,ring,pin,lower,upper]=right.map((z,i)=>(z-left[i])/(hi-lo));rot(phase);
  const errs=[om*.75+ring*max,ring*min-pin*.28,ring*mean+lower*.17,lower+upper].map(Math.abs)
  assert(Math.max(...errs)<.045,JSON.stringify({phase,dr,errs}))
  previous=t;out.ring.push({dr,cut,k,thickness:t/base.t,diameter:D/base.D,free,gap,errs})
 }
}
fs.writeFileSync('atlas-proof/regression.json',JSON.stringify(out))
for(const [key,v] of Object.entries(out))console.log(key,v.length)
