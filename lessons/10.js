lesson(10,{
 en:'FCC slip systems · Schmid factor',view:[-.69,1.31,6.58],target:[0,.11,0],rebuild:true,
 views:[['crit','가장 큰 분해전단응력'],['given','지정한 슬립계']],
 controls:[['theta','하중축 방위각',0,90,5,20,'°'],['force','인장응력',40,120,5,80,'MPa']],shared:['theta','force'],
 parts:{atom:['FCC 격자점','작은 구는 원자 중심 위치입니다. 인접 원자의 간격과 원자 반지름을 구별합니다.'],plane:['슬립면','같은 색의 격자층 사이에서 미끄러질 수 있습니다.'],normal:['면 법선','파란 벡터는 슬립면에 수직입니다.'],direction:['슬립 방향','금색 벡터는 해당 면 안에 있는 조밀 방향입니다.'],stress:['인장축','두 붉은 표식이 서로 반대 방향으로 당깁니다.']},
 events:[[0,'하중축과 결정','방위각을 바꿔 붉은 축과 파란 법선의 관계를 보세요.'],[.25,'두 방향으로 투영','인장응력에 두 각의 코사인을 차례로 곱하면 슬립 방향의 전단응력입니다.'],[.58,'임계값 판정','선택한 계의 분해전단응력이 28 MPa에 도달하는지 확인하세요.'],[.74,'한 번의 슬립','조건을 충족하면 위쪽 격자층이 한 격자 이동량만큼 옮겨집니다. 부족하면 그대로입니다.']],
 notes:['FCC 결정의 {111}면과 각 면 안에 있는 세 개의 ⟨110⟩ 방향이 12개 후보입니다. 인장축과 면 법선, 인장축과 슬립 방향의 방향코사인을 곱하면 슈미트 계수입니다.','인장축이 면 법선과 평행한 경우에는 슬립 방향 성분이 없습니다. 인장응력 전체가 슬립을 일으키지는 않습니다.','임계 분해전단응력이 같으면 두 방향코사인 곱의 절댓값이 가장 큰 계가 먼저 조건을 충족합니다. 동률이면 그중 한 계를 표시합니다.','인장축은 (cos θ, sin θ, 0.25)를 정규화했습니다. 임계값은 비교용 가정입니다. 한 계가 한 번 미끄러지는 과정으로 단순화했습니다. 지정한 계는 (111)[1 −1 0]입니다.'],
 calc(p,P,i){
   const a=P.theta*PI/180,U=new T.Vector3(cos(a),sin(a),.25).normalize();
   const systems=[];
   for(const y of [1,-1])for(const z of [1,-1]){
     const N=new T.Vector3(1,y,z).normalize();
     for(const s of [[1,-y,0],[1,0,-z],[0,1,-y*z]]){
       const S=new T.Vector3(...s).normalize(),m=U.dot(N)*U.dot(S);
       systems.push({N,S,m,plane:'(1 '+y+' '+z+')',line:'['+s.join(' ')+']'})
     }
   }
   const lead=systems.reduce((j,s,k)=>abs(s.m)>abs(systems[j].m)+1e-9?k:j,0),index=i?0:lead;
   const d=systems[index],load=P.force*ease(p,.04,.57),tauR=load*abs(d.m);
   return {...d,U,load,tauR,index,scores:systems.map(s=>load*abs(s.m)),u:tauR>=28?ease(p,.63,.89)*Math.sign(d.m):0};
 },
 values:d=>[['면 · 방향',d.plane+d.line],['|m|',abs(d.m).toFixed(3)],['|τ|',d.tauR.toFixed(2)+' MPa'],['슬립 조건',d.tauR>=28?'충족':'미달']],
 annotations(d,_s,st){
   const idx=st?.index??0,c=d.N.clone().multiplyScalar(.405/sqrt(3));
   const cArr=c.toArray();
   if(idx===0)return [
     {kind:'vector',from:d.U.clone().multiplyScalar(1.25).toArray(),to:d.U.clone().multiplyScalar(2.05).toArray(),label:'인장축 σ',color:'#f97316'},
     {kind:'vector',from:cArr,to:c.clone().addScaledVector(d.N,1.35).toArray(),label:'법선 n '+d.plane,color:'#38bdf8'}
   ];
   if(idx===1)return [
     {kind:'vector',from:cArr,to:c.clone().addScaledVector(d.N,1.35).toArray(),label:'법선 n',color:'#38bdf8'},
     {kind:'vector',from:cArr,to:c.clone().addScaledVector(d.S,1.42).toArray(),label:'슬립 s '+d.line,color:'#f59e0b'}
   ];
   if(idx===2)return [
     {kind:'vector',from:cArr,to:c.clone().addScaledVector(d.S,1.42).toArray(),label:'|τ|='+d.tauR.toFixed(1)+' MPa',color:d.tauR>=28?'#f97316':'#2dd4bf'},
     {kind:'datum',baseFrom:c.clone().addScaledVector(d.S,-1.1).toArray(),baseTo:c.clone().addScaledVector(d.S,1.1).toArray(),label:'|m|='+abs(d.m).toFixed(3),color:'#2dd4bf'}
   ];
   return [
     {kind:'vector',from:cArr,to:c.clone().addScaledVector(d.S,1.45).toArray(),label:d.tauR>=28?'슬립 발생':'미달 정지',color:'#f59e0b'},
     {kind:'vector',from:d.U.clone().multiplyScalar(1.25).toArray(),to:d.U.clone().multiplyScalar(2.05).toArray(),label:'σ='+d.load.toFixed(0)+' MPa',color:'#f97316'}
   ];
 },
 graph(d){
   return graph('12개 슬립계의 분해전단응력 크기',path([[42,49],[42,202],[385,202]])+
    times(12,k=>path([[59+k*28,201],[59+k*28,201-2.45*d.scores[k]]],k===d.index?amber:mint,13)+text(59+k*28,220,k+1,muted,11)).join('')+
    path([[42,132.4],[385,132.4]],red,1.6,'3 2')+text(27,136,'28',red)+text(25,58,'60')+text(94,45,'MPa'),'금색은 선택한 계, 붉은 선은 예시 임계값입니다.')
 },
 focus:d=>[.25,.58,.86,1.24,-.14,.09,.13,.2,0,'슬립면 위의 전단 성분',d.tauR>=28?'임계값을 넘었습니다. 색이 다른 두 층의 상대 위치를 비교하세요.':'임계값에 도달하지 않았습니다. 인장응력 또는 방위각을 조절해 보세요.'],
 draw(root,ctx){
   const point=group(root,'atom'),fixed=group(root,'atom'),grain=[];
   for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)for(let k=-2;k<=2;k++){
     if((i+j+k)%2!==0)continue;
     grain.push(ball(fixed,'atom',.12,blue,i*.405,j*.405,k*.405))
   }
   const slice=mesh(root,'plane',new T.CircleGeometry(1.5,6,PI/6),metal(0x32c9c2,.5));
   const normal=vector(root,'normal',cold),slip=vector(root,'direction',gold),pull=[vector(root,'stress',hot),vector(root,'stress',hot)];
   for(const v of [normal,slip,...pull]){
     v.traverse(o=>{if(o.material){o.renderOrder=5;o.material.transparent=true;o.material.depthTest=false;o.material.depthWrite=false}});
   }
   const center=new T.Vector3();let initialized=false;
   return {move(d){
     if(!initialized){
       initialized=true;
       center.copy(d.N).multiplyScalar(.405/sqrt(3));
       slice.position.copy(center);slice.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),d.N);
       grain.forEach(o=>{if(o.position.dot(d.N)>center.length()){point.add(o);o.material.color.setHex(0x227d87)}});
       normal.link(center.toArray(),center.clone().addScaledVector(d.N,1.43).toArray());
       slip.link(center.toArray(),center.clone().addScaledVector(d.S,1.47).toArray());
     }
     point.position.copy(d.S).multiplyScalar(.405*sqrt(2)*d.u);
     pull.forEach((v,k)=>{const sign=k?1:-1;v.link(d.U.clone().multiplyScalar(sign*1.37).toArray(),d.U.clone().multiplyScalar(sign*(1.65+d.load*.004)).toArray())});
   },points:d=>({stress:d.U.clone().multiplyScalar(1.52).toArray(),normal:center.clone().addScaledVector(d.N,1.29).toArray(),direction:center.clone().addScaledVector(d.S,1.32).toArray(),atom:[-.81,-.81,.81]})}
 }
});
