lesson(2,{
 en:'Tube drawing · sizing the bore',view:[2.78,3.24,12.15],target:[1.38,-.18,-.25],span:7.95,
 views:[['plug','고정 플러그 인발'],['sink','플러그 없는 인발',{},['plug']]],
 controls:[['plug','플러그 지름',10,12,.5,11,'mm'],['speed','입구 속도 v_1',4,10,1,6,'mm/s']],shared:['speed'],
 parts:{
  tube:['인발관','유한 길이 원소재 관으로, 스웨이징(포인팅)한 선단부가 출구 캐리지에 물려 오른쪽으로 인발됩니다.'],
  die:['다이 · 반력 격벽','수직 반력 격벽에 지지되어 인발 추력을 버티며 출구 바깥지름 15 mm를 결정합니다.'],
  plug:['고정 플러그 · 지지봉','후방 고정대에 인장 지지된 심봉 끝에 매달려 다이 목 안쪽 내경을 정밀하게 제한합니다.'],
  puller:['인발 캐리지 · 물림 조','베드 레일을 따라 주행하며 포인팅된 관 선단을 물고 출구 속도 v_2로 당기는 구동 장치입니다.'],
  band:['재료점(금색 띠)','동일 체적의 금속 미소 구간입니다. 단면적 감소 비율(A_0/A_f)만큼 출구에서 길어지고 빨라집니다.']
 },
 events:[
  [0,'선단 물림 · 캐리지 견인','후방 고정대 앞 지지봉에 끼운 원소재 관의 포인팅 선단을 출구 인발 캐리지 물림 조가 잡고 오른쪽으로 당깁니다.','puller'],
  [.28,'다이 입구 외경 축소','관이 반력 격벽에 지지된 청록 다이 테이퍼로 진입하며 외경이 20 mm에서 15 mm로 줄어듭니다.','die'],
  [.48,'내경과 벽 두께 결정','청록 다이는 외경(15 mm)을, 고정 플러그는 내경을 구속해 벽 두께 t를 확정합니다.',s=>s.variantIndex?'die':'plug'],
  [.74,'체적 보존 · 출구 신장','단면적이 줄어든 비율(A_0/A_f)만큼 금색 띠가 길어지고 캐리지 견인 속도 v_2도 빨라집니다.','band']
 ],
 notes:[
  '직선 인발 벤치(drawbench)의 고정 플러그 인발은 후방 고정대에 매단 심봉 지지봉 위로 유한 길이 원소재 관을 끼운 뒤, 다이를 통과시킨 포인팅 선단부를 출구 인발 캐리지(물림 조)로 잡고 당기는 공정입니다. 다이 반력 격벽과 후방 고정대, 베드 프레임이 닫힌 힘 평형을 이룹니다.',
  '플러그 없는 인발(튜브 싱킹)은 내부 공구 없이 외경만 줄이므로 최종 벽 두께를 외경만으로 정할 수 없으며 일반적으로 벽이 소폭 두꺼워져 출구 신장량이 작아집니다.',
  '고정 플러그 지름을 키우면 같은 외경(15 mm)에서 벽 두께 t가 얇아져 출구 단면적 A_f가 작아지고, 체적 유량 보존(A_0 v_1 = A_f v_2)에 의해 캐리지 이동 거리와 출구 속도 v_2가 커집니다.',
  '입구 외경 20 mm, 내경 14 mm 기준입니다. 플러그 없는 인발의 출구 내경 8 mm는 비교용 가정이며 마찰열과 탄성 회복은 생략했습니다.'
 ],
 calc(p,P,i){
   const inner=i?.4:P.plug/20,R=x=>1-.25*sat((x+.85)/1.1),r=x=>.7-(.7-inner)*sat((x+.85)/1.1);
   const A=x=>R(x)**2-r(x)**2,A0=A(-1),Af=A(1);
   function vol(x){
     if(x<=-.85)return (x+.85)*A0;
     const h=min(1.1,x+.85);
     return h/6*(A0+4*A(-.85+h/2)+A(-.85+h))+max(0,x-.25)*Af
   }
   const delta=vol(1.56)-vol(-2.45),v=vol(-2.45)+p*delta;
   const from=q=>{let a=-5.2,b=8.5;for(let j=0;j<36;j++){const m=(a+b)/2;if(vol(m)<q)a=m;else b=m}return (a+b)/2};
   const u=from(v),z=from(v+.156*A0),xTail=-4.55+p*delta/A0,xHead=.68+p*delta/Af;
   return {p,i,R,r,A,A0,Af,u,z,inner,speed:P.speed,vol,from,v,delta,xTail,xHead,X:from(v+.078*A0),elapsed:10*p*delta/(P.speed*A0),V:P.speed*A0/Af}
 },
 values:d=>[
   ['출구 내경',(20*d.inner).toFixed(1)+' mm'],
   ['출구 두께 t',((.75-d.inner)*10).toFixed(2)+' mm'],
   ['출구 속도 v_2',d.V.toFixed(2)+' mm/s'],
   ['띠 길이 L',((d.z-d.u)*10).toFixed(2)+' mm']
 ],
 annotations(d,_s,stageInfo){
   const idx=stageInfo?.index??0;
   const tMm=((.75-d.inner)*10).toFixed(2),dIn=(20*d.inner).toFixed(1),bMm=((d.z-d.u)*10).toFixed(2);
   if(idx===0){
     return [
       {kind:'dim',from:[d.xTail,1.02,0],to:[-.85,1.02,0],offset:24,label:'원소재 외경 20 / 내경 14 mm',color:'#38bdf8'},
       {kind:'vector',from:[d.xHead+.72,.15,-.18],to:[d.xHead+.95+d.V*.052,.15,-.18],drawArrow:false,label:'캐리지 견인 v_2 = '+d.V.toFixed(1)+' mm/s',color:'#f97316'}
     ];
   }
   if(idx===1){
     return [
       {kind:'dim',from:[-1.35,-1.0,0],to:[-1.35,1.0,0],offset:26,label:'입구 외경 20 mm',color:'#38bdf8'},
       {kind:'dim',from:[.82,-.75,0],to:[.82,.75,0],offset:26,label:'출구 외경 15 mm',color:'#2dd4bf'}
     ];
   }
   if(idx===2){
     return [
       {kind:'dim',from:[.34,d.inner,0],to:[.34,.75,0],offset:28,label:'벽 두께 t = '+tMm+' mm',color:'#f59e0b'},
       {kind:'dim',from:[.34,-d.inner,0],to:[.34,d.inner,0],offset:-28,label:'내경 '+dIn+' mm',color:'#2dd4bf'}
     ];
   }
   return [
     {kind:'dim',from:[d.u,.78,0],to:[d.z,.78,0],offset:26,label:'출구 띠 L = '+bMm+' mm',color:'#f59e0b'},
     {kind:'vector',from:[d.xHead+.72,.15,-.18],to:[d.xHead+.95+d.V*.052,.15,-.18],drawArrow:false,label:'v_2 = '+d.V.toFixed(2)+' mm/s',color:'#f97316'}
   ];
 },
 graph(d){
    const ann=(x,r,k)=>dot(x,134,ice,68*k)+dot(x,134,'#112336',68*r);
    return graph('관 벽의 같은 단면 배율 (A_0 → A_f)',ann(105,.7,1)+ann(311,d.inner,.75)+text(105,51,'입구 (v_1)')+text(311,51,'출구 (v_2)')+text(105,224,'20 / 14 mm')+text(311,224,'15 / '+(20*d.inner).toFixed(1)+' mm'),
       '수치는 외경 / 내경입니다. 벽 두께 t는 두 지름 차이의 절반입니다.')
 },
 focus:d=>[.42,.62,.86,1.62,.20,.069,.08,.02,.16,'바깥이 같아도 안쪽은 다릅니다',d.i?'내경은 비교를 위해 8 mm로 가정했습니다.':'고정 플러그와 다이 사이 틈새가 벽 두께와 출구 속도를 결정합니다.'],
 draw(root,ctx){
   function section(id,c,r,R,l,h,count=36){
     const turn=(x,a,t)=>[x,a*cos(t*PI),-a*sin(t*PI)];
     const wall=times(4,j=>patch(root,id,count,j<2?44:1,c));
     const ends=times(2,()=>patch(root,id,1,44,c));
     return (d,L=l,H=h)=>{
       const x=t=>lerp(L,H,t);
       for(const j of [0,1]){
         wall[j].plot((u,v)=>turn(x(u),(j?r:R)(d,x(u)),v));
         wall[j+2].plot((u,v)=>turn(x(u),lerp(r(d,x(u)),R(d,x(u)),v),j));
         ends[j].plot((u,v)=>turn(x(j),lerp(r(d,x(j)),R(d,x(j)),u),v))
       }
     }
   }
   const tubeIn=section('tube',steel,(d,x)=>d.r(x),(d,x)=>d.R(x),-4.55,-.85,1);
   const tubeMid=section('tube',steel,(d,x)=>d.r(x),(d,x)=>d.R(x),-.85,.25,24);
   const tubeOut=section('tube',steel,(d,x)=>d.r(x),(d,x)=>d.R(x),.25,2.5,1);
   // Swaged/pointed front grip tang (local u=0..1 over xHead..xHead+0.42, tapering R: 0.75 -> 0.355 grip neck)
   const tangR=(_d,u)=>u<.38?lerp(.75,.355,u/.38):.355;
   const tangr=(d,u)=>u<.38?lerp(d.inner,.17,u/.38):.17;
   const tubeTang=(()=>{
     const turn=(x,a,t)=>[x,a*cos(t*PI),-a*sin(t*PI)];
     const wall=times(4,j=>patch(root,'tube',10,j<2?36:1,steel));
     const endCap=patch(root,'tube',1,36,steel);
     return d=>{
       const L=d.xHead,H=d.xHead+.42;
       for(const j of [0,1]){
         wall[j].plot((u,v)=>turn(lerp(L,H,u),(j?tangr:tangR)(d,u),v));
         wall[j+2].plot((u,v)=>turn(lerp(L,H,u),lerp(tangr(d,u),tangR(d,u),v),j));
       }
       endCap.plot((u,v)=>turn(H,lerp(tangr(d,1),tangR(d,1),u),v));
     };
   })();

   const die=[[-.85,.25],[.25,.47]].map(([l,h])=>section('die',teal,(d,x)=>d.R(x),()=>1.38,l,h,16));
   const bulkheadRing=section('die',ink,()=>.79,()=>1.44,.47,.62,4);
   // Drawbench longitudinal bed frame, exit-side twin guide rails (top at y = -1.22), inlet V-supports, and central die reaction bolster
   box(root,'die',15.2,.22,1.68,ink,2.35,-1.51,-.62);
   box(root,'die',9.1,.18,.26,silver,5.01,-1.31,-1.25);
   box(root,'die',9.1,.18,.26,silver,5.01,-1.31,.01);
   // Exit drawbench chain drive head / hydraulic end-anchor closing the horizontal tension loop
   box(root,'die',.46,1.88,1.56,ink,9.62,-.46,-.56);
   box(root,'die',.56,.42,.62,blue,9.32,0,-.18);
   const tensionLine=rod(root,'puller',.048,steel,[1.26,0,-.18],[9.32,0,-.18]);
   tensionLine.userData.noCollision=true;
   for(const sx of [-3.4,-1.9])box(root,'die',.28,.40,.88,ink,sx,-1.20,-.46);
   box(root,'die',1.46,.18,.88,ink,-.11,-1.31,-.52);
   box(root,'die',.24,.64,.88,ink,.545,-1.08,-.52);

   let ready=false;
   const mark=times(8,(_)=>{const g=group(root,'band');const faces=times(2,()=>patch(g,'band',8,1,gold));g.traverse(o=>{o.userData.noCollision=true});return {g,faces}});
   const plug=ctx.variantIndex?null:group(root,'plug');
   if(plug){
     box(root,'plug',.26,1.56,.62,ink,-5.05,-.62,-.24);
     rod(plug,'plug',.115,ink,[-5.05,0,0],[-.49,0,0]);
     const nose=mesh(plug,'plug',new T.CylinderGeometry(.88,1,.69,48),blue,-.165,0,0);nose.rotation.z=PI/2;
     cyl(plug,'plug',1,.32,blue,.34,0,0).rotation.z=PI/2;
     mesh(plug,'plug',new T.CylinderGeometry(.25,1,.19,48),blue,.595,0,0).rotation.z=-PI/2;
   }

   // Moving Draw Carriage & Gripper Jaws riding on exit twin guide rails (y = -1.22, z = -1.25 & +0.01) and clamping the R = 0.355 grip neck
   const puller=group(root,'puller');
   box(puller,'puller',.68,.22,1.38,ink,.38,-1.11,-.62);
   box(puller,'puller',.52,1.86,.38,ink,.38,-.09,-1.03);
   box(puller,'puller',.42,.20,.58,ink,.36,.76,-.66);
   box(puller,'puller',.30,.31,.74,blue,.33,.52,-.34);
   box(puller,'puller',.30,.65,.74,blue,.33,-.69,-.34);
   box(puller,'puller',.14,1.18,.56,ink,.55,-.10,-.30);
   const drawRod=cyl(puller,'puller',.075,.68,silver,.92,0,-.18);drawRod.rotation.z=PI/2;
   const arrow=vector(root,'puller',hot);

   return {move(d){
     if(!ready){for(const fn of [tubeMid,...die,bulkheadRing])fn(d);if(plug)for(const v of plug.children.slice(1))v.scale.x=v.scale.z=d.inner;ready=true}
     tubeIn(d,d.xTail,-.85);
     tubeOut(d,.25,d.xHead);
     tubeTang(d);
     puller.position.x=d.xHead;
     tensionLine.link([d.xHead+1.26,0,-.18],[9.32,0,-.18]);
     arrow.link([d.xHead+.72,.15,-.18],[d.xHead+.95+d.V*.052,.15,-.18]);
     mark.forEach(({g,faces},j)=>{
       const wide=j===3?.156:.042,q=d.v+(j-3)*d.A0*.765;
       const a=d.from(q),b=d.from(q+wide*d.A0);g.visible=a>d.xTail+.04&&b<d.xHead-.04;
       if(!g.visible)return;
       faces.forEach((o,k)=>o.plot((t,u)=>{const x=lerp(a,b,t);return [x,(1-2*k)*lerp(d.r(x),d.R(x),u),.004]}))
     })
   },points:d=>({
     tube:[max(-3.6,(d.xTail-.85)*.5),-.72,0],
     die:[-.18,1.26,0],
     ...(d.i?{}:{plug:[.28,.30,.22]}),
     puller:[d.xHead+.38,-.72,.02],
     band:[min(d.xHead-.12,d.X),d.R(d.X),0]
   })}
 },rebuild:true
});
