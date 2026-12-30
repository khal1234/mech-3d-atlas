lesson(13,{
 en:'Quadrature encoder',view:[2.88,1.39,7.62],rebuild:true,
 views:[['turn','정회전 후 역회전'],['one','센서 A만 사용']],
 controls:[['slots','슬릿 수',8,24,4,12,'개']],shared:['slots'],
 parts:{wheel:['슬릿 원판','슬릿과 차광부의 폭은 각각 한 피치의 절반입니다.'],source:['광원','원판 뒤에서 빛을 보냅니다.'],A:['수광부 A','구멍을 통해 빛이 닿으면 출력이 1입니다.'],B:['수광부 B','원판 둘레를 따라 A에서 한 피치의 1/4만큼 떨어져 있습니다.']},
 events:[[0,'빛이 통과하는 곳','원판의 금색 표식과 두 수광부를 구별하세요. 밝아지는 순간에 출력이 1로 바뀝니다.'],[.2,'정회전','두 채널을 쓰면 A의 상승이 먼저입니다. 우측 그래프는 가로축으로 시간이 흐릅니다.'],[.5,'회전 방향 전환','금색 표식이 반대로 움직입니다. 수광부의 위치와 간격은 바뀌지 않습니다.'],[.72,'역회전','두 채널에서 이제 B가 먼저 켜집니다. A만 보는 경우에는 선후를 비교할 수 없습니다.']],
 notes:['슬릿 N개가 균일하면 각 센서의 출력은 기계각 360°/N마다 반복됩니다. 그 1/4 간격은 전기각 90°입니다.','축을 90° 돌린다는 뜻이 아닙니다. 물리 간격은 슬릿 수가 늘수록 좁아집니다.','두 채널의 선후가 바뀌는 것으로 회전 방향을 구별합니다. A만 있으면 주어진 펄스가 어느 방향 운동인지 결정할 수 없습니다.','이상적인 점 광원과 점 수광부입니다. 차광 경계에 닿는 순간은 새 구간에 포함합니다. 정방향은 앞에서 본 반시계방향입니다.'],
 calc(p,P,i){
   const N=P.slots,phase=-.12+4*(1-abs(2*p-1));
   return {p,N,phase,angle:(phase-.25)*tau/N,signals:times(2,j=>((phase-.25*j)%1+1)%1<.5),pair:!i}
 },
 values:d=>[['A',String(+d.signals[0])],['B',d.pair?String(+d.signals[1]):'없음'],['센서 간격',d.pair?(90/d.N).toFixed(2)+'°':'단일 (피치 '+(360/d.N).toFixed(1)+'°)'],['회전 방향',d.pair?d.p===.5?'반전':d.p<.5?'정방향':'역방향':'신호만으로 미상']],
 annotations(d,_s,st){
   const idx=st?.index??0,pitch=tau/d.N,a0=1.29,a1=a0+.25*pitch,R=1.456;
   const pA=[R*cos(a0),R*sin(a0),.45],pB=[R*cos(a1),R*sin(a1),.45];
   if(idx===0)return [
     {kind:'datum',baseFrom:[pA[0],pA[1],-.36],baseTo:[pA[0],pA[1],.36],label:'광축 A='+(+d.signals[0]),color:'#2dd4bf'},
     {kind:'dim',from:[R*cos(a0),R*sin(a0),.08],to:[R*cos(a0+pitch),R*sin(a0+pitch),.08],offset:24,label:'슬릿 피치 '+(360/d.N).toFixed(0)+'°',color:'#38bdf8'}
   ];
   if(idx===1)return [
     {kind:'vector',from:[1.65,.2,.08],to:[1.65,.95,.08],label:'정회전 (A 선행)',color:'#2dd4bf'},
     {kind:'dim',from:pA,to:d.pair?pB:[R*cos(a0+.5*pitch),R*sin(a0+.5*pitch),.45],offset:26,label:d.pair?'90° 위상차':'단일 채널 A',color:'#f59e0b'}
   ];
   if(idx===2)return [
     {kind:'vector',from:[1.65,.95,.08],to:[1.65,.2,.08],label:'방향 반전 시점',color:'#f97316'},
     {kind:'datum',baseFrom:[pA[0],pA[1],-.36],baseTo:[pA[0],pA[1],.36],label:'센서 간격 '+(90/d.N).toFixed(1)+'°',color:'#38bdf8'}
   ];
   return [
     {kind:'vector',from:[1.65,.95,.08],to:[1.65,.2,.08],label:d.pair?'역회전 (B 선행)':'방향 판별 불가',color:'#f59e0b'},
     {kind:'datum',baseFrom:[pA[0],pA[1],-.36],baseTo:[pA[0],pA[1],.36],label:'A='+(+d.signals[0])+(d.pair?' · B='+(+d.signals[1]):''),color:'#2dd4bf'}
   ];
 },
 graph(d){
    let s=path([[210,45],[210,214]],muted,1,'3 4')+text(124,46,'정회전')+text(301,46,'역회전');
    const X=t=>43+335*t;
    for(let j=0;j<(d.pair?2:1);j++){
      const Y=v=>111+j*87-40*v;
      const cuts=[];
      for(let k=0;k<8;k++){
        const t=(k*.5+.25*j+.12)/8;
        if(t<.5)cuts.push(t,1-t)
      }
      let v=0,pts=[[X(0),Y(0)]];
      for(const t of cuts.sort((a,b)=>a-b)){pts.push([X(t),Y(v)],[X(t),Y(v=1-v)])}
      pts.push([X(1),Y(v)]);
      s+=text(23,Y(.38),j?'B':'A')+path(pts,j?amber:mint,2)+dot(X(d.p),Y(+d.signals[j]),red)
    }
    return graph('시간에 따른 두 채널 출력',s+path([[X(d.p),54],[X(d.p),214]],red,1.3),d.pair?'기계각 '+(90/d.N).toFixed(2)+'° 차이 · 전기각 90°':'슬릿 '+d.N+'개 (피치 '+(360/d.N).toFixed(1)+'°) · 채널 A만으로 방향 판별 불가')
 },
 focus:(d,s)=>[.21,.536,.8,2.67,.54,.08,.22,1.44,.04,'역회전 직후의 센서',d.pair?'원판이 반대로 돌면 B가 먼저 켜집니다. 두 수광부 간격은 홈의 반복 간격의 1/4입니다.':'같은 센서를 어느 방향에서 통과해도 밝음과 어두움이 반복됩니다.'],
 draw(root,ctx){
   const N=ctx.params.slots,pitch=tau/N,ref=1.29;
   const wheel=group(root,'wheel');
   cyl(wheel,'wheel',1.206,.1,blue).rotation.x=PI/2;
   cyl(wheel,'wheel',.25,.56,steel).rotation.x=PI/2;
   box(wheel,'wheel',.79,.068,.012,gold,.71,0,.058);
   function arc(start,angle,inner,outer){
      const sh=new T.Shape();sh.absarc(0,0,outer,start,start+angle,false);sh.absarc(0,0,inner,start+angle,start,true);sh.closePath();
      mesh(wheel,'wheel',new T.ExtrudeGeometry(sh,{depth:.1,bevelEnabled:false,curveSegments:40}),blue,0,0,-.05)
   }
   arc(0,tau,1.702,1.82);
   for(let j=0;j<N;j++)arc(ref+(j+.25)*pitch,.5*pitch,1.204,1.704);
   box(root,null,3.8,.16,1.6,ink,0,-2.02,-.05);
   box(root,null,.56,1.98,.24,steel,0,-.95,-.41);
   const sensors=times(ctx.variantIndex?1:2,k=>{
     const id=k?'B':'A',a=ref+.25*pitch*k,x=1.456*cos(a),y=1.456*sin(a),radius=.04,col=k?gold:teal;
     const emitter=cyl(root,'source',radius,.14,blue,x,y,-.36);emitter.rotation.x=PI/2;
     const ray=rod(root,'source',.015,col,[x,y,-.29],[x,y,.29]);ray.userData.noCollision=true;
     const recv=cyl(root,id,radius,.14,steel,x,y,.36);recv.rotation.x=PI/2;
     const led=ball(root,id,.058,col,x,y,.448);led.userData.noCollision=true;
     const ux=cos(a),uy=sin(a);
     rod(root,null,.042,ink,[0,0,-.45],[x,y,-.45]);
     rod(root,null,.036,steel,[x,y,-.45],[1.96*ux,1.96*uy,-.45]);
     rod(root,null,.036,steel,[1.96*ux,1.96*uy,-.45],[1.96*ux,1.96*uy,.45]);
     rod(root,null,.036,steel,[1.96*ux,1.96*uy,.45],[x,y,.45]);
     return {x,y,col,ray,led};
   });
   return {move(d){
     wheel.rotation.z=d.angle;
     sensors.forEach(({x,y,ray,led,col},j)=>{
       ray.link([x,y,-.29],[x,y,d.signals[j]?.29:-.05]);
       led.material.color.setHex(d.signals[j]?col:ink);
       led.material.emissive.setHex(d.signals[j]?col:0);led.material.emissiveIntensity=.4
     })
   },points:()=>({wheel:[0,-.75,.06],A:[sensors[0].x+.12,sensors[0].y+.08,.48],B:sensors[1]?[sensors[1].x-.26,sensors[1].y+.14,.48]:undefined,source:[sensors[0].x+.18,sensors[0].y-.16,-.44]})}
 }
});
