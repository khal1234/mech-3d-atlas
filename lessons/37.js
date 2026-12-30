lesson(37,{
 en:'Potential flow around a cylinder and a sphere',view:[3.10,2.96,7.68],rebuild:true,
 views:[['tube','무한 원기둥의 일부'],['ball','구']],
 controls:[['z0','상류에서 깊이 좌표',-.75,.75,.05,.55,'m'],['U','멀리서 유속',.6,1.4,.1,1,'m/s']],shared:['z0','U'],
 parts:{body:['고체 표면','반지름은 0.92 m입니다. 원기둥은 앞뒤로 충분히 길다고 가정합니다.'],path:['유선','어두운 선은 유체의 흐름 방향입니다. 구에서는 축 주위의 방사 방향으로 비켜 갑니다.'],bead:['추적 입자','주황색은 상류 높이가 0.19 m인 입자와 현재 속도입니다. 금색 궤적이 지나온 길입니다.']},
 events:[[0,'같은 상류 위치','유체는 왼쪽에서 오른쪽으로 흐릅니다. 주황색 표점을 찾아보세요.'],[.24,'앞쪽에서 감속','정체점 가까이에서는 입자 간격이 줄어듭니다.'],[.48,'옆으로 비키는 순간','원기둥에서는 깊이 좌표가 일정합니다. 구에서는 높이와 깊이를 함께 바꾸며 표면을 돌아갑니다.'],[.73,'뒤쪽 유동','이상유동이라 앞뒤가 대칭입니다. 실제 점성 유동의 박리와 후류는 57번과 함께 보세요.']],
 notes:['입사 속도를 U라 할 때 이상유동에서 표면 최대 속력은 원기둥 2U, 구 1.5U입니다. 원기둥의 축을 따라서는 유체가 움직이지 않습니다.','원기둥의 끝면 효과와 실제 박리 후류는 이 해에 포함되지 않습니다. 구에서도 중심을 지나는 특정 대칭면에 놓으면 깊이 변화가 0일 수 있습니다.','원기둥에는 같은 단면이 계속 이어집니다. 구에서는 입사축에서 멀어지는 모든 방사 방향으로 우회할 수 있습니다.','비압축·비점성·비회전 정상 유동을 가정했습니다. 상류의 유선 함숫값을 고정하고 속도의 역수로 통과 시간을 적분합니다. 비교할 때 입자의 통과 비율을 같게 맞춥니다.'],
 calc:(()=>{
   const cache=new Map();
   return (p,P,i)=>{
     const R=.92,b=.19,depth=P.z0;
     function line(y,z){
       const key=[i,y,z].join('_');
       if(!cache.has(key)){
         const r0=i?hypot(y,z):abs(y),n=i+2;
         let elapsed=0,previous=0;
         const list=times(221,j=>{
           const x=(j-110)*.03;let lo=max(r0,sqrt(max(0,R*R-x*x))),hi=r0+R;
           for(let k=0;k<30;k++){
             const m=(lo+hi)/2,r=hypot(x,m);
             if(m**(n-1)*(1-(R/r)**n)<r0**(n-1))lo=m;else hi=m
           }
           const rho=(lo+hi)/2,r=hypot(x,rho);
           const ux=1-(R/r)**n*(n*(x/r)**2-1)/(n-1);
           if(j)elapsed+=.015*(1/ux+1/previous);
           previous=ux;
           return {pt:[x,rho*y/r0,i?rho*z/r0:z],t:elapsed}
         });
         function at(t){
           let l=0,h=list.length-1;
           while(h-l>1){const k=(h+l)>>1;if(list[k].t<elapsed*t)l=k;else h=k}
           const u=(elapsed*t-list[l].t)/(list[h].t-list[l].t);
           return list[l].pt.map((x,j)=>lerp(x,list[h].pt[j],u))
         }
         cache.set(key,{list,at,elapsed})
       }
       return cache.get(key)
     }
     const main=line(b,depth),pt=main.at(p);
     const [x,y,z]=pt,r2=x*x+y*y+(i?z*z:0),n=2+i,k=(R/sqrt(r2))**n/(n-1);
     const vel=[1+k*(1-n*x*x/r2),-k*n*x*y/r2,i?-k*n*x*z/r2:0].map(t=>P.U*t);
     return {p,i,R,main,line,pt,vel,depth,U:P.U,sec:main.elapsed*p/P.U}
   }
 })(),
 values:d=>[['깊이 좌표',d.pt[2].toFixed(3)+' m'],['상류와의 차이',(d.pt[2]-d.depth).toFixed(3)+' m'],['표면 최고 속력',((d.i?1.5:2)*d.U).toFixed(2)+' m/s'],['통과 시간',d.sec.toFixed(2)+' s']],
 annotations(d,_s,stageInfo){
  const idx=stageInfo?.index??0;
  const vmax=((d.i?1.5:2)*d.U).toFixed(2);
  if(idx===0)return[
   {kind:'vector',from:[-2.8,.2,d.depth],to:[-1.8,.2,d.depth],label:'상류 유속 U='+d.U.toFixed(1)+' m/s',color:'#38bdf8'},
   {kind:'datum',baseFrom:[-3,0,d.depth],baseTo:[3,0,d.depth],label:'상류 깊이 z₀='+d.depth.toFixed(2),color:'#2dd4bf'}
  ];
  if(idx===1)return[
   {kind:'pin',at:[-.92,0,0],label:'앞쪽 정체점(v=0)',color:'#f59e0b'},
   {kind:'dim',from:[0,0,0],to:[0,.92,0],offset:24,label:'반지름 R=0.92 m',color:'#38bdf8'}
  ];
  if(idx===2)return[
   {kind:'vector',from:d.pt,to:d.pt.map((x,j)=>x+d.vel[j]*.45),drawArrow:false,label:'최고 '+vmax+' m/s',color:'#f97316'},
   {kind:'dim',from:[d.pt[0],d.pt[1],d.depth],to:[d.pt[0],d.pt[1],d.pt[2]],offset:22,label:'Δz='+(d.pt[2]-d.depth).toFixed(2)+' m',color:'#2dd4bf'}
  ];
  return[
   {kind:'pin',at:[.92,0,0],label:'대칭 후방 정체점',color:'#38bdf8'},
   {kind:'datum',baseFrom:[-2.8,0,0],baseTo:[2.8,0,0],label:d.i?'구 3D 우회(1.5U)':'원기둥 2D(2.0U)',color:'#f59e0b'}
  ];
 },
 graph(d){
   const X=x=>210+x*49,Y=z=>138+55*z;
   return graph('위에서 본 궤적 · 아래쪽이 +z',path([[32,138],[392,138]],muted,1,'4 3')+
      (d.i?dot(210,138,muted,d.R*49):'<rect x="165" y="48" width="90" height="173" fill="'+muted+'"/>')+
      path(d.main.list.map(o=>[X(o.pt[0]),Y(o.pt[2])]),mint,3)+dot(X(d.pt[0]),Y(d.pt[2]),amber,5)+
      text(65,49,'유입 →')+text(352,49,'유출 →'),'투영에서 선이 물체와 겹쳐도 실제 높이는 다릅니다.')
 },
 focus:d=>[.25,.5,.78,1.26,.16,1.19,0,0,0,'위쪽에서 보기',
  d.i?(d.depth===0?'깊이 좌표가 0인 대칭면입니다. 상류의 깊이 좌표를 바꿔 보세요.':'표점이 처음의 깊이 좌표에서 벗어납니다. 원기둥에서는 같은 깊이가 유지됩니다.'):'이 입자는 높이만 바뀌며 돌아갑니다. 깊이 좌표는 처음과 같습니다.'],
 draw(root,ctx){
   const body=ctx.variantIndex?ball(root,'body',.92,blue):cyl(root,'body',.92,3.24,blue);
   if(!ctx.variantIndex)body.rotation.x=PI/2;
   const list=[];
   for(const z of [-.68,0,.68])for(const y of [-1.15,-.63,-.25,.25,.63,1.15]){
     list.push({z,y,line:trace(root,'path',221,0x42859a),spots:times(4,()=>ball(root,'path',.034,teal))})
   }
   const bead=ball(root,'bead',.117,hot),guide=trace(root,'path',221,ink),past=trace(root,'bead',221,gold);
   let ready=false;const V=vector(root,'bead',hot);
   return {move(d){
     for(const {y,z,line,spots} of list){
       const g=d.line(y,z);
       if(!ready)line.plot((_,j)=>g.list[j].pt);
       spots.forEach((v,j)=>v.position.set(...g.at((d.sec*d.U/g.elapsed+j/4)%1)))
     }
     if(!ready)guide.plot((_,j)=>d.main.list[j].pt);
     ready=true;
     V.link(d.pt,d.pt.map((x,j)=>x+d.vel[j]*.52));
     bead.position.set(...d.pt);past.plot(t=>d.main.at(t*d.p));past.position.y=.006;
   },points:d=>({bead:d.pt,body:[-.39,.43,.69],path:d.line(-.63,.68).at(.77)})}
 }
});
