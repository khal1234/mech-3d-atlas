lesson(9,{
 en:'Orthogonal grid · shared rotation',view:[-5.2,4.4,6.4],target:[-1,0,-1],span:6,
 views:[['Mx','X축 회전 지정'],['Mz','Z축 회전 지정']],
 controls:[['angle','지정 회전 크기',4,24,1,18,'mrad'],['ratio','강성비 GJ/EI',.2,1.2,.1,.7,'']],shared:['angle','ratio'],
 parts:{torsion:['비틀리는 보','주황색 띠가 부재 길이 방향으로 비틀립니다. 중심선은 직선입니다.'],bending:['굽는 보','청록색 보의 끝에서 기울기가 생깁니다.'],joint:['공유 절점','절점의 두 부재가 하나의 회전을 공유합니다. 수직 이동은 구속했습니다.'],support:['고정단','다른 쪽 끝에서는 변위와 회전을 모두 구속합니다.']},
 events:[[0,'절점의 자유도','두 바깥 끝을 고정하고 교차점에서 회전 하나를 지정합니다.'],[.2,'비틀림','금색 줄이 단면과 함께 돌아가며 양 끝의 방향이 달라집니다.'],[.46,'굽힘','청록 부재는 같은 각도만큼 끝이 기울면서 중심선이 휩니다.'],[.5,'부호 전환','회전이 0일 때 두 모멘트도 0입니다. 회전 부호가 바뀌면 변형과 모멘트 방향이 함께 바뀝니다.']],
 notes:['절점에서 부재 축과 나란한 회전은 비틀림이고, 수평면 안에서 직교하는 축 둘레의 회전은 굽힘입니다.','절점에서 같은 전역 회전량을 각 보의 국부 좌표계로 바꿉니다. 비틀림과 굽힘의 강성이 같지는 않습니다.','X 방향과 Z 방향의 역할은 지정 회전축을 바꾸면 서로 바뀝니다.','길이와 단면이 같은 두 부재입니다. EI/L=1 kN·m, 비틀림 강성 GJ/L, 굽힘 회전 강성 4EI/L입니다. 선형 격자 요소의 변형만 24배 확대했습니다.'],
 calc(p,P,i){
   const wave=sin(tau*p),q=Math.abs(wave)<1e-12?0:P.angle*wave,a=q*.024,b=(i?1:-1)*a;
   return {q,a,b,angle:P.angle,share:P.ratio/(P.ratio+4),T:q*P.ratio,M:4*q,i,y:u=>3*b*u*u*(u-1),rot:u=>a*u*(3*u-2)}
 },
 values:d=>[['절점 회전',d.q.toFixed(1)+' mrad (진폭 '+d.angle+' mrad)'],['비틀림 분담',d.T.toFixed(1)+' N·m'],['굽힘 분담',d.M.toFixed(1)+' N·m'],['지정에 필요한 모멘트',(d.M+d.T).toFixed(1)+' N·m']],
 annotations(d,_s,st){
   const idx=st?.index??0,tx=d.i?[0,0,-3]:[-3,0,0],bx=d.i?[-3,0,0]:[0,0,-3];
   const bm=d.i?[-1.5,d.y(.5),0]:[0,d.y(.5),-1.5];
   if(idx===0)return [
     {kind:'dim',from:tx,to:[0,0,0],offset:24,label:'부재 길이 L',color:'#38bdf8'},
     {kind:'datum',baseFrom:bx,baseTo:[0,0,0],label:'초기 중립축',color:'#2dd4bf'}
   ];
   if(d.q===0)return [
     {kind:'datum',baseFrom:tx,baseTo:[0,0,0],label:'회전 0 · 합모멘트 0 N·m',color:'#2dd4bf'}
   ];
   if(idx===1)return [
     {kind:'datum',baseFrom:tx,baseTo:[0,0,0],label:'비틀림축 θ='+d.q.toFixed(1)+' mrad',color:'#f59e0b'},
     {kind:'vector',from:[0,0,0],to:d.i?[0,0,.9]:[.9,0,0],label:'T='+d.T.toFixed(1)+' N·m',color:'#f59e0b'}
   ];
   if(idx===2)return [
     {kind:'dim',from:[bm[0],0,bm[2]],to:bm,offset:24,label:'굽힘 처짐',color:'#2dd4bf'},
     {kind:'vector',from:[0,.25,0],to:d.i?[0,.25,.9]:[.9,.25,0],label:'M='+d.M.toFixed(1)+' N·m',color:'#2dd4bf'}
   ];
   return [
     {kind:'vector',from:[0,0,0],to:d.i?[0,0,Math.sign(d.q)*.95]:[Math.sign(d.q)*.95,0,0],label:'합모멘트 '+(d.i?'M_z ':'M_x ')+((d.M+d.T)>=0?'+':'−')+Math.abs(d.M+d.T).toFixed(1)+' N·m',color:'#f97316'},
     {kind:'datum',baseFrom:bx,baseTo:[0,0,0],label:'비틀림 강성 비중 '+(100*d.share).toFixed(0)+'%',color:'#38bdf8'}
   ];
 },
 graph(d){
  return graph('고정단에서 절점까지 · 국부 회전',path([[46,133],[376,133]])+path([[46,47],[46,211]])+
    curve(64,u=>[46+330*u,133-124*d.a*u],amber,2.5)+curve(64,u=>[46+330*u,133-124*d.rot(u)],mint,2.5)+
    dot(376,133-124*d.a)+text(99,54,'비틀림',amber)+text(192,54,'굽힘',mint)+text(46,224,'고정단')+text(376,224,'공유 절점'),
    '전체 회전 강성 중 비틀림 비중   '+(100*d.share).toFixed(1)+' %   ·   강성비를 바꿔 비교하세요.')
 },
 focus:d=>[.09,.25,.43,1.52,-.79,.3,-.57,.03,-.57,'절점의 기울기','두 보의 끝이 같은 각도로 회전합니다. 강성비를 바꾸면 이 각도를 만들기 위한 두 모멘트의 비가 달라집니다.'],
 draw(root,ctx){
   const i=ctx.variantIndex,axis=new T.Vector3(i?0:1,0,i?1:0);
   const node=box(root,'joint',.38,.38,.38,blue);
   const pos=(b,u)=>{const x=3*(u-1);return i===b?[x,0,0]:[0,0,x]};
   const items=times(2,k=>{
     const id=k?'bending':'torsion',g=group(root,id),c=k?teal:gold;
     const support=box(root,'support',.65,.87,.65,steel,...pos(k,-.055));
     const surfaces=times(4,j=>patch(g,id,40,1,c)),bands=times(8,()=>rod(g,id,.014,blue));
     const corners=[[-.155,-.14],[.155,-.14],[.155,.14],[-.155,.14]];
     return (d)=>{
       const point=(u,h,r)=>{
         const ax=i===k,cen=pos(k,u);cen[1]=k?d.y(u):0;
         const v=new T.Vector3(ax?0:r,h,ax?r:0).applyAxisAngle(axis,k?d.rot(u):d.a*u);
         return cen.map((x,j)=>x+v.getComponent(j))
       };
       surfaces.forEach((o,j)=>o.plot((u,v)=>point(u,...corners[j].map((x,l)=>lerp(x,corners[(j+1)%4][l],v)))));
       bands.forEach((o,j)=>o.link(point((j+1)/9,.155,-.14),point((j+1)/9,.155,.14)))
     }
   });
   return {move(d){node.quaternion.setFromAxisAngle(axis,d.a);items.forEach(f=>f(d))},
     points:d=>({joint:[0,0,0],torsion:pos(0,.55),bending:pos(1,.6).map((x,j)=>j===1?d.y(.6):x),support:pos(1,-.06)})}
 }
});
