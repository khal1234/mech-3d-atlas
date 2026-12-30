lesson(3,{
 en:'Internal keyway broaching',view:[3.3,2.45,8.28],target:[0,.22,0],span:6.2,
 views:[['six','6개 절삭날'],['three','3개 절삭날']],
 controls:[['depth','최종 홈 깊이',1.2,3,.3,2.4,'mm']],shared:['depth'],
 parts:{part:['구멍이 있는 소재','앞쪽 절반을 잘라 키홈 바닥과 이미 깎인 깊이를 보입니다.'],bush:['안내 부시','공구가 통과할 안내 홈을 남겨 두고 아래에서 받칩니다.'],bar:['브로치','낮은 앞날부터 오른쪽으로 당깁니다. 모든 날이 같은 양만큼 높아집니다.'],edge:['절삭날','금색 날 바로 앞은 이전 날이 가공한 면입니다.'],cut:['가공한 키홈','각 날이 통과한 부분만 홈 바닥이 높아집니다.']},
 events:[[0,'낮은 앞날 진입','소재는 고정되어 있습니다. 낮은 날부터 오른쪽으로 들어갑니다.'],[.23,'첫 절삭','입구에서 시작한 홈이 날을 따라 길어집니다.'],[.48,'날당 상승량','홈 안쪽 단차만큼 다음 날이 더 깎습니다. 먼저 지나간 날이 만든 빈 공간을 중복해서 세지 않습니다.'],[.84,'마지막 날 통과','오른쪽 출구가 최종 깊이에 도달해야 홈 전체가 완성됩니다.']],
 notes:['원래 구멍의 가장 높은 점에서부터 홈 깊이를 잽니다. 최종 깊이를 절삭날 수로 나눈 값이 이 등분 설계의 날당 상승량입니다.','공구가 움직인 거리와 소재에서 제거한 깊이는 서로 수직인 양입니다.','최종 깊이를 같게 두고 절삭날을 줄이면 한 날이 담당하는 높이가 커집니다.','단일 키홈을 당겨 가공하는 절개도입니다. 안내 홈과 날끝 높이를 확대했습니다. 가공 여유, 다듬질날, 칩의 말림은 제외했습니다.'],
 calc(p,P,i){
   const N=i?3:6,L=1.04,pitch=2.25/(N-1),rise=P.depth/N,lead=lerp(-1.24,3.76,p),x=j=>lead-pitch*j,h=j=>.76+.132*rise*(j+1);
   const reached=t=>times(N,j=>+(x(j)>=t)).reduce((a,b)=>a+b,0),depth=t=>rise*reached(t);
   return {p,N,L,pitch,rise,lead,x,h,reached,depth}
 },
 values:d=>[['날당 상승량',d.rise.toFixed(2)+' mm'],['입구 깊이',d.depth(-d.L).toFixed(2)+' mm'],['중앙 깊이',d.depth(0).toFixed(2)+' mm'],['출구 깊이',d.depth(d.L).toFixed(2)+' mm']],
 annotations(d,_s,st){
   const idx=st?.index??0;
   if(idx===0)return [
     {kind:'datum',baseFrom:[-d.L,.76,0],baseTo:[d.L,.76,0],label:'원래 구멍 상단 기준',color:'#2dd4bf'},
     {kind:'vector',from:[d.lead+.1,.38,.24],to:[d.lead+.92,.38,.24],label:'브로치 인장 방향',color:'#f97316'}
   ];
   if(idx===1)return [
     {kind:'dim',from:[-d.L,.76,0],to:[-d.L,.76+.132*d.depth(-d.L),0],offset:-26,label:'입구 깊이 '+d.depth(-d.L).toFixed(2)+' mm',color:'#f59e0b'},
     {kind:'vector',from:[d.lead+.1,.38,.24],to:[d.lead+.92,.38,.24],label:'절삭 이송',color:'#f97316'}
   ];
   if(idx===2)return [
     {kind:'dim',from:[d.x(1),d.h(1)+.12,0],to:[d.x(0),d.h(1)+.12,0],offset:24,label:'날 피치',color:'#38bdf8'},
     {kind:'dim',from:[d.x(1),.76,0],to:[d.x(1),d.h(1),0],offset:-26,label:'날당 상승 '+d.rise.toFixed(2)+' mm',color:'#f59e0b'}
   ];
   return [
     {kind:'dim',from:[d.L,.76,0],to:[d.L,.76+.132*d.depth(d.L),0],offset:26,label:'출구 깊이 '+d.depth(d.L).toFixed(2)+' mm',color:'#2dd4bf'},
     {kind:'datum',baseFrom:[-d.L,.76,0],baseTo:[d.L,.76,0],label:'전체 홈 길이 2L',color:'#38bdf8'}
   ];
 },
 graph(d){
   const X=x=>210+145*x,Y=h=>205-h*44;
   const data=[[-d.L,d.depth(-d.L)]];
   for(let j=d.N-1;j>=0;j--)if(d.x(j)>-d.L&&d.x(j)<d.L)data.push([d.x(j),d.rise*(j+1)],[d.x(j),d.rise*j]);
   data.push([d.L,d.depth(d.L)]);
   return graph('키홈 바닥의 가공 깊이',path([[59,48],[59,205],[361,205]])+text(47,209,'0')+text(34,78,'3 mm')+
     path(data.map(([x,h])=>[X(x),Y(h)]),mint,3)+text(62,224,'입구')+text(357,224,'출구')+
     times(d.N,j=>abs(d.x(j))<=d.L?dot(X(d.x(j)),Y((j+1)*d.rise)): '').join(''),'금색 점이 절삭 중인 날의 위치입니다. 공구는 오른쪽으로 갑니다.')
 },
 focus:d=>[.31,.48,.69,1.75,.22,-.21,0,.87,-.04,'깎인 면의 단차','먼저 지나가는 오른쪽 날이 낮습니다. 왼쪽의 다음 날은 이전 면보다 한 단 더 높습니다.'],
 draw(root,ctx){
   const R=.76,B=.195,O=1.43,L=1.04,N=ctx.variantIndex?3:6;
   const ring=(u,r)=>[r*cos(u),-r*sin(u)],a=r=>Math.asin(B/r);
   for(const r of [R,O])patch(root,'part',1,84,steel).plot((t,u)=>[L*(2*t-1),...ring(lerp(a(r),PI,u),r)]);
   for(const s of [-1,1])patch(root,'part',1,84,steel).plot((t,u)=>{
      const r=lerp(R,O,t);return [s*L,...ring(lerp(a(r),PI,u),r)]
   });
   box(root,'part',2*L,O-R,.012,steel,0,-(R+O)/2,-.006);
   const radius=(z,r)=>sqrt(r*r-z*z),end=(x,h)=>patch(root,'part',1,14,steel);
   patch(root,'part',1,14,steel).plot((t,u)=>[(2*t-1)*L,radius(u*B,O),-u*B]);
   const wall=times(N+1,()=>patch(root,'part',1,1,steel));
   const sides=[end(),end()];
   const strips=times(N+1,()=>[patch(root,'cut',1,12,teal),patch(root,'cut',1,1,blue)]);
   const step=times(N,()=>end());
   const bush=patch(root,'bush',1,56,blue);bush.plot((t,u)=>[2.33*(t-.5),...ring(lerp(Math.acos(.243/R),PI,u),R-.009)]);
   const r=R-.009;
   for(const s of [-1,1]){
     const cap=patch(root,'bush',32,1,blue);cap.plot((u,t)=>{
       const h=lerp(-r,.24,u);return [1.165*s,h,-sqrt(max(0,r*r-h*h))*t]
     })
   }
   box(root,'bush',2.33,.991,.01,blue,0,-.2555,-.005);
   box(root,'bush',2.33,.04,.70,blue,0,.22,-.35);
   // Grounded broaching fixture platen, workpiece cradle, and exit pulling cylinder stanchion
   box(root,'bush',11.6,.18,1.92,ink,.85,-1.76,-.38);
   box(root,'bush',2.64,.24,1.56,ink,0,-1.55,-.38);
   box(root,'bush',.52,2.14,1.16,ink,5.85,-.60,-.24);
   const pullHead=group(root,'bar');
   box(pullHead,'bar',.46,.28,2*B,blue,1.21,.38,0);
   const tool=group(root,'bar');
   box(tool,'bar',4.15,.28,2*B,gold,-1.09,.38,0);
   const pullRod=rod(root,'bar',.065,silver,[1.44,.38,0],[5.60,.38,0]);
   pullRod.userData.noCollision=true;
   const teeth=times(N,()=>{
     const profile=new T.Shape();profile.moveTo(-.315,0);profile.lineTo(0,0);profile.lineTo(0,1);profile.lineTo(-.13,.88);profile.closePath();
     return mesh(tool,'edge',new T.ExtrudeGeometry(profile,{depth:2*B,bevelEnabled:false}),gold,0,.52,-B)
   });
   return {move(d){
     tool.position.x=d.lead;
     pullHead.position.x=d.lead;
     pullRod.link([d.lead+1.44,.38,0],[5.60,.38,0]);
     const y=(j,u)=>j?d.h(j-1):radius(B*u,R),clip=x=>min(L,max(-L,x));
     teeth.forEach((o,j)=>{o.position.x=-j*d.pitch;o.scale.y=d.h(j)-.52});
     strips.forEach(([o,w],j)=>{
       const l=j===N?-L:clip(d.x(j)),r=j===0?L:clip(d.x(j-1));
       o.visible=r>l;w.visible=j>0&&o.visible;
       o.plot((t,u)=>[lerp(l,r,t),y(j,u),-B*u]);
       w.plot((t,u)=>[lerp(l,r,t),lerp(radius(B,R),y(j,1),u),-B])
     });
     step.forEach((o,j)=>{o.visible=abs(d.x(j))<L;o.plot((t,u)=>[d.x(j),lerp(y(j,u),y(j+1,u),t),-B*u])});
     sides.forEach((o,j)=>{const x=j?L:-L;o.plot((t,u)=>[x,lerp(y(d.reached(x),u),radius(B*u,O),t),-B*u])});
     wall.forEach((o,j)=>{
       const l=j===N?-L:clip(d.x(j)),r=j===0?L:clip(d.x(j-1));o.visible=r>l;
       o.plot((t,u)=>[lerp(l,r,t),lerp(y(j,0),O,u),0])
     })
   },points:d=>({part:[.86,1.32,0],bush:[-.82,-.76,-.48],bar:[d.lead-1.25,.28,.22],edge:[d.x(1),d.h(1)+.14,.16],cut:[0,.76+.132*d.depth(0)+.08,-.12]})}
 }
});
