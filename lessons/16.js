lesson(16,{
 en:'Reduced liquid–vapor equilibrium surface',view:[4.65,3.96,8.59],target:[0,.02,0],
 views:[['temperature','등온선 따라가기'],['pressure','등압선 따라가기']],
 controls:[['sat','기준 포화 온도비',.89,.98,.01,.95,'']],shared:['sat'],
 parts:{liquid:['액체 쪽','포화액에 이르기 전의 단일상입니다.'],mix:['두 상의 공존 띠','액체와 증기가 함께 있을 때 압력과 온도는 고정되고 질량 비율이 바뀝니다.'],gas:['증기 쪽','포화증기를 지난 단일상입니다.'],trace:['두 선도의 공통 상태','한 상태의 두 투영을 나란히 봅니다.']},
 events:[[0,'액체 상태','왼쪽 푸른 면에서 시작합니다. 환산비체적은 오른쪽으로, 압력은 위로, 온도는 뒤쪽으로 증가합니다.'],[.15,'포화액','금색 띠에 들어오면서 증기의 질량분율인 건도가 0에서 증가합니다.'],[.52,'두 상이 공존','같은 온도와 압력에서도 액체와 증기의 비율이 달라지면 비체적이 바뀝니다.'],[.85,'포화증기 통과','건도 1을 지나면 단일 증기입니다. 등온이면 압력이, 등압이면 온도가 변합니다.']],
 notes:['점 하나에 압력·비체적·온도가 대응합니다. 같은 점을 두 방향으로 투영하여 압력–비체적 선도와 온도–비체적 선도에 표시합니다.','환산 변수는 해당 임계값으로 나눈 값입니다. 이 모형의 숫자를 물이나 냉매의 포화표에 대입할 수 없습니다.','두 상 공존 구간에서는 등온선과 등압선이 겹칩니다. 경계 바깥에서는 두 경로가 갈라집니다.','반데르발스 환산식에 Maxwell 등면적 조건을 적용했습니다. 안정한 유체상만 그리고 고체와 임계점은 제외했습니다. 3D의 비체적 축은 로그 눈금입니다.'],
 calc:(()=>{
   const cache=new Map();
   function bisect(L,H,test){for(let j=0;j<54;j++){const x=(L+H)/2;if(test(x))H=x;else L=x}return (L+H)/2}
   const raw=(t,v)=>8*t/(3*v-1)-3/v**2;
   function satAt(t){
     if(cache.has(t))return cache.get(t);
     const g=v=>(3*v-1)**2-4*t*v**3;
     const L=bisect(.334,1,x=>g(x)>0),H=bisect(1,12,x=>g(x)<0);
     const endpoints=p=>[bisect(.334,L,x=>raw(t,x)<p),bisect(H,100,x=>raw(t,x)<p)];
     const P=bisect(max(.05,raw(t,L)),raw(t,H),p=>{
       const [a,b]=endpoints(p);
       return 8*t/3*Math.log((3*b-1)/(3*a-1))+3/b-3/a-p*(b-a)<0
     });
     const [a,b]=endpoints(P),data={a,b,P,t};
     cache.set(t,data);return data
   }
   const at=(t,v,P)=>[2.01*Math.log(v/1.4),2.45*(P-.85),-15.8*(t-.916)];
   return (p,P,i)=>{
     const {a,b,P:q,t}=satAt(P.sat);
     function state(u){
       const v=u<.15?a*(.96+.04*u/.15):u<=.85?lerp(a,b,(u-.15)/.7):b*(1+.12*(u-.85)/.15);
       const mix=u>=.15&&u<=.85,pressure=i||mix?q:raw(t,v),temperature=!i||mix?t:(q+3/v**2)*(3*v-1)/8;
       return {v,pressure,temperature,pos:at(temperature,v,pressure),x:mix?sat((v-a)/(b-a)):null}
     }
     return {a,b,q,t,p,i,at,raw,state,satAt,...state(p)}
   }
 })(),
 values:d=>[['온도비',d.temperature.toFixed(4)],['압력비',d.pressure.toFixed(4)],['비체적비',d.v.toFixed(3)],['건도',d.x===null?'단일상':(100*d.x).toFixed(1)+'%']],
 annotations(d,_s,st){
   const idx=st?.index??0,pL=d.at(d.t,d.a,d.q),pV=d.at(d.t,d.b,d.q);
   if(idx===0)return [
     {kind:'datum',baseFrom:[-2.26,-1.3,1.42],baseTo:[3.12,-1.3,1.42],label:'비체적 vᵣ 축 (로그)',color:'#38bdf8'},
     {kind:'vector',from:d.pos,to:[d.pos[0],-1.3,d.pos[2]],label:'Pᵣ='+d.pressure.toFixed(2),color:'#f97316'}
   ];
   if(idx===1)return [
     {kind:'pin',at:pL,label:'포화액 (x=0)',color:'#38bdf8'},
     {kind:'dim',from:pL,to:pV,offset:24,label:'상변화 구간',color:'#f59e0b'}
   ];
   if(idx===2)return [
     {kind:'dim',from:pL,to:pV,offset:26,label:'건도 '+(d.x===null?'-':(100*d.x).toFixed(0)+'%'),color:'#f59e0b'},
     {kind:'datum',baseFrom:[-2.26,d.pos[1],d.pos[2]],baseTo:[3.12,d.pos[1],d.pos[2]],label:d.i?'등압 Tᵣ=일정':'등온 Pᵣ=일정',color:'#2dd4bf'}
   ];
   return [
     {kind:'pin',at:pV,label:'포화증기 (x=1)',color:'#2dd4bf'},
     {kind:'vector',from:d.pos,to:[d.pos[0]+.5,d.pos[1],d.pos[2]],label:'단일 증기 영역',color:'#f97316'}
   ];
 },
 graph(d){
   const X=v=>53+318*(v-.96*d.a)/(1.12*d.b-.96*d.a);
   return graph('같은 비체적의 두 투영',['pressure','temperature'].map((k,j)=>{
     const V=u=>d.state(u)[k],lo=min(V(0),V(1)),hi=max(V(0),V(1)),y=81+97*j,Y=v=>y-58*(v-(lo+hi)/2)/max(hi-lo,.01);
     return path([[53,y-37],[53,y+35],[371,y+35]])+text(26,y+4,j?'Tᵣ':'Pᵣ')+
        curve(140,u=>{const a=d.state(u);return [X(a.v),Y(a[k])]},ice)+
        path([[X(d.a),Y(V(.5))],[X(d.b),Y(V(.5))]],amber,3)+dot(X(d.v),Y(d[k]),red,4)
   }).join('')+path([[X(d.v),39],[X(d.v),218]],red,1,'3 3')+text(381,226,'vᵣ'),
    '두 가로축은 같은 선형 눈금입니다. 세로축은 경로에 맞춰 확대합니다.')
 },
 focus:d=>[.24,.52,.82,1.26,.44,.45,...d.pos,'변하는 것은 건도와 부피','금색 선의 두 끝은 포화액과 포화증기입니다. 오른쪽 두 선도에서도 같은 구간을 찾아보세요.'],
 draw(root,ctx){
   const vmin=.47,vmax=5.2,Tmin=.836,Tmax=.999;
   const tiles=['liquid','mix','gas'].map((id,j)=>patch(root,id,56,49,[cold,gold,teal][j]));
   const line=trace(root,'trace',201,ink),dot=ball(root,'trace',.089,hot),edges=times(2,()=>trace(root,'mix',50,blue));
   const stripes=times(9,()=>trace(root,'mix',31,0x976325));let ready=false;
   const isobar=ctx.variantIndex,plane=patch(root,'trace',1,1,metal(isobar?teal:cold,.145)),frame=trace(root,'trace',5,blue);
   const floor=trace(root,'trace',5,steel);
   const verts=[[0,0],[1,0],[1,1],[0,1],[0,0]];
   floor.plot((t,j)=>[-2.26+5.38*verts[j][0],-1.3,1.42-2.84*verts[j][1]]);
   const toFront=rod(root,'trace',.01,hot),toFloor=rod(root,'trace',.01,hot);
   return {move(d){
     if(!ready){
       const row=v=>d.satAt(lerp(Tmin,Tmax,v));
       tiles.forEach((o,k)=>o.plot((u,v)=>{
         const {a,b,t,P}=row(v),x=[lerp(max(vmin,.942*a),a,u),lerp(a,b,u),lerp(b,1.44*b,u)][k];
         return d.at(t,x,k===1?P:d.raw(t,x))
       }));
       edges.forEach((o,j)=>o.plot(v=>{const z=row(v);return d.at(z.t,j?z.b:z.a,z.P)}));
       stripes.forEach((o,j)=>o.plot(u=>{const z=row((j+1)/10);return d.at(z.t,lerp(z.a,z.b,u),z.P+.002)}));
       ready=true
     }
     const coord=(t,u)=>[-2.26+5.38*t,isobar?d.pos[1]:-1.3+2.78*u,isobar?1.42-2.84*u:d.pos[2]];
     plane.plot(coord);frame.plot((t,j)=>coord(...verts[j]));
     toFront.link(d.pos,[d.pos[0],d.pos[1],1.42]);toFloor.link(d.pos,[d.pos[0],-1.3,d.pos[2]]);
     line.plot(u=>d.state(u).pos.map((x,j)=>j===1?x+.025:x));dot.position.set(...d.pos)
   },points:d=>({trace:d.pos,liquid:d.at(d.t,d.a*.97,d.raw(d.t,d.a*.97)),gas:d.at(d.t,d.b*1.18,d.raw(d.t,d.b*1.18)),mix:d.at(d.t,(d.a+d.b)/2,d.q)})}
 }
});
