lesson(5,{
 en:'Progressive tooling · pierce, feed, blank',view:[3.7,3.21,8.39],target:[0,.04,0],
 views:[['pair','두 자리 동시 가공'],['first','첫 투입부터 보기']],
 controls:[['hole','안쪽 구멍 지름',6,12,1,8,'mm']],shared:['hole'],
 parts:{stock:['띠 소재','청록색으로 추적하는 구간을 한 피치 이송합니다.'],pierce:['피어싱 펀치','왼쪽은 와셔 안지름 크기의 조각을 뽑아냅니다.'],blank:['블랭킹 펀치','오른쪽은 앞서 구멍이 난 부분에서 바깥지름을 자릅니다.'],part:['와셔','두 번째 타격 뒤 아래로 내려온 청록 고리가 추적한 제품입니다.'],die:['다이','서로 다른 두 구멍을 통해 조각과 제품이 분리됩니다.']},
 events:[[0,'첫 타격 준비','청록색 위치가 처음에는 왼쪽 펀치 아래에 있습니다.'],[.21,'피어싱','작은 조각이 아래로 떨어집니다. 같은 시각 오른쪽 펀치 아래에 이전 소재가 있으면 그 제품도 분리됩니다.'],[.4,'한 피치 이송','공구를 모두 올린 뒤에만 띠를 오른쪽으로 옮깁니다.'],[.68,'블랭킹','같은 청록색 구간에서 구멍이 있는 제품이 떨어집니다. 왼쪽은 다른 제품에 구멍을 냅니다.']],
 notes:['매 타격마다 띠는 정지합니다. 서로 다른 자리에 있는 공구가 한꺼번에 움직이며 각 소재점은 단계별로 다른 가공을 받습니다.','첫 소재가 마지막 자리까지 이송되기 전에는 한 번 내릴 때마다 완성품이 생기지 않습니다.','두 펀치는 한 소재점에 동시에 닿지 않습니다. 왼쪽에서 가공한 소재가 다음 타격 때 오른쪽에 옵니다.','한 피치 30 mm와 외경 20 mm의 와셔 예입니다. 아래에서 제품을 받는 설비와 스트리퍼, 파일럿은 생략하고 절단 경계를 이상화했습니다.'],
 calc(p,P,i){
   const feed=1.5*ease(p,.42,.59),start=u=>ease(u,.025,.222)-ease(u,.248,.405),h=.68-.971*(start(p)+start(p-.52));
   const down=u=>u<.223?max(0,.08-h):.371+1.14*ease(u,.223,.409);
   return {i,p,feed,h,first:down(p)+2.6*ease(p,.41,.54),second:p<.52?0:down(p-.52),x:-.75+feed,r:P.hole/40}
 },
 values:d=>[['이송 거리',(20*d.feed).toFixed(1)+' mm'],['펀치 끝 높이',(20*(d.h-.08)).toFixed(1)+' mm'],['완성 수',((!d.i&&d.first>.27?1:0)+(d.second>.27?1:0))+'개'],['와셔 면적',(PI*(.25-d.r*d.r)*400).toFixed(1)+' mm²']],
 annotations(d,_s,st){
   const idx=st?.index??0;
   if(idx===0)return [
     {kind:'dim',from:[-.75,1.16,0],to:[.75,1.16,0],offset:24,label:'공정 피치 30 mm',color:'#38bdf8'},
     {kind:'datum',baseFrom:[-1.5,0,.74],baseTo:[1.5,0,.74],label:'다이 상면 기준',color:'#2dd4bf'}
   ];
   if(idx===1)return [
     {kind:'vector',from:[-.75,d.h+.95,0],to:[-.75,d.h+.15,0],label:'피어싱 타격',color:'#f97316'},
     {kind:'dim',from:[-.75-d.r,0,.45],to:[-.75+d.r,0,.45],offset:24,label:'내경 '+(40*d.r).toFixed(0)+' mm',color:'#f59e0b'}
   ];
   if(idx===2)return [
     {kind:'vector',from:[d.x-.55,.15,.55],to:[d.x+.15,.15,.55],label:'이송 '+(20*d.feed).toFixed(1)+' mm',color:'#2dd4bf'},
     {kind:'dim',from:[-.75,1.12,0],to:[d.x,1.12,0],offset:22,label:'추적 소재 위치',color:'#38bdf8'}
   ];
   return [
     {kind:'vector',from:[.75,d.h+.95,0],to:[.75,d.h+.15,0],label:'블랭킹 타격',color:'#f97316'},
     {kind:'dim',from:[.25,0,.48],to:[1.25,0,.48],offset:24,label:'와셔 외경 20 mm',color:'#2dd4bf'}
   ];
 },
 graph(d){
   const X=x=>210+79*x;
   return graph('위에서 본 띠와 펀치 위치',path([[32,79],[384,79],[384,189],[32,189],[32,79]],muted)+
    (d.second>0?dot(X(d.x),134,muted,40):dot(X(d.x),134,mint,40))+
    (d.first>0?dot(X(d.x),134,'#122538',79*d.r):'')+
    text(X(-.75),57,'구멍 뚫기',amber)+text(X(.75),57,'외곽 자르기',amber)+
    text(X(d.x),211,d.second>0?'분리됨':'추적 구간',mint),'청록색 구간은 공구가 올라와 있는 동안에만 움직입니다.')
 },
 focus:d=>[.08,.275,.49,1.52,.32,.15,.38,-.36,.06,'첫 타격 직후',d.i?'첫 투입이라 왼쪽 작은 조각만 떨어집니다. 오른쪽 자리는 다음 이송 뒤에 채워집니다.':'왼쪽에서 작은 조각이 떨어지고 오른쪽에서는 앞서 구멍이 뚫린 소재가 고리로 잘립니다.'],
 draw(root,ctx){
   const r=ctx.params.hole/40;
   function shape(circles,w,h){
     const spec=new T.Shape();spec.moveTo(-w,-h);spec.lineTo(w,-h);spec.lineTo(w,h);spec.lineTo(-w,h);spec.closePath();
     for(const [x,R] of circles){const o=new T.Path();o.absarc(x,0,R,0,tau,true);spec.holes.push(o)}return spec
   }
   const cleanGeo=g=>{
     const ng=g.index?g.toNonIndexed():g,p=ng.attributes.position,n=ng.attributes.normal,uv=ng.attributes.uv;
     const keepP=[],keepN=[],keepU=[];
     const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),e1=new T.Vector3(),e2=new T.Vector3(),cr=new T.Vector3();
     for(let i=0;i+2<p.count;i+=3){
       a.fromBufferAttribute(p,i);b.fromBufferAttribute(p,i+1);c.fromBufferAttribute(p,i+2);
       e1.subVectors(b,a);e2.subVectors(c,a);cr.crossVectors(e1,e2);
       if(cr.lengthSq()<1e-18)continue;
       for(let k=0;k<3;k++){
         keepP.push(p.getX(i+k),p.getY(i+k),p.getZ(i+k));
         if(n)keepN.push(n.getX(i+k),n.getY(i+k),n.getZ(i+k));
         if(uv)keepU.push(uv.getX(i+k),uv.getY(i+k));
       }
     }
     const out=new T.BufferGeometry();
     out.setAttribute('position',new T.Float32BufferAttribute(keepP,3));
     if(n)out.setAttribute('normal',new T.Float32BufferAttribute(keepN,3));else out.computeVertexNormals();
     if(uv)out.setAttribute('uv',new T.Float32BufferAttribute(keepU,2));
     out.computeBoundingSphere();out.computeBoundingBox();
     if(ng!==g)ng.dispose();g.dispose();
     return out;
   };
   const part=(g,id,s,h,c,y)=>{
     const o=mesh(g,id,cleanGeo(new T.ExtrudeGeometry(s,{depth:h,bevelEnabled:false,curveSegments:32})),c,0,y,0);
     o.rotation.x=-PI/2;return o
   };
   part(root,'die',shape([[-.75,r+.021],[.75,.521]],1.51,.84),.24,blue,-.24);
   box(root,'die',5.8,.16,1.8,ink,0,-4.23,-.10);
   [-2.25,2.25].forEach(cx=>box(root,'die',1.48,.24,1.50,blue,cx,-.12,0));
   [-2.65,2.65].forEach(cx=>box(root,'die',.26,3.91,.36,ink,cx,-2.195,-.66));
   attach(root,CAD.tubeHollow(r+.095,r+.032,3.91,'die',{segs:32,phiStart:PI*.5,phiLength:PI,partId:'die'}),'die',-.75,-2.195,0);
   attach(root,CAD.tubeHollow(.595,.532,3.91,'die',{segs:36,phiStart:PI*.5,phiLength:PI,partId:'die'}),'die',.75,-2.195,0);
   const heads=group(root);cyl(heads,'pierce',r,.84,gold,-.75,.42,0);cyl(heads,'blank',.5,.84,gold,.75,.42,0);
   box(heads,'die',2.85,.161,1.16,steel,0,.92,0);
   cyl(heads,'die',.24,.72,ink,0,1.36,0);
   [-1.20,1.20].forEach(cx=>{
     box(root,'die',.32,.24,.32,blue,cx,-.12,-.76);
     cyl(root,'die',.075,2.20,silver,cx,.86,-.76);
     box(heads,'die',.24,.161,.06,steel,cx,.92,-.61);
     attach(heads,CAD.tubeHollow(.13,.086,.22,'die',{segs:24,partId:'die'}),'die',cx,.92,-.76);
   });
   const strip=group(root,'stock'),pieces=[];
   for(let j=-1;j<=(ctx.variantIndex?0:1);j++){
      const g=group(strip,'stock',-.75+1.5*j,0,0);
      part(g,'stock',shape([[0,.5]],.75,.71),.08,steel,0);
      const ring=new T.Shape();ring.absarc(0,0,.5,0,tau,false);const h=new T.Path();h.absarc(0,0,r,0,tau,true);ring.holes.push(h);
      const washer=part(root,'part',ring,.08,j===0?teal:silver,0);
      const slug=j===1?null:cyl(root,'pierce',r,.08,hot);
      pieces.push({j,washer,slug})
   }
   return {move(d){
     heads.position.y=d.h;strip.position.x=d.feed;
     for(const {j,washer,slug} of pieces){
       const x=d.x+1.5*j,down=j===1?d.first:j===0?d.second:0;
       washer.position.set(down?.75:x,-down,0);
       if(slug){const q=j<0?d.second:d.first;slug.position.set(q?-.75:x,.04-q,0)}
     }
   },points:d=>({pierce:[-.75,d.h+.55,0],blank:[.75,d.h+.31,.33],stock:[d.x,-.08,.68],part:[d.x+.18,-d.second-.08,.32],die:[-1.25,-.14,.83]})}
 },rebuild:true
});
