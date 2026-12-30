const counts={};
const {PI,cos,sin,hypot,sqrt,exp}=Math;
function close(a,b,tol=.000002){assert.ok(Math.abs(a-b)<=tol+1e-10,JSON.stringify([a,b,tol]))}
function state(k,i,params,p=.7){
 const spec=map.get(catalog[k].id),v=spec.variants[i];
 const s={p,t:p*spec.period,variantId:v.id,variantIndex:i,params:{...v.presetParams,...params},cutaway:!!spec.defaultCutaway};
 return {spec,s,mount(){let model=spec.mount(s);model.update(s);return model},
 read(){let r=spec.readout(s);return r.map(a=>parseFloat(String(a[1]).replace(/,/g,'')))}}
}
for(let dk=10;dk<=50;dk+=2){
 const a=state(44,1,{dk}),m=a.mount(),front=m.root.getObjectByName('active-front'),final=m.root.getObjectByName('overload-zone');
 for(const p of [0,.1,.18,.32,.50,.71,.72,.8,.90,.98,1,.25]){
  a.s.p=p;m.update(a.s);
  const n=Math.min(4000,Math.round(p*4000/.72)),growth=n*dk**3/1e8;
  let top=0,pos=front.geometry.attributes.position;
  for(let i=0;i<pos.count;i++){const x=pos.getX(i),y=pos.getY(i);top=Math.max(top,y);assert(hypot(x,y-1.25)<=1.250001)}
  close(4*top,1+growth);
  assert.equal(final.visible,p>.8);
  const r=a.read();assert.equal(r.at(-3),n);close(r.at(-2),growth,.00005);
  for(let i=0;i<4;i++)assert.equal(m.root.getObjectByName('arrest-'+i).visible,n>=800*(i+1));
  counts.front=(counts.front||0)+1
 }
}
for(let hVal=10;hVal<=150;hVal+=5){
 const a=state(59,0,{hVal}),r=a.read(),m=a.mount();
 let n=0;
 m.root.traverseVisible(obj=>{
  let id=obj.userData.partId,g=obj.geometry?.attributes;
  if(!['cu','ss'].includes(id)||!g?.color)return;
  n++;
  const B=.08*sqrt(550*hVal/(id==='cu'?400:15));
  const shape=u=>(exp(-B*u)+exp(B*(u-2)))/(1+exp(-2*B));
  close(r[id==='cu'?2:3],25+75*shape(1),.05);
  for(let j=0;j<g.position.count;j++){
   const c=CAD.heatColor(shape(g.position.getY(j)/2.55+.5)),v=g.color;
   close(v.getX(j),c.r);close(v.getY(j),c.g);close(v.getZ(j),c.b)
   counts.finVertices=(counts.finVertices||0)+1;
  }
 });assert.equal(n,8)
}
for(let i=0;i<2;i++)for(let f=10;f<=80;f+=5){
 const a=state(15,i,{friction:f/100}),m=a.mount(),rings=[];
 m.root.traverseVisible(obj=>{if(obj.geometry?.type==='CylinderGeometry'&&obj.geometry.parameters.radiusTop===1.035)rings.push(obj)});
 assert.equal(rings.length,30);
 rings.forEach((obj,j)=>{
  const u=(j+.5)/30,density=1-(i?Math.min(u,1-u):1-u)*f/100;
  const v=obj.material.color.getHSL({});
  close(v.l,.065+.57*density**3);
  counts.powderRings=(counts.powderRings||0)+1;
 })
}
for(let ratio=4;ratio<=14;ratio+=.5){
 const b=ratio**(2/7),compress=300*(b-1),expand=1400*(1-1/b);
 for(const [p,P,T] of [[0,100,300],[.25,100*ratio,300*b],[.5,100*ratio,1400],[.75,100,1400/b],[1,100,300]]){
  const r=state(58,1,{ratio},p).read();
  close(r[0],100*(1-1/b),.05);close(r[1],P,.5);close(r[2],100*compress/expand,.05);close(r[3],T,.5);close(r[4],1.0045*(expand-compress),.5);
  counts.brayton=(counts.brayton||0)+1
 }
}
for(let i=0;i<2;i++)for(let M=100;M<=500;M+=10)for(let T=100;T<=600;T+=10)for(const rd of [.02,.03,.06,.16]){
 const r=state(31,i,{M,T,rd}).read(),d=35;
 const I=PI*d**4/64;
 const sa=M*1000*(d/2)/I*(.18+.82*Math.min(2.75,Math.max(1.25,.96/rd**.24)));
 const sm=sqrt(3)*T*1000*(d/2)/(2*I)*(.14+.86*Math.min(2.15,Math.max(1.15,.85/rd**.20)));
 close(r[1],sa,.5);close(r[2],sm,.5);close(r[3],1/(sa/240+sm/650),.005);close(r[4],480/(sa+sm),.005)
 counts.shaft=(counts.shaft||0)+1;
}
for(const psi of [6,18,32])for(let tq=50;tq<=300;tq+=10){
 const a=state(36,2,{tq,psi}),r=a.read(),l=psi*PI/180,phi=PI/9;
 // Invert contact equilibrium at the worm pitch cylinder.
 const Ft=tq/.025,F=Ft/(cos(phi)*sin(l)+.05*cos(l)),Fr=F*sin(phi),Fa=F*(cos(phi)*cos(l)-.05*sin(l));
 const model=a.mount(),v=model.anchors(a.s),origin=model.root.userData.forces.origin;
 for(const [j,name,f] of [[1,'vecWt',Ft],[2,'vecWr',Fr],[3,'vecWa',Fa]]){
  close(r[j],f/1000,.005);
  const diff=v[name].map((x,i)=>x-origin[i]);close(hypot(...diff),1.78*tq/300*f/hypot(Ft,Fa,Fr))
 }
 counts.worm=(counts.worm||0)+1;
}
for(let j=40;j<=85;j++){
 let c=0,s=0;
 for(let i=0;i<256;i++){
  const rad=.15*(j/100+(1-j/100)*(i+.5)/256);
  s+=rad;c+=rad*rad;
 }
 for(let f=15;f<=65;f++){
  const a=state(37,2,{mu:f/100,arm:j/100}),r=a.read();
  close(r[1],20*f*s/256,.0501);close(r[2],20*f*c/s,.0501);
  if(f%25===15&&j%15===10){
   const m=a.mount();
   for(const p of [.02,.12,.54,.55,.84,.85,.98,.2]){
    a.s.p=p;m.update(a.s);assert.equal(m.root.getObjectByName('wear-limit').visible,p>=.55&&p<.85)
   }
  }
  counts.disc=(counts.disc||0)+1
 }
}
console.log(JSON.stringify(counts));
