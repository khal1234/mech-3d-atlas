const T=window.THREE,{PI,cos,sin,tan,sqrt,hypot,atan2,abs,max,min,exp}=Math,tau=2*PI;
const blue=0x17334e,ink=0x101e32,steel=0x73889d,silver=0xb8c9d4,gold=0xf6ac30,teal=0x10b3a6,hot=0xd54829,cold=0x1979b6;
const sat=u=>min(1,max(0,u)),ease=(p,a,b)=>CAD.smooth(p,a,b),lerp=(a,b,p)=>a+(b-a)*p;
const times=(n,fn)=>Array.from({length:n},(_,j)=>fn(j));
function lesson(n,def){
  const entry=directory[n];
  const stages=def.events.map(([at,title,desc,target])=>({at,title,desc,target}));
  const params=def.controls.map(([key,label,min,max,step,d,unit=''])=>({key,label,min,max,step,default:d,unit}));
  const variants=def.views.map(([id,label,presetParams={},hiddenParams=[]])=>({id,label,presetParams,hiddenParams}));
  const parts=Object.entries(def.parts).map(([id,[name,role]])=>({id,name,role}));
  const [mechanism,pitfall,checkA,assumptions]=def.notes;
  const calc=s=>{
    const p=s.p??s.progress??0;
    const vi=s.variantIndex??Math.max(0,variants.findIndex(v=>v.id===s.variantId));
    return def.calc(p,s.params||{},vi,!!s.cutaway);
  };
  const normStage=(s,st)=>{
    if(st&&typeof st.index==='number')return st;
    const p=s.p??s.progress??0;
    let idx=0;
    for(let i=0;i<stages.length;i++)if(p>=(stages[i].at??0)-1e-6)idx=i;
    return {...(st||stages[idx]||{}),index:idx};
  };
  const spec={...entry,variants,stages,parts,params,enTitle:def.en,period:def.period||14,thumbAt:def.preview??.58,
    liveDiagram:true,hasCutaway:!!def.section,defaultCutaway:!!def.section,sharedParams:def.shared||[],
    info:{mechanism,pitfall,checkA,checkQ:def.test||entry.question,assumptions},
    camera:{pos:def.view,target:def.target||[0,0,0],fov:34,span:def.span||5.5},
    rebuildOnParam:!!def.rebuild,
    shot:s=>def.focus?.(calc(s),s),readout:s=>def.values(calc(s),s),render2D:s=>def.graph(calc(s),s),
    annotations:def.annotations?(s,st)=>def.annotations(calc(s),s,normStage(s,st)):undefined,
    mount(ctx){
      const root=new T.Group(),body=def.draw(root,ctx),fn=typeof body==='function'?body:body.move;
      return {root,update(s){const d=calc(s);root.userData.measure=d;fn(d,s)},anchors(){return body.points?.(root.userData.measure)||{}}};
    }
  };
  registerScene(spec);
}
function attach(g,obj,id,x=0,y=0,z=0){
  g.add(obj);obj.position.set(x,y,z);
  if(id){obj.name=id;CAD.tag(obj,id)}
  return obj;
}
function group(g,...args){return attach(g,new T.Group(),...args)}
function metal(c,opacity=1){return new T.MeshStandardMaterial({color:c,roughness:.46,metalness:.22,side:T.DoubleSide,transparent:opacity<1,opacity,depthWrite:opacity===1})}
function mesh(g,id,geo,c,...at){return attach(g,new T.Mesh(geo,c?.isMaterial?c:metal(c)),id,...at)}
function box(g,id,w,h,d,c,...at){return mesh(g,id,new T.BoxGeometry(w,h,d),c,...at)}
function cyl(g,id,r,h,c,...at){return mesh(g,id,new T.CylinderGeometry(r,r,h,56),c,...at)}
function ball(g,id,r,c,...at){return mesh(g,id,new T.SphereGeometry(r,20,14),c,...at)}
function rod(g,id,r,c,a=[0,0,0],b=[1,0,0]){
  const obj=cyl(g,id,r,1,c),axis=new T.Vector3(0,1,0);
  obj.link=(v,w)=>{
    const e=new T.Vector3(...v),f=new T.Vector3(...w),d=f.clone().sub(e);
    obj.visible=d.length()>.00001;if(!obj.visible)return;
    obj.scale.y=d.length();obj.position.lerpVectors(e,f,.5);obj.quaternion.setFromUnitVectors(axis,d.normalize())
  };
  obj.link(a,b);return obj;
}
function vector(g,id,c,a=[0,0,0],b=[1,0,0]){
  const obj=attach(g,CAD.arrow3D(a,b,c,{shaftR:.024,headLen:.14,headR:.073}),id);
  obj.link=(v,w)=>CAD.updateArrow3D(obj,v,w);obj.link(a,b);return obj
}
function trace(g,id,count,c){
  const geo=new T.BufferGeometry(),v=new T.BufferAttribute(new Float32Array(3*count),3);
  geo.setAttribute('position',v);const obj=attach(g,new T.Line(geo,new T.LineBasicMaterial({color:c})),id);
  obj.frustumCulled=false;
  obj.plot=(fn,n=count)=>{for(let i=0;i<n;i++)v.setXYZ(i,...fn(i/(n-1||1),i));v.needsUpdate=true;geo.setDrawRange(0,n)};
  return obj
}
// Live parametric patch. t varies along a member, u around it or across its section.
function patch(g,id,n,m,c){
  const geo=new T.BufferGeometry(),v=new T.BufferAttribute(new Float32Array(3*(n+1)*(m+1)),3),idx=[];
  for(let j=0;j<m;j++)for(let i=0;i<n;i++){
    const a=j*(n+1)+i,b=a+n+1;idx.push(a,a+1,b,b,a+1,b+1);
  }
  geo.setIndex(idx);geo.setAttribute('position',v);
  const o=mesh(g,id,geo,c);o.frustumCulled=false;
  o.plot=fn=>{for(let j=0;j<=m;j++)for(let i=0;i<=n;i++)v.setXYZ(j*(n+1)+i,...fn(i/n,j/m,i,j));v.needsUpdate=true;geo.computeVertexNormals();geo.computeBoundingSphere()};
  return o
}
const mint='#52e5cd',amber='#ffbf4e',muted='#95aec2',red='#ff896f',white='#deedf8',ice='#67c7ff';
const text=(x,y,s,c=white,size=12,a='middle')=>'<text x="'+x+'" y="'+y+'" text-anchor="'+a+'" font-size="'+size+'" fill="'+c+'">'+s+'</text>';
const path=(pts,c=muted,w=1.3,dash='')=>'<polyline points="'+pts.map(t=>t.join(',')).join(' ')+'" fill="none" stroke="'+c+'" stroke-width="'+w+'" stroke-dasharray="'+dash+'"/>';
const dot=(x,y,c=amber,r=4)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>';
const curve=(n,fn,c,w=2)=>path(times(n+1,k=>fn(k/n)),c,w);
const graph=(title,body,note)=>'<svg viewBox="0 0 420 262" role="img" aria-label="'+title+'">'+text(210,23,title,white,14)+body+text(210,251,note,muted,12)+'</svg>';

// Turned hollow tools use the x axis. A lengthwise opening exposes the bore.
function sleeveX(g,id,l,h,ri,ro,c,cut=true){
  const n=cut?PI:tau,p=(x,r,v)=>[x,r*cos(v*n),-r*sin(v*n)];
  const part=group(g,id);
  for(const j of [0,1]){
    if(!j||ri)patch(part,id,1,56,c).plot((t,v)=>p(lerp(l,h,t),j?ri:ro,v));
    patch(part,id,1,56,c).plot((u,v)=>p(j?h:l,lerp(ri,ro,u),v));
    if(cut)patch(part,id,1,1,c).plot((t,u)=>p(lerp(l,h,t),lerp(ri,ro,u),j))
  }
  return part
}
function auger(g,id,l,h,pitch,rootR,tipR){
  const part=group(g,id),point=(x,r,a)=>[x,r*cos(a),r*sin(a)];
  patch(part,id,41,48,steel).plot((u,v)=>{const x=lerp(l,h,u);return point(x,rootR(x),v*tau)});
  for(const j of [0,1]){
    const e=j?h:l;
    patch(part,id,1,48,steel).plot((t,v)=>point(e,t*rootR(e),v*tau));
    patch(part,id,220,1,blue).plot((u,v)=>{
      const x=lerp(l,h,u);return point(x,lerp(rootR(x),tipR,v),(x-l)*tau/pitch+(j-.5)*.44)
    })
  }
  patch(part,id,220,1,silver).plot((u,v)=>{
     const x=lerp(l,h,u);return point(x,tipR,(x-l)*tau/pitch+(v-.5)*.44)
  });
  for(const x of [l,h])patch(part,id,1,1,blue).plot((t,u)=>point(x,lerp(rootR(x),tipR,t),(x-l)*tau/pitch+(u-.5)*.44));
  return part
}
function involuteBody(n,depth,bore){
   const t=PI/(2*n),rb=cos(PI/9),ra=1+2/n,rf=1-2.5/n,δ=tan(PI/9)-PI/9;
   const u0=rf>rb?sqrt((rf/rb)**2-1):0,uMax=sqrt((ra/rb)**2-1);
   const pts=[];
   const point=(r,a)=>pts.push(new T.Vector2(r*cos(a),r*sin(a)));
   for(let j=0;j<n;j++){
     const center=j*tau/n;
     if(rf<rb)point(rf,center-t-δ);
     for(const sign of [-1,1])for(let k=0;k<=19;k++){
       const u=lerp(u0,uMax,sign>0?1-k/19:k/19);
       point(rb*hypot(1,u),center+sign*(t+δ-u+Math.atan(u)))
     }
     if(rf<rb)point(rf,center+t+δ);
     point(rf,center+PI/n)
   }
   const outline=new T.Shape(pts),hole=new T.Path();hole.absarc(0,0,bore,0,tau,true);outline.holes.push(hole);
   return new T.ExtrudeGeometry(outline,{depth,bevelEnabled:false,curveSegments:44});
}
