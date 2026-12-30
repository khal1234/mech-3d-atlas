lesson(18,{
 en:'Delta wing · leading edge vortex breakdown',view:[5.55,4.71,6.42],target:[.15,.18,0],
 views:[['aft','붕괴가 뒤쪽에 있을 때'],['front','받음각을 더 높인 경우']],
 controls:[['station','관찰 단면 x/c',.25,.95,.05,.7,'']],shared:['station'],
 parts:{wing:['델타익','날카로운 앞전 두 개가 뒤로 갈수록 벌어집니다.'],core:['앞전 와류','양쪽 앞전에서 말려 올라온 흐름의 중심입니다.'],burst:['붕괴 구간','중심이 넓어지고 규칙적인 회전이 흐려진 영역입니다.'],slice:['관찰 단면','날개 앞 꼭짓점에서 잰 위치입니다.']},
 events:[[0,'앞전 박리','흐름은 날개 앞 꼭짓점에서 뒤쪽으로 옵니다. 윗면 양쪽의 회전 방향은 반대입니다.'],[.28,'와류 중심을 따라서','금색 입자를 따라가며 점선 모양의 유동 자취를 봅니다.'],[.51,'뒤에서 본 단면','고리의 간격과 크기를 비교하세요. 붕괴가 관찰 위치보다 앞에 있으면 자취가 퍼집니다.'],[.82,'받음각 조건 비교','같은 단면에서 받음각을 더 높인 모형으로 바꿉니다. 붕괴가 앞쪽으로 이동하는 경향을 봅니다.']],
 notes:['델타익의 날카로운 앞전에서 떨어진 전단층이 윗면으로 말리면서 두 주와류를 만듭니다. 붕괴하면 와류 핵이 넓어지고 축 방향 속도가 줄어듭니다.','날개 끝을 지나 하류로 길게 이어지는 보통 날개의 익단 와류와 구분하세요.','같은 단면이 한 조건에서는 붕괴 전, 다른 조건에서는 붕괴 뒤일 수 있습니다.','날개 고정 좌표에서 본 정성 모형입니다. 두 조건의 붕괴 위치와 입자 궤적은 설명용입니다. 받음각의 절댓값이나 속도, 양력은 예측하지 않습니다.'],
 calc(p,P,i){
   const onset=i?.48:.87,s=P.station,burst=x=>ease(x,onset-.045,onset+.105),r=x=>(.03+.124*x)*(1+1.41*burst(x)),
     center=(x,j)=>[4.1*x-2.19,.136+.42*x,j*1.08*x];
   const pt=(x,j,a)=>{
     const [X,Y,Z]=center(x,j),u=j*(a-20*min(x,onset)-6*max(x-onset,0)),rad=r(x)*(1+.12*burst(x)*sin(17*x+4*a));
     return [X,Y+rad*cos(u),Z+rad*sin(u)]
   };
   const at=q=>min(1.15,q<=onset?q:onset+(q-onset)*.48),span=onset+(1.15-onset)/.48;
   return {p,onset,s,burst,center,r,pt,at,span}
 },
 values:d=>[['단면 x/c',d.s.toFixed(2)],['붕괴 시작 예시',d.onset.toFixed(2)+' c'],['현재 단면',d.s<d.onset-.045?'붕괴 전':d.s<d.onset+.105?'전이':'붕괴 뒤'],['좌우 회전','서로 반대']],
 annotations(d,_s,st){
   const idx=st?.index??0,cS=d.center(d.s,1),cO=d.center(d.onset,1);
   if(idx===0)return [
     {kind:'vector',from:[-2.9,.35,0],to:[-1.9,.35,0],label:'자유유동 U∞',color:'#38bdf8'},
     {kind:'datum',baseFrom:[-2.19,0,0],baseTo:[1.91,0,1.64],label:'앞전 박리선',color:'#2dd4bf'}
   ];
   if(idx===1)return [
     {kind:'vector',from:d.center(.2,1),to:d.center(.55,1),label:'앞전 와류 중심',color:'#f59e0b'},
     {kind:'pin',at:d.pt(d.at(.054+(d.span-.054)*(d.p%1)),1,0),label:'추적 와류 입자',color:'#2dd4bf'}
   ];
   if(idx===2)return [
     {kind:'dim',from:[cS[0],cS[1]-d.r(d.s),cS[2]],to:[cS[0],cS[1]+d.r(d.s),cS[2]],offset:26,label:'와류핵 x/c='+d.s.toFixed(2),color:'#f59e0b'},
     {kind:'datum',baseFrom:[cO[0],0,-1.3],baseTo:[cO[0],0,1.3],label:'붕괴 '+d.onset.toFixed(2)+' c',color:'#f97316'}
   ];
   return [
     {kind:'datum',baseFrom:[cO[0],0,-1.3],baseTo:[cO[0],0,1.3],label:'붕괴 시작 '+d.onset.toFixed(2)+' c',color:'#f97316'},
     {kind:'dim',from:[-2.19,-.1,0],to:[cO[0],-.1,0],offset:-24,label:'전진 위치 비교',color:'#38bdf8'}
   ];
 },
 graph(d){
   return graph('윗면 투영 · 앞 꼭짓점에서 뒤로',path([[46,139],[334,43],[334,235],[46,139]],muted,2)+
     [-1,1].map(j=>[-1,1].map(q=>curve(82,x=>[46+288*x,139+j*64*x+55*q*d.r(x)],mint,2)).join('')).join('')+
     path([[46+288*d.s,46],[46+288*d.s,226]],amber,2)+
     path([[46+288*d.onset,45],[46+288*d.onset,225]],red,1.5,'4 3'),
     '주황 점선은 붕괴 시작 예시, 금색 실선은 관찰 위치입니다.')
 },
 focus:d=>[.27,.51,.74,1.41,1.54,.16,d.center(d.s,1)[0],.23,0,'양쪽 와류의 회전 방향','뒤에서 보면 중심선 양쪽의 유체가 반대 방향으로 돕니다. 관찰 고리의 굵기보다 반지름을 보세요.'],
 draw(root){
   const surface=patch(root,'wing',1,1,blue);surface.plot((t,u)=>[4.1*t-2.19,0,1.64*t*(2*u-1)]);
   const sets=[-1,1].map(j=>{
     rod(root,'wing',.023,steel,[-2.19,0,0],[1.91,0,j*1.64]);
     const ring=mesh(root,'slice',new T.TorusGeometry(1,.058,9,48),gold);ring.rotation.y=PI/2;ring.userData.noCollision=true;
     const strands=times(4,k=>trace(root,'core',137,k%2?cold:teal));
     const dots=times(45,k=>{const b=ball(root,'core',k===0?.065:.034,k===0?gold:cold);b.userData.noCollision=true;return b});
     const flare=patch(root,'burst',44,24,metal(hot,.205));let ready=false;
     return d=>{
       ring.position.set(...d.center(d.s,j));ring.scale.setScalar(d.r(d.s)*1.2);
       if(!ready){
         flare.plot((t,u)=>d.pt(lerp(d.onset,1.15,t),j,tau*u));
         strands.forEach((o,k)=>o.plot(t=>d.pt(lerp(.06,1.15,t),j,k*PI/2)));
         ready=true
       }
       dots.forEach((o,k)=>o.position.set(...d.pt(d.at(.054+(d.span-.054)*((d.p+k/45)%1)),j,k*PI/2)))
     }
   });
   return {move(d){sets.forEach(f=>f(d))},points:d=>({wing:[.95,0,.11],core:d.center(.36,-1),burst:d.center(d.onset+.073,1),slice:d.center(d.s,-1)})}
 }
});
