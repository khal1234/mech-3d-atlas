const o={neck:[],coupon:[],fem:[],tabs:[],tap:[],form:[],disc:[],yield:[],single:[],double:[],whirl:[]}
function load(k,i=0,params={}){
 const spec=map.get(catalog[k].id),v=spec.variants[i]
 const s={p:0,t:0,variantIndex:i,variantId:v.id,cutaway:!!spec.defaultCutaway,params:{...Object.fromEntries(spec.params.map(q=>[q.key,q.default])),...v.presetParams,...params}}
 const model=spec.mount(s)
 function view(p){
  s.p=p;s.t=p*(spec.period||10);model.update(s);model.root.updateMatrixWorld(true)
  return model.anchors(s)
 }
 const meshes=id=>{const a=[];model.root.traverseVisible(m=>{if(m.isMesh&&m.userData.partId===id)a.push(m)});return a}
 return {s,spec,v,view,model,meshes,values:()=>spec.readout(s)}
}
for(const [k,i,match,exclude,hidden] of [[16,1,/연신봉/,/BUR|DDR|닙 롤/,['bur','air']],[21,1,/보링바/,/리드각|피치|패스당/,['pitch','passes']],[22,1,/리머|한 줄 탭/,/치즐/,['pointDeg','f']],[25,0,/매거진/,/채터|안정 한계/,['rpm','ap']],[25,1,/한계 깊이/,/매거진|암 교환각/,[]]]){
 const z=load(k,i)
 for(const key of hidden)assert(z.v.hiddenParams.includes(key))
 for(const t of [0,.23,.379,.38,.54,.679,.68,.689,.69,.8,1]){
  z.view(t);const rows=z.values(),txt=JSON.stringify(rows)+z.spec.render2D(z.s)
  assert(match.test(txt)&&!exclude.test(txt),k+' '+txt.slice(0,100))
  o.tabs.push({k,i,t,rows})
 }
}
{
 const z=load(22,1)
 for(const t of [.379,.38,.381,.535,.689,.69,.691,.845,1]){
  const y=z.view(t).tool[1],label=z.values()[1][1]
  let spin=[];z.model.root.traverseVisible(m=>{if(Math.abs(m.rotation.y)>25)spin.push(m.rotation.y)})
  const theta=Math.min(...spin);assert(Number.isFinite(theta))
  if(t>=.38){
   assert.equal(label,t<.69?'정회전 · 하강':'역회전 · 상승')
   const n=6*(1-Math.abs(.69-t)/.31)
   assert(Math.abs(theta/(2*Math.PI)+4.5+n)<1e-6)
   assert(Math.abs(y-(2.68-1.2-.05-1.33*n/6))<1e-6)
  }
  o.tap.push({t,y,theta,label})
 }
}
for(let teeth=10;teeth<=18;teeth++){
 const z=load(24,1,{teeth})
 let last,prev=0
 for(let n=0;n<=100;n++){
  const t=n/100;z.view(t)
  const a=z.meshes('blank').find(m=>m.geometry.attributes.position.count===49*(40*teeth+1)).geometry.attributes.position
  const radii=Array.from({length:a.count},(_,j)=>Math.hypot(a.getX(j),a.getZ(j)))
  if(last)assert(radii.every((r,j)=>r<last[j]+1e-6),'Removed material grew back')
  const hi=Math.max(...radii),slots=new Set()
  radii.forEach((r,j)=>{if(r<hi-.0001)slots.add(Math.floor(j%(40*teeth+1)/40)%teeth)})
  const shown=parseInt(z.values()[1][1]);assert(shown>=prev && shown<=slots.size)
  if(n===100)assert(shown===6&&slots.size===6)
  o.form.push({teeth,t,slots:slots.size,shown})
  last=radii;prev=shown
 }
}
for(let j=40;j<=85;j++){
 const arm=j/100,z=load(37,2,{arm});z.view(.68)
 const ratios=z.meshes('shoe').map(m=>{
   const a=m.geometry.attributes.position,r=[]
   for(let n=0;n<a.count;n++){
    const v=new THREE.Vector3().fromBufferAttribute(a,n).applyMatrix4(m.matrixWorld)
    r.push(Math.hypot(v.y,v.z))
   }
   return Math.min(...r)/Math.max(...r)
 })
 assert(ratios.some(r=>Math.abs(r-arm)<1e-5),JSON.stringify(ratios))
 assert.equal(parseFloat(z.values()[0][1]),arm)
 o.disc.push({arm,ratios})
}
for(const i of [0,1]){
 const z=load(43,i)
 assert.equal(z.s.cutaway,false)
 for(const t of [0,.5,1]){
  z.view(t)
  const parts=['vmSurf','trSurf','slicePlane'].map(id=>z.meshes(id).length)
  assert(parts[2]>0 && parts.slice(0,2).every(n=>i===0?n>0:n===0),JSON.stringify(parts))
  o.yield.push({i,t,parts})
 }
}
for(const i of [0,1])for(const [s1,s2] of [[0,0],[1.2,1.2],[-1.2,1.2],[.52,-.52],[1,0],[.8,.2]]){
 const z=load(43,i,{s1,s2});
 for(const t of [0,.1,.27,.44,.69,.78,1]){
  const f=Math.min(1,Math.max(0,(t-.10)/.68)),a=f*s1,b=f*s2;
  const pt=z.view(t).stateDot,vm=Math.hypot(a-b,b,a)/Math.sqrt(2),tr=Math.max(a,b,0)-Math.min(a,b,0);
  assert(Math.hypot(pt[0]-1.45*a,pt[2]+1.45*b)<1e-7);
  const point=z.meshes('stateDot')[0].matrixWorld.elements;
  assert(Math.hypot(pt[0]-point[12],pt[2]-point[14])<1e-6);
  const rows=z.values(),v=rows[2][1],w=rows[3][1];
  for(const [row,num] of [[v,vm],[w,tr]]){
   assert(Math.abs(parseFloat(row)-num)<.00051);
   const n=row.split('/')[1].trim();
   if(num===0)assert.equal(n,'∞');else assert(Math.abs(parseFloat(n)-1/num)<.0051);
  }
  assert.equal(rows.at(-1)[1],vm>=1-1e-9?'두 항복 기준에 도달':tr>=1-1e-9?'Tresca만 도달':'두 기준 이내');
  o.yield.push({i,s1,s2,t,vm,tr})
 }
}
{
 const z=load(48,0);
 for(let j=0;j<=100;j++){
   const p=j/100,pts=z.view(p),meshes=z.meshes('specimen');
   assert.equal(meshes.length,p>.88?2:1);
   const e=.28*Math.min(1,p/.88);
   let volume=0,h=0,neck=1;
   for(const mesh of meshes){
      const line=mesh.geometry.parameters.points,side=line.filter(pt=>pt.x>.10);
      const wall=meshes.length===1?side:mesh.position.y>pts.specimen[1]?side.slice(-37):side.slice(0,37);
      assert.equal(wall.length,meshes.length===1?73:37);
      for(let k=1;k<wall.length;k++){
        const {x:r,y:a}=wall[k-1],{x:R,y:b}=wall[k];
        assert(b>a);
        h+=b-a;volume+=(b-a)*(r*r+R*R+r*R)/3;
        neck=Math.min(neck,r,R)
      }
   }
   assert(Math.abs(volume-.38**2*2.4)<1e-6);
   assert(Math.abs(h-2.4*(1+e))<1e-6,JSON.stringify({p,h,e}));
   if(e<=.14)assert(Math.abs(neck**2*(1+e)-.38**2)<1e-7)
   if(j>0&&p<=.88)assert(neck<o.neck.at(-1).neck)
   if(p>.88)assert(!pts.force);
   o.neck.push({p,h,volume,neck})
 }
 CAD.dispose(z.model.root)
}
for(let theta=0;theta<=90;theta+=5){
  const z=load(48,1,{theta}),a=theta*Math.PI/180;
  const c=Math.cos(a),s=Math.sin(a),X=c*c,Y=s*s,T=s*c;
  const E=1/(X*(X-.3*Y)/140+Y*(Y/10-.3*X/140)+T*T/5.5);
  const limit=1/Math.hypot((X-.5*Y)/1500,Math.sqrt(1/50**2-.25/1500**2)*Y,T/70);
  for(const p of [0,.25,.5,.75,1]){
    const v=z.view(p),r=z.values(),eps=40*p/(1000*E);
    const body=z.meshes('specimen')[0];
    assert(Math.abs(body.parent.scale.y-(1+26*eps))<1e-6);
    assert.equal(parseFloat(r[0][1]),40*p);
    assert(Math.abs(parseFloat(r[1][1])-100*eps)<.00051);
    assert(Math.abs(parseFloat(r[2][1])-E)<.051);
    assert(Math.abs(parseFloat(r[3][1])-limit)<.501);
    assert(limit>40);
    o.coupon.push({theta,p,E,limit,eps})
  }
  CAD.dispose(z.model.root)
}
for(const i of [0,1])for(let nx=2;nx<=10;nx++)for(const nu of [.10,.30,.45]){
  const z=load(45,i,{nx,nu});
  for(const p of [0,.4,.72,1]){
    const pts=z.view(p),r=z.values(),ref=[];
    z.model.root.traverse(o=>{
       if(o.isLine&&o.userData.partId==='ghostRef'){
         const a=o.geometry.attributes.position;
         ref.push(a.getY(a.count-1));
       }
    });
    const f=parseFloat(r[0][1])/100;
    assert.equal(ref.length,2);
    assert(Math.abs((ref[0]+ref[1])/2+.3+.92*f)<1e-6);
    const [P,delta,exact,ratio,vm]=[r[0],...r.slice(2)].map(v=>parseFloat(v[1]));
    o.fem.push({i,nx,nu,p,P,delta,exact,ratio,vm,arrow:pts.tipLoad})
  }
  CAD.dispose(z.model.root)
}
for(const base of [false,true])for(const r of [.2,.7,1,1.4,1.45,1.8,2,3])for(const zeta of [.05,.15,.35,.65]){
 const z=load(52,+base,{r,zeta}),ys=[],floor=[]
 for(let n=0;n<16;n++){
  ys.push(z.view(n/32).mass[1])
  const bases=z.meshes('frame').filter(m=>{m.geometry.computeBoundingBox()
    const size=m.geometry.boundingBox.getSize(new THREE.Vector3())
    return Math.abs(size.x-3.2)<.005 && Math.abs(size.y-.24)<.005})
  assert.equal(bases.length,1)
  floor.push(bases[0].position.y)
 }
 const [amplitude,degrees]=z.values().map(x=>parseFloat(x[1]))
 o.single.push({base,r,zeta,ys,floor,amplitude,degrees})
}
for(const r of [.5,.82,.94,1,1.04,1.18,1.3,1.42,1.5]){
 const w=load(53,1,{rr:r});w.view(.1);assert(w.v.hiddenParams.includes('mu'))
 o.whirl.push({r,readout:w.values()})
 for(const mu of [.05,.15,.30]){
  const z=load(53,0,{rr:r,mu}),main=[],abs=[]
  for(let n=0;n<16;n++){
   const a=z.view(n/32);main.push(a.main[1]);abs.push(a.absorber[1])
  }
  const [A,B]=z.values().map(x=>parseFloat(x[1]))
  o.double.push({r,mu,main,abs,A,B})
 }
}
o.draft=[];
for(const d of [0,.5,2,4,6,-1]){
 const z=load(6,+(d<0),{draft:Math.max(d,0)});
 for(let j=0;j<=100;j++){
   const p=j/100,a=z.view(p);
   const bounds=id=>new THREE.Box3().setFromObject(z.meshes(id)[0],true);
   assert(!(a.core&&a.pattern));
   if(a.pattern){
     const b=bounds('pattern'),drag=bounds('drag');
     const lift=b.max.y-drag.max.y;
     const expected=Math.min(80,Math.max(0,80*lift/1.15))*Math.tan(Math.PI*Math.max(0,d)/180);
     assert(Math.abs(parseFloat(z.values()[2][1])-expected)<.0051);
   }
   if(a.core){
     const b=bounds('core'),drag=bounds('drag');
     if(d>=0){
       assert(b.min.y>=drag.max.y-.160001 && b.max.x>1.22 && b.max.x<1.97)
       if(p>=.71)assert(Math.abs(b.min.y-drag.max.y+.16)<1e-5)
     }else{
       assert(b.min.y>=drag.max.y-1.310001 && b.max.x<1.22&&!a.cope);
       if(p>=.8)assert(Math.abs(b.min.y-drag.max.y+1.31)<1e-5)
     }
     if(a.cope)assert(p>=.8 && bounds('cope').min.y>=drag.max.y-1e-5)
   }
   assert(!/NaN|undefined/.test(z.spec.render2D(z.s)));
   o.draft.push([d,p,Object.keys(a)])
 }
 CAD.dispose(z.model.root)
}
o.kern=[];o.miller=[];o.sections=[];
for(const cut of [false,true])for(const level of [.1,.6,1]){
 const z=load(41,0,{level});z.s.cutaway=cut
 for(let j=0;j<=40;j++){
  const p=j/40; z.view(p);
  const [lo,hi]=['mainBody','cutPart'].map(tag=>z.meshes(tag).find(x=>x.geometry.type==='LatheGeometry'));
  const bound=g=>new THREE.Box3().setFromObject(g,true);
  const a=bound(lo),b=bound(hi);
  const cap=z.meshes('cutPart').find(x=>x.geometry.type==='SphereGeometry');
  const gapX=bound(cap).min.x-a.max.x,gapY=b.min.y-a.max.y;
  assert(Math.abs(a.min.y+1.4)<1e-6&&Math.abs(a.max.y+.35)<1e-6);
  assert(gapY>=-1e-6&&gapX>=-1e-6&&Math.min(gapX,gapY)<1e-6);
  const arrows=[];z.model.root.traverseVisible(m=>{if(m.name==='head')arrows.push(m)});
  assert.equal(arrows.length,gapY>1.1*level+.05?2:gapX>.55*level+.06?1:0)
  if(p===.35)assert(gapY>1.1*level)
  if(p===.8)assert(gapX>.55*level)
  o.sections.push([p,cut,level,gapX,gapY]);
 }
 CAD.dispose(z.model.root)
}
for(const level of [.1,.35,5/9,.72,1]){
 const z=load(41,1,{level})
 for(let j=0;j<=40;j++){
   const p=j/40,a=z.view(p),e=a.cutPart[0]*100,txt=z.values();
   // Integrate sigma over the rectangular section to recover the axial force and moment.
   const r=txt.map(x=>parseFloat(x[1]));
   assert(Math.abs(r[0]-e)<.051);
   const N=180*120*(r[1]+r[2])/2;
   const M=120*(180**2)/12*(r[1]-r[2]);
   assert(Math.abs(N+100000)<109 && Math.abs(M+100000*e)<3250);
   assert.equal(txt[3][1].includes('인장')||txt[3][1].includes('진입'),e>30+1e-7);
   assert(z.spec.render2D(z.s).includes('압축 (−) ↓'));
   o.kern.push({p,level,e,N,M})
 }
 CAD.dispose(z.model.root)
}
for(const plane of [1,2,3])for(const rScale of [.45,.56,1]){
 const z=load(46,1,{plane,rScale});
 for(const p of [0,.24,.41,.68,.93,1]){
  z.view(p)
  const all=z.meshes('fcc').filter(u=>u.userData.baseTint),seen=all.filter(a=>a.material.opacity>.99);
  assert.equal(all.length,14)
  if(p>.63){
   assert.equal(seen.length,[0,5,6,6][plane]);
   for(const atom of seen)assert(Math.abs(atom.position.toArray().slice(0,plane).reduce((s,v)=>s+v/2.65+.5,0)-1)<1e-5)
  }
  const surface=z.meshes('plane').find(g=>g.geometry.type==='BufferGeometry');
  if(p>.21){
   const verts=surface.geometry.attributes.position;
   for(let j=0;j<verts.count;j++){
     const q=new THREE.Vector3().fromBufferAttribute(verts,j).applyMatrix4(surface.matrix).toArray();
     assert(Math.abs(q.slice(0,plane).reduce((s,v)=>s+v/2.65+.5,0)-1)<1e-5)
   }
  }
  o.miller.push({plane,rScale,p,visible:seen.length})
 }
 CAD.dispose(z.model.root)
}
console.log(JSON.stringify(o))
