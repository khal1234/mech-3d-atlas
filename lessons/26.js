lesson(26,{
 en:'Keyed hub · torque path and axial retention',view:[4.26,3.03,8.1],target:[0,.12,0],
 views:[['lock','외측 멈춤링 장착'],['slide','키만 장착']],
 controls:[['pull','오른쪽 이동 요구량',2,12,1,9,'mm']],shared:['pull'],
 parts:{shaft:['축과 어깨','축 어깨가 허브 왼쪽을 받칩니다. 오른쪽의 좁은 홈은 멈춤링 자리입니다.'],key:['평행키','양 옆면이 회전력을 전달합니다. 위쪽에는 작은 틈이 있습니다.'],hub:['허브','안쪽 키홈을 키에 맞춰 왼쪽으로 끼웁니다.'],ring:['외측 멈춤링','홈에 들어간 링의 옆면은 허브가 오른쪽으로 빠지는 것을 막습니다.']},
 events:[[0,'키 끼우기','축 위의 파인 홈에 금색 평행키를 내립니다.'],[.21,'허브 이동','허브의 긴 키홈은 키를 지나갈 수 있습니다. 키가 들어가도 축 방향 이동이 가능합니다.'],[.52,'축 방향 구속','외측 링은 축보다 크게 벌려 통과시키고 홈에 들어간 뒤 오므립니다. 두 번째 모형에서는 이 부품이 없습니다.'],[.74,'동일한 변위 시도','회전은 함께 하지만 축 방향으로 당겼을 때의 위치가 다릅니다.']],
 notes:['평행키와 허브의 옆면이 맞물려 토크를 전달합니다. 축 어깨와 멈춤링은 양방향의 축 이동을 제한합니다.','키의 윗면으로 토크를 전달하거나 키 하나로 축 방향까지 고정한다고 가정하지 마세요.','멈춤링이 없으면 토크를 전달하는 동안에도 키를 따라 미끄러질 수 있습니다.','틈과 링 벌림을 확대했습니다. 허브는 반투명이며 재료 탄성, 설치 공구, 압입과 마찰, 허용 하중은 제외합니다.'],
 calc(p,P,i){
   const key=.34+1.07*(1-ease(p,.02,.19)),travel=P.pull*.05*ease(p,.78,.97),shift=i?travel:min(.04,travel);
   const hub=lerp(1.09,-1.14,ease(p,.21,.48))+shift,ring=lerp(3.07,.46,ease(p,.51,.65)),r=lerp(.56,.437,ease(p,.66,.72));
   return {p,key,hub,ring,r,pull:P.pull,travel,shift,i,phi:2.32*ease(p,.74,.99)}
 },
 values:d=>[['요구한 이동',(20*d.travel).toFixed(1)+' / '+d.pull.toFixed(0)+' mm'],['당긴 뒤 실제 이동',(20*d.shift).toFixed(1)+' mm'],['맞물린 키 길이',(20*max(0,min(.36,d.hub+1.56)-max(-1.06,d.hub))).toFixed(1)+' mm'],['축과 허브의 회전각',(180*d.phi/PI).toFixed(1)+'°']],
 annotations(d,_s,stageInfo){
  const idx=stageInfo?.index??0;
  const eng=(20*max(0,min(.36,d.hub+1.56)-max(-1.06,d.hub))).toFixed(1);
  if(idx===0)return[
   {kind:'vector',from:[-.35,1.65,0],to:[-.35,d.key+.35,0],label:'평행키 안착',color:'#f59e0b'},
   {kind:'datum',baseFrom:[-1.14,-.78,0],baseTo:[-1.14,.78,0],label:'축 어깨(좌측 정지)',color:'#38bdf8'}
  ];
  if(idx===1)return[
   {kind:'vector',from:[d.hub+1.65,.55,0],to:[d.hub+.85,.55,0],label:'허브 키홈 정렬 삽입',color:'#2dd4bf'},
   {kind:'dim',from:[-1.06,.88,0],to:[.36,.88,0],offset:20,label:'맞물림 '+eng+' mm',color:'#f59e0b'}
  ];
  if(idx===2)return[
   {kind:'datum',baseFrom:[.42,-.58,0],baseTo:[.61,-.58,0],label:d.i?'멈춤링 홈 비어있음':'멈춤링 안착 홈',color:'#f97316'},
   {kind:'dim',from:[.42,.72,0],to:[.61,.72,0],offset:20,label:'축방향 구속부',color:'#38bdf8'}
  ];
  return[
   {kind:'vector',from:[d.hub+1.56,.06,.86],to:[d.hub+1.56+max(.25,d.travel*1.36),.06,.86],drawArrow:false,label:'요구 '+(20*d.travel).toFixed(1)+' mm',color:'#f97316'},
   {kind:'dim',from:[-1.14,1.08,0],to:[d.hub,1.08,0],offset:22,label:'실제 이동 '+(20*d.shift).toFixed(1)+' mm',color:'#2dd4bf'}
  ];
 },
 graph(d){
   const X=x=>162+65*x;
   const bar=(a,b,y,h,c)=>'<rect x="'+X(a)+'" y="'+y+'" height="'+h+'" width="'+((b-a)*65)+'" fill="'+c+'"/>';
   return graph('축을 따라 본 조립 위치 · 단면',bar(-2.03,-1.14,123,72,muted)+bar(-1.14,.42,155,40,muted)+bar(.42,.61,149,46,muted)+
    bar(.61,.96,142,53,muted)+bar(-1.06,.36,154-65*(d.key-.34)-21,21,amber)+
    bar(d.hub,d.hub+1.56,94,35,mint)+(!d.i?bar(d.ring,d.ring+.15,104,43,red):'')+
    text(61,54,'축 어깨',muted)+text(141,54,'키',amber)+text(218,54,'허브',mint)+(!d.i?text(323,54,'멈춤링',red):''),
    '위치 관계가 잘 보이도록 각 부품의 높이와 틈을 확대했습니다.')
 },
 draw(root,ctx){
   const stack=group(root),hub=group(stack,'hub'),shaft=group(stack,'shaft');
   const body=(g,id,profile,length,x,c)=>{
      const o=mesh(g,id,new T.ExtrudeGeometry(profile,{depth:length,bevelEnabled:false,curveSegments:56}),c,x,0,0);o.rotation.y=PI/2;return o
   };
   const profile=(o,r,h,w)=>{
     const a=Math.acos(w/r);o.absarc(0,0,r,PI-a,tau+a,false);o.lineTo(w,h);o.lineTo(-w,h);o.closePath();return o
   };
   body(shaft,'shaft',profile(new T.Shape(),.51,.34,.18),1.56,-1.14,steel);
   for(const [a,b,r] of [[-2.49,-1.14,.75],[.42,.61,.435],[.61,.96,.51]]){
      cyl(shaft,'shaft',r,b-a,steel,(a+b)/2,0,0).rotation.z=PI/2
   }
   const key=box(stack,'key',1.42,.31,.36,gold,-.35,0,0);
   const disk=new T.Shape();disk.absarc(0,0,.994,0,tau,false);
   disk.holes.push(profile(new T.Path(),.515,.703,.18));
   body(hub,'hub',disk,1.56,0,metal(teal,.49));
   box(hub,'hub',1.55,.027,.062,blue,.78,.992,0);
   let ring;
   if(!ctx.variantIndex){
     const C=new T.Shape();C.absarc(0,0,.685,.25,tau-.25,false);C.absarc(0,0,.437,tau-.25,.25,true);C.closePath();
     ring=body(stack,'ring',C,.15,0,hot)
   }
   box(root,null,6.2,.18,1.9,ink,.45,-1.18,0);
   box(root,null,.80,.334,1.1,ink,-1.85,-.923,0);
   box(root,null,2.60,.09,1.1,ink,1.05,-1.045,0);
   box(root,null,.24,3.10,.28,ink,-2.25,.46,-.92);
   box(root,null,2.14,.18,.28,ink,-1.30,2.01,-.92);
   box(root,null,.28,.18,1.06,ink,-.35,2.01,-.39);
   const keyRam=rod(root,null,.075,steel);
   let ringRam=null;
   if(!ctx.variantIndex){
     box(root,null,.24,1.18,1.75,ink,3.42,-.50,0);
     ringRam=rod(root,null,.06,steel);
   }
   const pull=vector(root,'hub',hot);
   return {move(d){
     key.position.y=d.key+.155;hub.position.x=d.hub;
     if(ring){ring.position.x=d.ring;ring.scale.x=ring.scale.y=d.r/.437}
     stack.rotation.x=d.phi;
     keyRam.link([-.35,1.918,0],[-.35,d.p<=.21?d.key+.315:1.45,0]);
     if(ringRam){const rz=.56*(d.r/.437),rx=d.p<=.72?d.ring+.155:lerp(d.ring+.155,3.12,ease(d.p,.72,.74));ringRam.link([3.296,0,rz],[rx,0,rz])}
     pull.link([d.hub+1.56,0,.86],[d.hub+1.56+d.travel*1.36,0,.86])
   },points:d=>({shaft:[-1.84,.42,.57],key:[-.33,(d.key+.22)*cos(d.phi),(d.key+.22)*sin(d.phi)],hub:[d.hub+1,-.52,.76],...(d.i?{}:{ring:[d.ring+.08,0,.61]})})}
 },
 focus:d=>[.45,.71,.9,1.81,.68,.22,.35,.17,.12,'오른쪽 축 홈',d.i?'키가 있어도 축 홈이 비어 있습니다. 허브의 오른쪽 면을 추적하세요.':'링이 오므라들어 축 홈에 안착합니다. 올바르게 들어가야 축력에 저항합니다.']
});
