lesson(19,{
 en:'Biaxial rotational moulding',view:[4.2,3.8,8.1],span:5.5,
 views:[['biax','직교하는 두 축'],['uniax','바깥축만 회전',{},['ratio']]],
 controls:[['ratio','안쪽 / 바깥 회전수',.2,1.5,.1,.7,''],['turns','바깥축 회전 수',2,5,1,4,'회']],shared:['turns'],
 parts:{mold:['구형 금형','반투명 금형의 격자와 흰 표식은 금형에 고정됩니다.'],outer:['바깥 회전축','회색 지지대에 고정된 축입니다.'],inner:['안쪽 회전축','바깥축이 돌면 안쪽 축 방향도 달라집니다.'],low:['현재 최저점','빨간 점은 중력 방향에 놓입니다. 금색은 금형 안쪽에서 이 자리를 거친 점의 자취입니다.']},
 events:[[0,'중력 방향','빨간 점은 항상 아래쪽입니다. 금형에 고정된 표식이 어느 쪽으로 움직이는지 보세요.'],[.19,'안쪽 축 관찰','바깥 고리가 돌면 청록 회전축도 고리와 함께 움직입니다.'],[.46,'지나간 위치','금색 선은 금형과 함께 돕니다. 오른쪽 지도에서 지나간 경도를 확인합니다.'],[.81,'한 축과 대조','안쪽 축을 정지한 모형에서 최저점은 하나의 원만 그립니다.']],
 notes:['느리게 회전하는 금형 안에서 중력 방향과 벽의 상대 위치가 바뀝니다. 두 회전의 조합에 따라 최저점이 지나가는 경로가 달라집니다.','최저점 궤적은 분말층의 폭이나 부착 두께가 아닙니다. 실제 수지의 유동과 가열 이력은 실험이 필요합니다.','한 축만 회전하면 축을 지나는 양쪽 극점 부근은 최저점을 통과하지 않습니다.','구형 금형과 일정한 두 각속도를 사용했습니다. 중력이 지배적인 경우의 기하학적 비교입니다. 분말층의 미끄럼, 혼합, 전열은 계산하지 않습니다.'],
 calc(p,P,i){
   const a=tau*P.turns*p,b=i?0:P.ratio*a;
   const point=u=>[-sin(b*u)*cos(a*u),-cos(b*u)*cos(a*u),sin(a*u)];
   return {a,b,point,i,p,local:point(1)}
 },
 values:d=>[['바깥축',(d.a/tau).toFixed(2)+' 회'],['안쪽축',(d.b/tau).toFixed(2)+' 회'],['최저점의 금형 x/R',d.local[0].toFixed(2)],['최저점의 금형 z/R',d.local[2].toFixed(2)]],
 annotations(d,_s,stageInfo){
  const idx=stageInfo?.index??0;
  const r1=(d.a/tau).toFixed(1),r2=(d.b/tau).toFixed(1);
  if(idx===0)return[
   {kind:'vector',from:[0,-1.27,0],to:[0,-1.84,0],label:'중력 방향 최저점',color:'#f97316'},
   {kind:'datum',baseFrom:[-2.14,0,0],baseTo:[2.14,0,0],label:'바깥 주회전축',color:'#38bdf8'}
  ];
  if(idx===1)return[
   {kind:'datum',baseFrom:[0,-1.64*sin(d.a),-1.64*cos(d.a)],baseTo:[0,1.64*sin(d.a),1.64*cos(d.a)],label:'안쪽 보조 회전축',color:'#2dd4bf'},
   {kind:'vector',from:[-2.14,.42,.38],to:[-2.14,-.42,.38],label:'바깥축 '+r1+' 회',color:'#38bdf8'}
  ];
  if(idx===2)return[
   {kind:'dim',from:[-1.32,0,0],to:[1.32,0,0],offset:24,label:'금형 지름 2R',color:'#38bdf8'},
   {kind:'pin',at:[0,-1.27,0],label:'누적 궤적(안쪽 '+r2+'회)',color:'#f59e0b'}
  ];
  return[
   {kind:'datum',baseFrom:[-2.14,0,0],baseTo:[2.14,0,0],label:d.i?'1축만 회전(원 궤적)':'2축 조합(전면 분산)',color:'#f59e0b'},
   {kind:'vector',from:[0,-1.27,0],to:[0,-1.82,0],label:'최저 x/R '+d.local[0].toFixed(2),color:'#f97316'}
  ];
 },
 graph(d){
   const at=u=>{const [x,y,z]=d.point(u);return [210+52*atan2(z,-y),137-49*Math.asin(min(1,max(-1,x)))]};
   const group=[[]];for(let j=0;j<=264;j++){const p=at(j/264),v=group.at(-1).at(-1);if(v&&abs(p[0]-v[0])>152)group.push([]);group.at(-1).push(p)}
   return graph('금형 벽을 펼친 지도',path([[46,60],[374,60],[374,214],[46,214],[46,60]])+
    path([[46,137],[374,137]],muted,1,'4 4')+text(210,48,'+x 극')+text(210,229,'−x 극')+
    group.map(pts=>path(pts,amber,2.4)).join('')+dot(...at(1),red,5),'양쪽 끝은 같은 경도입니다. 가로는 둘레, 세로는 위도입니다.')
 },
 focus:d=>[.22,.38,.57,1.42,.39,.18,0,-.42,0,'지나간 자리가 움직이는 이유','빨간 점은 아래에 남습니다. 지나간 자리는 금형에 고정되어 함께 움직입니다.'],
 draw(root){
   const ring=group(root,'outer'),shell=group(ring,'mold');
   const torus=mesh(ring,'outer',new T.TorusGeometry(1.64,.068,12,72),blue);torus.rotation.x=PI/2;
   for(const s of [-1,1]){
     box(root,'outer',.23,1.96,.57,steel,s*2.14,-.84,0);
     rod(root,'outer',.107,blue,[s*1.64,0,0],[s*2.14,0,0]);
     rod(ring,'inner',.097,teal,[0,0,s*1.33],[0,0,s*1.64]);
     cyl(ring,'inner',.24,.06,teal,0,0,s*1.355).rotation.x=PI/2;
   }
   box(root,'outer',4.6,.16,.85,ink,0,-1.90,0);
   cyl(root,'outer',.22,.32,blue,-2.415,0,0).rotation.z=PI/2;
   mesh(shell,'mold',new T.SphereGeometry(1.32,48,32),metal(cold,.21));
   mesh(shell,'mold',new T.TorusGeometry(1.32,.042,10,64),steel);
   mesh(shell,'mold',new T.TorusGeometry(1.32,.042,10,64),steel).rotation.y=PI/2;
   times(5,k=>{const line=trace(shell,'mold',96,steel);line.plot(t=>[1.32*cos(t*tau)*cos(k*PI/5),1.32*sin(t*tau),1.32*cos(t*tau)*sin(k*PI/5)])});
   const refDot=ball(shell,'mold',.115,0xffffff,1.32,0,0);refDot.userData.noCollision=true;
   const trail=trace(shell,'low',401,0xe98800);const lowDot=ball(root,'low',.107,hot,0,-1.27,0);lowDot.userData.noCollision=true;
   return {move(d){ring.rotation.x=d.a;shell.rotation.z=d.b;trail.plot(t=>d.point(t).map(v=>v*1.27))},
   points:d=>({mold:[0,.88,.94],low:[0,-1.27,0],outer:[-2.14,0,0],inner:[0,1.5*sin(d.a),-1.5*cos(d.a)]})}
 }
});
