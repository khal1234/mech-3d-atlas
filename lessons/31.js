lesson(31,{
 en:'Bragg diffraction · θ and 2θ',view:[.15,1.55,8.68],target:[0,.54,0],
 views:[['sweep','시료와 검출기 스캔',{},['angle']],['pair','두 경로의 길이 비교']],
 controls:[['d','결정면 간격',.12,.35,.01,.21,'nm'],['angle','시료각 θ',8,52,.5,28,'°']],shared:['d'],
 parts:{planes:['평행한 결정면','평행한 두 층의 법선 거리가 d입니다.'],incoming:['입사선','수평으로 나란히 입사하는 두 빔입니다.'],outgoing:['산란 경로','입사 방향과 이루는 각도는 2θ입니다. 선은 위상 기하를 나타냅니다.'],sensor:['검출기','시료가 θ만큼 회전하면 검출기는 2θ 방향을 봅니다.']},
 events:[[0,'같은 입사파','왼쪽에서 출발하는 두 광선을 보세요. 시료와 입사 빔 사이의 각은 θ입니다.'],[.2,'검출기는 두 배','시료를 돌리면 검출기는 같은 방향으로 그 두 배만큼 움직입니다.'],[.48,'경로차','아래 층을 지나는 광선은 들어오고 나갈 때 각각 d sin θ만큼 더 갑니다.'],[.84,'보강 간섭','경로차가 파장의 정수배가 되는 방향에서 반사파의 위상이 맞습니다.']],
 notes:['브래그 조건은 2d sin θ = nλ입니다. 검출기에서 읽는 값은 2θ입니다.','모든 기하학적 경로가 같은 세기의 회절 피크를 만드는 것은 아닙니다. 결정 구조에 따라 특정 반사가 사라질 수 있습니다.','시료와 빔이 이루는 각이 θ이고 출사각도 θ라서 입사 방향을 기준으로 검출기는 2θ를 읽습니다.','파장은 0.15406 nm로 놓았습니다. 그래프의 세로 점선은 1차 회절 조건의 위치입니다. 실제 회절 강도와 구조 인자는 계산하지 않았습니다.'],
 calc(p,P,i){
   const d=P.d,lambda=.15406,peak=Math.asin(lambda/(2*d))*180/PI;
   const deg=i?P.angle:8+44*sat((p-.15)/.70),a=PI*deg/180;
   return {p,d,lambda,peak,deg,a,offset:2*d*sin(a),scan:!i,spacing:2.22*d}
 },
 values:d=>[['시료 θ',d.deg.toFixed(2)+'°'],['검출기 2θ',(2*d.deg).toFixed(2)+'°'],['경로차',d.offset.toFixed(4)+' nm'],['1차 피크 위치',(2*d.peak).toFixed(2)+'°']],
 annotations(d,_s,stageInfo){
  const idx=stageInfo?.index??0;
  const a=d.a,r=d.spacing;
  if(idx===0)return[
   {kind:'vector',from:[-2.4,0,.2],to:[-1.3,0,.2],label:'입사 X선(λ=0.154 nm)',color:'#f59e0b'},
   {kind:'datum',baseFrom:[-1.3*cos(a),-1.3*sin(a),.35],baseTo:[1.3*cos(a),1.3*sin(a),.35],label:'시료각 θ='+d.deg.toFixed(1)+'°',color:'#38bdf8'}
  ];
  if(idx===1)return[
   {kind:'vector',from:[1.2*cos(2*a),1.2*sin(2*a),.2],to:[2.2*cos(2*a),2.2*sin(2*a),.2],label:'검출기 2θ='+(2*d.deg).toFixed(1)+'°',color:'#2dd4bf'},
   {kind:'datum',baseFrom:[0,0,-.06],baseTo:[2.35,0,-.06],label:'입사 기준선',color:'#38bdf8'}
  ];
  if(idx===2)return[
   {kind:'dim',from:[0,0,.35],to:[r*sin(a),-r*cos(a),.35],offset:24,label:'면간격 d='+d.d.toFixed(2)+' nm',color:'#38bdf8'},
   {kind:'dim',from:[0,0,.1],to:[r*sin(a),0,.1],offset:-24,label:'경로차 Δ='+d.offset.toFixed(3)+' nm',color:'#f97316'}
  ];
  return[
   {kind:'pin',at:[2.55*cos(2*a),2.55*sin(2*a),.42],label:'피크 2θ='+(2*d.peak).toFixed(1)+'°',color:'#f59e0b'},
   {kind:'datum',baseFrom:[-1.2*cos(a),-1.2*sin(a),.35],baseTo:[1.2*cos(a),1.2*sin(a),.35],label:'2d sin θ = nλ',color:'#2dd4bf'}
  ];
 },
 focus:d=>{
   const k=d.scan?.15+.70*(d.peak-8)/44:.49;
   return [max(.02,k-.19),k,min(.96,k+.24),1.19,0,.04,.11,.79,0,d.scan?'1차 조건 · Δ = λ':'두 경로의 차',
     d.scan?'두 파가 같은 위상으로 검출기에 도달합니다. 이때 검출기 각도는 '+(2*d.peak).toFixed(2)+'°입니다.':'두 산란점이 법선 방향으로 떨어져 있습니다. 아래층에서 나온 광선이 더 먼 길을 갑니다.']
 },
 graph(d){
    const X=deg=>50+deg*3.22,Y=h=>200-h*252;
    return graph('검출기 각도와 경로차',path([[50,41],[50,200],[390,200]])+
     curve(110,t=>[X(104*t),Y(2*d.d*sin(52*t*PI/180))],mint)+path([[50,Y(d.lambda)],[387,Y(d.lambda)]],amber,1.3,'4 3')+
     text(31,Y(d.lambda)+4,'λ',amber)+text(71,45,'Δ (nm)')+text(370,222,'2θ')+
     path([[X(d.peak*2),200],[X(d.peak*2),Y(d.lambda)]],amber,1.2,'3 3')+dot(X(d.deg*2),Y(d.offset),red)+
     text(X(d.peak*2),216,(2*d.peak).toFixed(1)+'°',amber),'금색 점선은 λ입니다. 붉은 점은 현재 경로차입니다.')
 },
 draw(root){
   const block=group(root,'planes'),layers=times(2,j=>{
     const g=group(block,'planes');
     box(g,'planes',2.82,.024,1.25,metal(j?steel:teal,.38));
     for(let x=-4;x<=4;x++)for(let z=-1;z<=1;z++)ball(g,'planes',.058,j?blue:teal,x*.338,0,z*.49);
     return g
   });
   const source=box(root,'incoming',.21,1.38,1,blue,-2.63,-.34,0);
   const detector=group(root,'sensor');
   box(detector,'sensor',.21,1.95,.86,blue,2.63,0,0);
   box(detector,'sensor',.025,1.78,.76,teal,2.514,0,0);
   const rays=times(2,k=>({inRay:rod(root,'incoming',.024,k?hot:gold),outRay:rod(root,'outgoing',.024,k?hot:gold),pt:ball(root,'outgoing',.094,k?hot:gold)}));
   const ring=trace(root,'sensor',100,steel),ref=trace(root,'sensor',2,steel);
   ref.plot(t=>[t*2.38,0,-.057]);ring.plot(t=>[2.7*cos(1.95*t),2.7*sin(1.95*t),-.46]);
   return {move(d){
     const a=d.a,r=d.spacing,e=[cos(2*a),sin(2*a),0];
     block.rotation.z=a;detector.rotation.z=2*a;layers[1].position.y=-r;
     rays.forEach(({inRay,outRay,pt},j)=>{
       const B=[j*r*sin(a),-j*r*cos(a),0],S=[-2.52,B[1],0],L=2.50+j*r*sin(a);
       inRay.link(S,B);outRay.link(B,B.map((x,k)=>x+L*e[k]));
       const s=(d.p*4%1)*(5.02+2*r*sin(a));
       pt.visible=s<5.02+2*j*r*sin(a);
       pt.position.set(...(s<=2.52+B[0]?[s-2.52,B[1],0]:B.map((x,k)=>x+(s-2.52-B[0])*e[k])));
     })
   },points:d=>({incoming:[-2.55,0,.4],planes:[-cos(d.a),-sin(d.a),.42],outgoing:[cos(2*d.a),sin(2*d.a),0],sensor:[2.62*cos(2*d.a),2.62*sin(2*d.a),.4]})}
 }
});
