lesson(12,{
 en:'Torsional normal modes',view:[3.37,2.56,8.12],
 views:[['first','첫 탄성 모드'],['second','두 번째 탄성 모드'],['third','세 번째 탄성 모드']],
 controls:[['amp','끝단 진폭',5,45,5,30,'°']],shared:['amp'],
 parts:{shaft:['균질한 축','자유단에서 비틀림 모멘트가 0인 균일축입니다.'],line:['길이 방향 표식','비틀림으로 휘어지며 각 절단면의 회전량을 나타냅니다.'],node:['마디','어느 순간에도 각변위가 0입니다. 지지대가 아닙니다.'],index:['반경 표식','같은 단면 위의 점은 같은 각도만큼 회전합니다.']},
 events:[[0,'자유단에서 관찰','금색 선이 축 둘레를 왕복합니다. 각 단면은 원형을 유지합니다.'],[.28,'마디 찾기','가는 청록 고리는 움직이지 않습니다. 옆 단면의 회전 방향을 비교하세요.'],[.6,'위상 반전','끝단에서 출발해 마디를 건널 때마다 회전 방향이 바뀝니다.'],[.9,'같은 시간 비교','모드 번호를 바꿔 한 화면에서 왕복하는 횟수를 세어 보세요.']],
 notes:['양 끝이 자유인 균일축에서는 n번째 탄성 모드의 각변위가 cos(nπx/L)에 비례합니다. n이 커질수록 마디가 늘어납니다.','축 중앙선의 횡변위를 그리는 굽힘 모드와 구별하세요. 기울기가 0인 자유단에도 회전은 있습니다.','마디 사이 구간마다 회전 방향이 교대로 바뀝니다. 양 끝은 모두 각변위의 배입니다.','일정한 전단탄성계수와 밀도의 균일 원형축입니다. 주파수가 0인 강체 회전은 제외하고 각변위를 확대했습니다.'],
 calc(p,P,i){const n=i+1;return {n,amp:P.amp,phi:P.amp*sin(tau*n*2*p)*PI/180}},
 values:d=>[['마디 수',d.n+'개'],['진동수 / 첫 진동수',d.n.toFixed(1)],['왼쪽 끝', (180*d.phi/PI).toFixed(1)+'°'],['오른쪽 끝', (180*d.phi*(-1)**d.n/PI).toFixed(1)+'°']],
 annotations(d,_s,st){
   const idx=st?.index??0,x0=-2.75+2.75/d.n,sgn=d.phi>=0?1:-1;
   if(idx===0)return [
     {kind:'dim',from:[-2.75,-1.05,0],to:[2.75,-1.05,0],offset:-24,label:'축 길이 L · 모드 '+d.n,color:'#38bdf8'},
     {kind:'vector',from:[-2.75,1.0,0],to:[-2.75,1.0,.55*sgn],label:'자유단 θ='+(180*d.phi/PI).toFixed(0)+'°',color:'#f59e0b'}
   ];
   if(idx===1)return [
     {kind:'pin',at:[x0,.82,0],label:'마디 (θ=0)',color:'#2dd4bf'},
     {kind:'datum',baseFrom:[-2.75,.82,0],baseTo:[2.75,.82,0],label:'기준선 · 마디 '+d.n+'개',color:'#38bdf8'}
   ];
   if(idx===2)return [
     {kind:'vector',from:[-2.75,1.0,0],to:[-2.75,1.0,.55*sgn],label:'좌단 위상',color:'#f59e0b'},
     {kind:'vector',from:[2.75,1.0,0],to:[2.75,1.0,.55*sgn*((-1)**d.n)],label:'우단 '+((-1)**d.n<0?'역위상':'동위상'),color:'#f97316'}
   ];
   return [
     {kind:'dim',from:[-2.75,1.25,0],to:[x0,1.25,0],offset:24,label:'λ/4 (L/'+(2*d.n)+')',color:'#2dd4bf'},
     {kind:'datum',baseFrom:[-2.75,.82,0],baseTo:[2.75,.82,0],label:'진동수비 '+d.n+'.0',color:'#38bdf8'}
   ];
 },
 focus:d=>[.125/d.n,.625/d.n,.975/d.n,1.48,.65,.19,-2.75+2.75/d.n,0,0,'첫 번째 마디','마디 양쪽의 금색 선과 반경 표식은 기준 위치를 중심으로 서로 반대쪽에 있습니다.'],
 graph(d){
    const X=t=>44+330*t,Y=v=>134-82*v;
    return graph('축 위치와 각변위 θ',path([[44,39],[44,222]])+path([[44,134],[380,134]])+
      text(38,55,d.amp+'°',muted,11,'end')+text(38,219,'−'+d.amp+'°',muted,11,'end')+
      curve(160,t=>[X(t),Y(cos(d.n*PI*t))],muted,1)+curve(160,t=>[X(t),Y(180*d.phi*cos(d.n*PI*t)/(PI*d.amp))],amber,2.5)+
      times(d.n,k=>dot(X((k+.5)/d.n),134,mint)).join('')+text(392,139,'L'),'청록점은 마디입니다. 회색은 최대 각변위의 한 위상입니다.')
 },
 draw(root,ctx){
   const n=ctx.variantIndex+1,L=5.5,r=.77,X=t=>L*(t-.5);
   const body=cyl(root,'shaft',r,L,blue);body.rotation.z=PI/2;
   const line=patch(root,'line',128,1,gold);
   const marks=times(n,k=>{
     const x=X((k+.5)/n),o=mesh(root,'node',new T.TorusGeometry(.81,.019,8,56),teal,x,0,0);o.rotation.y=PI/2;return o
   });
   const ticks=times(2*n+1,k=>{
     const x=X(k/(n*2)),g=group(root,'index',x,0,0);
     rod(g,'index',.034,k%2?teal:gold,[0,.76,0],[0,1.18,0]);
     ball(g,'index',.075,k%2?teal:gold,0,1.18,0);
     if(!k||k===2*n)rod(g,'index',.034,gold,[x>0?.017:-.017,0,0],[x>0?.017:-.017,.81,0]);
     g.traverse(o=>{o.userData.noCollision=true});
     return g;
   });
   return {move(d){
     ticks.forEach((v,i)=>v.rotation.x=d.phi*cos(i*PI/2));
     line.plot((t,u)=>{const a=.728+d.phi*cos(n*PI*t)+.08*u;return [X(t),.775*cos(a),.775*sin(a)]})
   },points:d=>({shaft:[.9,-.45,.65],line:[0,.49,.58],node:[marks[0].position.x,.82,0],index:[2.75,1.18*cos(ticks.at(-1).rotation.x),1.18*sin(ticks.at(-1).rotation.x)]})}
 }
});
