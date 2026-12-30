lesson(7,{
 en:'Unsymmetrical bending of an angle',view:[6.15,2.7,6.8],target:[0,.06,0],span:5.9,
 views:[['positive','수평 다리 +z'],['negative','수평 다리 −z']],
 controls:[['force','최대 수직 하중',200,1200,100,900,'N'],['thick','다리 두께',6,10,1,8,'mm']],shared:['force','thick'],
 parts:{body:['등변 ㄱ형 보','60×60 mm 등변 단면입니다. 양쪽 다리의 겹친 면적은 한 번만 셉니다.'],fixed:['고정단','변위와 회전을 구속합니다.'],load:['수직 하중','전단중심을 지나는 수직 하중입니다. 비틀림을 제외한 굽힘만 봅니다.'],end:['끝단 도심','수직선에서 얼마나 벗어나는지 살핍니다. 좌우를 뒤집으면 옆 처짐만 반전합니다.']},
 events:[[0,'끝단의 도심','금색 점이 출발하는 수직 기준선을 찾습니다.'],[.21,'수직 하중 증가','수평 다리를 향하는 방향과 반대쪽으로 끝단이 움직입니다.'],[.46,'끝에서 본 처짐','주황색 선이 중립축입니다. 중앙 도표에서 점선으로 표시한 두 주축과 구별하세요.'],[.78,'하중 해제','선형 탄성 범위에서는 지나온 경로를 따라 출발점으로 복귀합니다.']],
 notes:['하중이 어느 주축과도 평행하지 않습니다. 두 주축 방향에서 굽힘강성이 다르므로 다시 합친 처짐은 하중과 평행하지 않습니다.','도심을 지나는 주축과 주어진 하중에 따른 중립축은 별개입니다.','수평 다리의 방향을 바꾸면 관성곱만 부호가 바뀌어 옆 처짐의 방향이 뒤집힙니다.','보 길이 600 mm, E=200 GPa, 소변형 Euler–Bernoulli 모델입니다. 얇은 ㄱ형 단면의 전단중심은 양쪽 중간선의 교점으로 근사합니다. 단면과 처짐을 따로 확대하고 끝단 회전은 생략했습니다.'],
 calc(p,P,i){
   const a=60,t=P.thick,S=(2*a-t)*t,c=(a*a+a*t-t*t)/(2*(2*a-t)),s=i?-1:1;
   const I=(a**3*t+a*t**3-t**4)/3-c*c*S,J=s*((2*a*a*t*t-t**4)/4-c*c*S);
   const F=P.force*(ease(p,0,.46)-ease(p,.6,1)),K=-F*600**3/(3*200000*(I*I-J*J)),dy=I*K,dz=-J*K;
   const y=t=>dy*.32*t*t*(3-t)/2,z=t=>dz*.32*t*t*(3-t)/2;
   return {a,t,c,I,J,F,dy,dz,s,y,z,hull:[[0,0],[0,a],[t,a],[t,t],[a,t],[a,0]].map(([h,r])=>[h-c,s*(r-c)])}
 },
 values:d=>[['수직 하중',d.F.toFixed(0)+' N'],['도심 관성곱',d.J.toFixed(0)+' mm⁴'],['수직 처짐',d.dy.toFixed(3)+' mm'],['옆 처짐',d.dz.toFixed(3)+' mm']],
 annotations(d,_s,st){
   const idx=st?.index??0,ey=d.y(1),ez=d.z(1);
   if(idx===0)return [
     {kind:'datum',baseFrom:[2.74,-1.1,0],baseTo:[2.74,.5,0],label:'초기 수직 기준선',color:'#2dd4bf'},
     {kind:'dim',from:[-2.7,-1.05,0],to:[2.7,-1.05,0],offset:-24,label:'보 길이 600 mm',color:'#38bdf8'}
   ];
   if(idx===1)return [
     {kind:'vector',from:[2.7,ey+.95,ez],to:[2.7,ey+.18,ez],label:'F = '+d.F.toFixed(0)+' N',color:'#f97316'},
     {kind:'dim',from:[2.76,0,ez],to:[2.76,ey,ez],offset:24,label:'Δy = '+d.dy.toFixed(2)+' mm',color:'#f59e0b'}
   ];
   if(idx===2)return [
     {kind:'datum',baseFrom:[2.73,ey-.75*d.J/d.I,ez-.75],baseTo:[2.73,ey+.75*d.J/d.I,ez+.75],label:'굽힘 중립축',color:'#f97316'},
     {kind:'dim',from:[2.76,ey,0],to:[2.76,ey,ez],offset:24,label:'Δz = '+d.dz.toFixed(2)+' mm',color:'#2dd4bf'}
   ];
   return [
     {kind:'datum',baseFrom:[2.74,-1.1,0],baseTo:[2.74,.5,0],basePt:[2.74,0,0],currPt:[2.74,ey,ez],label:'도심 복귀 궤적',color:'#f59e0b'},
     {kind:'dim',from:[2.74,0,0],to:[2.74,ey,ez],offset:26,label:'편향 크기',color:'#38bdf8'}
   ];
 },
 graph(d){
   const X=210+28*d.s,Y=157,at=(h,r)=>[X-2.25*r,Y-2.25*h];
   return graph('단면 · 두 주축과 굽힘 중립축',path([...d.hull,d.hull[0]].map(v=>at(...v)),ice,3)+
    [-1,1].map(s=>path([at(-28,s*28),at(46,-46*s)],muted,1,'5 3')).join('')+
    (d.F?path([-44,44].map(r=>at(d.J/d.I*r,r)),red,2):'')+dot(X,Y)+
    path([[X,Y],[X-23*d.dz,Y-23*d.dy]],amber,2)+dot(X-23*d.dz,Y-23*d.dy,amber)+text(34,142,'+z ←'),
    '금색은 도심 처짐의 방향입니다. 처짐만 별도의 배율로 표시합니다.')
 },
 focus:d=>[.25,.49,.73,1.36,1.565,.048,2.71,-.16,0,'끝단에서 옆 처짐 보기','금색 점과 처음의 수직선 사이 간격을 보세요. 하중은 수직으로만 작용합니다.'],
 draw(root){
   box(root,'fixed',.32,1.92,2.01,blue,-2.86,.19,0);
   const skins=times(6,j=>patch(root,'body',44,1,j%2?teal:blue)),caps=times(2,()=>patch(root,'body',1,1,teal));
   const load=vector(root,'load',hot),neutral=rod(root,'end',.018,hot),dot=ball(root,'end',.079,gold);
   const tail=trace(root,'end',2,gold);rod(root,'end',.012,steel,[2.74,.25,0],[2.74,-1.14,0]);
   return {move(d){
     const pt=(u,h=0,r=0)=>[5.4*u-2.7,d.y(u)+h*.02,d.z(u)+r*.02];
     skins.forEach((o,j)=>o.plot((u,v)=>pt(u,...d.hull[j].map((x,k)=>lerp(x,d.hull[(j+1)%6][k],v)))));
     caps[0].plot((u,v)=>pt(1,d.t*u-d.c,d.s*(60*v-d.c)));
     caps[1].plot((u,v)=>pt(1,lerp(d.t,60,u)-d.c,d.s*(d.t*v-d.c)));
     const end=pt(1),y=end[1]+(60-d.c)*.02,z=end[2]+d.s*(d.t/2-d.c)*.02;
     load.link([2.7,y+d.F*.0007,z],[2.7,y,z]);
     dot.position.set(2.77,end[1],end[2]);tail.plot(u=>[2.75,u*end[1],u*end[2]]);
     neutral.link(...[-.89,.89].map(r=>[2.73,end[1]+r*d.J/d.I,end[2]+r]));neutral.visible=d.F>0
   },points:d=>({fixed:[-2.8,.6,.42],body:[0,d.y(.5),d.z(.5)],load:[2.7,d.y(1)+.91,d.z(1)+d.s*(d.t/2-d.c)*.02],end:[2.77,d.y(1),d.z(1)]})}
 }
});
