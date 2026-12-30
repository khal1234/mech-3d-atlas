lesson(23,{
 en:'Material extrusion · print orientation',view:[3.65,3.02,7.66],target:[0,.16,0],
 views:[['upright','넓은 면을 위로'],['inverted','넓은 면을 바닥으로']],
 controls:[['width','넓은 쪽 폭',12,20,2,18,'mm'],['foot','좁은 쪽 폭',4,10,1,6,'mm']],shared:['width','foot'],
 parts:{bed:['조형판','첫 층의 전체 폭이 판에 붙습니다.'],part:['제품 윤곽','한 줄 두께의 T형 단면입니다. 금색은 마지막에 쌓은 줄입니다.'],raft:['제거할 받침','회색은 위쪽의 돌출부를 받치는 부분입니다. 이 그림은 받침 부피의 상한을 보입니다.'],head:['노즐','층마다 왕복하며 실제로 지나간 곳에만 재료를 남깁니다.']},
 events:[[0,'조형판에서 시작','노즐 바로 뒤에 남는 첫 번째 줄을 보세요.'],[.24,'쌓이는 방향','같은 제품을 뒤집으면 바닥에 닿는 폭이 바뀝니다.'],[.62,'이전 층이 받치는 폭','넓은 줄이 좁은 줄 위에 오면 양쪽이 허공에 뜹니다. 회색 받침이 이 공간을 채웁니다.'],[.88,'받침 분리','좁은 면부터 출력한 경우에만 제거할 받침이 남습니다.']],
 notes:['제품을 뒤집으면 층별 단면을 쌓는 순서가 반대가 됩니다. 바로 아래 제품 단면과 겹치지 않는 길이가 얼마나 되는지 확인합니다.','이 그림에서 받침은 공간을 빈틈없이 채웁니다. 실제 슬라이서가 쌓는 지지재 양이나 최소 필요량과 다릅니다.','넓은 면을 바닥으로 향하게 하면 다음 층의 모든 부분이 직전 층 위에 놓입니다.','가로 폭과 층당 높이를 비교하는 단면입니다. 0.4 mm 높이의 12층, 두께 한 줄을 확대했습니다. 받침 접촉면과 분리 동작은 개념도이며 노즐 교체와 빈칸 연결 출력은 생략했습니다.'],
 calc(p,P,i){
   const n=min(12,p/.84*12),W=P.width,B=P.foot,layer=min(11,Math.floor(n)),feed=n-layer,s=sat(feed/.86),
    wide=k=>i?k<4:k>=8,xmax=k=>.094*(i&&!wide(k)?B:W),x=(k,u)=>xmax(k)*(k%2?1-2*u:2*u-1),jump=ease(feed,.86,1),
    xh=lerp(x(layer,s),x(layer+1,0),jump),yh=-.83+.148*(layer+1+jump)+.50*ease(p,.84,.92);
   return {p,i,W,B,n,s,layer,xh,yh,wide,x,xmax,offset:ease(p,.89,1),support:i?0:(W-B)*3.2}
 },
 values:d=>[['쌓은 층',Math.floor(d.n)+' / 12'],['첫 층 제품 폭',(d.i?d.W:d.B)+' mm'],['받침이 맡는 폭',(d.i?0:d.W-d.B)+' mm'],['전체 받침 단면적',d.support.toFixed(1)+' mm²']],
 annotations(d,_s,stageInfo){
  const idx=stageInfo?.index??0;
  const w1=d.i?d.W:d.B,sw=d.i?0:d.W-d.B;
  if(idx===0)return[
   {kind:'datum',baseFrom:[-2.5,-.83,.9],baseTo:[2.5,-.83,.9],label:'조형판 기준면 z=0',color:'#38bdf8'},
   {kind:'dim',from:[-w1*.094,-.83,.25],to:[w1*.094,-.83,.25],offset:-24,label:'첫 층 폭 '+w1+' mm',color:'#2dd4bf'}
  ];
  if(idx===1)return[
   {kind:'dim',from:[-d.W*.094,.95,0],to:[d.W*.094,.95,0],offset:20,label:'넓은 폭 '+d.W+' mm',color:'#38bdf8'},
   {kind:'vector',from:[d.xh,d.yh+.55,0],to:[d.xh,d.yh+.12,0],label:'노즐 '+Math.floor(d.n)+'/12층',color:'#f59e0b'}
  ];
  if(idx===2)return[
   {kind:'dim',from:[d.B*.094,.35,.22],to:[d.W*.094,.35,.22],offset:22,label:'돌출 폭 '+(sw/2).toFixed(1)+' mm',color:'#f97316'},
   {kind:'datum',baseFrom:[-d.W*.094,.35,.22],baseTo:[d.W*.094,.35,.22],label:d.i?'자체 지지(받침 0)':'받침 폭 '+sw+' mm',color:'#2dd4bf'}
  ];
  return[
   {kind:'dim',from:[-d.B*.094,-.83,.22],to:[d.B*.094,-.83,.22],offset:-24,label:'좁은 폭 '+d.B+' mm',color:'#38bdf8'},
   {kind:'datum',baseFrom:[-d.W*.094,1.02,0],baseTo:[d.W*.094,1.02,0],label:'받침 면적 '+d.support.toFixed(1)+' mm²',color:'#f59e0b'}
  ];
 },
 graph(d){
   const rect=(y,w,c)=>'<rect x="'+(210-w*8)+'" y="'+y+'" width="'+w*16+'" height="11" fill="'+c+'"/>';
   return graph('제품과 받침의 단면',times(12,k=>{const y=205-13*k;return (!d.i&&!d.wide(k)?rect(y,d.W,muted):'')+rect(y,d.wide(k)?d.W:d.B,k===d.layer?amber:mint)}).join('')+
     path([[31,220],[389,220]],white,2),'회색은 받침, 금색은 현재 층에서 제품이 될 영역입니다.')
 },
 focus:d=>[.425,.598,.845,1.48,.39,.27,0,.35,0,'아홉 번째 줄 바로 아래',d.i?'좁은 줄 밑에 이미 제품이 있습니다. 판을 향한 면을 뒤집으면 제거할 받침이 얼마나 줄었는지 비교하세요.':'여덟 번째 줄의 민트색 제품은 가운데에만 있습니다. 넓게 뻗어 나가는 줄의 양 끝이 회색 받침 위에 놓입니다.'],
 draw(root){
   box(root,'bed',5.2,.17,1.76,blue,0,-.915,0);
   [-2.45,2.45].forEach(cx=>box(root,null,.22,3.065,.26,ink,cx,.7025,-.68));
   box(root,null,5.12,.18,.26,ink,0,2.325,-.68);
   const xBar=box(root,null,4.66,.14,.16,steel,0,0,-.46);
   const head=group(root,'head');
   mesh(head,'head',new T.CylinderGeometry(.231,.053,.31,24),gold,0,.155,0);
   box(head,'head',.55,.32,.54,blue,0,.47,0);cyl(head,'head',.14,.22,steel,0,.74,0);
   box(head,'head',.38,.24,.105,steel,0,.47,-.325);
   const rows=times(12,k=>times(3,j=>box(root,j===1?'part':'raft',1,.148,.36,j===1?teal:steel)));
   return {move(d){
     head.position.set(d.xh,d.yh,0);
     xBar.position.y=d.yh+.47;
     rows.forEach((row,k)=>{
       const w=(d.wide(k)?d.W:d.B)*.094,h=d.xmax(k),end=d.x(k,k<d.layer?1:k===d.layer?d.s:0);
       const bounds=[-h,-w,w,h];
       row.forEach((o,j)=>{
         const l=max(bounds[j],k%2?end:-h),r=min(bounds[j+1],k%2?h:end);
         o.visible=r>l+1e-8;if(!o.visible)return;
         o.scale.x=r-l;o.position.set((l+r)/2+(j-1)*.49*d.offset,-.83+.148*(k+.5),0);
         if(j===1)o.material.color.set(k===d.layer&&d.n<12?gold:teal)
       })
     })
   },points:d=>({bed:[-1.65,-.91,.85],head:[d.xh,d.yh+.3,0],part:[0,-.78+.148*max(0,d.layer-1),.18],...(!d.i&&d.n>1?{raft:[.047*(d.W+d.B)+.49*d.offset,-.76+min(6,d.layer)*.148,.18]}:{})})}
 }
});
