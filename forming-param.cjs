const summary={piercing:0,extrusion:0,maxVolumeDeviation:0,worstRollGap:1,maxLengthError:0,plugClearance:10};
function scene(id,i,p,cutaway){
  const spec=map.get(id),v=spec.variants[i];
  const state={p:0,t:0,params:{...v.presetParams,...p},variantIndex:i,variantId:v.id,cutaway};
  const model=spec.mount(state);
  function pose(t){
    state.p=t;state.t=t*spec.period;
    model.update(state);model.root.updateMatrixWorld(true);
    assert(!/NaN|undefined|Infinity/.test(spec.render2D(state)+JSON.stringify(spec.readout(state))));
    return model.root.userData.transport;
  }
  return {spec,v,state,model,pose};
}
// Reconstruct radii from actual buffer rows and sum truncated-cone volumes independently.
function inspect(m){
  const f=m.flow,attr=f.mesh.geometry.attributes.position,rows=[];
  const row=i=>[attr.getX(i),attr.getY(i),attr.getY(i+2*(f.steps+1))];
  for(let j=0;j<f.n;j++)rows.push(row(j*f.stride));
  rows.push(row((f.n-1)*f.stride+1));
  let volume=0;
  for(let j=1;j<rows.length;j++){
    const [x1,b,d]=rows[j],[x0,a,c]=rows[j-1];
    assert(x1>=x0&&b>d&&d>=0);
    volume+=(x1-x0)*(a*a+b*b+a*b-c*c-d*d-c*d)/3;
  }
  return {rows,volume};
}
function near(a,b,e=1e-5){assert(Math.abs(a-b)<e,a+' vs '+b)}
function conserve(V,V0){
  summary.maxVolumeDeviation=Math.max(summary.maxVolumeDeviation,Math.abs(V/V0-1));near(V,V0,2e-6)
}
for(const cut of [true,false])for(let beta=5;beta<=14;beta++){
  const z=scene('seamless-ring-rolling',0,{beta},cut);
  assert(z.v.hiddenParams.includes('dr'));
  let V0,last=-10;
  const barrels=[];z.model.root.traverse(obj=>{if(obj.name==='barrel')barrels.push(obj)});
  assert.equal(barrels.length,2);
  for(let i=0;i<=30;i++){
    const t=i/30,m=z.pose(t),{rows,volume}=inspect(z.model);
    if(!i)V0=volume;
    conserve(volume,V0);
    const [xmin]=rows[0],[xmax,R,r]=rows.at(-1);
    near(xmin+2.83,.90*t);near(xmax-1.10,(.02+.90*t)*.46**2/(R**2-r**2));
    assert(m.mark[0]>last);last=m.mark[0];assert(xmax<2.99);
    const g=z.model.flow.mesh.geometry.attributes.position;
    // Reconstruct the skew axis from each rotor. Compare radial distance with both conical flanks.
    for(const barrel of barrels){
      const transform=barrel.matrixWorld.clone().invert().multiply(z.model.flow.mesh.matrixWorld);
      const point=new THREE.Vector3();
      for(let j=0;j<z.model.flow.n;j++)for(let k=0;k<=z.model.flow.steps;k++){
        point.fromBufferAttribute(g,j*z.model.flow.stride+k*2).applyMatrix4(transform);
        const a=Math.abs(point.y);
        if(a>1.12)continue;
        const clearance=Math.hypot(point.x,point.z)-(.685-.18*a);
        summary.worstRollGap=Math.min(clearance,summary.worstRollGap);
        assert(clearance>=-1e-6,'roll penetration '+clearance);
      }
    }
    for(const [x,R,r] of rows){
      const guide=[[-.56,.035],[-.30,.17],[0,.278],[.34,.329],[.73,.36],[.90,.36],[.96,.33],[3.07,.112]];
      if(x<-.5600001)continue;
      let k=1;while(x>guide[k][0])k++;
      const [x0,r0]=guide[k-1],[x1,r1]=guide[k],limit=k===7?.112:r0+(r1-r0)*(x-x0)/(x1-x0);
      assert(r>=limit-1e-6);summary.plugClearance=Math.min(summary.plugClearance,r-limit);
    }
    summary.piercing++;
  }
}
for(const cut of [true,false])for(const i of [0,1])for(let R=2;R<=6;R+=.5){
  const z=scene('extrusion-drawing',i,{ratio:R,mu:.2},cut);
  if(i===1)assert(z.v.hiddenParams.includes('mu'));
  let V0,prev=0;
  for(let k=0;k<=40;k++){
    const p=k/40,m=z.pose(p),{rows,volume}=inspect(z.model);
    if(!k)V0=volume;
    conserve(volume,V0);
    const [x,R0]=rows[0],[end,R1]=rows.at(-1),dx=.78*p*p*(3-2*p);
    near(R0**2/R1**2,R);near(x+1.86,dx);near(end-.55,R*dx);
    assert(end>=prev);prev=end;
    summary.maxLengthError=Math.max(Math.abs(end-.55-R*dx),summary.maxLengthError);
    const v=z.spec.readout(z.state);
    near(parseFloat(v[1][1]),10*dx*R,.00501);
    if(i){near(m.rear,1.29);near(m.nose,-.57-.55-(R-1)*dx)}
    else{near(m.dieX,-.84);near(m.nose,-.84+.55+R*dx)}
    for(const [x,r] of rows)near(r,x<=0?.70:x<.36?.70*(1-(1-1/Math.sqrt(R))*x/.36):.70/Math.sqrt(R));
    summary.extrusion++;
  }
}
console.log(JSON.stringify(summary))
