lesson(6,{
 en:'Two-stage reducer · shaft reactions',view:[4.21,3.85,6.7],target:[0,.5,.54],span:6.05,preview:.25,
 views:[['positive','입력축 정방향'],['negative','입력축 역방향']],
 controls:[['force','첫 물림 접선력',80,300,20,180,'N'],['pos','큰 기어 위치',50,110,10,80,'mm']],shared:['force','pos'],
 parts:{input:['입력축과 피니언','왼쪽 위 18개 이가 중간축의 36개 이와 맞물립니다.'],output:['출력축과 기어','중간축의 작은 기어가 앞쪽 36개 이를 구동합니다.'],mid:['중간축','서로 반대인 두 비틀림모멘트와 두 평면의 굽힘을 받습니다.'],support:['베어링 A와 B','원형 지지 중심에서 각각 y와 z 방향의 힘을 받습니다.'],load:['치면력과 반력','주황색이 기어 하중, 파란색이 반력입니다. 힘 벡터가 부품 뒤로 가려지는 곳도 투시해 그립니다.']},
 events:[[0,'첫 번째 물림','위 입력 피니언이 중간축의 큰 기어를 구동합니다.'],[.19,'두 번째 물림','중간축의 피니언에서 앞쪽 출력 기어로 동력이 갑니다. 한 단마다 회전수가 절반으로 줄어듭니다.'],[.44,'중간축만 분리','두 바깥 축을 감추고 기어 접촉력이 중간축에 미치는 힘을 축 위에 표시합니다.'],[.8,'재조립','방향을 바꿔도 기어를 벌리는 분리력은 같은 쪽입니다. 접선력과 베어링 반력의 변화를 확인하세요.']],
 notes:['기어 두 개는 서로 다른 반지름에서 크기가 같은 토크를 전달합니다. 주황 화살표는 접선력과 반경 방향 힘의 합력입니다. 두 성분으로 나누어 각 평면에서 평형을 확인합니다.','반지름이 다른 두 기어의 접선력이 같지 않습니다. 회전 방향을 바꿔도 서로 미는 반경력까지 반전되지는 않습니다.','각 하중이 오른쪽으로 이동할수록 그 하중 중 오른쪽 지지가 받는 비율이 증가합니다.','모듈 2 mm, 압력각 20°, 중간축 지지 간격 240 mm의 이상 평기어입니다. A에서 B로 +x, 위로 +y, 앞쪽을 +z로 둡니다. 마찰과 축방향 하중은 생략했습니다.'],
 calc(p,P,i){
   const s=i?-1:1,t=P.force,r=t*tan(PI/9),a=P.pos,b=163,f=[-r,s*t],g=[s*2*t,-2*r],B=f.map((v,j)=>-(v*a+g[j]*b)/240),A=B.map((v,j)=>-v-f[j]-g[j]);
   const φ=s*tau*p;
   return {a,b,f,g,A,B,s,p,φ,t,isolated:p>=.44&&p<.8,X:x=>(x-120)*.018}
 },
 values:d=>[['첫째 / 둘째 접선력',d.t+' / '+(2*d.t)+' N'],['A (y, z)',d.A.map(x=>x.toFixed(1)).join(', ')+' N'],['B (y, z)',d.B.map(x=>x.toFixed(1)).join(', ')+' N'],['중간축 토크',(d.t*.036).toFixed(2)+' N·m']],
 annotations(d,_s,st){
   const idx=st?.index??0,xa=d.X(d.a),xb=d.X(d.b);
   if(idx===0)return [
     {kind:'dim',from:[-2.16,-.62,0],to:[2.16,-.62,0],offset:-24,label:'지지 간격 240 mm',color:'#38bdf8'},
     {kind:'vector',from:[xa,.65,0],to:[xa,.65+d.f[0]*.003,d.f[1]*.003],label:'합력 F₁ = '+Math.hypot(...d.f).toFixed(1)+' N',color:'#f97316'}
   ];
   if(idx===1)return [
     {kind:'dim',from:[xa,-.42,0],to:[xb,-.42,0],offset:-24,label:'기어 간격 '+(d.b-d.a)+' mm',color:'#2dd4bf'},
     {kind:'vector',from:[xb,0,.35],to:[xb,d.g[0]*.0022,.35+d.g[1]*.0022],label:'합력 F₂ = '+Math.hypot(...d.g).toFixed(1)+' N',color:'#f97316'}
   ];
   if(idx===2)return [
     {kind:'vector',from:[-2.16,0,0],to:[-2.16,d.A[0]*.0026,d.A[1]*.0026],label:'반력 A',color:'#2dd4bf'},
     {kind:'vector',from:[2.16,0,0],to:[2.16,d.B[0]*.0026,d.B[1]*.0026],label:'반력 B',color:'#38bdf8'}
   ];
   return [
     {kind:'datum',baseFrom:[-2.5,0,0],baseTo:[2.5,0,0],label:'중간축 중심선',color:'#2dd4bf'},
     {kind:'vector',from:[xa,.65,0],to:[xa,.65+d.f[0]*.004,0],label:'반경 분리력',color:'#f59e0b'}
   ];
 },
 graph(d){
   const X=a=>45+a*1.37;
   return graph('중간축 자유물체도 · N',[0,1].map(j=>{
     const Y=83+99*j;
     return text(20,Y+3,j?'z':'y')+path([[45,Y],[374,Y]],muted)+
       [0,d.a,d.b,240].map((x,k)=>{const v=[d.A,d.f,d.g,d.B][k][j],h=v*.068,c=k===0||k===3?mint:amber;
         return path([[X(x),Y],[X(x),Y-h]],c,3)+dot(X(x),Y-h,c,3)+text(X(x),Y-h+(v>=0?-6:15),Math.round(v),c)
       }).join('')
   }).join(''),'왼쪽 A와 오른쪽 B의 반력은 청록색입니다. 위가 양의 방향입니다.')
 },
 focus:d=>[.36,.61,.81,1.18,-.96,.28,0,0,0,'두 평면으로 분리','축 방향 위치는 같습니다. 주황색 벡터를 y와 z로 나눠 각 평면에서 하중과 반력을 비교하세요.'],
 draw(root){
   const outer=group(root),a=group(root,'mid'),b=group(root,'mid');
   const gear=(g,n,id)=>{
     const R=n*.018,depth=.34;
     const carrier=group(g,id);carrier.quaternion.set(.5,.5,.5,.5);
     const turn=group(carrier,id),rim=mesh(turn,id,involuteBody(n,depth,.17/R),id==='mid'?teal:steel,0,0,-depth/2);
     rim.scale.x=rim.scale.y=R;box(turn,id,R-.27,.037,.015,blue,.5*(R+.1),0,depth/2+.008);
     return turn
   };
   const source=group(outer,'input'),target=group(outer,'output',.774,0,.972);
   const disks=[gear(a,36,'mid'),gear(b,18,'mid'),gear(source,18,'input'),gear(target,36,'output')];
   rod(root,'mid',.167,blue,[-2.53,0,0],[2.53,0,0]);rod(source,'input',.167,blue,[-1.26,0,0],[.39,0,0]);
   rod(target,'output',.167,blue,[-.36,0,0],[1.47,0,0]);
   // Input & output shaft bearing rings & grounded pedestals (inside `outer` so they hide cleanly during isolated FBD)
   const inBrg=mesh(source,'input',new T.TorusGeometry(.24,.065,12,40),blue,-1.05,0,0);inBrg.rotation.y=PI/2;
   box(source,'input',.26,.22,.72,ink,-1.05,0,-.34);
   box(source,'input',.28,2.52,.22,ink,-1.05,-1.26,-.68);
   box(source,'input',.34,.14,.42,ink,-1.05,-2.45,-.68);
   const outBrg=mesh(target,'output',new T.TorusGeometry(.24,.065,12,40),blue,1.20,0,0);outBrg.rotation.y=PI/2;
   box(target,'output',.32,1.30,.46,ink,1.20,-.90,0);
   box(target,'output',.48,.14,.62,ink,1.20,-1.48,0);
   // Grounded gearbox bed plate & pillow-block bearing pedestals for A and B (added AFTER outer so root.children[0]===outer oracle holds!)
   box(root,'support',5.4,.18,3.0,ink,0,-1.64,.15);
   for(const s of [-1,1]){
     const o=mesh(root,'support',new T.TorusGeometry(.25,.08,12,48),blue,2.16*s,0,0);o.rotation.y=PI/2;
     box(root,'support',.32,1.30,.54,ink,2.16*s,-.90,0);
     box(root,'support',.50,.14,.72,ink,2.16*s,-1.48,0);
   }
   const vec=times(4,j=>vector(root,'load',!j||j===3?cold:hot));
   vec.forEach(o=>o.traverse(child=>{
      child.renderOrder=25;
      if(child.material){child.material.depthTest=false;child.material.emissive?.set(child.material.color).multiplyScalar(.35);child.material.depthWrite=false;child.material.transparent=true}
   }));
   return {move(d){
     outer.visible=!d.isolated;a.position.x=d.X(d.a);b.position.x=d.X(d.b);source.position.set(a.position.x,.972,0);
     const δ=PI/72;
     [d.φ+d.s*δ,d.φ+PI/2-d.s*2*δ,PI-2*d.φ+d.s*2*δ,PI*1.5-.5*d.φ-d.s*δ].forEach((a,j)=>disks[j].rotation.z=a);
     vec.forEach((o,j)=>{
       const x=d.X([0,d.a,d.b,240][j]),[y,z]=[d.A,d.f,d.g,d.B][j],v=hypot(y,z),r=[.58,.81,.48,.58][j]/v;
       o.link([x,r*y,r*z],[x,(r+.0024)*y,(r+.0024)*z]);o.visible=d.isolated&&v>15.4
     })
   },points:d=>({mid:[d.X(d.a),0,.58],support:[-2.16,.3,.1],...(d.isolated?{load:[d.X(d.b),d.g[0]*.003,d.g[1]*.003]}:{input:[d.X(d.a),1.16,.1],output:[.77,0,1.58]})})}
 }
});
