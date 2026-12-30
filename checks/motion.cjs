const tick=k=>counts[k]=(counts[k]||0)+1;
for(let i=0;i<2;i++)for(const mu of [.15,.35,.5,.55,.65])for(const arm of [.4,.6,.8,1]){
 const a=state(37,i,{arm,mu}),model=a.mount(),rotor=model.root.getObjectByName('brake-rotor');
 const pad=model.root.getObjectByName('brake-lining'),lever=model.root.getObjectByName('brake-lever');
 const d=i?-1:1,den=.5-d*arm*mu;
 if(den<=1e-10)assert(Number.isNaN(a.read()[0]));
 else{close(a.read()[0],1/den,.005);close(a.read()[1],150*mu/den,.5)}
 let last=0;
 for(let k=0;k<=100;k++){
  a.s.p=k/100;model.update(a.s);model.root.updateMatrixWorld();
  const theta=rotor.rotation.z*d;
  assert(theta>=last-1e-8);if(k>=89||k>=42&&den<=0)close(last,theta);
  if(k>0&&k<35)assert(theta>last);
  last=theta;
  close(lever.position.x,1.28*(1-arm));close(lever.position.y,-.64);
  const f=new THREE.Vector3(-.0725,0,0).applyMatrix4(pad.matrixWorld);
  if(k<35)assert(f.x>1.28);
  else{close(f.x,1.28);close(f.y,0)}
  for(let j=0;j<=24;j++){
   const pt=new THREE.Vector3(-.0725,-.245+.49*j/24,0).applyMatrix4(pad.matrixWorld);
   assert(hypot(pt.x,pt.y)>=1.28-1e-8)
  }
  tick('shoe')
 }
}
for(let modeIdx=1;modeIdx<=3;modeIdx++)for(const cutaway of [false,true])for(const dk of [10,28,42,50]){
 const a=state(44,0,{dk,modeIdx});a.s.cutaway=cutaway;
 const m=a.mount(),zone=m.root.getObjectByName('mode-I-zone');
 for(let k=0;k<=32;k++){
  a.s.p=k/32;m.update(a.s);
  for(const [id,dir] of [['upper-lip',1],['lower-lip',-1]]){
   const pos=m.root.getObjectByName(id).geometry.attributes.position;
   let glued=0,xleft=0,ylow=1,z=0;
   for(let j=0;j<pos.count;j++){
    const x=pos.getX(j),y=pos.getY(j)*dir;
    assert(x<=1e-7&&y>=-1e-7);
    if(Math.abs(x)<1e-7){assert(Math.abs(y)<1e-6||Math.abs(y-.78)<1e-6);glued++}
    if(x<xleft-1e-7){ylow=2;z=0}
    if(x<xleft+1e-7){xleft=x;ylow=Math.min(ylow,y);z=Math.max(z,pos.getZ(j)+1)}
   }
   assert(glued>0);
   const dx=dk/50*.49*sin(k*PI/32)**2;
   close(xleft,-1.7-(modeIdx===2?dx*dir:0));
   close(ylow,.043+(modeIdx===1?dx:0));
   close(z,1+(cutaway?0:.70)+(modeIdx===3?dx*dir:0));
  }
  assert.equal(zone.visible,modeIdx===1);
  if(modeIdx===1)close(zone.scale.x*5,(dk/350)**2*1000/(PI*(cutaway?3:1)));
  tick('lip')
 }
}
for(let i=0;i<3;i++)for(const psi of i===0?[0,22,35]:i===1?[0]:[6,18,32])for(const tq of [50,150,300]){
 const a=state(36,i,{psi,tq}),m=a.mount(),f=m.root.userData.forces;
 let driver=m.root.getObjectByName('driver-rotation'),driven=m.root.getObjectByName('driven-rotation');
 const x=driver.parent.position,y=driven.parent.position;
 if(i===0)close(y.x-x.x,1.921);
 if(i===1){close(-x.x,.92);close(-y.y,.92)}
 if(i===2)close((x.y-y.y-1.2)*Math.tan(psi*PI/180)*22,1.2);
 for(let j=0;j<=48;j++){
  a.s.p=j/48;m.update(a.s);
  close(driver.rotation.y,a.s.p*PI*2*(i===2?4:1));
  close(driver.rotation.y*(i===0?-14/20:i===1?-1:1/22),driven.rotation.y);
  tick('pitch')
 }
 const u=a.read(),tips=m.anchors(a.s);
 for(const [n,id] of [[1,'vecWt'],[2,'vecWr'],[3,'vecWa']]){
   const v=m.root.getObjectByName(id);assert.equal(v.visible,u[n]!==0);
   if(v.visible){
     const end=v.localToWorld(new THREE.Vector3(0,(v.getObjectByName('head').position.y+.5*v.getObjectByName('head').scale.y*v.userData.headLen),0));
     close(end.distanceTo(new THREE.Vector3(...tips[id])),0);
     close(end.distanceTo(new THREE.Vector3(...f.origin))/f.scale/1000,u[n],.005)
   }
 }
}
// Test the rendered generators independently of the contact construction.
for(let i=0;i<2;i++)for(let alpha=0;alpha<=(i?35:15);alpha++)for(const cutaway of [false,true]){
  const a=state(33,i,{alpha,faFr:.6},0);a.s.cutaway=cutaway;
  const m=a.mount(), d=m.root.userData.contact;
  m.root.updateMatrixWorld(true);
  const elements=[];m.root.traverse(o=>{if(o.isMesh&&o.userData.partId==='roller')elements.push(o)});
  assert.equal(elements.length,i?24:10);
  const scale=42/d.rm,t=Math.tan(alpha*PI/180);
  for(const [j,row] of d.rows.entries()){
    const {x,sign,outer,inner}=row;
    close((row.xa-x)*scale,sign*42*t);
    if(i){
      const el=elements[12*j],buf=el.geometry.attributes.position;
      const line=(pts,u)=>{
        const [r1,x1]=pts[1],[r2,x2]=pts[2];
        return r1+(r2-r1)*(u-x1)/(x2-x1)
      };
      for(const race of [outer,inner]){
        if(alpha)close(line(race,-sign*d.rm/t),0);
        else close(line(race,.08),line(race,-.08));
      }
      const hits=[new Set(),new Set()];
      for(let q=0;q<buf.count;q++){
        const v=new THREE.Vector3().fromBufferAttribute(buf,q).applyMatrix4(el.matrixWorld);
        const u=v.x-x,r=hypot(v.y,v.z);
        assert(Math.abs(u)<=.31);
        const gaps=[line(outer,u)-r,r-line(inner,u)];
        gaps.forEach((g,k)=>{
          assert(g>-.000001,[alpha,i,g,k]);
          if(Math.abs(g)<.000001)hits[k].add(Math.sign(buf.getY(q)))
        })
      }
      assert(hits.every(s=>s.size===2),'lost contact '+[alpha,j]);
      tick('rollingContact');
    }else{
      for(const race of [outer,inner]){
        const gaps=race.map(([r,q])=>Math.hypot(q,r-d.rm)-d.rad);
        assert(Math.min(...gaps)>-1e-7&&Math.min(...gaps)<.00002);
      }
      tick('ballGrooves');
    }
  }
  if(i)close((d.rows[1].xa-d.rows[0].xa)*scale,60+84*t)
}
console.log(JSON.stringify(counts));
