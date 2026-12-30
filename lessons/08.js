lesson(8,{
 en:'Elastic–plastic torsion',view:[6.6,2.21,5.6],target:[.43,0,0],span:5.4,
 views:[['cycle','토크를 가한 뒤 제하'],['load','최대 토크 유지']],
 controls:[['q','최대 비틀림 / 첫 항복 비틀림',1,5,.1,2.5,'배']],shared:['q'],
 parts:{shaft:['원형축','축에 그은 가는 선의 기울기가 비틀림률입니다.'],core:['탄성 핵','하중을 키울 때에도 항복하지 않은 중심부입니다.'],rim:['바깥 영역','완전소성 모델에서 항복한 적이 있는 영역입니다.'],stress:['전단응력','같은 반경 위의 접선 방향 응력입니다. 화살표는 절단면에서 떨어뜨려 그렸습니다.']},
 events:[[0,'첫 항복 전','바깥쪽일수록 전단응력이 큽니다. 축 표면의 나선을 보세요.'],[.26,'항복 경계','첫 항복 이후에는 바깥 영역의 응력이 항복 전단응력으로 일정합니다.'],[.56,'최대 토크','하중을 유지하는 경우와 제하하는 경우를 비교하세요.'],[.91,'절단면 비교','제하 후에는 탄성 회복분만큼 표면의 전단응력이 낮아집니다.']],
 notes:['원형축의 반경을 R, 전단 항복응력을 k라 할 때 첫 항복 토크는 πkR³/2입니다. 탄성 핵 반경이 c이면 최대 토크의 비는 4/3 − (c/R)³/3입니다.','제하 후 전단응력이 모든 반경에서 0이라는 뜻으로 합토크 0을 해석하면 안 됩니다.','안쪽과 바깥쪽의 응력이 반대 토크를 만들어 상쇄합니다. 처음부터 탄성인 경우에는 잔류응력이 없습니다.','균질한 원형축, 미소변형, 탄성 완전소성, 역항복 없는 탄성 제하를 가정했습니다. 변형각은 확대했습니다.'],
 calc(p,P,i){
   const q=P.q*ease(p,0,.56),b=min(1,1/(q||1)),t=q<1?q:(4-b**3)/3;
   const drop=i?0:t*ease(p,.58,.91);
   return {q,b,t:t-drop,drop,angle:(q-drop)*.49,surf:min(q,1)-drop};
 },
 focus:(d,s)=>[.55,.915,1,1.53,1.31,.18,1.65,.08,0,'제하 후와 최대 토크 유지',
  s.variantIndex?'최대 토크를 계속 가하므로 표면 전단응력도 유지됩니다.':d.q>1?'제하로 합토크가 0이 되어도 표면 부근의 붉은 화살표는 안쪽과 반대로 향합니다.':'탄성 범위에서 제하하면 모든 화살표가 사라집니다.'],
 values:d=>[['토크 / 첫 항복 토크',d.t.toFixed(3)],['미항복 반경 c/R',d.b.toFixed(3)],['표면 τ/k',d.surf.toFixed(3)]],
 annotations(d,_s,st){
   const idx=st?.index??0,r=.99;
   if(idx===0)return [
     {kind:'dim',from:[1.72,0,0],to:[1.72,r,0],offset:24,label:'축 반경 R',color:'#38bdf8'},
     {kind:'vector',from:[1.72,r,0],to:[1.72,r,.94*d.surf],label:'표면 τ/k='+d.surf.toFixed(2),color:'#2dd4bf'}
   ];
   if(idx===1)return [
     {kind:'dim',from:[1.72,0,0],to:[1.72,r*d.b,0],offset:-24,label:'탄성핵 c/R='+d.b.toFixed(2),color:'#2dd4bf'},
     {kind:'datum',baseFrom:[1.70,0,0],baseTo:[1.70,r,0],label:'항복 경계선',color:'#f59e0b'}
   ];
   if(idx===2)return [
     {kind:'dim',from:[1.72,r*d.b,0],to:[1.72,r,0],offset:24,label:'소성역 '+(1-d.b).toFixed(2)+'R',color:'#f59e0b'},
     {kind:'vector',from:[1.72,r,0],to:[1.72,r,.94*d.surf],label:'T/Ty='+d.t.toFixed(2),color:'#f97316'}
   ];
   return [
     {kind:'vector',from:[1.72,r,0],to:[1.72,r,.94*d.surf],label:'표면 τ/k='+d.surf.toFixed(2),color:d.surf<0?'#f97316':'#38bdf8'},
     {kind:'vector',from:[1.72,.5*r*d.b,0],to:[1.72,.5*r*d.b,.94*(min(d.q*.5*d.b,1)-.5*d.b*d.drop)],label:d.drop>0?'내부 잔류응력':'탄성핵 전단응력',color:'#2dd4bf'}
   ];
 },
 graph(d){
   const X=r=>54+310*r,Y=y=>167-105*y;
   return graph('반경에 따른 전단응력 τ/k',
    path([[54,43],[54,216]])+path([[54,167],[378,167]])+text(39,66,'1')+text(38,171,'0')+text(380,186,'R')+
    path([[54,Y(1)],[364,Y(1)]],muted,1,'3 4')+
    path([[X(0),Y(0)],[X(d.b),Y(min(d.q,1))],[364,Y(min(d.q,1))]],amber,2.4)+
    path([[X(0),Y(0)],[X(d.b),Y(min(d.q,1)-d.b*d.drop)],[364,Y(d.surf)]],mint,2.6)+dot(364,Y(d.surf),mint)+
    text(164,226,'금색 · 제하 전',amber)+text(291,226,'청록 · 현재',mint),'토크는 각 반경의 전단응력에 2πr²을 곱해 적분합니다.')
 },
 draw(root){
   const x=1.65,L=3.7,r=.99;
   const body=cyl(root,'shaft',r,L,steel,x-L/2,0,0);body.rotation.z=-PI/2;
   box(root,'shaft',.25,2.58,2.55,blue,x-L-.125,0,0);
   const hub=cyl(root,'core',r,.008,teal,x+.012,0,0);hub.rotation.z=PI/2;
   const ring=patch(root,'rim',1,72,gold);
   const stripes=times(12,k=>patch(root,'shaft',48,1,k%3?blue:gold));
   const arrows=times(8,()=>vector(root,'stress',blue));
   return {points:()=>({shaft:[-.6,.5,.88],core:[x+.02,0,0],rim:ring.visible?[x+.02,-.94,0]:null,stress:[x+.04,.82,-.46]}),
    move(d){
     hub.scale.set(d.b,1,d.b);ring.visible=d.b<1;
     ring.plot((t,u)=>[x+.016,r*lerp(d.b,1,t)*cos(tau*u),r*lerp(d.b,1,t)*sin(tau*u)]);
     stripes.forEach((line,k)=>line.plot((t,u)=>{
       const a=t*d.angle+k*tau/12+.037*u;return [x-L+L*t,.996*cos(a),.996*sin(a)]
     }));
     arrows.forEach((v,k)=>{
       const a=(k+1)/8,b=min(d.q*a,1)-a*d.drop;
       v.link([x+.068,a,0],[x+.068,a,.94*b]);
       v.children.forEach(c=>c.material.color.setHex(b<0?hot:blue));
     })
    }}
 }
});
