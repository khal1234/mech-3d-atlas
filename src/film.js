/* Blown film. Sections indexed by arc length from the centre of the front face.
   A fixed frost line and increasing axial draw show steady operation. */
(function(){
  const T=window.THREE,pi=Math.PI, R=.82, gap=.012, roll=.158, nip=4.02, end=5.05;
  const clamp=x=>Math.min(1,Math.max(0,x));
  const ease=(x,a,b)=>{const s=clamp((x-a)/(b-a));return s*s*(3-2*s)};
  const blend=(a,b,s)=>a+(b-a)*s;
  function section(y,s,offset=0){
    const radius=blend(.33,R,ease(y,0,1.5)),r=blend(radius,gap,ease(y,2.37,3.94));
    const d=(radius-r)*pi/2;
    let l=(s*2*pi*radius+d)%(2*pi*radius);
    if(l<2*d)return [l-d,y,r+offset];
    l-=2*d;
    if(l<pi*r)return [d+(r+offset)*Math.sin(l/r),y,(r+offset)*Math.cos(l/r)];
    l-=pi*r;
    if(l<2*d)return [d-l,y,-r-offset];
    const angle=(l-2*d)/r;
    return [-d-(r+offset)*Math.sin(angle),y,-(r+offset)*Math.cos(angle)];
  }
  const rise=u=>u<.30?u*(3.2+6*u):1.5+(u-.30)*6.8;
  window.demos.film=function(){
    const root=new T.Group(),mat=(color,metalness=.28,roughness=.33)=>new T.MeshStandardMaterial({color,metalness,roughness,side:T.DoubleSide});
    const frame=mat(0x344a66),steel=mat(0xa0b8cd,.57),brass=mat(0xd38732),teal=mat(0x076e80),light=mat(0xe7f3fc);
    function add(g,m,x=0,y=0,z=0){m.position.set(x,y,z);g.add(m);return m}
    const box=(g,w,h,d,m,x,y,z)=>add(g,CAD.box(w,h,d,m,{bevel:.013}),x,y,z);
    const cyl=(g,r,len,m,x,y,z,axis='y')=>add(g,CAD.cyl(r,r,len,m,{axis,radialSegs:64}),x,y,z);
    box(root,3.68,.146,1.84,frame,0,-.72,0);
    cyl(root,.61,.56,steel,0,-.365,0);
    cyl(root,.70,.12,frame,0,-.475,0);
    cyl(root,.29,1.25,teal,-1.04,-.347,0,'x');
    for(const x of [-1.51,-.85])cyl(root,.328,.108,steel,x,-.347,0,'x');
    for(const [r,inner,h,y,m] of [[.576,.344,.085,-.0425,brass],[.748,.541,.155,.061,teal],[.761,.553,.034,.139,steel]]){
      add(root,CAD.tubeHollow(r,inner,h,m,{axis:'y',segs:96}),0,y,0);
    }
    cyl(root,.316,.10,frame,0,-.035,0);
    for(let k=0;k<10;k++)cyl(root,.035,.022,steel,.476*Math.sin(k*pi/5),.009,.476*Math.cos(k*pi/5));
    const rolls=[];
    for(const side of [-1,1]){
      box(root,.108,4.84,.108,frame,side*1.586,1.773,-.58);
      box(root,.216,.053,.29,steel,side*1.586,-.62,-.58);
      box(root,.15,.39,.95,frame,side*1.586,nip,-.16);
      const rotor=add(root,new T.Group(),0,nip,side*(roll+gap));
      rolls.push({side,rotor});
      cyl(rotor,roll,2.83,brass,0,0,0,'x');
      for(const sign of [-1,1]){
        cyl(rotor,.148,.065,steel,sign*1.4475,0,0,'x');
        cyl(rotor,.083,.203,teal,sign*1.5815,0,0,'x');
        cyl(rotor,.02,.005,light,sign*1.685,.046,0,'x');
      }
      for(const angle of [0,2*pi/3,4*pi/3]){
        const g=new T.CylinderGeometry(roll+.0002,roll+.0002,2.828,8,1,true,angle,.15);
        add(rotor,new T.Mesh(g,teal)).rotation.z=pi/2;
      }
      rotor.name=side>0?'front roll':'rear roll';
    }
    function sheet(n,m,material,name){
      const geo=new T.BufferGeometry(),p=new T.BufferAttribute(new Float32Array((n+1)*(m+1)*3),3),ix=[];
      for(let j=0;j<m;j++)for(let i=0;i<n;i++){
        const a=j*(n+1)+i;ix.push(a,a+1,a+n+1,a+1,a+n+2,a+n+1);
      }
      geo.setAttribute('position',p);geo.setIndex(ix);
      const obj=add(root,new T.Mesh(geo,material));obj.name=name;obj.frustumCulled=false;
      if(name!=='film'){
        material.transparent=true;material.depthWrite=false;
        obj.renderOrder=name==='tracer'?4:name==='draw line'?2:1;
      }
      obj.fill=(fn)=>{for(let j=0;j<=m;j++)for(let i=0;i<=n;i++)p.setXYZ(j*(n+1)+i,...fn(i/n,j/m));
        p.needsUpdate=true;if(!material.isMeshBasicMaterial)geo.computeVertexNormals()};
      return obj;
    }
    const skin=mat(0x5fbfec,.08,.24);
    Object.assign(skin,{transparent:true,opacity:.55,depthWrite:false});
    const film=sheet(128,128,skin,'film');
    film.fill((s,v)=>section(end*v,s));
    const stroke=color=>new T.MeshBasicMaterial({color,side:T.FrontSide});
    const shine=stroke(0xd7f6ff);
    for(const s of [.12,.132,.846,.955,.965]){
      sheet(1,96,shine,'longitudinal guide').fill((u,v)=>section(v*end,s+u*.002,.0006));
    }
    const gold=stroke(0xffa01d),ink=stroke(0x147596);
    const frost=sheet(128,1,stroke(0x075176),"frost");frost.fill((s,v)=>section(1.49+v*.024,s));
    gold.side=T.FrontSide;
    const bands=Array.from({length:20},(_,i)=>({start:.06+(i-9)*.092,obj:sheet(128,2,i===9?gold:ink,i===9?'tracer':'draw line')}));
    const steps=[{at:0,label:'전체 흐름'},{at:.15,label:'팽창'},{at:.39,label:'고화선'},{at:.61,label:'납작 접기'}];
    function update(t){
      // 고화선 구간에서도 재료 흐름과 닙 롤은 연속 진행시키고 라벨만 고화선 통과 순간(u ≈ 0.30)에 부드럽게 강조한다
      const hold=t>=.35&&t<.43, time=t, u=time-.06;
      const y=Math.max(0,Math.min(end,rise(u)));
      for(const {obj,start} of bands){
        const dt=time-start,half=obj.name==='tracer'?.012:.00145;
        obj.visible=dt>=-half&&dt<.30+(end-1.5)/6.8+half;
        if(obj.visible)obj.fill((s,v)=>section(Math.max(0,Math.min(end,rise(dt+(v*2-1)*half))),s,.0001));
      }
      for(const {side,rotor} of rolls)rotor.rotation.x=side*time*6.8/roll;
      const phase=t<.15?0:t<.35?1:t<.61?2:3;
      const a=ease(t,.07,.235)*(1-ease(t,.855,.99)),b=ease(t,.49,.775);
      const ty=blend(2.09,Math.max(.68,Math.min(3.91,y+.11)),a);
      const target=[0,ty,0],pos=[blend(4.26,blend(2.52,6.14,b),a),ty+blend(3.14,1.81,a),9];
      const span=blend(6.91,blend(2.67,3.37,b),a);
      const title=['둥근 관이 필름이 되기까지','같은 띠가 넓어지는 이유','지름이 일정해지는 높이','원통이 두 겹으로 접힙니다'][phase];
      const text=['아래 다이에서 위쪽 롤까지 같은 재료를 따라갑니다. 금색 띠와 가는 선은 흐름을 보여 주는 가상의 표시입니다.',
        '관 안의 공기가 막을 부풀리고 위쪽 롤이 막을 끌어당깁니다. 띠의 둘레와 선 사이 간격이 함께 늘어납니다.',
        '진한 남색 선에서 팽창이 끝납니다. 이 높이는 일정하지만 금색 띠는 선을 지나 위로 계속 이동합니다.',
        '마주 보는 두 롤로 갈수록 앞뒤 면이 가까워집니다. 둘레가 유지되므로 접힌 폭은 원둘레의 절반에 가깝습니다.'][phase];
      const atRoll=y>=3.81&&y<=4.21;
      const tag=t<.06?'원형 다이':t>.953||atRoll?'닙 롤':hold?'고화선 통과':'같은 재료';
      const anchor=t>.953||atRoll?[.62,nip,roll*2+gap]:section(y,.065);
      return {pos,target,span,anchor,tag,title,text,value:['다이 → 닙 롤','지름 약 2.5배','팽창 종료 · 인출 계속','접힌 폭 ≈ πD / 2'][phase],phase,hold:false};
    }
    update(0);
    return {root,update,steps,duration:20};
  };
})();
