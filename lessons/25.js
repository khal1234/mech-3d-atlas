lesson(25,{
 en:'Bevel generation · crown plane and pitch cone',view:[3.37,4.02,7.45],target:[1.24,1.07,0],period:16,
 views:[['radial','직선 베벨'],['face','원호식 나선 베벨']],
 controls:[['delta','피치 원추각',30,60,5,45,'°']],shared:['delta'],
 parts:{plane:['가상 크라운 기어','바닥 부채꼴은 가상 기어의 피치 평면입니다.'],cone:['피치 원추','작은 끝에서 큰 끝으로 갈수록 같은 각도에 해당하는 호가 길어집니다.'],edge:['공구 자취','주황색 선은 가상 기어 위에서 날이 지나는 직선 또는 원호입니다.'],roll:['공통 모선','원추와 평면이 미끄럼 없이 맞닿는 선입니다.'],line:['원추에 옮긴 치선','접촉 위치를 원추에 표시합니다. 실제 치면의 단면 윤곽과 구분하세요.']},
 events:[[0,'작은 끝에서 큰 끝으로','주황색 점이 평면 위에서 날의 자취를 그립니다. 두 끝을 잇는 경로를 비교하세요.'],[.32,'창성 회전','피치 평면과 원추를 함께 돌립니다. 회전각은 다르지만 공통 모선에서의 속도는 같습니다.'],[.55,'접촉선과 만나는 자리','금색 모선에 닿는 순간의 위치를 파란 원추에 옮깁니다. 직선과 원호의 접촉 순서가 다릅니다.'],[.79,'피치 원추의 치선','원추와 함께 움직이는 붉은 선을 봅니다. 작은 끝과 큰 끝에서 원주 피치도 함께 비교하세요.']],
 notes:['원추 꼭짓점에서 같은 거리 s에 있는 점은 평면에서 반지름 s, 원추에서는 s sin δ인 원을 그립니다. 따라서 평면의 회전각을 sin δ로 나누면 같은 거리를 구르는 원추 회전각이 됩니다.','원호는 페이스 밀링의 가상 크라운 기어에서 본 경로입니다. 연속 분할식 페이스 호빙의 치선과 구분합니다.','작은 끝과 큰 끝의 원주 길이가 달라집니다. 평행한 홈을 일정 간격으로 밀면 꼭짓점을 공유하는 원추 피치를 재현할 수 없습니다.','피치면과 치선만 보이는 구성도입니다. 공구의 빠른 절삭 운동과 느린 구름 운동을 나눠 보입니다. 두 축이 교차하는 경우를 가정하고 압력각, 날의 실제 단면, 절입량과 기계 설정은 제외했습니다.'],
 calc(p,P,i){
    const δ=P.delta*PI/180,s=sin(δ),c=cos(δ),R=2.5,x0=2.2-R*sin(PI*.15),z0=R*cos(PI*.15),D=hypot(x0,z0);
    const β=r=>i?atan2(z0,x0)-Math.acos((r*r+D*D-R*R)/(2*D*r)):0;
    const toe=1.56,heel=2.84,φ=.82*(ease(p,.32,.88)-.5),α=φ/s,m=lerp(toe,heel,ease(p,.01,.305));
    const plane=(r,b=0)=>[r*cos(b-φ),0,r*sin(b-φ)],cone=(r,b=0)=>[r*(c*c+s*s*cos((φ-b)/s)),r*c*s*(1-cos((φ-b)/s)),-r*s*sin((φ-b)/s)];
    let l=toe,h=heel;
    for(let j=0;j<24;j++){const mid=(l+h)/2;if(β(mid)<=φ)l=mid;else h=mid}
    return {p,i,δ,s,c,x0,z0,R,β,toe,heel,φ,α,m,plane,cone,limit:l}
 },
 values:d=>[['피치 평면 회전',(180*(d.φ+.41)/PI).toFixed(1)+'°'],['원추 회전',(180*(d.φ+.41)/(PI*d.s)).toFixed(1)+'°'],['큰 끝 / 작은 끝 피치',(d.heel/d.toe).toFixed(2)],['공구 자취',d.i?'원호':'방사 직선']],
 annotations(d,_s,stageInfo){
  const idx=stageInfo?.index??0;
  const pDeg=(180*(d.φ+.41)/PI).toFixed(1),cDeg=(180*(d.φ+.41)/(PI*d.s)).toFixed(1),deg=Math.round(d.δ*180/PI);
  if(idx===0)return[
   {kind:'dim',from:d.plane(d.toe,0),to:d.plane(d.heel,0),offset:-24,label:'작은끝→큰끝 폭',color:'#38bdf8'},
   {kind:'pin',at:d.plane(d.m,d.β(d.m)),label:d.i?'원호 공구 자취':'방사 직선 자취',color:'#f97316'}
  ];
  if(idx===1)return[
   {kind:'datum',baseFrom:[0,0,0],baseTo:[2.95*d.c,2.95*d.s,0],label:'원추각 δ='+deg+'°',color:'#2dd4bf'},
   {kind:'vector',from:d.plane(2.4,-.35),to:d.plane(2.4,.2),label:'평면 '+pDeg+'° / 원추 '+cDeg+'°',color:'#38bdf8'}
  ];
  if(idx===2)return[
   {kind:'datum',baseFrom:[0,0,0],baseTo:[3.11,0,0],label:'공통 모선(무미끄럼)',color:'#f59e0b'},
   {kind:'pin',at:d.cone(d.limit,d.β(d.limit)),label:d.i?'점진 접촉 이동':'동시 접촉',color:'#f97316'}
  ];
  return[
   {kind:'dim',from:d.cone(d.toe,d.φ),to:d.cone(d.heel,d.φ),offset:24,label:'피치비 '+(d.heel/d.toe).toFixed(2),color:'#2dd4bf'},
   {kind:'datum',baseFrom:[0,0,0],baseTo:[3.11,0,0],label:'치선 전사 완료',color:'#f59e0b'}
  ];
 },
 graph(d){
   const X=r=>21+115*r,pt=r=>[X(r*cos(d.β(r))),129-113*r*sin(d.β(r))];
   return graph('평면에 고정한 시점 · 날의 자취',path([[21,129],[382,129]],muted,1,'4 3')+
      [d.toe,d.heel].map((s,j)=>curve(30,t=>[X(s*cos(t*.62-.31)),129-113*s*sin(t*.62-.31)],ice)+text(X(s)+6,213,j?'큰 끝':'작은 끝',ice)).join('')+
      curve(32,u=>pt(lerp(d.toe,d.m,u)),red,4)+dot(...pt(d.m),red)+
      path([[21,129],[X(3*cos(d.φ)),129-113*3*sin(d.φ)]],amber,2)+text(67,161,'꼭짓점'),
      '금색 공통 모선이 주황색 경로를 지나는 곳을 확인하세요.')
 },
 focus:d=>[.35,.61,.87,1.75,.54,.49,2.13,.21,.22,'공통 모선에서 미끄럼 없이 구릅니다',d.i?'작은 끝에서 큰 끝으로 접촉 위치가 이동합니다.':'직선이 금색 모선 위에 오면 작은 끝과 큰 끝이 한꺼번에 만납니다.'],
 draw(root){
   const plane=patch(root,'plane',1,54,metal(blue,.94)),cone=patch(root,'cone',1,80,metal(0x1c827f,.53));
   const rails=times(2,()=>trace(root,'cone',81,blue)),grid=times(12,()=>trace(root,'cone',2,cold));
   const axis=rod(root,'cone',.021,blue);
   const finger=ball(root,'edge',.085,hot),edge=patch(root,'edge',48,1,hot),line=patch(root,'line',48,1,0xba2039);
   finger.userData.noCollision=true;
   rod(root,'roll',.025,gold,[0,0,0],[3.11,0,0]);
   const apexDot=ball(root,'roll',.052,ink);apexDot.userData.noCollision=true;
   cyl(root,null,.055,.94,steel,0,-.47,0);
   cyl(root,null,.11,.08,blue,0,-.06,0);
   cyl(root,null,.48,.08,ink,0,-.98,0);
   root.traverse(o=>o.userData.noShadow=true);
   return {move(d){
      const at=u=>lerp(d.toe,d.heel,u);
      plane.plot((u,v)=>d.plane(lerp(1.39,3.03,u),1.41*(v-.5)));
      cone.plot((u,v)=>d.cone(at(u),tau*d.s*v));
      axis.link([0,0,0],[2.95*d.c,2.95*d.s,0]);
      rails.forEach((o,k)=>o.plot(t=>d.cone(at(k),t*tau*d.s)));
      grid.forEach((o,k)=>o.plot(t=>d.cone(at(t),tau*d.s*(k+.5)/12)));
      finger.visible=d.p<.32;finger.position.set(...d.plane(d.m,d.β(d.m)));
      edge.plot((u,v)=>{const r=lerp(d.toe,d.m,u),q=d.plane(r,d.β(r)+(v-.5)*.045);q[1]+=.005;return q});
      line.visible=d.limit>d.toe+.0001;
      line.plot((u,v)=>{const r=lerp(d.toe,d.limit,u),q=d.cone(r,d.β(r)+(v-.5)*.057);q[1]+=.009;return q})
   },points:d=>({plane:d.plane(2.39,.58),cone:d.cone(2.65,d.φ+2*d.s),edge:d.plane(d.m,d.β(d.m)),roll:[.92,0,0],...(d.limit>d.toe+.0001?{line:d.cone(d.toe,d.β(d.toe))}:{})})}
 }
});
