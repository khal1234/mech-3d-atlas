lesson(36,{
 en:'Radiation shield between gray plates',view:[4.21,2.64,7.63],
 views:[['screen','복사 차폐판 1장'],['open','두 판 직접 교환',{},['e']]],
 controls:[['temp','고온판 온도',450,900,25,650,'K'],['e','차폐판 방사율',.05,.95,.05,.15,'']],shared:['temp'],
 parts:{hot:['고온판','방사율 0.8입니다. 고온판 쪽에서 나오는 경로의 예를 금색 점으로 표시했습니다.'],cold:['저온판','300 K, 방사율 0.6입니다. 저온판에서도 복사가 나옵니다.'],shield:['불투명 차폐판','양쪽 면이 같은 온도인 얇은 차폐판입니다. 입사한 복사를 반사하거나 흡수하고 양쪽으로 방출합니다.'],wave:['복사 경로','한 점이 차폐판을 관통하지 않습니다. 색에 따라 서로 다른 면에서 나온 경로입니다.']},
 events:[[0,'고온판과 저온판','서로 마주 보는 면의 한 지점에서 복사 경로를 따라갑니다.'],[.34,'첫 도달','차폐판이 있으면 금색 경로는 앞면에서 끝납니다. 차폐판이 없으면 저온판을 향해 계속 나아갑니다.'],[.56,'반대쪽 면','가운데 판이 있다면 다른 높이에서 출발한 주황색 점을 보세요. 반대쪽 면에서도 열을 방출합니다.'],[.84,'양방향 교환','저온판에서도 파란 점이 출발합니다. 순열유속은 주고받는 열의 차입니다.']],
 notes:['단위 면적당 순복사 열유속은 σ(T₁⁴−T₂⁴)를 복사저항 계수의 합으로 나눈 값입니다. 두 면 사이 계수는 1/ε₁ + 1/ε₂ − 1입니다.','불투명한 차폐판을 통과하는 광선은 없습니다. 정상상태에서는 차폐판이 양쪽과 주고받는 순에너지가 평형입니다.','고온판과 차폐판 앞면, 차폐판 뒷면과 저온판이 각각 복사로 열을 교환합니다. 두 구간의 순열유속은 같습니다.','진공에서 무한히 넓은 평행 확산 회색판, 차폐판 내부 온도차와 가장자리 손실은 무시했습니다. 점의 개수나 재생 순서는 광속·복사량·예열 시간을 나타내지 않습니다.'],
 calc(p,P,i){
   const a=P.temp**4,b=300**4,R=1/.8+1/.6-1,L=1/.8+1/P.e-1,U=1/P.e+1/.6-1;
   const Q=5.670374419e-8*(a-b);
   return {p,T:P.temp,Tm:((a*U+b*L)/(L+U))**.25,L,U,on:!i,q:Q/(i?R:L+U),ref:Q/R,e:P.e}
 },
 values:d=>[['순열유속',(d.q/1000).toFixed(2)+' kW/m²'],['직접 교환 대비',(100*d.q/d.ref).toFixed(1)+'%'],['차폐판 온도',d.on?d.Tm.toFixed(1)+' K':'없음']],
 annotations(d,_s,stageInfo){
  const idx=stageInfo?.index??0;
  const pct=(100*d.q/d.ref).toFixed(1);
  if(idx===0)return[
   {kind:'dim',from:[-2.17,1.58,0],to:[2.17,1.58,0],offset:24,label:'평행 대향판',color:'#38bdf8'},
   {kind:'datum',baseFrom:[-2.17,-1.4,0],baseTo:[-2.17,1.4,0],label:'고온 '+d.T+' K (ε₁=0.8)',color:'#f97316'}
  ];
  if(idx===1)return[
   {kind:'vector',from:[-1.95,.6,.2],to:[d.on?-.15:.95,.4,.2],label:d.on?'차폐판에서 차단':'직접 복사 통과',color:'#f59e0b'},
   {kind:'datum',baseFrom:[0,-1.4,.1],baseTo:[0,1.4,.1],label:d.on?'차폐판 ε₃='+d.e.toFixed(2):'차폐 없음',color:'#2dd4bf'}
  ];
  if(idx===2)return[
   {kind:'vector',from:[d.on?.15:-.8,-.3,.2],to:[2.0,.1,.2],label:d.on?'뒷면 재방출 q':'직접 복사 q',color:'#f97316'},
   {kind:'pin',at:[0,.95,.25],label:d.on?'Tₘ='+d.Tm.toFixed(0)+' K':'저항 '+(1/.8+1/.6-1).toFixed(2),color:'#2dd4bf'}
  ];
  return[
   {kind:'vector',from:[2.0,.65,.2],to:[d.on?.2:-.8,.45,.2],label:'저온판 복사 300 K',color:'#38bdf8'},
   {kind:'dim',from:[-2.17,-1.55,0],to:[2.17,-1.55,0],offset:-24,label:'열유속 '+pct+'%',color:'#f59e0b'}
  ];
 },
 graph(d){
   const x=48+324*d.L/(d.L+d.U),y=59+129*d.L/(d.L+d.U);
   return graph('복사저항 계수와 절대온도의 네제곱',path([[48,48],[48,188],[379,188]])+
     text(48,42,d.T+' K',red)+text(370,210,'300 K',ice)+
     path([[48,59],[372,188]],amber,2.5)+dot(48,59,red)+dot(372,188,ice)+
     (d.on?path([[x,188],[x,y]],mint,1.4,'4 3')+dot(x,y,mint)+text(x,y-18,d.Tm.toFixed(1)+' K',mint)+
       text((48+x)/2,211,d.L.toFixed(2),mint)+text((x+372)/2,211,d.U.toFixed(2),mint):text(207,211,(1/.8+1/.6-1).toFixed(2),mint)),'가로축은 각 조건의 전체 저항 계수에 맞췄습니다.')
 },
 focus:d=>d.on?[.24,.49,.76,1.41,.012,.178,0,.07,.18,'차폐판 양면의 차이','금색 선이 닿은 점과 주황색 선이 나온 점은 서로 다릅니다. 가운데 판을 통과한 광선은 없습니다.']:[.27,.55,.85,1.21,.17,.21,0,0,0,'차폐판이 없는 두 표면','고온판을 출발한 점이 중간에서 끊기지 않습니다. 저온판에서도 복사가 나오므로 두 방향의 차가 순열유속입니다.'],
 draw(root,ctx){
   const on=!ctx.variantIndex,hotPlate=box(root,'hot',.14,2.85,2.36,hot,-2.17,0,0);
   box(root,'cold',.14,2.85,2.36,cold,2.17,0,0);
   const faces=on?[-1,1].map(s=>box(root,'shield',.06,2.85,2.36,steel,s*.03,0,0)):[];
   const packets=(on?[
    [0,.34,[-2.1,.94,.36],[-.06,.57,.25],0xc67a02],
    [.34,.64,[-.06,.57,.25],[-2.1,-.1,.82],0xc67a02],
    [.41,.8,[.06,-.6,-.43],[2.1,.37,.67],hot],
    [.60,.92,[-.06,-1,.35],[-2.1,-.74,-.6],hot],
    [.68,1,[2.1,.75,.18],[.06,.15,.79],cold]
   ]:[[0,.62,[-2.1,.94,.36],[2.1,-.36,.13],0xc67a02],[.36,1,[2.1,.76,-.41],[-2.1,-.71,-.23],cold]])
   .map(([a,b,S,E,c])=>({a,b,S,E,photon:ball(root,'wave',.075,c),ray:rod(root,'wave',.018,c)}));
   return {move(d){
    hotPlate.material.color.setHSL(.061-(d.T-450)*.00008,.83,.46);
    faces.forEach(o=>o.material.color.setHSL(.56,.17,.79-d.e*.5));
    packets.forEach(({a,b,S,E,ray,photon})=>{
      const x=S.map((q,j)=>lerp(q,E[j],sat((d.p-a)/(b-a))));
      photon.position.set(...x);photon.visible=d.p>=a&&d.p<b;
      ray.link(S,x);
    })
   },points:()=>({hot:[-2.1,.78,.76],cold:[2.1,.78,.76],shield:on?[.06,.88,.8]:null,wave:packets.find(o=>o.photon.visible)?.photon.position.toArray()})}
 }
});
