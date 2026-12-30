lesson(27,{
 en:'Spur gear · flank contact and root bending',view:[1.91,1.8,5.71],span:4.9,
 views:[['root','이뿌리 굽힘 위치'],['face','치면 접촉 위치']],
 controls:[['force','한 쌍의 법선력',100,900,50,500,'N']],shared:['force'],
 parts:{driver:['구동 기어','파란 기어가 반시계로 돕니다. 금색 표식과 같은 이를 추적합니다.'],driven:['상대 기어','반대 방향으로 돌면서 선택한 이와 접촉합니다.'],touch:['접촉선','빨간 표식은 접촉선을 앞면에서 본 위치입니다.'],risk:['검사 부위','굽힘은 이뿌리, 접촉은 하중을 받는 옆면을 봅니다.']},
 events:[[0,'물림 시작','상대 기어의 이끝과 파란 기어의 이뿌리 쪽 옆면이 만납니다.'],[.26,'이동하는 접촉선','선택한 한 쌍의 치면에서 접촉선이 작용선을 따라 이동합니다.'],[.5,'피치점 통과','피치점에서는 미끄럼 속도가 0이 됩니다. 이뿌리 위치와 접촉선이 서로 다른 점을 보세요.'],[.81,'이끝 쪽으로 이동','이뿌리 기준점과 하중 작용선의 수직거리가 바뀝니다. 피팅과 이뿌리 파단은 각각 따로 평가합니다.']],
 notes:['하중은 치면을 통해 분포하고 이뿌리로 전달됩니다. 반복 굽힘은 뿌리의 피로균열, 반복적인 접촉은 치면의 피팅과 관련됩니다.','빨간 화살표는 접촉 위치입니다. 피치점을 지난 뒤 표시한 붉은 점과 선은 피팅과 뿌리 균열이 생길 수 있는 자리입니다. 한 번의 물림으로 생긴 파손을 뜻하지 않습니다.','같은 순간에 하중이 닿는 자리와 이의 밑동이 다릅니다. 표면 내구 한도와 굽힘 한도를 별도로 확인합니다.','잇수 18, 모듈 2 mm, 압력각 20°인 같은 표준 평기어입니다. 뿌리 필릿은 단순화했습니다. 한 쌍이 받는 법선력을 일정하게 놓았으며 인접한 이의 하중 분담은 생략했습니다.'],
 calc(p,P,i){
   const a=PI/9,n=18,rb=cos(a),ra=1+2/n,rf=1-2.5/n,t=PI/(2*n),span=sqrt(ra*ra-rb*rb)-sin(a),
     s=(2*p-1)*span,left=-t+s/rb,right=PI-t-s/rb,x=s*sin(a),y=s*cos(a),arm=18*abs((1-rf*cos(left))*cos(a)+rf*sin(left)*sin(a));
   return {a,n,rb,ra,rf,t,span,s,left,right,x,y,arm,i,F:P.force}
 },
 values:d=>[['피치점에서 거리',(d.s*18).toFixed(2)+' mm'],['접선력',(d.F*cos(d.a)).toFixed(0)+' N'],['뿌리 중심 기준 팔길이',d.arm.toFixed(2)+' mm'],['기준점 모멘트',(d.arm*d.F/1000).toFixed(2)+' N·m']],
 annotations(d,_s,stageInfo){
  const idx=stageInfo?.index??0;
  const rx=-1+d.rf*cos(d.left),ry=d.rf*sin(d.left);
  const wt=(d.F*cos(d.a)).toFixed(0),mom=(d.arm*d.F/1000).toFixed(2);
  if(idx===0)return[
   {kind:'datum',baseFrom:[d.x-.4*sin(d.a),d.y-.4*cos(d.a),.32],baseTo:[d.x+.4*sin(d.a),d.y+.4*cos(d.a),.32],label:'작용선(압력각 20°)',color:'#38bdf8'},
   {kind:'vector',from:[d.x+.45*sin(d.a),d.y+.45*cos(d.a),.32],to:[d.x,d.y,.32],drawArrow:false,label:'법선력 '+d.F+' N',color:'#f97316'}
  ];
  if(idx===1)return[
   {kind:'dim',from:[0,0,.32],to:[d.x,d.y,.32],offset:24,label:'피치점 거리 '+(d.s*18).toFixed(1)+' mm',color:'#2dd4bf'},
   {kind:'vector',from:[d.x,d.y,.32],to:[d.x,d.y+.38,.32],label:'접선력 '+wt+' N',color:'#f97316'}
  ];
  if(idx===2)return[
   {kind:'pin',at:[0,0,.3],label:'피치점(미끄럼 0)',color:'#38bdf8'},
   {kind:'dim',from:[rx,ry,.3],to:[d.x,d.y,.3],offset:46,label:'팔길이 '+d.arm.toFixed(1)+' mm',color:'#f59e0b'}
  ];
  return[
   {kind:'datum',baseFrom:[rx,ry,.3],baseTo:[d.x,d.y,.3],label:d.i?'치면 접촉 피팅':'굽힘 '+mom+' N·m',color:'#f97316'},
   {kind:'pin',at:[rx,ry,.3],label:d.i?'치면 접촉부':'이뿌리 인장부',color:'#f59e0b'}
  ];
 },
 graph(d){
   const A=[203+344*d.x,126-344*d.y],r=344*d.rf,root=[203-344+r*cos(d.left),126-r*sin(d.left)];
   return graph(d.i?'옆면을 따라 이동하는 접촉점':'이뿌리 중심과 작용선',path([[169.15,219],[234.67,39]],muted,1.6,'4 3')+
    path([root,A],ice,2)+dot(203,126,white,3)+dot(...root,amber,d.i?4:7)+dot(...A,red,d.i?7:4)+text(79,61,'뿌리 중심',amber)+text(329,165,'접촉점',red),
    '점선은 작용선입니다. 피치점은 그 위의 흰 점입니다.')
 },
 focus:d=>[.21,.56,.86,4.22,d.i?.34:-.08,d.i?.34:.01,-.11,0,.26,d.i?'옆면의 접촉선':'이뿌리에 전달되는 힘',d.i?'금색 점은 같은 이의 밑동에 남고 치면 접촉은 그보다 바깥에 있습니다.':'접촉점에 힘이 작용할 때 금색으로 표시한 뿌리 쪽에서 이를 굽히는 모멘트가 생깁니다.'],
 draw(root,ctx){
   const n=18,rb=cos(PI/9),t=PI/(2*n),rf=1-2.5/n,gear=involuteBody(n,.49,.38);
   const pair=times(2,k=>{
     const g=group(root,k?'driven':'driver',k?1:-1,0,0);
     mesh(g,'',gear,k?teal:blue,0,0,-.245);
     cyl(g,'',.375,.69,steel).rotation.x=PI/2;
     box(g,'',.32,.024,.022,silver,.597,0,.256);
     return g
   });
   const rootDot=ball(pair[0],'risk',ctx.variantIndex?.026:.047,gold,rf,0,.266);
   const seam=rod(root,'touch',ctx.variantIndex?.023:.012,hot),dot=ball(root,'touch',.033,hot),
     force=vector(root,'touch',hot),line=rod(root,'touch',.006,steel);
   const defects=group(pair[0],'risk');
   if(ctx.variantIndex){
     for(let i=0;i<5;i++){
       const rad=.995+.015*(i-2),alpha=Math.acos(rb/rad),phase=t+tan(PI/9)-PI/9-tan(alpha)+alpha;
       ball(defects,'risk',.016+(i%2)*.005,hot,rad*cos(phase),rad*sin(phase)-.018,.249)
     }
   }else{
     const points=[[rf-.04,-.017],[rf-.016,.017],[rf-.022,.037],[rf+.01,.064],[rf+.006,.102],[rf+.024,.118]];
     for(let j=1;j<points.length;j++)rod(defects,'risk',.012,hot,[...points[j-1],.262],[...points[j],.262])
   }
   const inspect=mesh(defects,'risk',new T.TorusGeometry(.119,.008,10,48),ctx.variantIndex?hot:gold,ctx.variantIndex?.998:rf,ctx.variantIndex?t:.03,.289);
   const rootMark=rod(pair[0],'risk',.015,gold,[rf,-.088,.252],[rf,.088,.252]);rootMark.visible=!ctx.variantIndex;
   box(root,null,3.8,.18,1.0,ink,0,-1.51,-.52);
   for(const sx of [-1,1]){
     box(root,null,.64,.64,.35,steel,sx,0,-.52);
     box(root,null,.46,1.10,.30,ink,sx,-.87,-.52);
     box(root,null,.72,.08,.62,blue,sx,-1.38,-.52);
   }
   return {move(d){
      defects.visible=d.s>=0;pair[0].rotation.z=d.left;pair[1].rotation.z=d.right;
      const a=u=>[d.x+u*sin(d.a),d.y+u*cos(d.a),.29];
      dot.position.set(...a(0));seam.link([d.x,d.y,-.245],[d.x,d.y,.27]);
      force.link(a(.00043*d.F+.08),a(0));line.link(a(-d.s-.43),a(-d.s+.43))
   },points:d=>({driver:[-1.47,.34,.25],driven:[1.57,-.15,.25],touch:[d.x,d.y,.26],risk:[-1+rf*cos(d.left),rf*sin(d.left),.26]})}
 }
});
