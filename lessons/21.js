lesson(21,{
 en:'Cone shear spinning · one pass',view:[-5.8,3.1,6.65],target:[.63,.12,0],period:21,
 views:[['steep','작은 반각',{angle:35}],['wide','큰 반각',{angle:60}]],
 controls:[['angle','축과 모선 사이 반각',35,65,5,45,'°'],['gauge','처음 두께',1,3,.5,2,'mm']],shared:['gauge'],rebuild:true,
 parts:{mandrel:['회전 심봉','가운데 평면과 바깥 원뿔면으로 판을 받칩니다.'],blank:['회전 원판','청록색은 성형되는 판입니다. 원판에서 같은 반지름이었던 지점을 검은색 띠로 연결합니다.'],tool:['둥근 롤러 끝','바깥면을 따라 한 곳에서만 국부적으로 누릅니다.'],mark:['재료점','노란 점은 검은 띠 위의 같은 위치입니다. 회전할 때마다 롤러 아래를 지납니다.']},
 events:[[0,'원판 고정','가운데를 눌러 원판과 심봉을 같이 돌립니다.'],[.12,'반지름이 커지는 이송','롤러 끝이 원추의 기울기를 따라 이동합니다. 가장자리의 평평한 부분은 아직 심봉에 밀착하지 않았습니다.'],[.46,'한 점이 공구 아래를 지날 때','검은 띠를 따라 노란 점이 돌아옵니다. 방금 눌린 쪽과 다음에 눌릴 쪽의 높이 차를 봅니다.'],[.88,'끝단 마무리','원주 전체가 한 바퀴 더 지나면 외곽까지 원추를 따릅니다. 반각이 작을수록 벽이 얇아집니다.']],
 notes:['이상적인 전단 스피닝에서는 원주 반지름을 유지한 채 축 방향으로 재료가 이동합니다. 비스듬해진 벽에 수직으로 두께를 재면 처음보다 얇습니다.','일반 스피닝과 구분하세요. 원판의 지름이 유지된다고 두께까지 보존되지는 않습니다.','공구는 한 지점에 있지만 판이 돌아 같은 반지름의 점들이 차례로 접촉합니다.','전단 스피닝의 사인 법칙 t = t₀ sin α를 성형이 끝난 원추부에 적용합니다. 롤러는 둥근 끝만 표시합니다. 접촉 부근은 곡면으로 잇고 회전당 이송을 과장했습니다. 탄성 회복과 주름은 제외합니다.'],
 calc(p,P){
    const α=P.angle*PI/180,t=P.gauge/25,R=.265,a=.43,b=1.77,m=1/tan(α),q=p*9,start=a-R*(1-sin(α))/m,
      reach=n=>lerp(start,b,sat(n/8)),s=reach(q),cx=(s-a)*m-R*sin(α)-t,cy=s+R*cos(α),φ=q*tau;
    const X=(r,theta)=>{
       const u=(theta/tau%1+1)%1,lead=reach(q-u*ease(u,.10,.19)*(1-ease(u,.79,.93)));
       const k=r-lead-R*cos(α);
       return max(0,r<=lead?(r-a)*m:(lead-a)*m-R*sin(α)+sqrt(max(0,R*R-min(k,0)**2)))
    };
    const pt=(r,u,h=0)=>[X(r,u)-t*h,r*cos(u),r*sin(u)];
    return {p,s,q,R,cx,cy,t,α,a,b,m,φ,X,pt,mark:pt(1.08,φ,1)}
 },
 values:d=>[['심봉 회전',d.q.toFixed(2)+'회'],['관찰 원주 반지름','27 mm'],['원추부 최종 두께',(25*d.t*sin(d.α)).toFixed(2)+' mm'],['두께 감소율',(100*(1-sin(d.α))).toFixed(1)+'%']],
 annotations(d,_s,stageInfo){
  const idx=stageInfo?.index??0;
  const deg=Math.round(d.α*180/PI),tf=(25*d.t*sin(d.α)).toFixed(2),red=(100*(1-sin(d.α))).toFixed(1);
  if(idx===0)return[
   {kind:'datum',baseFrom:[-.4,0,0],baseTo:[1.9,0,0],label:'심봉·원판 회전축',color:'#38bdf8'},
   {kind:'dim',from:[0,0,0],to:[0,1.77,0],offset:-24,label:'초기 두께 '+(25*d.t).toFixed(1)+' mm',color:'#2dd4bf'}
  ];
  if(idx===1)return[
   {kind:'vector',from:[d.cx-.62,d.cy,0],to:[d.cx,d.cy,0],label:'롤러 반경 이송',color:'#f97316'},
   {kind:'datum',baseFrom:[0,d.a,0],baseTo:[(d.b-d.a)*d.m,d.b,0],label:'원추 반각 '+deg+'°',color:'#38bdf8'}
  ];
  if(idx===2)return[
   {kind:'dim',from:[d.cx,d.cy-d.R,0],to:[d.cx,d.cy+d.R,0],offset:24,label:'회전 '+d.q.toFixed(1)+'회 접촉',color:'#f59e0b'},
   {kind:'pin',at:d.mark,label:'추적 재료점(반경 27 mm)',color:'#f59e0b'}
  ];
  return[
   {kind:'dim',from:[(1.1-d.a)*d.m,1.1,0],to:[(1.1-d.a)*d.m-d.t*sin(d.α),1.1+d.t*cos(d.α),0],offset:26,label:'최종 두께 '+tf+' mm',color:'#2dd4bf'},
   {kind:'datum',baseFrom:[0,d.a,0],baseTo:[(d.b-d.a)*d.m,d.b,0],label:'두께 감소 '+red+'%',color:'#f59e0b'}
  ];
 },
 graph(d){
   const f=r=>[64+116*d.X(r,0),200-85*r],x=f(1.08)[0];
   return graph('축 단면 · 롤러가 닿은 쪽',path([[36,200],[377,200]],muted)+path([[64,200],[64,200-85*d.a],[64+116*d.m*(d.b-d.a),200-85*d.b]],ice,5)+
    curve(120,u=>[f(u*d.b)[0]-7,f(u*d.b)[1]],mint,4)+dot(x-7,108.2,amber,5)+
    text(247,170,'t = t₀ sin α',white,17)+text(208,224,'청록색 판과 파란 심봉을 비교하세요.',mint),'점은 관찰 반지름의 단면 위치입니다. 두께는 확대했습니다.')
 },
 focus:d=>[.31,4/9,.67,1.28,-.35,.29,d.cx+.20,.36,0,'같은 원주가 차례로 닿습니다','노란 점이 한 바퀴 돌아 여기로 돌아오는 동안 롤러는 조금 더 바깥으로 나아갑니다.'],
 draw(root,ctx){
   const α=ctx.params.angle*PI/180,m=1/tan(α),L=1.34*m;
   const tool=group(root,'tool');ball(tool,'tool',.265,gold);
   rod(tool,'tool',.074,blue,[-.68,0,0],[-.268,0,0]);
   const cone=mesh(root,'mandrel',new T.CylinderGeometry(.43,1.77,L,96),steel,L/2);cone.rotation.z=PI/2;
   const back=cyl(root,'mandrel',.39,.64,blue,L+.32);back.rotation.z=PI/2;
   const t0=ctx.params.gauge/25;
   const clamp=cyl(root,'mandrel',.17,.56,blue,-.28-t0);clamp.rotation.z=PI/2;
   box(root,null,5.6,.18,2.0,ink,1.15,-1.96,-.35);
   box(root,null,.52,1.475,.85,steel,L+.34,-1.1325,0);
   box(root,null,.34,1.695,.68,steel,-.38-t0,-1.0225,0);
   box(root,null,L+.36,.075,.22,steel,L/2-.06,-1.832,0);
   box(root,null,.24,4.15,.36,ink,-1.42,.205,0);
   const carriage=box(root,null,.14,.34,.34,steel,-1.23,0,0);
   const ram=rod(root,null,.062,steel);
   const plates=[0,1].map(()=>patch(root,'blank',48,76,teal)),rim=patch(root,'blank',1,76,teal),
     stripe=patch(root,'mark',1,88,ink),sample=patch(root,'mark',1,22,0xffd21a);
   const spoke=patch(root,'blank',58,1,0x86e6d5);
   [stripe,sample,spoke].forEach(o=>{o.userData.noCollision=true});
   return {move(d){
      tool.position.set(d.cx,d.cy,0);
      carriage.position.y=d.cy;
      ram.link([-1.16,d.cy,0],[d.cx-.675,d.cy,0]);
      plates.forEach((o,h)=>o.plot((u,v)=>d.pt(d.b*u,tau*v,h)));
      rim.plot((u,v)=>d.pt(d.b,tau*v,u));
      stripe.plot((u,v)=>d.pt(1.055+.05*u,tau*v,1+.006/d.t));
      spoke.plot((u,v)=>d.pt(.28+1.49*u,d.φ+.02+.027*v,1+.003/d.t));
      sample.plot((u,v)=>d.pt(1.08+.075*u*cos(v*tau),d.φ+.071*u*sin(v*tau),1+.009/d.t));
   },points:d=>({mandrel:[L+.15,.39,0],tool:[d.cx,d.cy,.26],blank:d.pt(1.60,.35,1),mark:d.mark})}
 }
});
