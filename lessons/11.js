lesson(11,{
 en:'Helical motion in cylindrical coordinates',view:[4.28,2.84,6.65],
 views:[['moving','입자와 회전하는 기저'],['fixed','고정 직교 기저']],
 controls:[['rad','나선 반지름',.65,1.5,.05,1.15,'m'],['speed','각속도',1,3,.25,2,'rad/s']],shared:['rad','speed'],
 parts:{track:['나선','반지름과 피치가 일정합니다.'],point:['입자','축을 두 번 돌면서 3 m 상승합니다.'],speed:['속도','청록색 벡터는 나선의 접선과 평행합니다.'],acc:['가속도','붉은 벡터가 매 순간 중심축 쪽을 가리킵니다.'],basis:['기준 방향','반지름·원주 방향 또는 공간에 고정된 직교축입니다.']},
 events:[[0,'나선과 축','회전축과의 거리가 일정합니다. 회전당 높이는 1.5 m입니다.'],[.22,'속도','청록색 속도 벡터는 나선 위의 접선 방향입니다. 길이가 같아도 방향은 달라집니다.'],[.5,'가속도','빨간 벡터는 중심축을 향합니다. 위쪽 속도 성분은 계속 일정합니다.'],[.84,'기저 비교','입자와 함께 도는 금색 방향과 고정된 금색 방향을 나란히 비교하세요.']],
 notes:['반지름 r과 각속도 ω가 일정하면 원주 속도는 rω, 축 방향 속도는 1.5ω/(2π)입니다. 반지름 방향 가속도는 −rω²입니다.','속력은 일정해도 속도 벡터는 계속 회전합니다. 두 바퀴를 같은 재생 시간에 맞추므로 각속도에 따라 모형 시간이 달라집니다.','원주 속도의 방향이 계속 달라져 중심을 향한 가속도가 필요합니다. 축 방향 가속도는 0입니다.','일정한 피치의 등속 나선 운동입니다. 속도는 1 m/s당 0.26, 가속도는 1 m/s²당 0.09로 따로 축소했습니다. 화면 위쪽이 z축입니다.'],
 calc(p,P,i){
   const r=P.rad,w=P.speed,a=2*tau*p,c=cos(a),s=sin(a);
   return {p,r,w,a,t:a/w,x:r*c,y:-r*s,z:3*p-1.5,vel:[-r*w*s,1.5*w/tau,-r*w*c],acc:[-r*w*w*c,0,r*w*w*s],frame:i?0:a}
 },
 values:d=>[['경과 시간',d.t.toFixed(2)+' s'],['속력',hypot(...d.vel).toFixed(2)+' m/s'],['반경 가속도','−'+(d.r*d.w**2).toFixed(2)+' m/s²'],['축 속도',d.vel[1].toFixed(2)+' m/s']],
 annotations(d,_s,st){
   const idx=st?.index??0,M=[d.x,d.z,d.y];
   if(idx===0)return [
     {kind:'dim',from:[0,d.z,0],to:M,offset:24,label:'반경 r='+d.r.toFixed(2)+' m',color:'#f59e0b'},
     {kind:'datum',baseFrom:[0,-1.8,0],baseTo:[0,1.7,0],label:'회전축 (피치 1.5 m)',color:'#38bdf8'}
   ];
   if(idx===1)return [
     {kind:'vector',from:M,to:M.map((x,k)=>x+.26*d.vel[k]),label:'속도 |v|='+hypot(...d.vel).toFixed(2),color:'#2dd4bf'},
     {kind:'dim',from:[M[0],-1.88,M[2]],to:M,offset:22,label:'v축='+d.vel[1].toFixed(2)+' m/s',color:'#38bdf8'}
   ];
   if(idx===2)return [
     {kind:'vector',from:M,to:M.map((x,k)=>x+.09*d.acc[k]),label:'aᵣ=−'+(d.r*d.w*d.w).toFixed(1)+' m/s²',color:'#f97316'},
     {kind:'vector',from:M,to:M.map((x,k)=>x+.24*d.vel[k]),label:'접선 속도 v',color:'#2dd4bf'}
   ];
   return [
     {kind:'vector',from:[0,d.z,0],to:[.89*cos(d.frame),d.z,-.89*sin(d.frame)],label:d.frame?'회전 기저 eᵣ':'고정 기저 i',color:'#f59e0b'},
     {kind:'vector',from:[0,d.z,0],to:[.89*cos(d.frame+PI/2),d.z,-.89*sin(d.frame+PI/2)],label:d.frame?'회전 기저 e_θ':'고정 기저 j',color:'#38bdf8'}
   ];
 },
 focus:(d,s)=>[.22,.423,.70,1.48,.16,.88,.28,-.1,.24,'순간의 두 기준축',s.variantIndex?'두 금색 방향은 공간에 고정되어 있습니다. 입자가 돌아도 같은 방향을 가리킵니다.':'두 금색 방향은 입자를 따라 회전합니다. 하나는 반지름, 다른 하나는 접선 방향입니다.'],
 graph(d){
   const circle=curve(100,u=>[112+53*d.r*cos(tau*u),135+53*d.r*sin(tau*u)],muted);
   const xy=(q,h=.26)=>[112+53*(d.x+h*q[0]),135+53*(d.y+h*q[2])];
   const A=xy(d.acc,0);
   return graph('위에서 본 경로와 x–z 평면 투영',text(112,47,'x–y')+text(309,47,'x–z')+
      circle+path([[24,135],[200,135]])+path([[112,53],[112,221]])+
      path([A,xy(d.vel,.13)],mint,2.5)+dot(...xy(d.vel,.13),mint,3)+path([A,xy(d.acc,.09)],red,2.5)+dot(...xy(d.acc,.09),red,3)+dot(...A)+
      path([[309,53],[309,216]])+curve(144,t=>[309+52*d.r*cos(2*tau*t),210-150*t],mint,1.8)+dot(309+52*d.x,210-150*d.p),'밑판의 금색 점은 입자를 수평면에 투영한 위치입니다.')
 },
 draw(root){
   const guide=patch(root,'track',180,9,blue),past=patch(root,'track',180,9,teal);
   const disk=cyl(root,'track',1,.068,blue,0,-1.941,0);
   const foot=ball(root,'point',.088,gold),drop=rod(root,'track',.011,steel);
   foot.userData.noCollision=true;
   const circle=mesh(root,'track',new T.TorusGeometry(1,.014,8,72),silver,0,-1.9,0);circle.rotation.x=PI/2;
   const footRadius=rod(root,'basis',.024,gold);
   rod(root,'track',.027,steel,[0,-1.91,0],[0,1.79,0]);
   const particle=ball(root,'point',.155,gold),V=vector(root,'speed',teal),A=vector(root,'acc',hot);
   particle.userData.noCollision=true;
   const arrows=[gold,blue].map(c=>vector(root,'basis',c)),ray=rod(root,'track',.009,steel);
   return {points:d=>({track:[d.r,-1.5,0],point:[d.x,d.z,d.y],acc:[d.x+.09*d.acc[0],d.z+.09*d.acc[1],d.y+.09*d.acc[2]],speed:[d.x+.26*d.vel[0],d.z+.26*d.vel[1],d.y+.26*d.vel[2]]}),
   move(d){
     const fn=t=>[d.r*cos(2*tau*t),3*t-1.5,-d.r*sin(2*tau*t)];
     const sweep=(t,u)=>{
       const a=2*tau*t,delta=.046*cos(tau*u),b=.046*sin(tau*u),slope=3/(2*tau*d.r),c=1/hypot(1,slope);
       return [(d.r+delta)*cos(a)-c*b*slope*sin(a),3*t-1.5+c*b,-(d.r+delta)*sin(a)-c*b*slope*cos(a)]
     };
     guide.visible=d.p<1;past.visible=d.p>0;
     guide.plot((t,u)=>sweep(d.p+t*(1-d.p),u));past.plot((t,u)=>sweep(t*d.p,u));
     disk.scale.set(d.r+.18,1,d.r+.18);circle.scale.setScalar(d.r);
     foot.position.set(d.x,-1.88,d.y);
     footRadius.link([0,-1.88,0],foot.position.toArray());
const M=fn(d.p);particle.position.set(...M);drop.link(M,foot.position.toArray());
     ray.link([0,d.z,0],M);
     V.link(M,M.map((x,i)=>x+.26*d.vel[i]));A.link(M,M.map((x,i)=>x+.09*d.acc[i]));
     arrows.forEach((v,i)=>{const a=d.frame+i*PI/2;v.link([0,d.z,0],[.89*cos(a),d.z,-.89*sin(a)])})
   }}
 }
});
