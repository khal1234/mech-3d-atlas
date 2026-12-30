lesson(35,{
 en:'Planar flow · streamline, pathline and streakline',view:[0,0,8.4],span:6.2,
 views:[['vary','비정상 유동'],['fixed','정상 유동']],
 controls:[['amp','횡방향 속도 계수',0,.36,.03,.33,'m/s']],shared:['amp'],
 parts:{source:['색소 주입점','같은 지점에서 일정한 간격으로 색소를 흘립니다.'],stream:['유선','청록색 선은 이 시각의 속도에 평행합니다.'],track:['유적선','주황색은 맨 처음 내보낸 한 입자가 지난 길입니다.'],dye:['유맥선','파란 점은 같은 주입점에서 서로 다른 시각에 출발한 입자입니다.']},
 events:[[0,'한 점에서 시작','먼저 출발한 한 입자에 주황색 표시를 합니다.'],[.2,'다른 시각에 출발','파란 점을 주입점에서 계속 내보냅니다. 주황색의 자취와 비교하세요.'],[.58,'현재의 속도','청록 선은 지금의 속도 방향입니다. 이미 지나간 입자의 기록과 구별합니다.'],[.87,'정상 유동으로 비교','두 번째 모형에서는 선이 하나로 포개집니다. 점은 그 위를 계속 움직입니다.']],
 notes:['유선은 한 시각의 속도장, 유적선은 한 입자의 시간 기록, 유맥선은 한 지점을 지난 여러 입자의 현재 배열입니다.','연속 주입한 색소의 모양을 보고 한 입자의 과거 경로를 바로 읽을 수 없습니다.','정상 유동이면 세 선의 공통 구간이 일치합니다. 비정상 유동에서도 특정 순간이나 일부 지점은 같을 수 있습니다.','평면의 균일 유동입니다. u=1 m/s, 횡속도는 A sin(πt/2) 또는 일정한 A/2입니다. 색소 확산은 생략했습니다.'],
 calc(p,P,i){
   const A=P.amp,t=5.2*p,w=PI/2,V=t=>i?A/2:A*sin(w*t),F=t=>i?A*t/2:A*(1-cos(w*t))/w;
   const point=(x,y)=>[x-2.6,y,0];
   return {t,V:V(t),flow:x=>point(x,x*V(t)),trace:x=>point(x,F(x)),line:x=>point(x,F(t)-F(t-x))}
 },
 values:d=>[['경과 시간',d.t.toFixed(2)+' s'],['현재 횡속도',d.V.toFixed(2)+' m/s'],['첫 입자 y',d.trace(d.t)[1].toFixed(2)+' m'],['절반 거리에서 두 자취의 간격',abs(d.trace(d.t/2)[1]-d.line(d.t/2)[1]).toFixed(3)+' m']],
 annotations(d,_s,stageInfo){
  const idx=stageInfo?.index??0;
  const gap=abs(d.trace(d.t/2)[1]-d.line(d.t/2)[1]).toFixed(2);
  if(idx===0)return[
   {kind:'pin',at:[-2.6,0,.05],label:'색소 주입점 원점',color:'#38bdf8'},
   {kind:'vector',from:[-2.6,0,.05],to:[-1.8,d.V*.8,.05],label:'초기 속도장',color:'#2dd4bf'}
  ];
  if(idx===1)return[
   {kind:'datum',baseFrom:d.trace(0),baseTo:d.trace(d.t),label:'유적선(단일 입자)',color:'#f97316'},
   {kind:'pin',at:d.line(d.t*.5),label:'유맥선(연속 입자열)',color:'#38bdf8'}
  ];
  if(idx===2)return[
   {kind:'vector',from:d.flow(2.2),to:d.flow(3.2),drawArrow:false,label:'유선(순간 접선)',color:'#2dd4bf'},
   {kind:'dim',from:d.trace(d.t/2),to:d.line(d.t/2),offset:22,label:'자취 간격 '+gap+' m',color:'#f59e0b'}
  ];
  return[
   {kind:'datum',baseFrom:[-2.6,0,.05],baseTo:[2.6,0,.05],label:'t = '+d.t.toFixed(1)+' s 기준',color:'#38bdf8'},
   {kind:'pin',at:d.trace(d.t),label:'vᵧ = '+d.V.toFixed(2)+' m/s',color:'#f97316'}
  ];
 },
 graph(d){
   const xy=a=>[211+64*a[0],141-46*a[1]];
   return graph('같은 시각에 비교하기',path([[35,141],[389,141]],muted,1,'4 4')+
     text(82,48,'유선',mint)+text(210,48,'유적선',red)+text(334,48,'유맥선',ice)+
     curve(50,u=>xy(d.flow(5.2*u)),mint,3)+curve(80,u=>xy(d.trace(d.t*u)),red,2)+
     times(17,j=>dot(...xy(d.line(d.t*j/16)),ice,2.5)).join('')+dot(...xy(d.trace(d.t)),red,5),
     '파란 점의 오른쪽 끝은 처음에 출발한 주황 입자입니다.')
 },
 focus:(d,s)=>[.35,.64,.94,1.16,0,0,-.15,0,0,'이 시각에 새로 보는 선',s.variantIndex||!s.params.amp?'같은 길의 다른 위치를 지나는 파란 점에 주목하세요. 이 조건에서 공통 구간의 유선과 유맥선과 유적선은 겹칩니다.':'파란 점은 서로 다른 입자들의 현재 위치입니다. 한 입자가 남긴 주황 자취, 지금의 속도를 따르는 청록 선과 비교하세요.'],
 draw(root){
   const margin=box(root,null,5.92,4.12,.02,blue,0,0,-.115);
   box(root,null,5.82,4.02,.024,0x1e3a51,0,0,-.104);
   for(let i=0;i<=5;i++){const x=i-2.6;box(root,null,.013,4.0,.013,0x486176,x,0,-.072)}
   for(let i=-3;i<=3;i++)box(root,null,5.8,.013,.013,0x486176,0,i*.5,-.072);
   const source=ball(root,'source',.104,0xffffff,-2.6,0,0),first=ball(root,'track',.082,0xff6d36),live=trace(root,'stream',2,0x19dfbf),
     tail=trace(root,'track',100,0xff6d36),cloud=times(32,()=>ball(root,'dye',.055,0x51baff)),arr=times(6,()=>vector(root,'stream',0x19dfbf));
   source.userData.noCollision=true;first.userData.noCollision=true;cloud.forEach(o=>{o.userData.noCollision=true});
   return {move(d){
     live.plot(t=>d.flow(5.2*t));tail.plot(t=>d.trace(d.t*t));
     first.position.set(...d.trace(d.t));
     cloud.forEach((o,j)=>{const x=d.t-5.2*(j+1)/32;o.visible=x>0;o.position.set(...d.line(x))});
     arr.forEach((o,j)=>o.link(d.flow(.13+j*.86),d.flow(.78+j*.86)))
   },points:d=>({source:[-2.6,0,0],stream:d.flow(4.68),track:d.trace(d.t),dye:d.line(d.t*.45)})}
 }
});
