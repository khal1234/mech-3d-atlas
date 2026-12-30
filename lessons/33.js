lesson(33,{
 en:'Single-rod double-acting cylinder',view:[2.3,2.7,10.8],target:[1.39,.19,0],rebuild:true,
 views:[['push','전진 · 왼쪽 급유'],['pull','후진 · 오른쪽 급유']],
 controls:[['pressure','공급 압력',1,10,.5,5,'MPa'],['diameter','로드 지름',10,36,2,24,'mm']],shared:['diameter','pressure'],
 parts:{piston:['피스톤과 로드','왼쪽 면은 원 전체에, 오른쪽 면은 로드를 뺀 고리에 압력을 받습니다.'],barrel:['실린더 절개','옆면을 열어 내부를 보여 줍니다. 양쪽 끝의 포트에서 기름이 드나듭니다.'],left:['왼쪽 챔버','전진할 때 공급받고 후진할 때 탱크로 배출합니다.'],right:['로드 쪽 챔버','후진할 때 급유구입니다. 로드가 중앙을 차지합니다.'],load:['이론 추력','하중 없이 실제로 가속한 힘을 뜻하지 않습니다.']},
 events:[[0,'입구와 출구','주황색은 공급, 청록색은 배출입니다. 양쪽 유로에 놓인 점의 진행 방향을 보세요.'],[.28,'행정 중간','양쪽의 피스톤 이동 거리는 같아도 밀려나는 기름의 부피는 다릅니다.'],[.61,'힘이 작용하는 면','후진 때는 로드가 차지한 면적에 유압이 작용하지 않습니다.'],[.93,'행정 끝','같은 유량이면 로드 쪽에 기름이 덜 필요해 후진 시간이 짧습니다. 두 탭은 같은 행정 비율로 재생합니다.']],
 notes:['실린더 내경은 50 mm입니다. 압력에 유효 면적을 곱하면 이론 추력, 유량을 유효 면적으로 나누면 속도입니다.','로드가 굵어질수록 같은 압력에서 후진 추력이 작아지고, 같은 공급 유량에서 후진 속력은 커집니다.','전진은 피스톤 단면 전체를 사용하고 후진은 로드 단면을 뺀 고리만 사용합니다.','행정 100 mm, 일정한 공급 유량 6 L/min, 탱크 게이지압 0으로 비교합니다. 씰 마찰과 배압은 무시했습니다. 포트 표시점은 유동 방향을 나타냅니다. 금색 화살표는 실린더 벽을 넘지 않도록 행정 시작부에서 길이를 줄였습니다.'],
 calc(p,P,i){
   const D=P.diameter,Ap=625*PI,Ar=PI*(625-D*D/4),A=i?Ar:Ap,s=i?-1:1,u=sat((p-.035)/.895);
   return {D,Ap,Ar,A,s,u,f:A*P.pressure/1000,t:A/1000,v:1e5/A,x:s*(2*u-1)*1.23,P:P.pressure};
 },
 values:d=>[['급유 면적',d.A.toFixed(1)+' mm²'],['추력',d.f.toFixed(2)+' kN'],['속력',d.v.toFixed(1)+' mm/s'],['행정 시간',d.t.toFixed(2)+' s']],
 annotations(d,_s,stageInfo){
  const idx=stageInfo?.index??0;
  const fTxt=d.f.toFixed(2)+' kN',vTxt=d.v.toFixed(0)+' mm/s';
  if(idx===0)return[
   {kind:'vector',from:[-1.51,1.62,.24],to:[-1.51,d.s>0?.85:2.1,.24],label:d.s>0?'좌측 고압 급유':'좌측 배출',color:d.s>0?'#f97316':'#2dd4bf'},
   {kind:'vector',from:[1.51,1.62,.24],to:[1.51,d.s<0?.85:2.1,.24],label:d.s<0?'우측 고압 급유':'우측 배출',color:d.s<0?'#f97316':'#2dd4bf'}
  ];
  if(idx===1)return[
   {kind:'dim',from:[-1.68,-.88,0],to:[1.68,-.88,0],offset:-24,label:'행정 100 mm',color:'#38bdf8'},
   {kind:'vector',from:[d.x,0,.68],to:[d.x+d.s*.72,0,.68],label:'속력 '+vTxt,color:'#f59e0b'}
  ];
  if(idx===2)return[
   {kind:'dim',from:[d.x,-.615,.15],to:[d.x,.615,.15],offset:24,label:'유효면적 '+d.A.toFixed(0)+' mm²',color:'#2dd4bf'},
   {kind:'vector',from:[d.x-d.s*.65,.4,.15],to:[d.x-d.s*.11,.4,.15],drawArrow:false,label:'추력 '+fTxt,color:'#f97316'}
  ];
  return[
   {kind:'dim',from:[-1.68,.78,0],to:[1.68,.78,0],offset:22,label:'행정시간 '+d.t.toFixed(2)+' s',color:'#38bdf8'},
   {kind:'datum',baseFrom:[d.x-.11,-.72,0],baseTo:[d.x+.11,-.72,0],label:d.s>0?'전진(전체 원단면)':'후진(고리 단면)',color:'#f59e0b'}
  ];
 },
 graph(d){
   return graph('압력을 받는 피스톤 단면',[
     ['전진',d.Ap],['후진',d.Ar]
   ].map(([name,A],i)=>{
      const x=113+192*i,c=d.s===(i?-1:1)?amber:muted;
      return text(x,52,name,c,14)+dot(x,126,c,60)+(i?dot(x,126,'#142736',60*d.D/50):'')+text(x,211,(A*d.P/1000).toFixed(2)+' kN',c,14)
   }).join(''),'두 원의 외경은 같습니다. 오른쪽 원에서 로드 단면을 뺍니다.')
 },
 focus:d=>[.19,.49,.78,1.58,d.s===1?-.69:.69,.23,0,0,0,'유효 단면적',
   d.s===1?'원 전체가 공급 압력을 받습니다. 청록색 고리 쪽 기름이 배출됩니다.':'로드가 실린더 안으로 들어갑니다. 기름은 로드를 둘러싼 고리 공간에만 들어갑니다.'],
 draw(root,ctx){
   const rad=ctx.params.diameter*.0123,i=ctx.variantIndex;
   const mover=group(root,'piston'),piston=cyl(mover,'piston',.615,.215,blue);piston.rotation.z=PI/2;
   const rodLength=3.23,stem=cyl(mover,'piston',rad,rodLength,steel,rodLength/2+.1075,0,0);stem.rotation.z=PI/2;
   const head=cyl(mover,'piston',rad+.09,.12,blue,rodLength+.1675,0,0);head.rotation.z=PI/2;
   const oil=(id,inside,c)=>{
      const body=group(root,id),inner=!!inside;
      const face=metal(c,.52);
      const q=inner?inside:0;
      const coords=[[q,0],[.615,0],[.615,1],[q,1],[q,0]];
      const ring=mesh(body,id,new T.LatheGeometry(coords.map(v=>new T.Vector2(...v)),64,PI/2,PI),c);
      for(const sign of [-1,1])box(body,id,.615-q,1,.004,face,sign*(.615+q)/2,.5,0);
      body.rotation.z=-PI/2;return body;
   };
   const left=oil('left',0,i?teal:hot),right=oil('right',rad,i?hot:teal);
   for(const [l,r,start,len] of [[-1.68,-1.62,PI/2,PI],[-1.62,-1.396,PI/2,PI-.187],[-1.396,1.396,PI/2,PI],[1.396,1.62,PI/2,PI-.187],[1.62,1.68,PI/2,PI]]){
     const shell=mesh(root,'barrel',new T.LatheGeometry([[.615,l],[.69,l],[.69,r],[.615,r],[.615,l]].map(v=>new T.Vector2(...v)),48,start,len),steel);
     shell.rotation.z=-PI/2;
   }
   const plate=cyl(root,'barrel',.745,.18,blue,-1.77,0,0);plate.rotation.z=PI/2;
   const bush=mesh(root,'barrel',new T.LatheGeometry([[rad,-.09],[.745,-.09],[.745,.09],[rad,.09],[rad,-.09]].map(v=>new T.Vector2(...v)),64),blue,1.77,0,0);bush.rotation.z=PI/2;
   // Grounded mounting base, end-cap foot brackets, and 4/3 directional valve manifold
   box(root,null,4.4,.16,1.8,ink,0,-1.24,0);
   for(const sx of [-1.77,1.77]){
     box(root,null,.18,.415,.96,steel,sx,-.9525,0);
     box(root,null,.42,.06,1.24,blue,sx,-1.13,0);
   }
   for(const sx of [-1.508,1.508])cyl(root,null,.155,.24,steel,sx,1.66,0);
   cyl(root,null,.078,3.016,steel,0,1.72,0).rotation.z=PI/2;
   box(root,null,.92,.38,.46,blue,0,1.83,0);
   box(root,null,.16,3.07,.16,ink,0,.375,-.82);
   box(root,null,.24,.16,.51,steel,0,1.83,-.485);
   const flow=times(2,j=>{
     const x=j?1.508:-1.508,id=j?'right':'left',c=i===j?hot:teal;
     const pipe=cyl(root,id,.112,.96,metal(c,.32),x,1.08,0);
     return times(4,k=>{const b=ball(root,id,.054,c,x,1,0);b.userData.noCollision=true;return b})
   });
   const forces=times(4,()=>vector(root,'load',gold));
   return {move(d){
     mover.position.x=d.x;
     left.position.x=-1.68;left.scale.y=1.68+d.x-.1075;
     right.position.x=d.x+.1075;right.scale.y=1.68-d.x-.1075;
     flow.forEach((dots,j)=>dots.forEach((dot,k)=>{const v=(k/4+3*d.u*(j?(d.Ar/d.A):(d.Ap/d.A)))%1;dot.position.y=.57+.94*(i===j?1-v:v)}));
     forces.forEach((v,k)=>{
       const cut=i?rad:0;
       const y=(k<2?1:-1)*(cut+(.615-cut)*(k%2?.76:.33));
       const x=d.x-.108*d.s;
       v.link([x-d.s*(min(.08+d.f*.046,1.635+d.s*x)),y,.042],[x,y,.042])
     })
   },points:d=>({piston:[d.x,0,.61],barrel:[-1.79,.41,.31],left:[-1.51,1.51,0],right:[1.51,1.51,0],load:[d.x-d.s*.25,.45,.04]})}
 }
});
