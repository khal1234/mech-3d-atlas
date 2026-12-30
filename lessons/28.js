lesson(28,{
 en:'Critical section under combined loading',view:[5.9,2.8,7.41],span:5.9,
 views:[['couple','두 토크가 서로 상쇄'],['tip','끝 토크만 작용']],
 controls:[['angle','둘레의 각도',0,360,15,0,'°'],['torque','끝 토크',20,200,10,150,'N·m']],shared:['angle','torque'],
 parts:{shaft:['고정된 축','길이 500 mm, 지름 40 mm입니다.'],slice:['이동 단면','절단면의 위쪽을 0°로 잡습니다.'],marker:['검사점','주황색은 축 방향 수직응력, 청록색은 접선 방향 비틀림 전단응력입니다.'],torque:['토크 위치','금색은 한 쌍의 서로 반대인 토크가 걸리는 두 위치입니다.'],force:['끝단 하중','아래 방향으로 200 N이 작용합니다.']},
 events:[[0,'고정단','굽힘모멘트는 이곳에서 가장 큽니다.'],[.25,'240 mm 앞쪽',s=>s.variantIndex?'지금도 끝의 토크가 전달됩니다. 절단면을 옮겨도 비틀림은 일정합니다.':'이 구간에서 두 외부 토크의 합은 0입니다.'],[.48,'240 mm 뒤쪽',s=>s.variantIndex?'절단면에 작용하는 토크는 전과 같습니다. 굽힘모멘트만 줄어듭니다.':'잘라낸 오른쪽 부분에는 끝의 토크만 남습니다. 굽힘과 비틀림을 한 점에서 합칩니다.'],[.78,'끝단으로 이동','굽힘은 줄지만 끝 토크에 의한 전단응력은 유지됩니다.']],
 notes:['단면의 오른쪽 하중으로 굽힘모멘트와 비틀림모멘트를 구합니다. 표면에서 수직응력과 전단응력을 합쳐 미세스 응력을 비교합니다.','서로 다른 단면에서 구한 두 최대 응력을 한 점에 동시에 대입할 수 없습니다.','중간에 반대 토크를 가하면 등가응력 최대 위치가 고정단에서 중간 토크 오른쪽으로 옮겨 갈 수 있습니다.','원형 등단면 축의 표면 공칭응력입니다. 횡전단과 하중 도입부의 국부 응력집중은 제외합니다. 토크가 뛰는 단면은 오른쪽 극한을 표시합니다.'],
 calc(p,P,i){
   const s=p,theta=P.angle*PI/180,T=P.torque;
   const at=(x,c=cos(theta))=>{
     const M=100*(1-x),Q=i||x>=.48?T:0,sigma=32000*M*c/(PI*40**3),shear=16000*Q/(PI*40**3);
     return {M,Q,sigma,shear,e:hypot(sigma,sqrt(3)*shear)}
   };
   const peak=at(0,1).e>=at(.48,1).e?0:.48;
   return {s,i,at,theta,angle:P.angle,T,...at(s),peak,x:-2.34+4.68*s,cy:cos(theta),cz:sin(theta)}
 },
 values:d=>[['단면 · 각도',(500*d.s).toFixed(0)+' mm · '+d.angle+'°'],['σ / τ',d.sigma.toFixed(1)+' / '+d.shear.toFixed(1)+' MPa'],['등가응력',d.e.toFixed(2)+' MPa'],['전 둘레 최대 위치',d.peak?'240 mm 오른쪽':'고정단']],
 annotations(d,_s,stageInfo){
  const idx=stageInfo?.index??0;
  const posMm=(500*d.s).toFixed(0);
  if(idx===0)return[
   {kind:'datum',baseFrom:[-2.34,-.95,0],baseTo:[-2.34,.95,0],label:'고정단(최대 굽힘)',color:'#38bdf8'},
   {kind:'dim',from:[-2.34,-.82,0],to:[2.34,-.82,0],offset:-24,label:'축 길이 500 mm',color:'#2dd4bf'}
  ];
  if(idx===1)return[
   {kind:'dim',from:[-2.34,.82,0],to:[-2.34+4.68*.48,.82,0],offset:22,label:'중간 토크 240 mm',color:'#f59e0b'},
   {kind:'vector',from:[d.x,.64*d.cy,.64*d.cz],to:[d.x+.45,.64*d.cy,.64*d.cz],drawArrow:false,label:'σ = '+d.sigma.toFixed(1)+' MPa',color:'#f97316'}
  ];
  if(idx===2)return[
   {kind:'vector',from:[d.x,.64*d.cy,.64*d.cz],to:[d.x,.64*d.cy-.35*d.cz,.64*d.cz+.35*d.cy],drawArrow:false,label:'τ = '+d.shear.toFixed(1)+' MPa',color:'#2dd4bf'},
   {kind:'pin',at:[d.x,.64*d.cy,.64*d.cz],label:'등가 '+d.e.toFixed(1)+' MPa',color:'#f59e0b'}
  ];
  return[
   {kind:'vector',from:[2.34,1.56,0],to:[2.34,.63,0],drawArrow:false,label:'끝단 하중 200 N',color:'#f97316'},
   {kind:'datum',baseFrom:[-2.34+4.68*d.peak,-.78,0],baseTo:[-2.34+4.68*d.peak,.78,0],label:d.peak?'위험: 240 mm 우측':'위험: 고정단(0 mm)',color:'#f59e0b'}
  ];
 },
 graph(d){
   const X=x=>39+341*x,Y=v=>214-5.41*v;
   return graph('표면의 미세스 응력 · MPa',path([[39,50],[39,214],[380,214]])+
     [0,10,20,30].map(a=>text(30,Y(a)+3,a,muted,11,'end')).join('')+
     [[1,muted],[d.cy,amber]].map(([c,color])=>path([...times(49,j=>j*.01),.48,...times(52,j=>.49+j*.01)].map((x,j)=>[X(x),Y(d.at(j===48?.48-1e-9:x,c).e)]),color,2.4)).join('')+
     dot(X(d.s),Y(d.e))+text(41,230,'0')+text(X(.48),230,'240')+text(368,230,'500 mm'),
     '금색은 선택한 각도, 회색은 해당 단면의 둘레 최댓값입니다.')
 },
 focus:d=>[.1,.37,.635,1.46,.93,.28,0,.12,0,d.i?'끝 토크만 전달되는 축':'중간에 토크가 작용하는 축',d.i?'절단면을 옮겨도 비틀림 전단응력은 일정합니다. 둘레 각도를 0°에서 90°로 바꾸면 굽힘응력이 사라집니다.':'지금은 단면 오른쪽의 두 토크가 상쇄됩니다. 중간 토크를 지나면 청록색 전단응력이 생깁니다. 둘레 각도 0°와 360°는 같은 점입니다.'],
 draw(root,ctx){
   box(root,'shaft',.28,1.98,1.92,steel,-2.48,0,0);
   const shaft=mesh(root,'shaft',new T.CylinderGeometry(.61,.61,4.68,56,1,true),metal(blue,.38));
   shaft.rotation.z=PI/2;
   const end=mesh(root,'shaft',new T.CircleGeometry(.61,56),metal(blue,.38),2.34,0,0);
   end.rotation.y=PI/2;
   const disc=cyl(root,'slice',.62,.044,blue);disc.rotation.z=PI/2;
   const marker=ball(root,'marker',.081,gold),sig=vector(root,'marker',hot),tauV=vector(root,'marker',teal);
   vector(root,'force',hot,[2.34,1.56,0],[2.34,.63,0]);
   const arrows=[1,...(ctx.variantIndex?[]:[-1])].map(s=>{
     const ring=trace(root,'torque',62,0xe48300),tip=vector(root,'torque',gold);
     return d=>{const r=.81+.12*d.T/200,a=2.4+2*d.T/200;
       const at=t=>[s===1?2.34:-2.34+4.68*.48,r*cos(t*s),r*sin(t*s)];
       ring.plot(u=>at(.38+a*u));tip.link(at(.38+a),at(.67+a))
     }
   });
   return {move(d){
     disc.position.x=d.x;arrows.forEach(f=>f(d));
     const v=[d.x,.64*d.cy,.64*d.cz];marker.position.set(...v);
     const outside=[d.x+.054*abs(d.sigma),v[1],v[2]];sig.link(...(d.sigma>=0?[v,outside]:[outside,v]));
     tauV.link(v,[d.x,v[1]-.052*d.shear*d.cz,v[2]+.052*d.shear*d.cy]);tauV.visible=d.Q>0
   },points:d=>({shaft:[-1.45,-.49,0],slice:[d.x,-.5,0],marker:[d.x,.64*d.cy,.64*d.cz],force:[2.34,1.37,0],torque:[2.34,0,.87]})}
 }
});
