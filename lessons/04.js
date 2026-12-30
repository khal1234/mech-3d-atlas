lesson(4,{
 en:'Tube hydroforming · radial and axial flow',view:[3.65,2.83,8.03],target:[0,0,0],
 views:[['feed','가압과 양쪽 공급'],['fixed','가압만',{},['feed']]],
 controls:[['fill','최종 팽창 진행률',65,100,5,100,'%'],['feed','한쪽 공급량',1,5,.5,4,'mm']],shared:['fill'],
 parts:{tool:['금형 단면','가운데가 넓고 모서리가 둥근 고정 공동입니다. 위아래 절개면에서 여유를 보세요.'],tube:['성형관','안쪽 유체가 차지하는 공간을 남겨 둔 절개 형상입니다.'],seal:['밀봉 펀치','양단을 막고 공급할 때에는 가운데로 이동합니다.'],mark:['재료점','같은 소재 띠를 따라갑니다. 금색의 단면 표식을 비교하세요.'],liquid:['가압 유체','물빛 부분이 압력 유체로 채워진 공간입니다.']},
 events:[[0,'양단 밀봉','먼저 펀치가 관 양끝에 닿습니다. 관은 비어 있는 공간이 있는 중공 소재입니다.'],[.16,'가압 시작','안쪽에서 관 벽이 넓어집니다. 공급 모형에서는 양쪽 펀치가 중앙으로 이동합니다. 주황색 고리는 공급하기 전의 위치입니다.'],[.55,'평평한 부분에서 접촉','금형에 먼저 닿은 부분은 정지합니다. 아직 빈 모서리 쪽은 계속 늘어납니다.'],[.84,'단면과 두께','중앙 단면의 대각선 방향 두께를 비교하세요. 최종 외곽 형상이 같아도 공급할 때 더 많은 금속이 중앙에 남습니다.']],
 notes:['고정 금형의 내면을 바깥 경계로 놓고 양 끝에서 들어온 금속을 중앙 구간에 분배했습니다. 각 부채꼴의 금속 체적을 보존하며 안지름을 구합니다.','팽창 진행률은 압력값이 아닙니다. 실제 충전 압력과 파단 위치에는 마찰과 재료 모델이 필요합니다.','각 모서리는 변형 거리가 더 깁니다. 공급을 늘리면 비교 모형에서는 그 부위의 얇아짐이 줄어듭니다.','가로 단면과 반경 방향 두께를 비교하기 위한 기구학적 예입니다. 둘레 방향 재분배와 길이 방향 곡률에 따른 법선 두께 보정은 생략했습니다.'],
 calc(p,P,i){
    const grow=ease(p,.15,.91)*P.fill/100,feed=(i?0:P.feed)*.1*ease(p,.2,.79),end=2.35-feed,gap=.25*(1-ease(p,0,.14));
    const W=x=>abs(x)<1.5?cos(PI*x/3)**2:0,F=x=>abs(x)>=1.5?Math.sign(x):x/1.5+sin(tau*x/3)/PI;
    const stretch=x=>1+feed*W(x)/.75,solid=.7**2-.56**2,delta=a=>.48-.105*cos(4*a);
    const tool=(x,a)=>.7+delta(a)*W(x),outer=(x,a)=>.7+min(delta(a),.585*grow)*W(x),inner=(x,a)=>sqrt(outer(x,a)**2-solid*stretch(x));
    const point=t=>{let l=-end,h=end;for(let j=0;j<32;j++){const m=(l+h)/2;if(m+feed*F(m)<t)l=m;else h=m}return (l+h)/2};
    return {p,feed,outer,inner,point,stretch,tool,grow,gap,end,thick:a=>10*(outer(0,a)-inner(0,a))}
 },
 values:d=>[['한쪽 공급',(d.feed*10).toFixed(1)+' mm'],['양쪽 관 끝 간격',(d.end*20).toFixed(1)+' mm'],['모서리 두께',d.thick(PI/4).toFixed(2)+' mm'],['평면 쪽 두께',d.thick(0).toFixed(2)+' mm']],
 annotations(d,_s,st){
   const idx=st?.index??0;
   if(idx===0)return [
     {kind:'dim',from:[-d.end,.85,0],to:[d.end,.85,0],offset:24,label:'관 길이 '+(d.end*20).toFixed(1)+' mm',color:'#38bdf8'},
     {kind:'vector',from:[d.end+.95,0,0],to:[d.end+.2,0,0],label:'밀봉 펀치 밀착',color:'#f97316'}
   ];
   if(idx===1)return [
     {kind:'vector',from:[0,0,0],to:[0,d.inner(0,0),0],label:'내압 팽창 작용',color:'#38bdf8'},
     {kind:'datum',baseFrom:[2.35,-.92,0],baseTo:[2.35,.92,0],basePt:[2.35,.4,0],currPt:[d.end,.4,0],label:'축 공급 '+(d.feed*10).toFixed(1)+' mm',color:'#f59e0b'}
   ];
   if(idx===2)return [
     {kind:'dim',from:[0,d.inner(0,0),0],to:[0,d.outer(0,0),0],offset:28,label:'평면 두께 '+d.thick(0).toFixed(2)+' mm',color:'#2dd4bf'},
     {kind:'datum',baseFrom:[-1.5,d.tool(0,0),0],baseTo:[1.5,d.tool(0,0),0],label:'금형 내면 경계',color:'#38bdf8'}
   ];
   return [
     {kind:'dim',from:[0,d.inner(0,PI/4)*cos(PI/4),-d.inner(0,PI/4)*sin(PI/4)],to:[0,d.outer(0,PI/4)*cos(PI/4),-d.outer(0,PI/4)*sin(PI/4)],offset:28,label:'모서리 '+d.thick(PI/4).toFixed(2)+' mm',color:'#f59e0b'},
     {kind:'dim',from:[d.end,.75,0],to:[2.35,.75,0],offset:22,label:'공급 '+(d.feed*10).toFixed(1)+' mm',color:'#f97316'}
   ];
 },
 graph(d){
    function loop(f,c,w){return curve(128,u=>[210+69*f(0,tau*u)*sin(tau*u),139-69*f(0,tau*u)*cos(tau*u)],c,w)}
    return graph('가운데 단면 · 회색 금형과 관 벽',loop(d.tool,muted,6)+loop(d.outer,amber,2)+loop(d.inner,mint,2)+dot(210+48.79*d.outer(0,PI/4),139-48.79*d.outer(0,PI/4)),
      '금색은 외면, 청록색은 내면입니다. 반경 방향 간격을 비교하세요.')
 },
 focus:d=>[.29,.62,.86,1.5,.48,.21,0,.02,0,'밀봉 펀치가 움직인 거리',d.feed?'주황 고리에서 양쪽 펀치가 각각 '+(10*d.feed).toFixed(1)+' mm 들어왔습니다. 가압만 한 경우와 중앙부 두께를 비교하세요.':'펀치가 주황 고리에 그대로 닿아 있습니다. 양 끝에서 소재가 들어오지 않으므로 중앙부가 더 얇아집니다.'],
 draw(root,ctx){
   const point=(x,r,a)=>[x,r*cos(a),-r*sin(a)];
   const dies=times(2,j=>patch(root,'tool',74,1,steel)),metalTube=[patch(root,'tube',60,36,gold),patch(root,'tube',60,36,0xc57026)],
     faces=times(2,j=>patch(root,'tube',60,1,gold)),water=patch(root,'liquid',60,1,metal(cold,.42));
   const marks=times(5,j=>{const o=patch(root,'mark',2,38,blue);o.userData.noCollision=true;return o});
   box(root,'tool',8.8,.18,1.8,ink,0,-1.65,-.65);
   [-1.58,1.58].forEach(cx=>box(root,'tool',.36,.855,.95,steel,cx,-1.1325,-.47));
   [-3.80,3.80].forEach(cx=>{
     box(root,'tool',.72,1.265,.85,ink,cx,-.9275,-.35);
     attach(root,CAD.tubeHollow(.34,.215,.58,'die',{axis:'x',segs:32,partId:'tool'}),'tool',cx,0,0);
   });
   const tips=[-1,1].map(j=>{const g=group(root,'seal');
      cyl(g,'seal',.548,.34,blue,-j*.17,0,0).rotation.z=PI/2;
      cyl(g,'seal',.79,.26,teal,j*.13,0,0).rotation.z=PI/2;
      cyl(g,'seal',.39,.51,blue,j*.515,0,0).rotation.z=PI/2;
      cyl(g,'seal',.20,1.65,steel,j*1.595,0,0).rotation.z=PI/2;return g});
   const witness=[-1,1].map(sign=>{
     const ring=trace(root,'seal',65,0xc45b09);
     ring.plot(u=>[sign*2.35,.924*cos(tau*u),.924*sin(tau*u)]);
     const tracks=times(4,j=>{const b=rod(root,'seal',.019,0xc45b09);b.userData.noCollision=true;return b});
     return d=>{
       ring.visible=d.p>.15;
       tracks.forEach((bar,j)=>{const y=.924*cos(j*PI/2),z=.924*sin(j*PI/2);
         bar.link([sign*2.35,y,z],[sign*d.end,y,z]);bar.visible=d.feed>.005;
       })
     }
   });
   const bands=times(6,j=>vector(root,'liquid',cold));
   return {move(d){
      const X=t=>d.end*(2*t-1);
      for(let j=0;j<2;j++){
        const a=PI*j,sgn=j?1:-1;
        dies[j].plot((t,u)=>{const x=3.62*(t-.5);return point(x,lerp(d.tool(x,a),1.56,u),a)});
        metalTube[j].plot((t,u)=>point(X(t),(j?d.inner:d.outer)(X(t),PI*u),PI*u));
        faces[j].plot((t,u)=>point(X(t),lerp(d.inner(X(t),a),d.outer(X(t),a),u),a));
        tips[j].position.x=sgn*(d.end+d.gap)
      }
      witness.forEach(f=>f(d));
      water.visible=d.gap<1e-6;
      water.plot((t,u)=>[X(t),(2*u-1)*d.inner(X(t),0),0]);
      bands.forEach((o,j)=>{
        const x=(j%3-1)*.94,s=j>=3?1:-1;
        o.link([x,s*.12,.018],[x,s*(d.inner(x,0)-.05),.018]);o.visible=d.grow>0
      });
      marks.forEach((o,j)=>{const l=d.point((j-2)*.86-.032),r=d.point((j-2)*.86+.032);
        o.plot((t,u)=>{const x=lerp(l,r,t);return point(x,d.inner(x,PI*u)-.005,PI*u)})
      })
   },points:d=>({tool:[0,1.41,0],tube:[-1.44,.61,0],seal:[d.end+.12,.27,.57],mark:[d.point(.86),0,-d.inner(d.point(.86),PI/2)],liquid:[-.59,-.34,0]})}
 }
});
