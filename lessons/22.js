lesson(22,{
 en:'Continuous single-screw extrusion',view:[3.6,2.24,8.91],target:[.04,.06,0],period:17,
 views:[['compress','채널 깊이 감소'],['uniform','일정한 깊이로 비교']],
 controls:[['turns','표시할 회전 수',6,12,1,9,'회']],shared:['turns'],
 parts:{barrel:['배럴과 호퍼','왼쪽에서 공급한 수지가 고정된 원통 안을 통과합니다.'],screw:['회전 스크루','밑지름이 커지면 나선 사이의 통로가 얕아집니다. 스크루 자체는 전진하지 않습니다.'],material:['재료 표식','노란 알갱이가 주황색 용융물 표식으로 바뀝니다. 파란 고리와 가는 선은 가려진 구간도 보여 주는 한 입자의 추적 표시입니다.'],die:['고정 다이','출구 앞에서 유동이 좁아집니다.'],strand:['연속 압출물','이미 나온 부분과 뒤에 나오는 부분의 경계를 띠로 추적합니다.']},
 events:[[0,'연속 공급','왼쪽에 보이는 밝은 알갱이 중 파란 고리가 그리는 경로를 따라가세요.'],[.22,'전이 구역','나선 골의 반지름이 커지는 구간입니다. 입자가 작아지고 용융물의 표식으로 바뀝니다.'],[.5,'계량 구역','밑지름과 배럴 사이의 간격을 두 모형에서 비교하세요. 스크루 끝은 같은 위치에 머뭅니다.'],[.79,'다이와 연속 토출','오른쪽 출구에서도 띠가 이동합니다. 사출처럼 매번 스크루를 앞으로 밀지 않습니다.']],
 notes:['공급·전이·계량 위치가 배럴에 고정되어 있습니다. 나선과 배럴 사이의 상대운동이 재료를 이송하고 열과 전단 작용으로 녹입니다.','표식이 나타내는 통과 시간은 재료마다 다른 실제 체류시간이 아닙니다. 회전당 토출량은 채널 모양으로만 정할 수 없습니다.','사출과 달리 축 방향으로 움직이지 않는 스크루가 회전을 계속합니다.','입자들은 나선 사이의 중심을 따라 움직이는 추적자입니다. 실제 온도와 점성 유동, 다이 팽창은 계산하지 않았습니다. 두 형상을 비교하려고 이동률을 같게 두었습니다.'],
 calc(p,P,i){
   const n=P.turns*p,phi=-tau*n,move=.646*n,R=x=>i?.244:.244+.157*ease(x,-1.39,.66),pitch=.73;
   const mark=x=>{
     const blend=ease(x,1.56,2.06),u=(x+2.84)*tau/pitch+PI+phi,ρ=(.568+R(x))/2*(1-blend);
     return [x,ρ*cos(u),ρ*sin(u)]
   };
   return {p,i,phi,n,turns:P.turns,move,R,pitch,mark,x0:-2.38+move}
 },
 values:d=>[['누적 회전',d.n.toFixed(2)+' 회'],['입구 / 출구 채널 깊이','1 / '+((.568-d.R(1))/.324).toFixed(2)],['깊이비',(.324/(.568-d.R(1))).toFixed(2)],['스크루 축 이동','0']],
 annotations(d,_s,stageInfo){
  const idx=stageInfo?.index??0;
  const ratio=(.324/(.568-d.R(1))).toFixed(2);
  if(idx===0)return[
   {kind:'vector',from:[-2.33,1.55,0],to:[-2.33,.72,0],label:'호퍼 연속 공급',color:'#f59e0b'},
   {kind:'dim',from:[-2.84,.68,0],to:[-1.39,.68,0],offset:22,label:'공급 구역',color:'#38bdf8'}
  ];
  if(idx===1)return[
   {kind:'dim',from:[-1.39,.68,0],to:[.66,.68,0],offset:22,label:'전이(압축) 구역',color:'#f59e0b'},
   {kind:'dim',from:[-1.67,d.R(-1.67),0],to:[-1.67,.568,0],offset:-20,label:'입구 골 깊이 H₁',color:'#38bdf8'}
  ];
  if(idx===2)return[
   {kind:'dim',from:[.92,d.R(.92),0],to:[.92,.568,0],offset:72,label:'출구 깊이비 '+ratio,color:'#2dd4bf'},
   {kind:'datum',baseFrom:[-2.84,0,0],baseTo:[1.56,0,0],label:'축 이동 0',color:'#38bdf8'}
  ];
  return[
   {kind:'dim',from:[1.56,.72,0],to:[2.39,.72,0],offset:22,label:'고정 다이 노즐',color:'#2dd4bf'},
   {kind:'vector',from:[2.39,0,.22],to:[3.25,0,.22],label:'연속 압출 토출',color:'#f97316'}
  ];
 },
 graph(d){
   const X=x=>202+61*x,Y=r=>181-r*184;
   return graph('스크루 축에서 본 반지름',path([[X(-2.84),Y(.568)],[X(1.56),Y(.568)]],ice,4)+
    curve(80,u=>[X(-2.84+4.4*u),Y(d.R(-2.84+4.4*u))],amber,3)+
    text(119,56,'배럴 안쪽',ice)+text(194,165,'나선 골',amber)+text(73,214,'공급')+text(176,214,'전이')+text(269,214,'계량')+
    (d.x0<1.56?dot(X(d.x0),Y((.568+d.R(d.x0))/2),ice,6):''),
    '파란 점이 통과하는 통로의 깊이는 두 선 사이 간격입니다.')
 },
 focus:d=>{
   const peak=3.28/(.646*d.turns);
   return [peak*.32,peak,min(.989,peak*1.36),2.29,.075,.13,-.355,.06,0,'나선 골의 깊이 비교',d.i?'두 흰 눈금의 길이가 같습니다. 골 깊이가 일정해도 재료는 날을 따라 앞으로 나아갑니다.':'오른쪽 흰 눈금이 짧아집니다. 몸통 반경이 커져 골이 얕아집니다. 파란 표식을 따라가 보세요.']
 },
 draw(root,ctx){
   const R=x=>ctx.variantIndex?.244:.244+.157*ease(x,-1.39,.66);
   const rotor=auger(root,'screw',-2.84,1.56,.73,R,.56);
   sleeveX(root,'barrel',-2.85,1.56,.568,.703,steel);
   box(root,'barrel',6.6,.18,1.6,ink,0,-.795,-.45);
   box(root,'barrel',.42,1.35,.95,ink,-3.06,-.03,-.20);
   box(root,'barrel',.32,.525,.65,ink,2.85,-.4425,0);
   mesh(root,'barrel',new T.LatheGeometry([[.568,-2.85],[.703,-2.85],[.703,1.56],[.568,1.56],[.568,-2.85]].map(v=>new T.Vector2(...v)),48,PI/2,PI),steel).rotation.z=-PI/2;
   const funnel=mesh(root,'barrel',new T.CylinderGeometry(.602,.229,.72,36,1,true,0,PI),steel,-2.33,1.062,0);funnel.rotation.y=PI/2;
   const granules=times(7,j=>{const b=ball(root,'material',.058,gold);b.userData.noCollision=true;return b});
   const die=group(root,'die');
   const p=(t,u,r)=>[1.56+.51*t,r*cos(u*PI),-r*sin(u*PI)];
   patch(die,'die',1,40,teal).plot((t,u)=>p(t,u,lerp(.568,.178,t)));
   patch(die,'die',1,40,teal).plot((t,u)=>p(t,u,.703));
   for(const s of [0,1]){
      patch(die,'die',1,1,teal).plot((t,u)=>p(t,s,lerp(lerp(.568,.178,t),.703,u)));
      patch(die,'die',1,40,teal).plot((t,u)=>p(s,u,lerp(s?.178:.568,.703,t)))
   }
   sleeveX(root,'die',2.07,2.39,.178,.703,teal);
   mesh(root,'die',new T.LatheGeometry([[.568,1.56],[.703,1.56],[.703,2.39],[.178,2.39],[.178,2.07],[.568,1.56]].map(v=>new T.Vector2(...v)),48,PI/2,PI),teal).rotation.z=-PI/2;
   const fluid=patch(root,'material',142,7,metal(hot,.66));
   patch(die,'material',1,37,hot).plot((t,u)=>p(t,u,.98*lerp(.568,.178,t)));
   const strand=cyl(root,'strand',.174,1.25,hot,2.695,0,0);strand.rotation.z=PI/2;
   const lines=times(3,j=>{const v=cyl(root,'strand',.177,.068,gold);v.rotation.z=PI/2;v.userData.noCollision=true;return v});
   const trail=trace(root,'material',80,cold),tracker=mesh(root,'material',new T.TorusGeometry(.114,.017,9,32),cold);
   const beads=times(32,()=>{const b=ball(root,'material',.056,gold);b.userData.noCollision=true;return b});
   const rulers=[-1.67,.92].map(x=>{
     const bars=times(3,()=>{
       const pair=[.043,.022].map((radius,j)=>{
         const o=rod(root,'screw',radius,new T.MeshBasicMaterial({color:j?0xffffff:ink,transparent:true,depthTest:false,depthWrite:false}));
         o.renderOrder=32+j;
         return o
       });
       return {link:(a,b)=>pair.forEach(o=>o.link(a,b))}
     });
     return d=>{
       const r=d.R(x);
       bars[0].link([x,r,0],[x,.568,0]);
       [r,.568].forEach((y,j)=>bars[j+1].link([x-.105,y,0],[x+.105,y,0]));
     }
   });
   return {move(d){
      rulers.forEach(fn=>fn(d));
      rotor.rotation.x=d.phi;
      fluid.plot((u,v)=>{
        const x=lerp(-1.06,1.56,u),a=(x+2.84)*tau/.73+PI+d.phi+(v-.5)*5.45,
          r=d.R(x)+(.543-d.R(x))*ease(x,-1.08,.28);
        return [x,r*cos(a),r*sin(a)]
      });
      granules.forEach((o,j)=>o.position.set(-2.33+.121*cos(j*2),1.39-((j/7+d.n*1.25)%1)*.74,.069*sin(j)));
      const distinct=d.x0<2.07;
      tracker.visible=trail.visible=distinct;
      tracker.position.set(...d.mark(d.x0));
      tracker.material.transparent=true;tracker.material.depthWrite=false;tracker.material.depthTest=false;tracker.renderOrder=21;
      trail.material.transparent=true;trail.material.depthWrite=false;trail.material.depthTest=false;trail.renderOrder=20;
      trail.plot(u=>{
        const h=d.n-min(d.n,1.12)*(1-u),x=-2.38+.646*h,a=(x+2.84)*tau/d.pitch+PI-tau*h,
          r=(.568+d.R(x))/2*(1-ease(x,1.56,2.06));
        return [x,r*cos(a),r*sin(a)]
      });
      beads.forEach((o,j)=>{
        const x=d.x0+(j-3)*.157;
        const xx=-2.7+((x+2.7+5.024)%5.024);
        o.visible=xx>=-2.7&&xx<2.07;if(!o.visible)return;
        o.position.set(...d.mark(xx));o.scale.setScalar(1-.25*ease(xx,-1,.6));
        o.material.color.set(gold).lerp(new T.Color(hot),ease(xx,-1,.6));if(j===3&&x<2.07)o.material.color.set(cold)
      });
      lines.forEach((o,j)=>{o.position.x=2.14+1.13*((d.move/1.13+j/3)%1);o.material.color.set(j?gold:teal)})
   },points:d=>({barrel:[-2.4,1.05,.22],screw:[-.87,.19,.19],material:d.mark(d.x0<2.04?d.x0:-1.93),die:[2.24,.59,0],strand:[2.97,0,.174]})}
 }
});
