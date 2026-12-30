lesson(15,{
 en:'Rotating nozzle · velocity triangle',view:[2,9.8,3.15],span:6.35,
 views:[['floor','바닥에서 본 물입자'],['arm','노즐과 함께 회전']],
 controls:[['rpm','회전수',0,180,10,90,'rpm'],['jet','상대 분사 속도',2,6,.5,4,'m/s']],shared:['rpm','jet'],
 parts:{hub:['회전축','축 중심에서 유체가 들어옵니다.'],tip:['노즐','출구는 반경 0.20 m에 있으며 바깥쪽에서 회전 반대쪽으로 30° 기울었습니다.'],fluid:['분사 후 물입자','금색 점은 두 화면에서 같은 입자입니다.'],base:['바닥 표식','노즐 기준에서는 이 선들이 반대로 돌아갑니다.']},
 events:[[0,'노즐 끝의 운동','짙은 색 바닥 눈금과 청록 노즐의 상대 위치를 보세요.'],[.31,'한 입자에 표식','금색 입자가 출구를 떠납니다. 출구의 속도와 상대 분사 속도를 더하세요.'],[.54,'방향 비교','바닥에서는 직선으로 나간 한 입자가 회전 좌표계에서는 휘어 보입니다.'],[.85,'토크 방향','회전수를 올려 출구의 절대 접선속도 부호가 바뀌는지 확인하세요.']],
 notes:['절대속도 V는 출구의 원주속도 U와 노즐에 대한 상대속도 W의 합입니다. 반경 R에서 단위 질량 유량당 축에 작용하는 반작용 토크는 −R Vθ입니다.','분사된 한 입자의 경로와 지금 흘러나오는 여러 입자가 만든 물줄기를 구별합니다.','원주속도가 뒤쪽 상대 접선속도보다 크면 바닥에서는 회전 방향 성분이 생깁니다.','양쪽 출구는 동일하고 외부에서 각속도를 일정하게 유지합니다. 유입 각운동량은 0입니다. 수평면 투영으로 중력 방향의 낙하와 공기 저항은 생략했습니다.'],
 calc(p,P,i){
   const R=.2,w=P.rpm*PI/30,U=w*R,vt=U-P.jet/2,vr=P.jet*sqrt(3)/2;
   const dt=.19/(hypot(vt,vr)),t=p*dt*1.5,age=(p-.31)*dt,angle=i?0:w*t;
   const point=(age,q=0)=>{const a=angle-w*age+q,r=R+age*vr,h=age*vt;
      return [7*(r*cos(a)-h*sin(a)),0,-7*(r*sin(a)+h*cos(a))]};
   const elapsed=max(0,age*1.5);
   return {w,U,vt,vr,R,t,point,angle,age:elapsed,life:dt*1.06,entry:t-elapsed,torque:-R*vt,base:i?-w*t:0}
 },
 values:d=>[['원주속도 U',d.U.toFixed(2)+' m/s'],['절대 접선속도',d.vt.toFixed(2)+' m/s'],['토크 / 질량 유량',d.torque.toFixed(3)+' m²/s'],['표식 이탈 후',(1000*d.age).toFixed(1)+' ms']],
 annotations(d,_s,st){
   const idx=st?.index??0,tip=d.point(0,0),c=cos(d.angle),s=sin(d.angle);
   const ptM=d.point(d.age||.01);
   if(idx===0)return [
     {kind:'dim',from:[0,.15,0],to:[tip[0],.15,tip[2]],offset:24,label:'노즐 반경 0.20 m',color:'#38bdf8'},
     {kind:'datum',baseFrom:[-2.2,-.48,0],baseTo:[2.2,-.48,0],label:'기준 방위선',color:'#2dd4bf'}
   ];
   if(idx===1)return [
     {kind:'vector',from:tip,to:[tip[0]+.45*s,0,tip[2]-.45*c],label:'U='+d.U.toFixed(2)+' m/s',color:'#2dd4bf'},
     {kind:'vector',from:tip,to:[tip[0]+.25*(d.vr*c+d.vt*s),0,tip[2]+.25*(-d.vr*s+d.vt*c)],label:'절대속도 V',color:'#f59e0b'}
   ];
   if(idx===2)return [
     {kind:'pin',at:ptM,label:'추적 물입자 궤적',color:'#f59e0b'},
     {kind:'vector',from:tip,to:[tip[0]+.3*(d.vr*c+d.vt*s),0,tip[2]+.3*(-d.vr*s+d.vt*c)],label:'V_θ='+d.vt.toFixed(2)+' m/s',color:'#38bdf8'}
   ];
   return [
     {kind:'vector',from:tip,to:[tip[0]-.45*s*Math.sign(d.vt||1),0,tip[2]+.45*c*Math.sign(d.vt||1)],label:'토크/ṁ='+d.torque.toFixed(2),color:'#f97316'},
     {kind:'datum',baseFrom:[0,.05,0],baseTo:tip,label:'출구 반경 방향',color:'#2dd4bf'}
   ];
 },
 graph(d){
   const X=110,Y=144,S=21,r=X+d.vr*S,h=Y-d.vt*S,u=Y-d.U*S;
   return graph('출구에서의 속도 합성',path([[80,Y],[313,Y]],muted,1,'3 3')+
    path([[X,42],[X,211]],muted,1)+path([[X,Y],[X,u]],mint,4)+path([[X,u],[r,h]],amber,3)+path([[X,Y],[r,h]],ice,2)+dot(X,u,mint)+dot(r,h,ice)+
    text(91,47,'+θ')+text(335,Y+4,'반경')+text(100,222,'U 원주속도',mint)+text(211,222,'W 상대속도',amber)+text(316,222,'V 절대속도',ice),'출구 중심을 원점으로 두고 +θ를 회전 방향으로 잡았습니다.')
 },
 focus:d=>[.33,.56,.81,1.54,.21,1.28,...d.point(d.age*.4),'금색 입자의 궤적','가는 선은 출구에서 떠난 한 입자의 경로입니다. 파란 점들이 만드는 물줄기와 비교하세요.'],
 draw(root,ctx){
   const g=group(root),ground=group(root);
   cyl(root,'hub',.36,.65,blue,0,-.185,0);cyl(ground,'base',2.48,.14,steel,0,-.585,0);
   times(4,j=>{const b=ball(ground,'base',.075,j?blue:hot,.68*cos(PI*j/2),-.51,.68*sin(PI*j/2));b.userData.noCollision=true});cyl(root,'hub',.145,.10,gold,0,.192,0);
   times(12,j=>{let theta=tau*j/12;const r=rod(ground,'base',j%3?.008:.017,j%3?steel:blue,[1.94*cos(theta),-.50,1.94*sin(theta)],[2.42*cos(theta),-.50,2.42*sin(theta)]);r.userData.noCollision=true});
   const sets=times(2,j=>{
     const a=group(g);a.rotation.y=j*PI;
     rod(a,'tip',.114,blue,[.364,0,-.048],[.998,0,-.131]);
     rod(a,'tip',.125,teal,[1.258,0,-.082],[1.4,0,0]);
     ball(a,'tip',.136,teal,1.14,0,-.15);
     return times(30,k=>{const b=ball(root,'fluid',.057,cold);b.userData.noCollision=true;return b})
   });
   const point=ball(root,'fluid',.085,gold),tail=trace(root,'fluid',56,hot);
   point.userData.noCollision=true;
   return {move(d){
     g.rotation.y=d.angle;ground.rotation.y=d.base;
     sets.forEach((set,j)=>set.forEach((o,k)=>o.position.set(...d.point((d.t/d.life+k/30)%1*d.life,j*PI))));
     point.visible=tail.visible=d.age>0;point.position.set(...d.point(d.age));
     tail.plot(u=>{const a=ctx.variantIndex?0:(u-1)*d.age,c=cos(a*d.w),s=sin(a*d.w);
        const [x,y,z]=d.point(d.age*u);return [c*x+s*z,y+.055,c*z-s*x]})
   },points:d=>({hub:[0,.16,0],tip:d.point(0,PI),fluid:d.point(d.age||.55*d.life),base:[2.1*cos(d.base),-.43,-2.1*sin(d.base)]})}
 }
});
