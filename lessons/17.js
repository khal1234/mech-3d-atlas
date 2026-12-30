lesson(17,{
 en:'Transient cooling of a sphere',view:[2.94,1.68,6.39],
 views:[['field','구 내부의 온도 분포'],['uniform','집중용량 근사']],
 controls:[['bi','비오 수 hR/k',.1,5,.1,2.4,'']],shared:['bi'],
 parts:{skin:['구 표면','구 전체 표면에서 같은 대류 조건으로 열이 빠져나갑니다.'],profile:['중심 절단면','각 띠의 색은 해당 반경의 온도입니다. 고체가 여러 층으로 구분된 것은 아닙니다.'],probe:['반경 표점','왼쪽부터 중심, 반경의 절반, 표면 위치입니다.']},
 events:[[0,'같은 초기 온도','초기에는 구 전체가 500 °C이고 주위 유체는 20 °C입니다.'],[.13,'속을 들여다보기','앞쪽 위의 1/4을 열었습니다. 단면 위 세 막대의 높이는 주위 온도 20 °C를 기준으로 한 온도차입니다.'],[.32,'온도차','세 위치의 온도를 비교하세요. 집중용량 근사는 모든 위치가 동시에 같은 온도로 식는다고 가정합니다.'],[.85,'외형으로 복귀','표면과 중심의 온도차를 숫자로 확인합니다. 단면을 감춰도 내부의 냉각은 계속됩니다.']],
 notes:['반경 기준 비오 수 Bi = hR/k, 푸리에 수 Fo = αt/R²입니다. 구의 중심에서는 온도 기울기가 0이고 표면에서는 열전도와 대류가 평형입니다.','집중용량법의 특성길이는 부피를 표면적으로 나눈 R/3입니다. 따라서 적용 기준에서 쓰는 비오 수는 여기 표시한 값의 1/3입니다.','표면이 먼저 식습니다. Bi가 크면 내부 전도 저항이 커서 표면 온도만으로 중심 온도를 정하기 어렵습니다.','일정한 물성·대류계수, 상변화와 발열이 없는 구입니다. 분포는 64항 고유함수 급수, 집중용량 비교는 exp(−3 Bi Fo)입니다. 실제 급랭 조직을 예측하지 않습니다.'],
 calc:(()=>{
   const cache=new Map();
   return (p,P,i)=>{
     const B=P.bi,Fo=.84*p;
     if(!cache.has(B)){
       cache.set(B,times(64,k=>{
         let l=PI*k+1e-9,h=PI*(k+1)-1e-9;
         for(let j=0;j<55;j++){
           const mid=(l+h)/2;
           if(1-mid/tan(mid)<B)l=mid;else h=mid
         }
         const z=(l+h)/2;
         return [z,4*(sin(z)-z*cos(z))/(2*z-sin(2*z))]
       }))
     }
     const terms=cache.get(B).map(([z,c])=>[z,c*exp(-z*z*Fo)]);
     const normalized=r=>p===0?1:i?exp(-3*B*Fo):terms.reduce((t,[z,c])=>t+(r===0?c:c*sin(z*r)/(z*r)),0);
     return {p,Fo,B,i,temperatures:times(65,k=>20+480*normalized(k/64))}
   }
 })(),
 values:d=>[['Fo',d.Fo.toFixed(3)],...['중심','중간','표면'].map((s,i)=>[s,d.temperatures[32*i].toFixed(1)+' °C'])],
 annotations(d,_s,st){
   const idx=st?.index??0,R=1.52,dt=(d.temperatures[0]-d.temperatures[64]).toFixed(1);
   const hOf=v=>.03+1.17*(v-20)/480;
   const x1=R*cos(.62),z1=.015+R*sin(.62);
   if(idx===0)return [
     {kind:'dim',from:[0,0,0],to:[R,0,0],offset:24,label:'구 반경 R',color:'#38bdf8'},
     {kind:'vector',from:[0,R,0],to:[0,R+.6,0],label:'Bi='+d.B.toFixed(1)+' 대류방열',color:'#f97316'}
   ];
   if(idx===1)return [
     {kind:'datum',baseFrom:[0,.03,0],baseTo:[x1,.03,z1],label:'주위 20 °C 기준',color:'#2dd4bf'},
     {kind:'dim',from:[0,hOf(d.temperatures[64]),0],to:[0,hOf(d.temperatures[0]),0],offset:-26,label:'ΔT='+dt+' °C',color:'#f59e0b'}
   ];
   if(idx===2)return [
     {kind:'dim',from:[0,.03,0],to:[0,hOf(d.temperatures[0]),0],offset:-24,label:'중심 '+d.temperatures[0].toFixed(0)+' °C',color:'#f97316'},
     {kind:'dim',from:[x1,.03,z1],to:[x1,hOf(d.temperatures[64]),z1],offset:24,label:'표면 '+d.temperatures[64].toFixed(0)+' °C',color:'#38bdf8'}
   ];
   return [
     {kind:'vector',from:[0,R,0],to:[0,R+.65,0],label:'Fo='+d.Fo.toFixed(2)+' 냉각중',color:'#38bdf8'},
     {kind:'dim',from:[0,0,0],to:[R,0,0],offset:24,label:'내부 ΔT='+dt+' °C',color:'#f59e0b'}
   ];
 },
 graph(d){
   const X=x=>55+306*x,Y=t=>213-(t-20)*.32,A=d.temperatures;
   return graph('반경별 온도 (°C)',path([[55,44],[55,213],[372,213]])+
    [20,250,500].map(t=>text(33,Y(t)+4,t)+path([[55,Y(t)],[361,Y(t)]],muted,.7,'2 4')).join('')+
    path(A.map((t,j)=>[X(j/64),Y(t)]),mint,2.6)+
    [0,.5,1].map((r,i)=>dot(X(r),Y(A[32*i]),amber)+text(X(r),230,['중심','R/2','표면'][i])).join(''),
    d.i&&d.B>.3?'Bi/3이 0.1을 넘습니다. 근사 오차를 비교해 보세요.':'같은 시각, 같은 고체 내부의 온도를 비교합니다.')
 },
 focus:d=>[.132,.197,.72,1.13,.47,.39,.06,.02,0,'중심과 표면 비교',
  d.i?'세 막대 높이가 같습니다. 집중용량법은 중심과 표면의 온도차를 무시합니다.':'중심에서 표면 순으로 막대가 낮아집니다. 두 끝의 온도차는 '+(d.temperatures[0]-d.temperatures[64]).toFixed(1)+' °C입니다.'],
 draw(root){
   const R=1.52;
   const rear=mesh(root,'skin',new T.SphereGeometry(R,88,48,PI,PI),hot);
   const lower=mesh(root,'skin',new T.SphereGeometry(R,88,24,0,PI,PI/2,PI/2),hot);
   const front=mesh(root,'skin',new T.SphereGeometry(R,88,24,0,PI,0,PI/2),hot);
   const cut=group(root,'profile');
   const colors=new T.BufferAttribute(new Float32Array(65*89*3),3);
   for(const flat of [false,true]){
     const face=patch(cut,'profile',64,88,new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true}));
     face.geometry.setAttribute('color',colors);
     face.plot((t,u)=>[R*t*cos(PI*u),flat?0:R*t*sin(PI*u),flat?R*t*sin(PI*u):0]);
     for(const f of [.5,1]){
       const line=trace(cut,'profile',80,f===1?0x26405c:0xffffff);
       line.plot(u=>[R*f*cos(PI*u),flat?.006:R*f*sin(PI*u),flat?R*f*sin(PI*u):.006]);
     }
   }
   // Probe heights are superimposed readings, not material boundaries.
   const probes=times(3,k=>{
     const f=R*k/2,x=f*cos(.62),z=.015+f*sin(.62);
     const stick=rod(cut,'probe',.035,ink);
     const bead=ball(cut,'probe',.074,hot);
     const baseDot=ball(cut,'probe',.046,ink,x,.018,z);
     [stick,bead,baseDot].forEach(o=>{o.userData.noCollision=true});
     return {stick,bead,x,z}
   });
   const palette=[0x113d89,0x159acb,0x39d4c0,0xffd66c,0xff8336,0xb82226].map(c=>new T.Color(c));
   const shade=t=>{const a=5*sat((t-20)/480),j=min(4,Math.floor(a));return palette[j].clone().lerp(palette[j+1],a-j)};
   return {move(d){
     const A=d.temperatures,section=d.p>=.13&&d.p<.85;
     rear.material.color.copy(shade(A[64]));front.material.color.copy(rear.material.color);lower.material.color.copy(rear.material.color);
     front.visible=!section;cut.visible=section;
     probes.forEach(({x,z,stick,bead},k)=>{
       const t=A[k*32],y=.03+1.17*(t-20)/480;
       stick.link([x,.019,z],[x,y,z]);bead.position.set(x,y,z);
       bead.material.color.copy(shade(t));
     });
     A.forEach((v,k)=>{
       const c=shade(v);for(let j=0;j<=88;j++)colors.setXYZ(j*65+k,c.r,c.g,c.b)
     });
     colors.needsUpdate=true;
   },points:()=>({skin:[0,1.46,-.24],profile:cut.visible?[-.68,.51,0]:null,probe:cut.visible?probes[1].bead.position.toArray():null})}
 }
});
