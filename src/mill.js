/* Guided peripheral milling. Y up, Z along the arbor. All geometry is a function of time. */
(function () {
  'use strict';
  const T=window.THREE;
  window.demos=window.demos||{};
  const N=6, pitch=2*Math.PI/N, R=1.72, cy=1.38, f=.44, feed=f/pitch;
  const alpha=Math.acos(cy/R), depth=.58, bottom=-1.04;
  const clamp=x=>Math.max(0,Math.min(1,x)), smooth=x=>clamp(x)**2*(3-2*clamp(x));
  const lerp=(a,b,t)=>a+(b-a)*t;
  // In work coordinates the kth edge describes a trochoid, not a circular slot.
  function path(sign){
    const dx=a=>R*Math.sin(a)+sign*feed*a;
    const y=a=>cy-R*Math.cos(a);
    function inverse(u){
      let a=u/R;
      for(let i=0;i<6;i++)a-=(dx(a)-u)/(R*Math.cos(a)+sign*feed);
      return a;
    }
    const reach=dx(alpha), crossover=-inverse(f/2);
    const entry=sign===1?crossover:-alpha, exit=sign===1?alpha:-crossover;
    const ordinates=Array.from({length:2049},(_,i)=>y(inverse(i*reach/2048)));
    function floor(u){
      const q=Math.abs(u)*2048/reach;
      if(q>=2048)return 0;
      const n=Math.floor(q);
      return lerp(ordinates[n],ordinates[n+1],q-n);
    }
    function before(u){return floor(u-f*Math.min(-1,Math.round(u/f)))}
    function sample(U){
      const k=Math.floor((U-entry)/pitch), phase=U-k*pitch;
      const a=sign*phase, tip=R*Math.sin(a), level=y(a);
      const shift=k*f-feed*U, front=tip-shift;
      function height(x){
        const u=x-shift;
        return sign*(front-u)>=-1e-6?Math.min(before(u),floor(u)):before(u);
      }
      return {k,phase,a,tip,level,shift,front,height};
    }
    return {sample,entry,exit,crossover,dx,before,floor,reach};
  }

  window.demos.mill=function(){
    const root=new T.Group(), paths=[path(1),path(-1)];
    function material(color,metalness=.32,roughness=.38){
      return new T.MeshStandardMaterial({color,metalness,roughness,side:T.DoubleSide});
    }
    const navy=material(0x20344d), dark=material(0x101f34), steel=material(0x8096ad,.52),
      silver=material(0xb8c9d6,.34), cut=material(0x189f99,.34), gold=material(0xffae26,.35),
      brass=material(0xc28331,.48), ink=material(0x19324e,.2);
    const bright=new T.MeshBasicMaterial({color:0xff991e,side:T.DoubleSide});
    const accent=new T.MeshBasicMaterial({color:0x00d6c6,side:T.DoubleSide});
    function group(host=root){const g=new T.Group();host.add(g);return g;}
    function mesh(host,geo,m,x=0,y=0,z=0){
      const object=new T.Mesh(geo,m);
      object.position.set(x,y,z);host.add(object);return object;
    }
    function block(host,m,x,y,z,w,h,d){return mesh(host,new T.BoxGeometry(w,h,d),m,x,y,z);}
    function cylinder(host,m,x,y,z,r,d){
      const obj=mesh(host,new T.CylinderGeometry(r,r,d,64),m,x,y,z);
      obj.rotation.x=Math.PI/2;return obj;
    }
    function extrude(host,m,pts,z,d){
      const s=new T.Shape(pts.map(([x,y])=>new T.Vector2(x,y)));
      return mesh(host,new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:false}),m,0,0,z);
    }
    function strip(host,m,n){
      const g=new T.BufferGeometry(),v=new T.BufferAttribute(new Float32Array((n+1)*6),3);
      const idx=[];
      for(let i=0;i<2*n;i+=2)idx.push(i,i+1,i+2,i+2,i+1,i+3);
      g.setAttribute('position',v);g.setIndex(idx);
      const obj=mesh(host,g,m);obj.frustumCulled=false;
      return fn=>{
        for(let i=0;i<=n;i++){
          const [x,y,z,X,Y,Z]=fn(i/n,i);
          v.setXYZ(2*i,x,y,z);v.setXYZ(2*i+1,X,Y,Z);
        }
        v.needsUpdate=true;
        if(!m.isMeshBasicMaterial)g.computeVertexNormals();
      };
    }

    const rotor=group();rotor.position.y=cy;
    cylinder(rotor,navy,0,0,0,1.08,1.3);
    cylinder(rotor,steel,0,0,.66,1.055,.045);
    cylinder(rotor,navy,0,0,.69,0.99,.045);
    cylinder(rotor,steel,0,0,.75,.53,.18);
    cylinder(rotor,dark,0,0,.86,.39,.07);
    cylinder(rotor,steel,0,0,.907,.24,.05);
    cylinder(rotor,navy,0,0,-1.3,.49,1.36);
    // Stationary rear spindle bearing housing with clearance bore around rotating spindle (r=0.49)
    {
      const fl=new T.Shape([new T.Vector2(-.62,-.62),new T.Vector2(.62,-.62),new T.Vector2(.62,.62),new T.Vector2(-.62,.62)]);
      const bore=new T.Path();bore.absarc(0,0,.51,0,Math.PI*2,true);fl.holes.push(bore);
      const boss=mesh(root,new T.ExtrudeGeometry(fl,{depth:.24,bevelEnabled:false}),navy,0,cy,-2.00);
      boss.userData.noCollision=true;
      const ring=new T.Shape();ring.absarc(0,0,.59,0,Math.PI*2,false);ring.holes.push(bore);
      const collar=mesh(root,new T.ExtrudeGeometry(ring,{depth:.16,bevelEnabled:false}),steel,0,cy,-1.76);
      collar.userData.noCollision=true;
    }
    const teeth=[];
    for(let i=0;i<N;i++){
      const tooth=group(rotor);teeth.push(tooth);
      extrude(tooth,steel,[[-.54,-.98],[-.51,-1.28],[-.40,-1.39],[-.32,-1.37],[-.245,-1.417],[.04,-1.13]],-.67,1.34);
      const edge=extrude(tooth,brass,[[-.40,-1.39],[-.25,-1.60],[0,-R],[-.245,-1.417],[-.32,-1.37]],-.68,1.36);
      cylinder(tooth,dark,-.26,-1.515,.686,.038,.024);
      block(tooth,silver,-.26,-1.515,.702,.042,.012,.008);
      cylinder(tooth,dark,0,-.84,.715,.119,.01);
      cylinder(tooth,steel,0,-.84,.723,.069,.012);
      tooth.userData.edge=edge;
    }
    // The moving table has fixed registration marks, so feed remains apparent in a close-up.
    const table=group();
    block(table,navy,0,bottom-.17,0,9.7,.34,1.75);
    block(table,steel,0,bottom-.36,0,9.55,.06,1.68);
    for(let i=-9;i<=9;i++){
      block(table,steel,i*.5,bottom-.095,.885,.022,.19,.018);
      block(table,steel,i*.5+.25,bottom-.052,.885,.013,.104,.018);
    }
    block(root,dark,0,bottom-.46,0,12,.14,1.46);
    // Grounded front apron slideway connecting the knee front face flush to the backlash gauge
    block(root,navy,0,-1.76,.784,11.4,.36,.352);
    block(root,steel,0,-1.56,.784,11.4,.04,.352);
    const arrow=group();
    extrude(arrow,accent,[[.62,.028],[-.33,.028],[-.33,.095],[-.6,0],[-.33,-.095],[-.33,-.028],[.62,-.028]],0,.01);
    arrow.position.set(.55,-.81,.602);
    const stock=group(table);
    const topMat=material(0xffffff,.38);
    topMat.vertexColors=true;
    const panels=[silver,silver,topMat,cut].map(mat=>strip(stock,mat,520));
    const tint=new T.BufferAttribute(new Float32Array(1042*3),3);
    stock.children[2].geometry.setAttribute('color',tint);
    // Fiducials are attached to the workpiece, not the stationary feed indicator.
    for(let i=-9;i<=9;i++){
      const dash=block(stock,steel,i*.45,-.568,.581,.032,.095,.002);
      dash.rotation.z=-.32;
    }
    const ends=[-1,1].map(side=>block(stock,silver,side*4.5,bottom/2,0,.01,1,2*depth));
    block(stock,silver,0,bottom+.006,0,9,.012,2*depth);
    // Front-face overlay shows exactly the stock that this tooth will still remove.
    const wedge=strip(root,bright,110), chipHost=group(), chip=strip(chipHost,gold,36);
    const face=strip(chipHost,brass,36);
    const marker=block(root,ink,0,0,.604,.012,1,.015);
    const angleArc=group();angleArc.position.y=cy;
    mesh(angleArc,new T.RingGeometry(.965,.995,50,1,.28,1.41),accent,0,0,.742);
    extrude(angleArc,accent,[[-.245,.94],[-.087,.915],[-.067,1.04]],.742,.01);

    function update(t){
      const down=t>=.5, sign=down?-1:1, p=paths[+down], u=down?2*t-1:2*t;
      // Two establishing cuts, a close-up of edge zero, then one more full cut.
      const start=p.entry-.04, end=p.exit+.055;
      const first=p.entry+(down?.32:.035)*(p.exit-p.entry), last=p.exit-(down?.03:.245)*(p.exit-p.entry);
      const U=u<.18?lerp(start-2*pitch,first,smooth(u/.18)):
        u<.32?first:u<.565?lerp(first,last,smooth((u-.32)/.245)):
        u<.705?last:lerp(last,end+pitch,smooth((u-.705)/.295));
      const {k,phase,a,tip,level,shift,front,height}=p.sample(U);
      const hold=u>=.18&&u<.32||u>=.565&&u<.705;
      const focus=smooth((u-.06)/.12)*(1-smooth((u-.705)/.23));
      const progress=clamp((phase-p.entry)/(p.exit-p.entry));
      const cutting=phase<=p.exit;
      rotor.rotation.z=sign*U;
      teeth.forEach((tooth,i)=>{
        tooth.rotation.z=-sign*i*pitch;
        tooth.scale.x=sign;
        tooth.userData.edge.material=i===(k+N)%N?gold:brass;
      });
      angleArc.scale.x=sign;
      table.position.x=-feed*U;
      const top=[];
      // Split at the moving cutting edge. Two adjacent stations on opposite sides
      // of the boundary form the vertical chip front without interpolating across the insert.
      const split=tip-table.position.x;
      for(let j=0;j<=520;j++){
        const x=j<260?lerp(-4.5,split-.00002,j/259):lerp(split+.00002,4.5,(j-260)/260);
        top.push([x,height(x+table.position.x)]);
      }
      if(cutting){
        const contact=down?260:259;
        top[contact]=[split+sign*.000002,level-.00003];
      }
      for(let i=0;i<top.length;i++){
        const color=(top[i][1]<-.001?cut:silver).color;
        for(let n=2*i;n<=2*i+1;n++)tint.setXYZ(n,color.r,color.g,color.b);
      }
      tint.needsUpdate=true;
      ends.forEach((side,i)=>{
        side.scale.y=top[520*i][1]-bottom;
        side.position.y=bottom+side.scale.y/2;
      });
      for(let b=0;b<4;b++){
        panels[b]((_,i)=>{
          const [x,y]=top[i],z=b===1?-depth:depth;
          if(b===2)return [x,y,-depth,x,y,depth];
          if(b===3)return [x,y,.582,x,y-(y<-.001?.055:0),.582];
          return [x,y,z,x,bottom,z];
        });
      }
      wedge(s=>{
        const left=down?-f/2:Math.min(p.reach,front), right=down?Math.max(-f/2,front):p.reach;
        const m=lerp(left,right,s), x=m+shift;
        return [x,p.floor(m),.587,x,p.before(m),.587];
      });
      const h=Math.max(0,p.before(front)-level);
      marker.visible=cutting&&h>.003;marker.position.set(tip,level+h/2,.604);marker.scale.y=h;
      // An illustrative curled ribbon grows in the flute only while the edge removes material.
      const ejection=clamp((phase-p.exit)/(pitch+p.entry-p.exit));
      const angle=sign*Math.min(p.exit,phase);
      const px=R*Math.sin(angle), py=cy-R*Math.cos(angle);
      const volume=down?1-(1-progress)**2:progress**2;
      chipHost.visible=volume>.0001&&ejection<.99;
      chipHost.scale.setScalar(1-smooth(ejection));
      chipHost.position.set(px+sign*ejection*.25,py+ejection*.35,.682);
      function curl(s){
        const d=volume*3.8*s, r=.162;
        return [sign*r*(1-Math.cos(d)),r*Math.sin(d)+.23*volume*s];
      }
      chip(s=>{
        const [x,y]=curl(s);return [x,y,0,x,y,.24];
      });
      face(s=>{
        const [x,y]=curl(s),d=volume*3.8*s;
        const amount=down?1-progress*(1-s):progress*(1-s);
        const w=.008+.060*amount;
        const phi=Math.atan2(.616*Math.sin(d),.616*Math.cos(d)+.23);
        return [x,y,.24,x+sign*w*Math.cos(phi),y-w*Math.sin(phi),.24];
      });

      const phaseIndex=(down?2:0)+(u>=(down?.5:.4)?1:0);
      const poses=[
        ['상향 · 아래에서 진입','칩 두께 0 → 최대','오른쪽으로 움직이는 날이 주황색 절삭층의 얇은 끝부터 파고듭니다.'],
        ['상향 · 위로 이탈','칩 두께 0 → 최대','날이 윗면으로 올라가며 주황색 절삭층의 두꺼운 쪽을 깎습니다.'],
        ['하향 · 위에서 진입','칩 두께 최대 → 0','이송과 같은 방향으로 움직이는 날이 주황색 절삭층의 두꺼운 쪽부터 깎습니다.'],
        ['하향 · 아래로 이탈','칩 두께 최대 → 0','날이 가공면에 접근하면서 남은 주황색 절삭층이 얇아집니다.']
      ];
      const [title,value,text]=poses[phaseIndex];
      const target=[lerp(.08,.55,focus),lerp(.67,-.03,focus),lerp(0,.58,focus)];
      const pos=[target[0]+lerp(2.4,.20,focus),target[1]+lerp(2.6,.27,focus),target[2]+10];
      const anchor=cutting?[tip,level,.706]:[.55,-.81,.63];
      const note=phaseIndex%2?'날이 빠져나간 자리에는 청록색 가공면이 남습니다.':'테이블은 두 공정 모두 왼쪽으로 이동합니다.';
      return {pos,target,span:lerp(5.45,2.32,focus),anchor,tag:cutting?'절삭날':'이송',title,value,text:cutting?text:note,phase:phaseIndex,hold};
    }
    update(0);
    return {root,duration:22,update,steps:[
      {at:0,label:'상향 진입'},{at:.2,label:'상향 이탈'},
      {at:.5,label:'하향 진입'},{at:.75,label:'하향 이탈'}
    ]};
  };
})();

