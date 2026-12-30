lesson(32,{
 en:'Impulse and angular momentum',view:[2.79,2.56,7.72],target:[-.49,0,0],
 views:[['off','편심충돌'],['central','중심충돌',{},['offset']]],
 controls:[['offset','충격선 높이',-.7,.7,.05,.55,'m'],['e','반발계수',.4,1,.05,.75,'']],shared:['e'],
 parts:{impactor:['충돌 구','질량 0.5 kg인 구가 3 m/s로 접근합니다.'],plate:['자유 강체','질량 2.4 kg인 직사각형 강체로 질량중심을 축으로 회전합니다.'],center:['질량중심 G','외부 구속이 없어 충돌 후 직선으로 움직입니다.'],gap:['충격선과 모멘트팔','점선은 충돌 순간의 충격선, 수직선의 길이는 팔의 크기입니다.']},
 events:[[0,'충격선','수평으로 날아오는 구의 중심과 판의 금색 점의 높이를 비교하세요.'],[.39,'첫 접촉','이 순간의 수직거리가 회전의 크기를 결정합니다.'],[.41,'충돌 직후','금색 점은 직선으로 갑니다. 판의 방향을 나타내는 흰 선도 함께 보세요.'],[.8,'병진과 회전','높이의 부호가 바뀌면 회전 방향만 바뀝니다.']],
 notes:['충격량 J는 접촉점의 상대속도와 반발계수로 정합니다. 질량중심 속력은 J/M이고 각속도는 −bJ/I입니다. b는 충격선의 부호 있는 높이입니다.','반발계수는 두 물체의 접촉점 속도에 적용합니다. 질량중심 속도만으로 계산하면 편심의 영향을 놓칩니다.','충격선이 질량중심을 지나면 모멘트팔과 각운동량 변화가 모두 0입니다.','마찰이 없는 평면 운동입니다. 판은 1.4 m × 1.8 m이고 I = M(1.4²+1.8²)/12입니다. 접촉시간은 무시하고 충돌 직전과 직후를 나눴습니다.'],
 calc(p,P,i){
   const b=i?0:P.offset,M=2.4,m=.5,I=M*(1.4**2+1.8**2)/12,t=(p-.39)*2;
   const J=(1+P.e)*3/(1/m+1/M+b*b/I),v=J/M,w=-b*J/I,u=3-J/m;
   return {t,b,v,w,u,J,x:v*max(0,t),a:w*max(0,t),bx:-.87+(t<0?3:u)*t}
 },
 values:d=>[['충격선 높이',d.b.toFixed(2)+' m'],['충격량',d.t<0?'접근 중':d.J.toFixed(3)+' N·s'],['G 속력', (d.t<0?0:d.v).toFixed(2)+' m/s'],['각속도',(d.t<0?0:d.w).toFixed(2)+' rad/s']],
 annotations(d,_s,stageInfo){
  const idx=stageInfo?.index??0;
  if(idx===0)return[
   {kind:'datum',baseFrom:[-2.6,d.b,.35],baseTo:[.8,d.b,.35],label:'수평 충격선',color:'#38bdf8'},
   {kind:'dim',from:[0,0,.38],to:[0,d.b,.38],offset:-24,label:'모멘트팔 b='+d.b.toFixed(2)+' m',color:'#f59e0b'}
  ];
  if(idx===1)return[
   {kind:'vector',from:[d.bx-.5,d.b,.2],to:[d.bx,d.b,.2],label:'충격량 J='+d.J.toFixed(2)+' N·s',color:'#f97316'},
   {kind:'pin',at:[d.x,0,.28],label:'질량중심 G',color:'#2dd4bf'}
  ];
  if(idx===2)return[
   {kind:'vector',from:[d.x,0,.34],to:[d.x+.65,0,.34],label:'병진 v='+d.v.toFixed(2)+' m/s',color:'#2dd4bf'},
   {kind:'datum',baseFrom:[0,0,.32],baseTo:[max(.4,d.x),0,.32],label:'G 직선 궤적',color:'#38bdf8'}
  ];
  return[
   {kind:'vector',from:[d.x+.5*sin(d.a),-.5*cos(d.a),.3],to:[d.x+.5*sin(d.a)+.45*cos(d.a),-.5*cos(d.a)+.45*sin(d.a),.3],label:'각속도 ω='+d.w.toFixed(2)+' rad/s',color:'#f59e0b'},
   {kind:'dim',from:[0,0,.38],to:[0,d.b,.38],offset:-24,label:abs(d.b)<1e-3?'중심충돌(ω=0)':'편심 회전 발생',color:'#f97316'}
  ];
 },
 graph(d){
   const X=x=>224+57*x,Y=y=>135-57*y;
   const P=(x,y)=>[X(d.x+x*cos(d.a)-y*sin(d.a)),Y(x*sin(d.a)+y*cos(d.a))];
   return graph('운동 평면에 수직으로 본 모습',path([[28,Y(d.b)],[372,Y(d.b)]],muted,1,'5 3')+path([[210,135],[210,Y(d.b)]],amber,3)+
    path([P(-.7,-.9),P(.7,-.9),P(.7,.9),P(-.7,.9),P(-.7,-.9)],mint,2.3)+
    path([P(0,0),P(0,.75)],mint,2)+dot(X(d.bx),Y(d.b),red,9.7)+dot(...P(0,0),amber)+text(X(d.x)+14,130,'G',amber)+
    text(105,206,'b = '+d.b.toFixed(2)+' m',amber),'점선은 고정된 충격선입니다. 반시계 회전이 양의 방향입니다.')
 },
 focus:d=>[.15,.39,.67,1.8,.018,.095,-.4,.12,0,'접촉 직전 · 모멘트팔',
   abs(d.b)<.001?'구의 진행 방향이 G를 지납니다. 충돌 후에도 기준선이 수직입니다.':d.b>0?'충격선이 G 위에 있어 판이 시계 방향으로 돌게 됩니다.':'충격선이 G 아래에 있어 판이 반시계 방향으로 돌게 됩니다.'],
 draw(root){
   const plate=group(root,'plate');
   box(plate,'plate',1.4,1.8,.49,blue);
   box(plate,'plate',.04,.76,.014,silver,0,.38,.252);
   const gDot=ball(plate,'center',.071,gold,0,0,.265);gDot.userData.noCollision=true;
   const impact=ball(root,'impactor',.17,hot);
   const traceLine=times(42,j=>{const b=box(root,'gap',.081,.012,.012,steel,-3.35+.13*j,0,.325);b.userData.noCollision=true;return b});
   const arm=rod(root,'gap',.030,gold);arm.userData.noCollision=true;
   const ref=trace(root,'center',40,teal);
   return {move(d){
     impact.position.set(d.bx,d.b,0);
     plate.position.x=d.x;plate.rotation.z=d.a;
     arm.link([0,0,.364],[0,d.b,.364]);
     traceLine.forEach(o=>o.position.y=d.b);
     ref.plot(t=>[d.x*t,0,.319]);
   },points:d=>({impactor:[d.bx,d.b,.17],center:[d.x,0,.28],plate:[d.x+.55*cos(d.a)+.67*sin(d.a),.55*sin(d.a)-.67*cos(d.a),.25],gap:[-2.31,d.b,.325]})}
 }
});
