lesson(14,{
 en:'A liquid in steady rigid rotation',view:[2.37,3.36,7.38],
 views:[['bowl','자유표면'],['slice','반경에 따른 높이']],
 controls:[['omega','각속도',.5,4,.1,3.2,'rad/s']],shared:['omega'],
 parts:{surface:['자유표면','공기와 만나는 수면입니다. 회전축에서 같은 거리의 점은 높이가 같습니다.'],tank:['원통 용기','투명한 벽과 어두운 밑판입니다.'],datum:['평균 수위','움직이기 전 수면 높이입니다. 부피를 유지하면 평균 수위가 같습니다.'],marker:['표점과 수심 눈금','단면의 이동 눈금은 각 위치의 수심을 나타냅니다. 같은 각속도로 돌아도 바깥 표점이 더 긴 거리를 이동합니다.']},
 events:[[0,'정상 상태','바닥과 물의 각속도가 같아진 뒤입니다. 자유표면 탭에서는 두 표점, 단면 탭에서는 이동하는 수심 눈금을 보세요.'],[.24,'같은 각속도','자유표면의 두 표점은 함께 회전합니다. 단면에서는 왼쪽 벽에서부터 수심을 잽니다.'],[.47,'같은 부피','평균 수위에서 가장자리까지의 높이와 중앙까지의 깊이를 비교하세요.'],[.79,'각속도 바꾸기','회전 각속도를 두 배로 올리면 중앙과 가장자리의 수면 높이 차는 네 배입니다.']],
 notes:['수면에서 기울기는 ω²r/g입니다. 체적을 보존하면 기준 높이에 대한 수면 위치는 ω²(2r²−R²)/(4g)입니다.','중앙이 낮아지고 벽에서 높아집니다. 높이가 일정한 원의 반지름은 R/√2입니다.','중앙은 가장자리의 상승량과 같은 거리만큼 내려갑니다.','반지름 1 m, 평균 깊이 0.9 m, 중력가속도 9.81 m/s²인 원통입니다. 각속도를 조절하면 새 정상 상태로 바뀝니다. 가속 중인 과도 유동은 생략했습니다.'],
 calc(p,P,i,cut){return {a:4*P.omega*p,h:P.omega**2/(4*9.81),cut:!!i,r:2*p-1,w:P.omega}},
 values:d=>[['중앙 수심',(.9-d.h).toFixed(3)+' m'],['벽 수심',(.9+d.h).toFixed(3)+' m'],['높이 차',(2*d.h).toFixed(3)+' m'],d.cut?['눈금 수심',(.9+d.h*(2*d.r*d.r-1)).toFixed(3)+' m']:['수량',(PI*.9).toFixed(3)+' m³']],
 annotations(d,_s,st){
   const idx=st?.index??0,R=1.68,y=v=>.21+R*v;
   if(idx===0)return [
     {kind:'datum',baseFrom:[-R,.21,0],baseTo:[R,.21,0],label:'평균 수위 기준선',color:'#f59e0b'},
     {kind:'dim',from:[0,.21,0],to:[R,.21,0],offset:24,label:'반경 R=1.0 m',color:'#38bdf8'}
   ];
   if(idx===1)return [
     {kind:'vector',from:[.84*R*cos(d.a),y(d.h*.41)+.15,-.84*R*sin(d.a)],to:[.84*R*cos(d.a)-.55*sin(d.a),y(d.h*.41)+.15,-.84*R*sin(d.a)-.55*cos(d.a)],label:'ω='+d.w.toFixed(1)+' rad/s',color:'#2dd4bf'},
     {kind:'dim',from:[0,y(-d.h),0],to:[0,.21,0],offset:24,label:'중앙 하강 '+(d.h*100).toFixed(1)+' cm',color:'#f97316'}
   ];
   if(idx===2)return [
     {kind:'dim',from:[0,y(-d.h),0],to:[0,.21,0],offset:-24,label:'−h = −'+(d.h*100).toFixed(1)+' cm',color:'#38bdf8'},
     {kind:'dim',from:[R,.21,0],to:[R,y(d.h),0],offset:24,label:'+h = +'+(d.h*100).toFixed(1)+' cm',color:'#2dd4bf'}
   ];
   return [
     {kind:'dim',from:[R,y(-d.h),0],to:[R,y(d.h),0],offset:28,label:'수면차 2h='+(2*d.h*100).toFixed(1)+' cm',color:'#f59e0b'},
     {kind:'datum',baseFrom:[-R,.21,0],baseTo:[R,.21,0],label:'체적 보존 ω²R²/2g',color:'#38bdf8'}
   ];
 },
 graph(d){
  const X=t=>210+t*151,Y=h=>130-185*h;
  return graph('회전축을 지나는 수직 단면',path([[59,43],[59,220],[361,220],[361,43]])+
   path([[59,130],[361,130]],amber,1.5,'5 3')+text(99,63,'평균 수위',amber)+
   (d.cut?dot(X(d.r),Y(d.h*(2*d.r*d.r-1)),red,5):'')+path([[210,40],[210,226]],muted,1,'2 4')+curve(100,s=>[X(2*s-1),Y(d.h*(2*(2*s-1)**2-1))],mint,2.6)+
   [-1,0,1].map(t=>dot(X(t),Y(d.h*(t?1:-1)),mint)).join('')+text(209,48,'회전축')+text(210,214,'중앙 하강 '+(d.h*1000).toFixed(1)+' mm',mint),'수평·수직 축척이 다릅니다. 점선은 평균 수위입니다.')
 },
 focus:d=>d.cut?[.23,.51,.81,1.22,0,.125,0,.06,0,'중앙과 양 끝','금색 선의 높이는 회전 전 수위입니다. 두 끝에서 오른 만큼 가운데가 내려갔습니다.']:[.17,.47,.78,1.13,.3,.91,0,.09,0,'같은 시간에 도는 각','두 점이 한 바퀴 도는 시간은 같습니다. 축에서 먼 점은 같은 시간 동안 더 긴 호를 지납니다.'],
 draw(root){
   const R=1.68,y=d=>.21+R*d;
   const bottom=cyl(root,'tank',R+.068,.14,blue,0,y(-.9)-.07,0);
   const surface=patch(root,'surface',24,96,metal(0x0985af,.81));
   const shell=patch(root,'tank',1,96,metal(0x6992ad,.15)),side=patch(root,'surface',1,96,metal(0x1786bf,.52));
   const face=patch(root,'surface',80,1,metal(0x1b86b0,.8));
   const top=trace(root,'tank',120,blue),datum=rod(root,'datum',.014,gold);
   const ring=trace(root,'datum',120,gold),axis=rod(root,'tank',.012,steel,[0,-1.30,0],[0,1.36,0]);
   const beads=[ball(root,'marker',.077,gold),ball(root,'marker',.077,hot)];
   const pointer=rod(root,'marker',.017,blue);
   const gauge=rod(root,'marker',.022,blue),cap=ball(root,'marker',.061,hot);
   [datum,pointer,gauge,cap,...beads].forEach(o=>{o.userData.noCollision=true});
   const fan=times(8,()=>rod(root,'tank',.016,steel));
   return {move(d){
    const z=r=>y(d.h*(2*r*r-1)),theta=u=>(d.cut?PI:tau)*u;
    const P=(r,a,h)=>[r*R*cos(a),h,-r*R*sin(a)];
    surface.plot((r,u)=>P(r,theta(u),z(r)));
    side.plot((t,u)=>P(1,theta(u),lerp(y(-.9),z(1),t)));
    shell.plot((t,u)=>P(1.019,theta(u),lerp(y(-.9),1.22,t)));
    top.plot(u=>P(1.019,theta(u),1.22));ring.plot(u=>P(1.026,theta(u),.21));
    face.visible=datum.visible=d.cut;
    face.plot((t,u)=>[R*(2*t-1),lerp(y(-.9),z(2*t-1),u),0]);
    datum.link([-R,.21,.022],[R,.21,.022]);
    for(const [k,b] of beads.entries()){
      const r=k?.84:.35;
      b.visible=!d.cut;
      b.position.set(...P(r,d.a,z(r)+.042))
    }
    gauge.visible=cap.visible=d.cut;
    cap.position.set(d.r*R,z(d.r),.05);
    gauge.link([R*d.r,y(-.9),.05],cap.position.toArray());
    pointer.visible=beads[0].visible;
    if(pointer.visible)pointer.link(P(0,d.a,z(0)+.048),P(.84,d.a,z(.84)+.048));
    fan.forEach((o,i)=>o.link(P(.80,d.a+i*PI/4,y(-.9)+.006),P(1.035,d.a+i*PI/4,y(-.9)+.006)));
   },points:d=>({tank:[1.67,-.53,0],surface:[-.76,.21,-.95],datum:[-1.48,.21,.02],marker:(d.cut?cap:beads[1]).position.toArray()})}
 }
});
