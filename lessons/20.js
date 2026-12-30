lesson(20,{
 en:'Bridge die · split, weld, extrude',view:[5.74,2.83,8.16],target:[.15,0,0],period:16,
 views:[['split','네 갈래의 흐름'],['cut','반단면과 심봉']],
 controls:[['bore','관 안지름',16,24,1,20,'mm']],shared:['bore'],rebuild:true,
 parts:{input:['빌릿','한 덩어리를 색으로 나눠 추적합니다.'],support:['브리지와 심봉','네 지지부 사이로 금속이 흐릅니다. 심봉은 관의 안쪽 면을 만듭니다.'],chamber:['접합실','지지부 뒤에서 다시 만난 고온의 금속이 압력 아래 접합되는 공간입니다.'],exit:['관과 접합선','색의 경계는 길이 방향 접합 위치입니다. 틈을 의미하지 않습니다.']},
 events:[[0,'한 덩어리에서 시작','왼쪽 금속에 그린 노란 띠를 따라갑니다. 다이는 앞쪽을 걷어 내고 표시했습니다.'],[.22,'지지부를 피하는 흐름','가운데 심봉을 받치는 네 지지부가 금속 흐름을 나눕니다.'],[.49,'지지부 뒤에서 합류','갈라진 색 띠 사이가 다시 닫힙니다. 심봉은 아직 이어져 있습니다.'],[.74,'구멍만 남는 이유','지지부는 중간에 끝나지만 심봉은 출구까지 계속됩니다. 반단면에서 구멍을 확인하세요.']],
 notes:['다리 모양의 지지부가 유로를 가릅니다. 온도와 압력 등 접합 조건이 맞으면 각 흐름은 접합실에서 만나 이어지고 바깥의 다이와 안쪽 심봉 사이를 빠져나옵니다.','접합선이 보인다고 해서 균열이 있다는 뜻은 아닙니다. 지지부를 지나는 동안에만 유로 사이에 간격이 있습니다.','지지부 뒤의 접합실이 빈자리를 메울 수 있게 합니다. 심봉이 차지한 부분은 출구에서도 계속 막혀 있습니다.','네 구멍과 대칭인 접합선을 가정한 정상 압출입니다. 띠는 진행 순서만 나타내며 속도장과 압력, 접합 강도는 계산하지 않았습니다.'],
 calc(p,P,i){
    const ri=P.bore/40,x=lerp(-2.92,3.13,p);
    function profile(x){
      const e=ease(x,-2.26,-1.47),j=ease(x,.48,1.04);
      return {a:ri*e,b:1.01-.27*j,gap:.168*(ease(x,-2.26,-1.46)-ease(x,-.53,.34))}
    }
    const point=(x,j,f,h)=>{
      const {a,b,gap}=profile(x),theta=j*PI/2+lerp(gap,PI/2-gap,f),r=lerp(a,b,h);
      return [x,r*sin(theta),r*cos(theta)]
    };
    return {p,i,x,ri,profile,point}
 },
 values:d=>[['추적 위치',d.x<-1.46?'입구':d.x<-.53?'분류 구간':d.x<1.04?'접합실':'출구'],['바깥지름','29.6 mm'],['관 두께',((.74-d.ri)*20).toFixed(1)+' mm'],['관 단면적',(400*PI*(.74**2-d.ri**2)).toFixed(1)+' mm²']],
 annotations(d,_s,stageInfo){
  const idx=stageInfo?.index??0;
  const th=((.74-d.ri)*20).toFixed(1),idMm=(d.ri*40).toFixed(0);
  if(idx===0)return[
   {kind:'dim',from:[-2.75,-1.01,0],to:[-2.75,1.01,0],offset:-24,label:'입구 빌릿 영역',color:'#38bdf8'},
   {kind:'vector',from:[-3.05,0,.35],to:[-2.25,0,.35],label:'압출 진행 방향',color:'#f97316'}
  ];
  if(idx===1)return[
   {kind:'dim',from:[-1.46,1.05,0],to:[-.53,1.05,0],offset:22,label:'브리지 분류 구간',color:'#38bdf8'},
   {kind:'datum',baseFrom:[-1.46,0,0],baseTo:[1.48,0,0],label:'심봉 중심축(내경 '+idMm+' mm)',color:'#2dd4bf'}
  ];
  if(idx===2)return[
   {kind:'dim',from:[-.53,1.05,0],to:[1.04,1.05,0],offset:22,label:'접합실 재결합 구간',color:'#f59e0b'},
   {kind:'vector',from:[.25,.82,.45],to:[.95,.72,.45],label:'고압 접합 합류',color:'#f97316'}
  ];
  return[
   {kind:'dim',from:[2.65,d.ri,0],to:[2.65,.74,0],offset:24,label:'관 두께 '+th+' mm',color:'#f59e0b'},
   {kind:'dim',from:[2.95,-d.ri,0],to:[2.95,d.ri,0],offset:-24,label:'내경 '+idMm+' mm',color:'#2dd4bf'}
  ];
 },
 graph(d){
   const {a,b,gap}=d.profile(d.x),circle=(r,u)=>[210+r*82*sin(u),136-r*82*cos(u)];
   return graph('노란 띠 위치에서 자른 단면',times(4,k=>curve(24,t=>circle((a+b)/2,k*PI/2+lerp(gap,PI/2-gap,t)),k%2?mint:red,82*(b-a))).join('')+
   (d.x<=1.48&&a>0?dot(210,136,muted,max(.01,a*82)):'')+
   (d.x>=-1.46&&d.x<=-.53?times(4,k=>path([circle(a,k*PI/2),circle(b,k*PI/2)],ice,8)).join(''):''),
   '회색은 심봉입니다. 출구를 지나면 같은 자리가 빈 공간입니다.')
 },
 focus:d=>[.24,.525,.82,1.65,d.i?.32:.52,.26,.02,0,.21,'지지부가 끝나는 곳','두 색이 다시 맞닿는 곳과 심봉의 끝은 다릅니다. 노란 띠를 오른쪽으로 따라가세요.'],
 draw(root,ctx){
    const ri=ctx.params.bore/40;
    sleeveX(root,'chamber',-2.91,.48,1.01,1.20,steel);
    sleeveX(root,'chamber',1.04,1.48,.74,1.20,steel);
    box(root,'chamber',6.4,.18,1.8,ink,0,-1.29,-.62);
    box(root,'chamber',.38,.455,.85,ink,2.55,-.9725,-.32);
    mesh(root,'chamber',new T.LatheGeometry([[1.014,-2.91],[1.20,-2.91],[1.20,.48],[1.014,.48],[1.014,-2.91]].map(v=>new T.Vector2(...v)),48,PI/2,PI),steel).rotation.z=-PI/2;
    mesh(root,'chamber',new T.LatheGeometry([[.744,1.04],[1.20,1.04],[1.20,1.48],[.744,1.48],[.744,1.04]].map(v=>new T.Vector2(...v)),48,PI/2,PI),steel).rotation.z=-PI/2;
    const pt=(x,a,r)=>[x,r*sin(a),r*cos(a)];
    const shell=(x,a,r)=>[x,r*cos(a),-r*sin(a)];
    for(const end of [0,1]){
      patch(root,'chamber',18,40,steel).plot((u,v)=>shell(.48+u*.56,PI*v,end?1.20:1.01-.27*ease(u,0,1)));
      patch(root,'chamber',18,1,steel).plot((u,v)=>shell(.48+u*.56,PI*end,lerp(1.01-.27*ease(u,0,1),1.20,v)))
    }
    const core=group(root,'support');
    patch(core,'support',25,44,blue).plot((u,v)=>pt(-2.26+.79*u,tau*v,ri*ease(u,0,1)));
    const shaft=cyl(core,'support',ri,2.95,blue,.005,0,0);shaft.rotation.z=PI/2;
    for(const k of ctx.variantIndex?[1,2,3]:[0,1,2,3]){
       for(const h of [0,1]){
         const q=(t,f,u)=>pt(lerp(-1.46,-.53,t),k*PI/2+.336*(f-.5),lerp(ri,1.01,u));
         patch(core,'support',1,12,blue).plot((t,f)=>q(t,f,h));
         patch(core,'support',1,12,blue).plot((u,f)=>q(h,f,u));
         patch(core,'support',1,1,blue).plot((t,u)=>q(t,h,u))
       }
    }
    let init=false;
    const bands=(ctx.variantIndex?[1,2]:[0,1,2,3]).map(k=>{
      const row=[k,patch(root,'input',2,24,gold),patch(root,'input',2,1,gold),patch(root,'input',2,1,gold)];
      row.slice(1).forEach(m=>{m.userData.noCollision=true});
      return row;
    });
    return {move(d){
      for(const [k,o,side1,side2] of bands){
        const c=k%2?teal:hot;
        if(!init){
          for(const j of [0,1]){
             patch(root,'exit',128,24,c).plot((t,f)=>d.point(lerp(-3,3.21,t),k,f,j));
             patch(root,'exit',1,24,c).plot((h,f)=>d.point(j?3.21:-3,k,f,h));
             if((k===1&&!j||k===2&&j)&&d.i)patch(root,'input',128,1,c).plot((t,h)=>d.point(lerp(-3,3.21,t),k,j,h));
             else for(const [l,r] of [[-2.26,-1.46],[-.53,.34]])patch(root,'input',30,1,c).plot((t,h)=>d.point(lerp(l,r,t),k,j,h))
          }
        }
        const bx=t=>d.x+.128*(t-.5);
        o.plot((t,f)=>d.point(bx(t),k,f,1.007));
        for(const j of [0,1]){
          const side=j?side2:side1;
          side.visible=!!(d.i&&(k===1&&!j||k===2&&j));
          if(side.visible)side.plot((t,h)=>d.point(bx(t),k,j?.999:0,h).map((v,i)=>i===2?v+.004:v))
        }
      }
      init=true
    },points:d=>({input:[-2.56,.66,.76],support:[-.99,d.i?-.65:.05,d.i?0:.91],chamber:[.28,1.05,0],exit:[2.81,.56,.46]})}
 }
});
