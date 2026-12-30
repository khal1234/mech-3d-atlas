/* Direct extrusion after the die is filled. X along press, Y up. 1 unit = 10 mm. */
(function(){
  'use strict';
  const T=window.THREE,pi=Math.PI;
  const sat=u=>Math.max(0,Math.min(1,u));
  const mix=(a,b,t)=>a+(b-a)*t;
  function ease(t,a,b){const u=sat((t-a)/(b-a));return u*u*(3-2*u);}
  window.demos.extrude=function(){
    const root=new T.Group();
    const mat=(color,metalness=.36,roughness=.36)=>new T.MeshStandardMaterial({color,metalness,roughness,side:T.DoubleSide});
    const navy=mat(0x21384e),edge=mat(0x354e67),steel=mat(0x8299ad,.51),
      silver=mat(0xb7c9d4,.42),dark=mat(0x132638),mint=mat(0x17867f,.30),
      teal=mat(0x0e595e),gold=mat(0xffb834,.34),light=mat(0xeff3f4,.32);
    function add(g,obj,x,y,z,name){
      obj.position.set(x,y,z);g.add(obj);
      if(name)obj.name=name;
      return obj;
    }
    const group=(g,name)=>add(g,new T.Group(),0,0,0,name);
    function box(g,x,y,z,w,h,d,m,name){
      return add(g,CAD.box(w,h,d,m,{bevel:Math.min(.033,w*.10,h*.10,d*.1)}),x,y,z,name);
    }
    const cylinder=(g,x0,x1,r,m,name)=>add(g,CAD.cyl(r,r,x1-x0,m,{axis:'x',radialSegs:72}),(x0+x1)/2,0,0,name);
    // A common plane through the axis exposes the chamber, die, and stock.
    function shell(g,name,profile,m,cap){
      const points=[...profile,profile[0]].map(([x,r])=>[r,x]);
      return add(g,CAD.lathe(points,m,{axis:'x',segs:64,phiStart:pi/2,phiLength:pi,cutMat:cap}),0,0,0,name);
    }
    function hex(g,x,y,z,size){
      add(g,CAD.cyl(size,size,.018,steel,{axis:'z',radialSegs:26}),x,y,z+.009);
      add(g,CAD.cyl(.56*size,.56*size,.009,dark,{axis:'z',radialSegs:6}),x,y,z+.0225);
    }
    const bed=group(root,'press-base');
    box(bed,.18,-1.68,0,10.94,.24,1.75,navy);
    box(bed,.18,-1.52,0,10.72,.08,1.66,steel);
    box(bed,.18,-1.69,.88,10.72,.055,.01,edge);
    for(const x of [-4.71,-3.31,.42,4.84]){
      box(bed,x,-1.87,0,.62,.14,1.48,dark);
      for(const offset of [-.17,.17])hex(bed,x+offset,-1.68,.885,.044);
    }
    box(bed,-4.67,-1.115,0,.86,.73,1.12,edge);
    const drive=group(root,'actuator');
    // Hollow guide for the telescoping stem.
    const sleeve=(x0,x1,r,m)=>add(drive,CAD.tubeHollow(r,.469,x1-x0,m,{axis:'x',segs:64}),(x0+x1)/2,0,0);
    sleeve(-5.12,-4.13,.75,navy);
    sleeve(-5.25,-5.12,.81,steel);
    sleeve(-5.64,-5.25,.553,edge);
    sleeve(-4.13,-4.01,.81,steel);
    sleeve(-4.01,-3.94,.59,edge);
    for(const y of [-.602,.602])for(const z of [-.56,.56]){
      const rod=cylinder(drive,-5.175,-4.035,.047,silver);
      rod.position.y=y;rod.position.z=z;
    }
    // Container and removable die. Their bores meet exactly at X = -0.5.
    const housing=group(root,'container');
    const R=.8,r=.4,L=-.50,N=.46,E=.76,rear=-2.35,stroke=1.20;
    shell(housing,'liner',[[-3.02,R],[L,R],[L,.906],[-3.02,.906]],steel,silver);
    shell(housing,'jacket',[[-3.02,.906],[L,.906],[L,1.12],[-3.02,1.12]],navy,edge);
    for(const x of [-3.02,-.74]) {
      shell(housing,'collar',[[x,1.12],[x+.24,1.12],[x+.24,1.19],[x+.21,1.22],[x+.03,1.22],[x,1.19]],edge,steel);
      for(const sign of [-1,1])hex(housing,x+.12,sign*1.155,0,.045);
      box(bed,x+.12,-1.35,-.39,.64,.26,.81,navy);
    }
    const die=group(root,'fixed-die');
    shell(die,'die-bore',[[L,R],[N,r],[E,r],[E,.695],[.635,.82],[.155,.82],[L,1.03]],teal,mint);
    shell(die,'die-holder',[[L,1.03],[.155,.82],[.635,.82],[E,.695],[E,1.11],[.65,1.22],[L,1.22]],edge,navy);
    shell(die,'bearing',[[E,.43],[E+.043,.43],[E+.043,.655],[E,.655]],steel,silver);
    for(const sign of [-1,1]){
      hex(die,.49,sign*1.012,0,.087);
      hex(die,-.22,sign*1.123,0,.059);
    }
    box(bed,.31,-1.35,-.39,.74,.26,.81,navy);
    // Piston is unsectioned to keep the leading edge and stroke plainly visible.
    const piston=group(root,'ram');
    cylinder(piston,-2.84,-1.05,.456,silver,'stem');
    cylinder(piston,-.975,-.48,.456,silver);
    cylinder(piston,-1.05,-.975,.465,gold);
    cylinder(piston,-.48,-.36,.59,edge);
    cylinder(piston,-.36,-.31,.769,teal);
    cylinder(piston,-.294,-.27,.769,teal);
    cylinder(piston,-.254,-.112,.769,teal,'piston');
    cylinder(piston,-.112,-.065,.771,steel);
    cylinder(piston,-.065,0,.794,mint,'face');
    for(const x of [-.31,-.27])cylinder(piston,x,x+.016,.772,navy);
    // The powered side of each free roller starts turning only after contact.
    const rollers=[];
    for(let j=0;j<5;j++){
      const x=1.26+.945*j;
      const wheel=group(bed,'roller-'+j);
      wheel.position.set(x,-.605,0);
      add(wheel,CAD.cyl(.205,.205,.90,edge,{axis:'z',radialSegs:48}),0,0,0);
      add(wheel,CAD.cyl(.16,.16,.025,silver,{axis:'z',radialSegs:40}),0,0,.4625);
      box(wheel,.105,0,.48,.08,.028,.01,navy);
      add(wheel,CAD.cyl(.059,.059,.056,navy,{axis:'z',radialSegs:14}),0,0,.503);
      box(bed,x,-1.007,-.53,.19,.946,.16,edge);
      box(bed,x,-1.41,-.37,.43,.14,.56,edge);
      rollers.push(wheel);
    }
    // Material coordinates q are cumulative volume / inlet area.
    // Integrate A(x) exactly, including the conical die, then invert for each band.
    const ratio=(R/r)**2, cone=N-L, qN=cone*(1+r/R+(r/R)**2)/3;
    const qEnd=qN+(E-N)/ratio, qStart=rear-L;
    function station(q){
      if(q<=0)return [L+q,R];
      if(q>=qN)return [N+(q-qN)*ratio,r];
      const f=Math.cbrt(1-3*(1-r/R)*q/cone);
      return [L+cone*(1-f)/(1-r/R),R*f];
    }
    const tracer=-.16;
    const boundaries=[qStart,qEnd];
    for(let i=-6;i<=3;i++){
      const c=tracer+i*.247;
      for(const k of [-1,1]){
        const u=c+k*(i===0 ? .046 : .027);
        if(u>qStart&&u<qEnd)boundaries.push(u);
      }
    }
    const billet=group(root,'material');
    const bar=mat(0xffffff,.21,.37);bar.vertexColors=true;
    const orange=new T.Color(0xe69449),rust=new T.Color(0xab5127),
      yellow=new T.Color(0xffe37c),red=new T.Color(0x853a18);
    const na=56,perSlice=na+1+2;
    const nSlice=2*(boundaries.length+1);
    const xyz=new Float32Array((nSlice*perSlice+2)*3),rgb=new Float32Array(xyz.length),indices=[];
    const geometry=new T.BufferGeometry();
    for(let a=0;a<nSlice;a+=2){
      const k=a*perSlice,h=k+perSlice;
      for(let i=0;i<na;i++)indices.push(k+i,h+i,k+i+1,h+i,h+i+1,k+i+1);
      const l=k+na+1,m=h+na+1;
      indices.push(l,m,m+1,l,m+1,l+1);
    }
    const cent=nSlice*perSlice,first=0,last=(nSlice-1)*perSlice;
    for(let i=0;i<na;i++)indices.push(cent,first+i,first+i+1,cent+1,last+i+1,last+i);
    geometry.setAttribute('position',new T.BufferAttribute(xyz,3).setUsage(T.DynamicDrawUsage));
    geometry.setAttribute('color',new T.BufferAttribute(rgb,3).setUsage(T.DynamicDrawUsage));
    geometry.setIndex(indices);
    const work=add(billet,new T.Mesh(geometry,bar),0,0,0,'flow');
    work.frustumCulled=false;
    const normal=new Float32Array(xyz.length);
    geometry.setAttribute('normal',new T.BufferAttribute(normal,3).setUsage(T.DynamicDrawUsage));
    const point=(i,x,y,z,c,nx,ny,nz)=>{
      const k=i*3;
      xyz[k]=x;xyz[k+1]=y;xyz[k+2]=z;
      normal[k]=nx;normal[k+1]=ny;normal[k+2]=nz;c.toArray(rgb,k);
    };
    let lastPush;
    function shape(push){
      if(lastPush===push)return;
      lastPush=push;
      const cuts=boundaries.map(q=>q+push).concat([0,qN]).sort((a,b)=>a-b);
      for(let i=1;i<cuts.length;i++){
        const a=cuts[i-1],b=cuts[i],mid=(a+b)/2;
        const d=mid-push-tracer,band=Math.round(d/.247);
        const isBand=Math.abs(d-band*.247)<(band===0 ? .046 : .027);
        const tone=isBand?(band===0?yellow:rust):orange;
        const slope=mid>0&&mid<qN?(R-r)/cone:0;
        const norm=Math.hypot(1,slope);
        for(const j of [0,1]){
          const [x,radius]=station(j?b:a);
          const row=((i-1)*2+j)*perSlice;
          for(let k=0;k<=na;k++){
            const y=Math.cos(pi*k/na),z=-Math.sin(pi*k/na);
            point(row+k,x,radius*y,radius*z,tone,slope/norm,y/norm,z/norm);
          }
          point(row+na+1,x,-radius,0,tone,0,0,1);
          point(row+na+2,x,radius,0,tone,0,0,1);
        }
      }
      point(cent,rear+push,0,0,red,-1,0,0);
      point(cent+1,E+ratio*push,0,0,orange,1,0,0);
      for(const attr of Object.values(geometry.attributes))attr.needsUpdate=true;
    }
    const steps=[{at:0,label:'램 접근'},{at:.13,label:'직접 압출'},{at:.44,label:'다이 단면'},{at:.70,label:'이동 거리'}];
    function update(t){
      t=sat(t);
      const phase=t<.13?0:t<.44?1:t<.70?2:3;
      const hold=t>=.44&&t<=.55;
      const push=.5*stroke*(ease(t,.13,.44)+ease(t,.55,.982));
      piston.position.x=rear+push-.38*(1-ease(t,0,.13));
      shape(push);
      const front=E+ratio*push;
      for(const wheel of rollers)wheel.rotation.z=-Math.max(0,front-wheel.position.x)/.205;
      const zoom=ease(t,.15,.427),wide=ease(t,.563,.941);
      const blend=(a,b,c)=>mix(mix(a,b,zoom),c,wide);
      const target=[blend(-1.40,-.32,.15),blend(-.26,.015,-.29),0];
      const pos=[target[0]+blend(3.1,1.08,2.22),target[1]+blend(4.05,1.88,3.71),10];
      const span=blend(6.64,3.72,9.24);
      const [x,rad]=station(tracer+push);
      const anchor=phase===0?[piston.position.x-.15,.44,.60]:[x,rad*.18,.012];
      const title=['빌릿을 미는 램','고정된 다이로 전진','단면이 ¼로 줄어드는 곳','같은 부피, 네 배의 길이'][phase];
      const text=phase===0?'미리 채운 다이 앞에서 왼쪽 램이 주황색 금속에 다가갑니다.':
        phase===1?'램이 오른쪽으로 밀면 금속의 노란 띠도 다이 안으로 이동합니다.':
        phase===2?'지름이 16 mm에서 8 mm로 줄면서 노란 띠가 길게 늘어납니다.':
        '램이 1 mm 전진할 때마다 오른쪽 압출재가 4 mm씩 길어집니다.';
      const value=phase===0?'직접 압출':phase===2?'단면적 4 : 1':
        '램 '+(push*10).toFixed(1)+' · 출구 '+(push*40).toFixed(1)+' mm';
      return {pos,target,span,anchor,tag:phase===0?'램':'노란 띠',title,value,text,phase,hold};
    }
    update(0);
    return {root,duration:20,steps,update};
  };
})();
