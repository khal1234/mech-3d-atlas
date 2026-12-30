lesson(30,{
 en:'Jominy end quench and hardness survey',view:[3.78,1.54,8.64],target:[0,-.08,0],
 views:[['cool','한쪽 끝 수냉 · 열전도 근사'],['test','급랭 후 연마면 · 실제 시험값',{},['time']]],
 controls:[['time','냉각 종료 Fo',.04,.32,.04,.16,''],['where','관찰 지점',1,6,1,3,'번']],shared:['where'],
 parts:{steel:['원통 시편','길이 102 mm, 지름 25.4 mm를 예로 들었습니다. 하단에서 거리를 잽니다.'],jet:['급랭 단부','세로로 세운 시편의 아래쪽 한 면에만 물이 닿습니다.'],gauge:['관찰점','같은 거리를 두 화면에서 대조합니다.'],indent:['연마면과 압흔','급랭 후 길이 방향으로 평면을 만들어 경도를 측정합니다.']},
 events:[[0,'거리 원점','아래 단부에서 위로 거리를 잽니다. 두 화면은 급랭 단계와 그 뒤의 경도 측정 단계입니다.'],[.21,'가까운 지점','분사 쪽에 가까운 점은 일찍 식습니다. 시험에서는 가까운 쪽의 경도가 높게 나왔습니다.'],[.52,'거리에 따른 차이','원하는 위치를 선택해 온도와 경도 자료의 위치를 맞춰 보세요.'],[.89,'조직과 경도','먼 곳은 더 천천히 식습니다. 경도 하나만으로 마르텐사이트의 부피분율을 확정할 수 없습니다.']],
 notes:['단부에서 멀어질수록 냉각이 느려지는 경향을 이용해 경화가 유지되는 깊이를 비교합니다. 급랭 뒤의 경도를 단부 거리별로 기록합니다.','온도 그래프는 열전도 방정식의 무차원 예시입니다. 경도는 별개의 EN 42CrMo4 시편에서 측정한 값으로 온도 그래프에서 환산하지 않았습니다.','단부 부근에는 보통 마르텐사이트가 많이 생깁니다. 멀어지면 베이나이트 또는 페라이트와 펄라이트 등 다른 조직도 나타날 수 있습니다.','급랭은 아래쪽 일정 온도, 옆면과 위쪽 단열의 1차원 전도 근사입니다. 실제 대류·상변태 잠열을 제외했습니다. 측정 화면은 METAL 2023 표 3에서 고른 여섯 점이며 압흔은 확대했습니다.'],
 calc(p,P,i){
   const data=[[1.5,55],[5,54],[10,52],[20,42],[30,37],[50,35]],j=P.where-1,x=data[j][0],Fo=p*P.time;
   const temp=(x,t=Fo)=>{
     if(x===0)return 0;if(t<1e-9)return 1;
     let sum=0;
     for(let n=0;n<160;n++){const k=(n+.5)*PI,e=exp(-k*k*t);if(e<1e-10)break;sum+=2*sin(k*x/102)*e/k}
     return sat(sum)
   };
   return {data,i,p,x,j,Fo,temp,tmax:P.time,now:min(5,Math.floor(6*p)),progress:min(1,6*p-j),y:x=>-1.48+x/32}
 },
 values:d=>[['단부 거리',d.x+' mm'],...(d.i?[['현재 검사',d.data[d.now][0]+' mm'],['관찰점 HRC',d.data[d.j][1]+''],['재료','EN 42CrMo4']]:[['Fo = αt/L²',d.Fo.toFixed(3)],['관찰점 온도비',d.temp(d.x).toFixed(3)],['반대쪽 온도비',d.temp(102).toFixed(3)]])],
 annotations(d,_s,stageInfo){
  const idx=stageInfo?.index??0;
  const H=-1.48,L=102/32;
  if(idx===0)return[
   {kind:'datum',baseFrom:[-.65,H,0],baseTo:[.65,H,0],label:d.i?'시편 하단 기준 x=0':'급랭 단부 원점 x=0',color:'#38bdf8'},
   {kind:'dim',from:[.58,H,0],to:[.58,H+L,0],offset:24,label:'시편 길이 102 mm',color:'#2dd4bf'}
  ];
  if(idx===1)return[
   d.i
    ?{kind:'datum',baseFrom:[-.65,H,.35],baseTo:[.65,H,.35],label:'시편 하단 기준면(x=0)',color:'#38bdf8'}
    :{kind:'vector',from:[0,H-.78,0],to:[0,H-.05,0],label:'하단 수냉 분사',color:'#38bdf8'},
   {kind:'dim',from:[-.65,H,0],to:[-.65,d.y(d.x),0],offset:-24,label:'거리 x='+d.x+' mm',color:'#f59e0b'}
  ];
  if(idx===2)return[
   {kind:'pin',at:[.43,d.y(d.x),0],label:d.i?'HRC '+d.data[d.j][1]:'온도비 '+d.temp(d.x).toFixed(2),color:'#f59e0b'},
   {kind:'datum',baseFrom:[-.6,d.y(d.x),0],baseTo:[.6,d.y(d.x),0],label:d.i?'관찰 x='+d.x+' mm':'Fo='+d.Fo.toFixed(2),color:'#2dd4bf'}
  ];
  return[
   {kind:'dim',from:[.58,H,0],to:[.58,H+50/32,0],offset:24,label:'측정 구간 50 mm',color:'#f97316'},
   {kind:'datum',baseFrom:[-.6,H+L,0],baseTo:[.6,H+L,0],label:d.i?'연마면 경도 곡선':'상단 냉각 지연',color:'#38bdf8'}
  ];
 },
 graph(d){
   const axis=path([[48,52],[48,209],[384,209]]),X=x=>48+6.45*x,Y=h=>209-5*(h-30);
   if(d.i)return graph('EN 42CrMo4 · 실측 경도 HRC',axis+text(32,63,'60')+text(32,210,'30')+
    d.data.map(([x,y],k)=>dot(X(x),Y(y),k===d.j?amber:k<=d.now?mint:muted,k===d.j?7:4)+text(X(x),Y(y)-12-(k===1?12:0),y)).join('')+
    text(51,225,'0')+text(355,225,'50 mm'),'표 3의 일부입니다. 측정점 사이 값은 표시하지 않았습니다.');
   return graph('계산한 온도비 · 초기 1, 급랭면 0',axis+text(34,58,'1')+text(34,211,'0')+
    d.data.map(([x],j)=>curve(100,t=>[48+330*t,209-155*d.temp(x,t*d.tmax)],j===d.j?amber:muted,j===d.j?3:1)).join('')+
    dot(48+330*d.p,209-155*d.temp(d.x))+text(345,228,'Fo '+d.tmax.toFixed(2)),'금색이 선택한 위치입니다. 같은 시각에 높을수록 덜 식었습니다.')
 },
 focus:d=>d.i?[(.1+d.j)/6,(d.j+.69)/6,min(.995,(d.j+.99)/6),1.75,.56,.065,0,d.y(d.x),0,'연마면의 압흔','분사한 아래쪽부터 잰 위치를 그래프의 가로축과 맞춥니다.']:[.13,.33,.61,1.52,.34,.12,0,-.83,0,'먼저 식는 단부','고리 위치의 색과 위쪽의 색을 같은 시각에 비교하세요.'],
 draw(root,ctx){
   const R=12.7/32,L=102/32,H=-1.48,index=mesh(root,'gauge',new T.TorusGeometry(R+.037,.025,8,48,ctx.variantIndex?tau-.54:tau),gold);index.rotation.x=PI/2;index.rotation.z=ctx.variantIndex?PI/2+.27:0;
   if(ctx.variantIndex){
     const q=(12.7-.38)/32,b=sqrt(R**2-q*q),shape=new T.Shape();
     shape.absarc(0,0,R,atan2(q,-b),tau+atan2(q,b),false);shape.closePath();
     const obj=mesh(root,'steel',new T.ExtrudeGeometry(shape,{depth:L,bevelEnabled:false,curveSegments:48}),blue,0,H+L,0);obj.rotation.x=PI/2;
     box(root,'indent',2*b,L,.005,silver,0,H+L/2,q);
     box(root,'steel',1.95,.19,1.45,blue,-.22,H-.095,0);
     box(root,'gauge',.33,L,.1,teal,-.76,H+L/2,.18);
     times(21,j=>box(root,'gauge',j%2?.12:.225,.018,.024,blue,-.597-(j%2?.06:.113),H+5*j/32,.238));
     const guide=box(root,'gauge',.46,.034,.04,gold,-.62,H,.265);
     const sensor=cyl(root,'indent',.081,.4,blue);sensor.rotation.x=PI/2;
     box(root,null,.64,.19,.96,ink,0,H-.095,1.21);
     box(root,null,.36,2.20,.24,ink,0,H+1.10,1.56);
     const spindle=rod(root,null,.055,steel);
     const points=times(6,()=>ball(root,'indent',.021,ink)),tip=mesh(root,'indent',new T.ConeGeometry(.065,.18,24),blue);
     tip.rotation.x=-PI/2;
     return {move(d){
        guide.position.y=index.position.y=d.y(d.x);const u=min(1,d.p*6-d.now);
        points.forEach((v,j)=>{v.visible=j<d.now||j===d.now&&u>=.66;v.position.set(0,d.y(d.data[j][0]),q+.006)});
        const y0=d.y(d.data[max(0,d.now-1)][0]),y1=d.y(d.data[d.now][0]);
        tip.position.set(0,lerp(y0,y1,ease(u,0,.27)),q+.093+.41*(1-ease(u,.29,.66)+ease(u,.72,.99)));sensor.position.copy(tip.position);sensor.position.z+=.29;
        spindle.link([0,tip.position.y,sensor.position.z+.203],[0,tip.position.y,1.437])
     },points:d=>({steel:[.37,.98,0],gauge:[-.43,d.y(d.x),0],indent:tip.position.toArray()})}
   }
   const geo=new T.CylinderGeometry(R,R,L,42,64),mat=metal(0xffffff),positions=geo.attributes.position;
   const colors=new T.BufferAttribute(new Float32Array(3*positions.count),3);geo.setAttribute('color',colors);mat.vertexColors=true;
   mesh(root,'steel',geo,mat,0,H+L/2,0);
   const jet=cyl(root,'jet',.142,.69,metal(cold,.51),0,H-.345,0);
   const drops=times(8,j=>ball(root,'jet',.046,cold));cyl(root,'jet',.217,.23,blue,0,H-.805,0);
   // Jominy quench fixture frame & top flange hanger (Jominy quench fixture)
   box(root,null,2.45,.12,.92,ink,0,H-.98,0);
   for(const sx of [-1.05,1.05])box(root,null,.14,L+.98,.18,steel,sx,H-.92+(L+.98)/2,-.28);
   box(root,null,2.24,.12,.48,steel,0,H+L+.06,-.12);
   box(root,null,.98,.08,.76,blue,0,H+L+.04,0);
   return {move(d){
     index.position.y=d.y(d.x);
     const palette=times(65,j=>new T.Color(cold).lerp(new T.Color(hot),d.temp(102*j/64)));
     for(let j=0;j<colors.count;j++){
       const c=palette[Math.round((.5+positions.getY(j)/L)*64)];colors.setXYZ(j,c.r,c.g,c.b)
     }
     colors.needsUpdate=true;
     drops.forEach((o,j)=>o.position.set(.078*cos(j*2),H-.66+.60*((3*d.p+j/8)%1),.11))
   },points:d=>({steel:[.38,.98,0],jet:[.148,H-.42,0],gauge:[-.43,d.y(d.x),0]})}
 }
});
