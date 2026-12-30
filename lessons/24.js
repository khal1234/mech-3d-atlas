lesson(24,{
 en:'Inverted vat photopolymerization',view:[3.8,2.8,8.3],target:[0,.11,0],
 views:[['coarse','한 층 0.10 mm'],['fine','한 층 0.05 mm']],
 controls:[['lift','박리 상승 거리',.15,.35,.05,.25,'mm'],['base','첫 층 반지름',.3,.6,.05,.45,'mm']],shared:['lift','base'],
 parts:{window:['투명창','아래의 광원과 수지를 분리합니다.'],tank:['수조','밝은 청록 띠는 액면의 위치입니다.'],platform:['조형판','첫 층이 아래에 붙고 위로 들립니다.'],cure:['고체 제품','다음 층은 기존 고체의 아래에 붙습니다.'],light:['노광 영역','빛은 고정된 창 아래에서 들어옵니다.']},
 events:[[0,'처음 노광','첫 층은 조형판의 아랫면과 투명창 사이에서 굳습니다.'],[.22,'분리와 재충전','제품과 붙은 새 층이 창에서 올라갑니다. 다음 층 두께만 남기고 돌아옵니다.'],[.5,'노광 윤곽 변화','원뿔에 가까운 계단을 만들려고 광원의 원형 단면을 줄입니다.'],[.9,'완성 높이','완성품은 조형판에 매달려 올라갑니다. 층을 얇게 해도 전체 높이는 같습니다.']],
 notes:['역배치 광경화에서는 빛이 바닥을 통과해 창과 기존 고체 사이의 수지를 굳힙니다. 새 층을 창에서 떼어낸 뒤 다음 간격을 확보합니다.','광원이 액면을 비추는 상부 조사식과 구별하세요. 한 사이클 중 최대 상승량과 남기는 한 층의 간격도 서로 다릅니다.','0.40 mm 제품에 필요한 노광 횟수는 0.10 mm라면 4회, 0.05 mm라면 8회입니다.','아래에서 원형 영역을 동시에 노광하는 단순 모형입니다. 수조에는 액면 표식만 그렸습니다. 노광 시간이 끝날 때 한 층이 붙는다고 가정하며 경화 깊이와 박리력은 예측하지 않습니다.'],
 calc(p,P,i){
   const N=i?8:4,h=.4/N,k=min(N-1,Math.floor(p*N)),u=p*N-k,last=k===N-1,lit=u<.34,done=lit?k:k+1;
   const up=P.lift*ease(u,.4,.65)-(last?0:(P.lift-h)*ease(u,.71,.94)),floor=-.69,H=h*(k+1)+up;
   return {N,k,h,u,floor,done,H,lit,up,lift:P.lift,gap:H-h*done,r:j=>P.base*(1-.55*j/N),phase:lit?'노광':u<.4?'부착':u<.65?'박리':last?'인양':u<.71?'수지 유입':'간격 설정'}
 },
 values:d=>[['현재 단계',d.phase],['붙은 층',d.done+' / '+d.N],['박리 상승 설정',d.lift.toFixed(2)+' mm'],['창에서 바닥면까지',d.gap.toFixed(3)+' mm']],
 annotations(d,_s,stageInfo){
  const idx=stageInfo?.index??0;
  const f=-.69,sc=2.32,yP=f+sc*d.H;
  if(idx===0)return[
   {kind:'vector',from:[0,f-.68,0],to:[0,f-.02,0],label:'하부 UV 투과 노광',color:'#f59e0b'},
   {kind:'datum',baseFrom:[-2.2,f,1.2],baseTo:[2.2,f,1.2],label:'고정 투명창 기준면',color:'#38bdf8'}
  ];
  if(idx===1)return[
   {kind:'dim',from:[1.35,f,0],to:[1.35,f+sc*d.gap,0],offset:24,label:'간격 '+d.gap.toFixed(3)+' mm',color:'#2dd4bf'},
   {kind:'vector',from:[.85,yP+.12,0],to:[.85,yP+.68,0],label:'박리 인양·재충전',color:'#f97316'}
  ];
  if(idx===2)return[
   {kind:'dim',from:[-d.r(d.k)*sc,f-.04,0],to:[d.r(d.k)*sc,f-.04,0],offset:-22,label:'현재 노광 지름',color:'#f59e0b'},
   {kind:'datum',baseFrom:[-1.6,yP,0],baseTo:[1.6,yP,0],label:'층두께 '+d.h.toFixed(2)+' mm',color:'#38bdf8'}
  ];
  return[
   {kind:'dim',from:[1.55,f+sc*(d.H-d.done*d.h),0],to:[1.55,yP,0],offset:24,label:'완성 높이 0.40 mm',color:'#2dd4bf'},
   {kind:'pin',at:[0,yP+.1,1.35],label:d.done+'/'+d.N+'층 부착 완료',color:'#f59e0b'}
  ];
 },
 graph(d){
   const y=h=>215-202*h,block=(x,w,h,b,c)=>'<rect x="'+(x-w/2)+'" y="'+y(b+h)+'" width="'+w+'" height="'+(202*h)+'" fill="'+c+'"/>';
   return graph('현재 창과 조형판 사이의 간격',block(210,332,.045,d.H,muted)+
     times(d.done,j=>block(210,407*d.r(j),d.h,d.H-(j+1)*d.h,j===d.k?amber:j%2?mint:ice)).join('')+
     block(210,365,.026,-.026,ice)+(d.lit?block(210,407*d.r(d.k),.032,-.058,amber):''),
     '윗면은 조형판, 맨 아래 하늘색 선은 투명창입니다.')
 },
 focus:(d,s)=>[.5,.5+.24/d.N,.5+.86/d.N,1.55,.18,.058,0,-.41,0,'제품은 아래로 자랍니다','빛과 창의 높이는 일정합니다. 굳은 면을 들어 올리고 그 아래에서 다음 층을 만듭니다.'],
 draw(root,ctx){
   const N=ctx.variantIndex?8:4,f=-.69,scale=2.32;
   box(root,'window',4.67,.09,2.97,metal(cold,.35),0,f-.045,0);
   for(const s of [-1,1]){
     box(root,'tank',.1,1.22,3.07,metal(blue,.59),s*2.376,f+.61,0);
     box(root,'tank',4.67,1.22,.046,metal(steel,.11),0,f+.61,s*1.506);
     box(root,'tank',4.67,.029,.032,teal,0,f+.85,s*1.507)
   }
   const g=group(root,'platform');
   box(g,'platform',3.32,.18,2.85,blue,0,.09,0);cyl(g,'platform',.24,1.15,steel,0,.755,0);
   box(g,'platform',.36,.18,1.665,steel,0,1.42,-.7125);
   box(root,null,4.95,.08,3.35,ink,0,f-.76,-.12);
   box(root,null,4.95,.63,.28,ink,0,f-.405,-1.655);
   box(root,null,.72,.63,3.07,ink,-2.115,f-.405,.02);
   box(root,null,.72,.63,3.07,ink,2.115,f-.405,.02);
   box(root,null,3.51,.63,.04,metal(cold,.10),0,f-.405,1.535);
   box(root,null,.46,3.66,.28,steel,0,f+1.74,-1.65);
   const layers=times(N,()=>cyl(g,'cure',1,1,teal));
   const beamMat=metal(0x8e57e6,.72);beamMat.emissive=new T.Color(0x6d28d9);beamMat.emissiveIntensity=.45;
   const beam=cyl(root,'light',1,.59,beamMat,0,f-.385,0);
   const mask=cyl(root,'light',1,.035,gold,0,f-.699,0);
   const hit=cyl(root,'light',1,1,metal(gold,.38));
   [beam,mask,hit].forEach(o=>{o.userData.noCollision=true});
   return {move(d){
     g.position.y=f+scale*d.H;
     layers.forEach((o,j)=>{
       o.visible=j<d.done;o.position.y=-(j+.5)*d.h*scale;
       o.scale.set(scale*d.r(j),d.h*scale,scale*d.r(j));
       o.material.color.set(j===d.k?gold:j%2?cold:teal)
     });
     for(const o of [beam,hit,mask]){o.visible=d.lit;o.scale.x=o.scale.z=d.r(d.k)*scale}
     hit.position.y=f+d.h*scale/2;hit.scale.y=d.h*scale
   },points:d=>({window:[-1.95,f,1.21],platform:[0,f+scale*d.H+.09,1.39],tank:[2.3,.19,1.5],...(d.done?{cure:[0,f+scale*(d.H-d.h*.5),d.r(0)*scale]}:{}),...(d.lit?{light:[0,f-.38,d.r(d.k)*scale]}:{})})}
 }
});
