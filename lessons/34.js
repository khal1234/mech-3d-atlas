lesson(34,{
 en:'Buoyancy and restoring moment',view:[2.04,2.16,7.72],target:[0,.05,0],
 views:[['low','낮은 무게중심',{kg:.70}],['high','높은 무게중심',{kg:1.55}]],
 controls:[['kg','바닥에서 무게중심 높이',.4,1.8,.05,.7,'m'],['tilt','최대 경사각',5,22,1,18,'°']],shared:['tilt'],
 parts:{float:['직사각형 부유체','진한 부분은 물에 잠긴 부피입니다.'],water:['수면','기울 때에도 수면은 수평입니다.'],mass:['무게중심 G','붉은색 중력은 이 점을 지나 수직 아래로 작용합니다.'],buoy:['부심 B','밀려난 물의 부피 중심입니다. 부력은 수직 위쪽입니다.']},
 events:[[0,'똑바로 세운 상태','같은 수직선에 놓인 무게중심과 부심을 확인하세요.'],[.13,'왼쪽으로 경사','왼쪽이 더 깊이 잠기며 부심이 움직입니다.'],[.45,'수직선의 순서','오른쪽 단면에서 위를 향하는 부력과 아래로 향하는 중력 사이의 수평거리를 읽으세요.'],[.69,'반대쪽으로 경사','다른 방향에서도 경사를 줄이는 쪽으로 모멘트가 작용하는지 확인하세요.']],
 notes:['직사각형 수선면에서 초기 경심 반경 BM = B²/(12d)입니다. 여기서 B는 폭이고 d는 흘수입니다. 초기 복원성을 나타내는 GM은 d/2 + BM − KG입니다.','부력이 수면에 수직이라는 점은 기울어도 변하지 않습니다. 작용선은 이동하고 물에 잠긴 체적은 일정합니다.','무게중심을 올리면 초기 GM이 작아집니다. GM이 음수이면 작은 경사가 생겼을 때 두 힘의 모멘트가 경사를 더 키웁니다.','폭 2.8 m, 높이 2 m, 흘수 1 m인 직육면체입니다. 바닥이나 갑판이 수면을 지나지 않는 범위에서 잠긴 단면의 도심을 계산했습니다. 힘의 작용선은 정면에 투영했습니다. 기울기는 강제로 바꾼 값이며 자유 복원 운동은 아닙니다.'],
 calc(p,P){
   const a=P.tilt*PI/180*(ease(p,.04,.35)-2*ease(p,.46,.80)+ease(p,.81,1));
   const m=2.8**2/12,GM=.5+m-P.kg;
   const u=-m*tan(a),v=-.5+.5*m*tan(a)**2;
   const X=(x,y)=>x*cos(a)-y*sin(a),Y=(x,y)=>x*sin(a)+y*cos(a);
   const B=[X(u,v),Y(u,v)],G=[X(0,P.kg-1),Y(0,P.kg-1)];
   return {B,G,a,m,GM,arm:B[0]-G[0],X,Y}
 },
 values:d=>[['경사각',(d.a*180/PI).toFixed(1)+'°'],['초기 GM',d.GM.toFixed(3)+' m'],['모멘트 / 무게',d.arm.toFixed(3)+' m'],['작용',abs(d.arm)<1e-7?'평형':d.arm*d.a<0?'복원':'경사 증가']],
 annotations(d,_s,stageInfo){
  const idx=stageInfo?.index??0;
  const deg=(d.a*180/PI).toFixed(1);
  if(idx===0)return[
   {kind:'datum',baseFrom:[-2.4,0,.95],baseTo:[2.4,0,.95],label:'수평 수면 기준',color:'#38bdf8'},
   {kind:'pin',at:[d.G[0],d.G[1],1.02],label:'GM = '+d.GM.toFixed(2)+' m',color:'#f59e0b'}
  ];
  if(idx===1)return[
   {kind:'vector',from:[d.B[0],.78,1.02],to:[d.B[0],1.48,1.02],drawArrow:false,label:'부력 B ↑',color:'#2dd4bf'},
   {kind:'vector',from:[d.G[0],-.78,1.02],to:[d.G[0],-1.48,1.02],drawArrow:false,label:'중력 G ↓',color:'#f97316'}
  ];
  if(idx===2)return[
   {kind:'dim',from:[d.B[0],.55,1.02],to:[d.G[0],.55,1.02],offset:18,label:'모멘트팔 '+abs(d.arm).toFixed(3)+' m',color:'#f59e0b'},
   {kind:'datum',baseFrom:[d.B[0],-1.2,1.02],baseTo:[d.B[0],1.2,1.02],label:'경사각 '+deg+'°',color:'#38bdf8'}
  ];
  return[
   {kind:'dim',from:[d.B[0],-.55,1.02],to:[d.G[0],-.55,1.02],offset:-24,label:d.arm*d.a<0?'복원 모멘트 작용':'전복 모멘트 작용',color:d.arm*d.a<0?'#2dd4bf':'#f97316'},
   {kind:'pin',at:[d.B[0],d.B[1],1.02],label:'이동한 부심 B',color:'#2dd4bf'}
  ];
 },
 graph(d){
   const P=(x,y)=>[210+64*x,135-64*y],Q=(x,y)=>P(d.X(x,y),d.Y(x,y)),a=P(...d.B),b=P(...d.G);
   return graph('기울어진 단면과 힘의 작용선',path([Q(-1.4,-1),Q(1.4,-1),Q(1.4,1),Q(-1.4,1),Q(-1.4,-1)],white,1.8)+
     path([[42,135],[378,135]],ice,1.4)+path([[a[0],53],[a[0],209]],mint,1.25,'4 3')+
     path([[b[0],53],[b[0],209]],red,1.25,'4 3')+
     dot(...a,mint)+dot(...b,red)+text(a[0]-18,a[1]+8,'B',mint)+text(b[0]+17,b[1]-7,'G',red)+
     path([[a[0],70],[b[0],70]],amber,4)+text(79,59,'부력 ↑',mint)+text(347,59,'중력 ↓',red),'모멘트의 부호는 반시계방향이 양입니다.')
 },
 focus:d=>[.135,.39,.65,1.4,0,.045,0,.03,.77,'작용선의 상대 위치',d.arm<0?'부심이 무게중심보다 왼쪽입니다. 시계 방향으로 모멘트가 생깁니다.':'부심이 오른쪽입니다. 기울어진 쪽으로 모멘트가 생깁니다.'],
 draw(root){
   const g=group(root,'float');
   const edge=metal(blue);
   for(const z of [-.92,.92])for(const s of [-1,1]){
     box(g,'float',2.85,.05,.052,edge,0,s,z);box(g,'float',.05,2,.05,edge,1.4*s,0,z)
   }
   for(const i of [-1,1])for(const j of [-1,1])box(g,'float',.05,.05,1.84,edge,1.4*i,j,0);
   box(g,'float',2.8,2,1.84,metal(gold,.20));
   const wet=patch(g,'float',1,4,cold);
   const ends=times(2,()=>patch(g,'float',1,1,metal(cold,.82)));
   const water=patch(root,'water',1,1,metal(0x48b5c7,.25));water.plot((x,z)=>[5.33*(x-.5),0,3.55*(z-.5)]);
   const pins=[ball(root,'buoy',.075,teal),ball(root,'mass',.075,hot)];
   const up=vector(root,'buoy',teal),down=vector(root,'mass',hot);
   const guideB=rod(root,'buoy',.009,teal),guideG=rod(root,'mass',.009,hot);
   return {move(d){
     g.rotation.z=d.a;
     const P=(t,h,z)=>[2.8*t-1.4,lerp(-1,-(2.8*t-1.4)*tan(d.a),h),z];
     ends.forEach((o,k)=>o.plot((t,h)=>P(t,h,k?.924:-.924)));
     wet.plot((t,v,i,j)=>P([0,0,1,1,0][j],[0,1,1,0,0][j],1.84*t-.92));
     pins[0].position.set(...d.B,.997);pins[1].position.set(...d.G,.997);
     guideB.link([...d.B,.978],[d.B[0],.79,.978]);
     guideG.link([...d.G,1.004],[d.G[0],-.79,1.004]);
     up.link([d.B[0],.79,.997],[d.B[0],1.48,.997]);
     down.link([d.G[0],-.79,1.004],[d.G[0],-1.48,1.004]);
   },points:d=>({float:[d.X(1,1),d.Y(1,1),0],water:[-2.15,0,.6],mass:[...d.G,.997],buoy:[...d.B,.997]})}
 }
});
