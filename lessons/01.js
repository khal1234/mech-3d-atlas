lesson(1,{
 en:'Reciprocating screw injection cycle',view:[3.75,3.05,9.12],target:[-.13,.03,0],period:17,
 views:[['full','공동을 모두 채움',{},['ratio']],['short','계량량 부족']],
 controls:[['ratio','부족 조건 계량률',35,90,5,65,'%'],['size','제품 지름',28,38,2,36,'mm']],shared:['size'],
 parts:{screw:['왕복 스크루','회전하며 후퇴하는 계량과 회전을 멈추고 미는 사출을 구분합니다.'],melt:['용융 수지','진한 주황색이 스크루 앞에 모였다가 노즐을 통해 이동합니다.'],mold:['금형','왼쪽은 고정 측, 오른쪽은 가동 측입니다.'],part:['성형품','원판 중심에 직접 연결된 게이트를 통해 둘레로 충전됩니다.'],pin:['이젝터 핀','가동 측이 충분히 후퇴한 뒤에만 핀이 제품을 밀어냅니다.']},
 events:[[0,'계량과 후퇴','나선이 돌면서 왼쪽으로 물러납니다. 앞쪽에 모이는 주황색 수지를 보세요.'],[.25,'사출','회전은 멈추고 스크루만 직선으로 전진합니다. 원판의 중심에서 바깥으로 수지가 퍼집니다.'],[.5,'보압과 게이트 동결','충전이 끝나면 압력을 유지합니다. 게이트가 굳은 뒤에는 수지를 더 보낼 수 없습니다.'],[.66,'냉각 후 취출','가동 측이 먼저 벌어집니다. 제품이 고정 측에서 떨어진 다음 핀이 밀고 제품이 빠집니다.']],
 notes:['계량 중 회전하는 스크루는 용융 수지를 앞으로 보내며 후퇴합니다. 사출 중에는 역류를 막고 앞에 모인 수지를 밀어 넣습니다.','회전만 계속하는 연속 압출과 다릅니다. 보압 구간의 압축과 냉각 수축은 이 모형에서 계산하지 않습니다.','부족 조건에서는 정해진 전진 거리만큼 모두 밀어도 원판 외곽을 채울 수 없습니다.','중앙 게이트와 일정 두께 원판의 체적 모형입니다. 노즐과 유로는 미리 채워져 있고 쿠션이 남습니다. 밸브, 가열대, 냉각 회로, 중력 낙하 시간은 단순화했습니다.'],
 calc(p,P,i){
   const f=i?P.ratio/100:1,r=P.size/40,h=.215,A=.49**2,stroke=h*r*r*f/A;
   const meter=ease(p,0,.23),shot=ease(p,.25,.49),fill=shot*f,screw=-.71-stroke*(meter-shot),
      open=1.73*(ease(p,.665,.78)-ease(p,.935,1)),pin=.53*(ease(p,.79,.846)-ease(p,.874,.927)),
      fall=ease(p,.85,.936),x=.18+open-(p>.85?.53:pin);
   return {p,r,h,meter,shot,fill,stroke,screw,open,pin,fall,x,gate:p>=.595&&p<.92,phase:p<.24?'계량':p<.49?'사출':p<.595?'보압':p<.665?'게이트 동결':p<.79?'형 개방':p<.935?'취출':'형 닫힘'}
 },
 values:d=>[['단계',d.phase],['계량 행정',(20*d.stroke).toFixed(1)+' mm'],['현재 후퇴량',(20*(-.71-d.screw)).toFixed(2)+' mm'],['원판 충전율',(100*d.fill).toFixed(1)+'%']],
 annotations(d,_s,st){
   const idx=st?.index??0,stMm=(20*(-.71-d.screw)).toFixed(1),dMm=(40*d.r).toFixed(0);
   if(idx===0)return [
     {kind:'dim',from:[d.screw-.065,.62,0],to:[-.54,.62,0],offset:24,label:'계량 쿠션 '+stMm+' mm',color:'#f59e0b'},
     {kind:'vector',from:[d.screw-1.15,.58,0],to:[d.screw-1.85,.58,0],label:'스크루 후퇴·회전',color:'#38bdf8'}
   ];
   if(idx===1)return [
     {kind:'vector',from:[d.screw-1.75,.58,0],to:[d.screw-.95,.58,0],label:'사출 전진 행정',color:'#f97316'},
     {kind:'dim',from:[.18,-d.r,0],to:[.18,d.r,0],offset:26,label:'충전 '+(100*d.fill).toFixed(0)+'% · Ø'+dMm,color:'#2dd4bf'}
   ];
   if(idx===2)return [
     {kind:'pin',at:[.10,.08,0],label:d.gate?'게이트 동결 완료':'보압 유지 구간',color:d.gate?'#2dd4bf':'#f97316'},
     {kind:'dim',from:[.18,-d.r,0],to:[.18,d.r,0],offset:28,label:'원판 외경 '+dMm+' mm',color:'#38bdf8'}
   ];
   return [
     {kind:'dim',from:[.18,1.15,0],to:[.18+d.open,1.15,0],offset:22,label:'형 개방 '+(20*d.open).toFixed(0)+' mm',color:'#2dd4bf'},
     {kind:'vector',from:[.82+d.open,.16,0],to:[.26+d.open-d.pin,.16,0],label:'이젝터 취출',color:'#f59e0b'}
   ];
 },
 graph(d){
   const r=89*d.r;
   return graph('게이트 쪽에서 본 원판 공동',dot(209,134,muted,r+2)+dot(209,134,'#11283c',r)+dot(209,134,d.gate?mint:amber,r*sqrt(d.fill))+dot(209,134,d.gate?ice:red,5),
    '중앙에서 퍼지는 원판 면적이 스크루가 밀어낸 부피에 비례합니다.')
 },
 focus:d=>[.37,.596,.734,1.99,-.11,.085,.12,0,0,'게이트가 굳는 순간','중앙의 작은 통로가 청록색으로 바뀌면 보압에 의한 추가 공급이 끝납니다.'],
 draw(root,ctx){
   const screw=auger(root,'screw',-2.17,-.065,.465,()=>.259,.483);
   cyl(screw,'screw',.49,.065,blue,-.0325,0,0).rotation.z=PI/2;
   sleeveX(root,'mold',-2.88,-.54,.49,.637,steel);
   sleeveX(root,'mold',-.54,-.02,.084,.25,blue);
   sleeveX(root,'mold',-.02,.18,.084,1.32,steel);
   box(root,'mold',8.65,.18,.46,ink,-.68,-1.41,-1.19);
   box(root,'mold',5.22,.18,1.22,ink,-2.40,-1.41,-.35);
   box(root,'mold',3.1,.68,.64,ink,-2.20,-.98,-.32);
   // Rear thrust bearing flange & hydraulic injection cylinder housing closing the screw force loop
   box(root,'mold',.28,1.46,1.16,ink,-3.89,-.59,-.20);
   box(root,'mold',.92,.50,.68,ink,-4.49,-1.07,-.20);
   sleeveX(root,'mold',-4.95,-3.75,.52,.66,blue);
   mesh(root,'mold',new T.CylinderGeometry(.66,.66,.16,40),ink,-4.95,0,0).rotation.z=PI/2;
   mesh(root,'mold',new T.LatheGeometry([[.496,-3.75],[.637,-3.75],[.637,-.54],[.25,-.02],[1.32,-.02],[1.32,.178],[.09,-.02],[.09,-.54],[.496,-.54],[.496,-3.75]].map(v=>new T.Vector2(...v)),48,PI/2,PI),steel).rotation.z=-PI/2;
   [-1.06,1.06].forEach(y=>{const tb=cyl(root,'mold',.07,3.44,silver,1.75,y,-.88);tb.rotation.z=PI/2});
   box(root,'mold',.22,2.64,1.10,ink,3.46,0,-.88);
   const melt=cyl(root,'melt',.488,1,hot),runner=cyl(root,'melt',.083,.56,hot,-.26,0,0);
   const gate=cyl(root,'melt',.083,.16,hot,.10,0,0);
   for(const o of [melt,runner,gate])o.rotation.z=PI/2;
   const frame=group(root),r=ctx.params.size/40;
   sleeveX(frame,'mold',.18,.395,r,1.32,teal);
   sleeveX(frame,'mold',.395,.82,.17,1.32,teal);
   mesh(frame,'mold',new T.LatheGeometry([[r+.004,.18],[1.32,.18],[1.32,.82],[.176,.82],[.176,.396],[r+.004,.396],[r+.004,.18]].map(v=>new T.Vector2(...v)),48,PI/2,PI),teal).rotation.z=-PI/2;
   [-1.06,1.06].forEach(y=>{
     box(frame,'mold',.42,.22,.22,teal,.60,y,-.64);
     attach(frame,CAD.tubeHollow(.13,.078,.42,'die',{axis:'x',segs:24,partId:'mold'}),'mold',.60,y,-.88);
   });
   const pin=cyl(frame,'pin',.168,1.09,blue);pin.rotation.z=PI/2;
   const part=sleeveX(root,'part',-.1075,.1075,0,1,gold);
   mesh(part,'part',new T.CylinderGeometry(1,1,.21,48,1,false,PI/2,PI),gold).rotation.z=-PI/2;
   return {move(d){
     screw.position.x=d.screw;screw.rotation.x=-tau*3.54*d.meter;
     frame.position.x=d.open;pin.position.x=.395+1.09/2-d.pin;
     melt.scale.y=-.54-d.screw;melt.position.x=(d.screw-.54)/2;
     gate.material.color.set(d.gate?teal:hot);
     part.visible=d.fill>0&&d.fall<1;
     part.children.forEach(o=>o.material.color.set(gold).lerp(new T.Color(cold),ease(d.p,.49,.67)));
     part.scale.y=part.scale.z=d.r*sqrt(d.fill);part.position.set(d.x+.1075,-3.36*d.fall,0)
   },points:d=>({screw:[d.screw-1.55,.45,.18],melt:[(d.screw-.54)/2,.36,.52],mold:[.4+d.open,1.25,0],pin:[1.15+d.open-d.pin,.28,.16],...(part.visible?{part:[d.x,-.18-3.36*d.fall,d.r*.88*sqrt(d.fill)]}:{})})}
 },rebuild:true
});
