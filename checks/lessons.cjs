const result={},near=(a,b,tol=.000001)=>assert(Math.abs(a-b)<tol,JSON.stringify([a,b]));
for(const [key,spec] of map)if(key.startsWith('explore-')){
 const n=+key.split('-')[1],cases=[];
 for(const [i,v] of spec.variants.entries()){
   const def=Object.fromEntries(spec.params.map(p=>[p.key,p.default]));
   const presets={...def,...v.presetParams};
   const configs=[presets];
   for(const pd of spec.params)if(!v.hiddenParams.includes(pd.key)){
    for(const x of [pd.min,pd.max])configs.push({...presets,[pd.key]:x})
   }
   for(const params of configs)for(const cutaway of spec.hasCutaway?[true,false]:[false]){
     const st={variantIndex:i,variantId:v.id,params,cutaway,p:0,t:0};
     const m=spec.mount(st);
     let points=0;
     for(let k=0;k<=40;k++){
       st.t=k*spec.period/40;st.p=k/40;m.update(st);
       const d=m.root.userData.measure;
       const out=JSON.stringify([spec.readout(st),spec.render2D(st),spec.shot(st),m.anchors(st)]);
       assert(!/NaN|undefined|Infinity/.test(out),out.slice(0,250));
       m.root.updateMatrixWorld(true);
       m.root.traverseVisible(o=>{
         if(!o.geometry)return;
         const v=o.geometry.attributes.position;
         assert(o.matrixWorld.elements.every(Number.isFinite));
         for(let j=0;j<v.count;j++)assert(Number.isFinite(v.getX(j)+v.getY(j)+v.getZ(j)));
         points+=v.count
       });
       if(n===5){
          if(d.feed>0&&d.feed<1.49999)assert(d.h>.08);
          if(d.h<.08){
             near(d.feed,k<20?0:1.5);
             assert((k<20?d.first:d.second)+d.h>=.08-1e-6);
          }
          if(k===40){
            near(d.x,.75);assert(d.first>d.second+.08);
            const parts=m.root.children.filter(o=>o.name==='part');
            assert.equal(parts.length,i?2:3);
            const part=parts[1];
            near(part.position.x,.75);assert(part.position.y<-.33)
          }
       }
       if(n===6){
         for(let j=0;j<2;j++){
           near(d.A[j]+d.B[j]+d.f[j]+d.g[j],0);
           near(d.B[j]*240+d.f[j]*d.a+d.g[j]*d.b,0)
         }
         near(d.f[1]*36-d.g[0]*18,0);
         const source=m.root.getObjectByName('input'),target=m.root.getObjectByName('output');
         near(source.position.y,.972);near(target.position.z,.972);
         assert(d.f[0]<0&&d.g[1]<0&&m.root.children[0].visible!==d.isolated)
       }
       if(n===7){
          let I=0,J=0,N=0;
          for(let h=.5;h<60;h++)for(let r=.5;r<60;r++)if(Math.min(h,r)<params.thick){
            I+=(h-d.c)**2+1/12;J+=(h-d.c)*(r-d.c)*(i?-1:1);N+=h-d.c
          }
          near(N,0);near(d.I,I);near(d.J,J);near(I*d.dz+J*d.dy,0);near(I*d.dy+J*d.dz,-360*d.F);
          near(0,d.y(0));near(d.z(1),.32*d.dz)
       }
       if(n===8){
         let torque=0;
         for(let j=0;j<500;j++){
           const r=(j+.5)/500;torque+=4*r*r*(Math.min(1,d.q*r)-d.drop*r)/500
         }
         near(torque,d.t,.000006);if(!i&&k===40)near(torque,0,.000006)
       }
       if(n===11){
         const p=m.root.getObjectByName('point').position;
         near(p.x*d.vel[0]+p.z*d.vel[2],0);near(p.x*d.acc[2]-p.z*d.acc[0],0);
         near(Math.hypot(...d.acc),d.r*d.w*d.w);near(Math.hypot(p.x,p.z),d.r);
       }
       if(n===13){
         const wheel=m.root.getObjectByName('wheel'),pitch=2*Math.PI/params.slots;
         const eyes=m.root.children.filter(o=>o.geometry?.type==='SphereGeometry');
         assert.equal(eyes.length,i?1:2);
         for(const [j,eye] of eyes.entries()){
           const pt=eye.position,angle=Math.atan2(pt.y,pt.x);
           const phase=(angle-wheel.rotation.z-1.29)/pitch;
           const dist=Math.abs(phase-Math.round(phase));
           if(Math.abs(dist-.25)>.00001)assert.equal(dist<.25,d.signals[j]);
           near(angle,1.29+j*pitch/4)
         }
       }
       if(n===34){
         let S=0,x=0,y=0;
         for(let j=0;j<320;j++){
           const a=2.8*((j+.5)/320-.5),h=1-a*Math.tan(d.a);
           S+=h;x+=a*h;y+=(-1+h/2)*h
         }
         near(S/320,1);near(d.B[0],d.X(x/S,y/S),.00001);near(d.B[1],d.Y(x/S,y/S),.00001);
         near(d.arm,-Math.sin(d.a)*(d.GM+.5*d.m*Math.tan(d.a)**2))
       }
       if(n===37){
         const path=d.main.list;
         for(const {pt:[x,y,z]} of path){
           const rho=i?Math.hypot(y,z):y,r=Math.hypot(x,rho);
           assert(r>=.92);
           if(!i)near(z,params.z0);
           near(rho**(i+1)*(1-(.92/r)**(2+i)),i?.19**2+params.z0**2:.19)
         }
         if(k===20)near(d.vel[0],params.U*(1+(.92/Math.hypot(d.pt[1],i?d.pt[2]:0))**(i+2)/(i+1)))
       }
       if(n===15){
         const pt=m.root.getObjectByName('fluid'),target=m.root.children.find(o=>o.name==='fluid'&&o.geometry?.parameters?.radius===.085);
         near(d.vt+params.jet/2,params.rpm*Math.PI/150);
         near(d.vr*d.vr+(d.vt-d.U)**2,params.jet**2);
         near(d.torque,-.2*d.vt);
         const a=i?-d.w*d.age:d.w*d.entry;
         near(target.position.x,7*((.2+d.vr*d.age)*Math.cos(a)-d.age*d.vt*Math.sin(a)));
         near(target.position.z,-7*((.2+d.vr*d.age)*Math.sin(a)+d.age*d.vt*Math.cos(a)));
         const p=m.root.children.at(-1).geometry.attributes.position;
         near(p.getX(55),target.position.x);near(p.getZ(55),target.position.z)
       }
       if(n===35){
         const x=d.t*.4,dt=.00001;
         near(d.trace(d.t)[1],d.line(d.t)[1]);near(d.line(0)[1],0);
         near((d.trace(d.t+dt)[1]-d.trace(d.t-dt)[1])/(2*dt),d.V);
         if(i){near(d.line(x)[1],d.trace(x)[1]);near(d.flow(x)[1],d.trace(x)[1])}
         else if(k===20&&params.amp>0)assert(Math.abs(d.trace(x)[1]-d.line(x)[1])>.01)
       }
       if(n===9){
          near(d.y(0),0);near(d.y(1),0);near(d.rot(1),d.a);near(d.rot(0),0);
          const rot=m.root.getObjectByName('joint').quaternion;
          near(2*Math.asin(i?rot.z:rot.x),d.a);
          near((d.y(1)-d.y(.999999))/3e-6,(i?1:-1)*d.a,.000002);
          near(d.M+d.T,params.angle*Math.sin(2*Math.PI*k/40)*(4+params.ratio))
       }
       if(n===18){
           const a=d.pt(d.s,-1,.3),b=d.pt(d.s,1,.3);
           near(a[0],b[0]);near(a[1],b[1]);near(a[2],-b[2]);
           assert(d.r(d.onset+.11)>2*d.r(d.onset-.05));
           for(const dot of m.root.children.filter(o=>o.name==='core'&&o.geometry?.type==='SphereGeometry'))assert(dot.position.y>0)
       }
       if(n===19){
         const a=m.root.children[0],shell=a.children[0],p=shell.children.at(-1).geometry.attributes.position;
         const tip=new THREE.Vector3().fromBufferAttribute(p,400).applyMatrix4(shell.matrixWorld);
         near(tip.x,0);near(tip.y,-1.27);near(tip.z,0);
         near(Math.hypot(...d.local),1);
         if(i)near(d.local[0],0)
       }
       if(n===22){
          const rotor=m.root.getObjectByName('screw');
          near(rotor.position.x,0);near(rotor.rotation.x,-2*Math.PI*params.turns*k/40);
          for(let j=0;j<37;j++){
             const x=-2.69+j*.116,P=d.mark(x),r=Math.hypot(P[1],P[2]);
             assert(r-.056>d.R(x)&&r+.056<.568);
             const θ=Math.atan2(P[2],P[1])-(x+2.84)*2*Math.PI/.73-d.phi;
             near(Math.cos(θ),-1)
          }
       }
       if(n===20){
          near(m.root.getObjectByName('support').children[1].geometry.parameters.radiusTop,params.bore/40);
          for(let j=0;j<4;j++){
            const a=d.point(d.x,j,1,.5),b=d.point(d.x,(j+1)%4,0,.5);
            if(d.x>=.34||d.x<=-2.26)near(Math.hypot(a[1]-b[1],a[2]-b[2]),0);
            if(d.x<=-.53&&d.x>=-1.46){
               assert(Math.hypot(a[1]-b[1],a[2]-b[2])>.17);
               for(const f of [.01,.5,.99]){
                 const [x,y,z]=d.point(d.x,j,f,.5);
                 assert(Math.min(Math.abs(y),Math.abs(z))>Math.hypot(y,z)*Math.sin(.168))
               }
            }
            if(d.x>=1.04)for(const h of [0,1]){
               const [x,y,z]=d.point(d.x,j,.2,h);near(Math.hypot(y,z),h?.74:params.bore/40)
            }
          }
       }
       if(n===21){
          const tip=m.root.getObjectByName('tool').position;
          near(tip.x,d.cx);near(tip.y,d.cy);
          assert(d.cy-d.R>.17);
          if(d.s>=.43)near(Math.hypot(tip.x-d.X(d.s,0)+d.t,tip.y-d.s),.265);
          for(let j=0;j<=54;j++)for(let l=0;l<44;l++){
             const r=1.77*j/54,theta=2*Math.PI*l/44;
             const [x,y,z]=d.pt(r,theta,1);
             assert(Math.hypot(tip.x-x,tip.y-y,z)>.265-1e-6,JSON.stringify([k,params,r,theta,x,y,z,tip,d.s]));
             near(Math.hypot(y,z),r);
             const mandrel=Math.max(0,r-.43)/Math.tan(Math.PI*params.angle/180);
             assert(x+d.t<=mandrel+1e-6);
             if(!k)near(x+d.t,0);
             if(k===40)near(x+d.t,mandrel)
          }
          const outer=1.77,inner=.43;
          near(Math.PI*(outer+inner)*Math.hypot(outer-inner,(outer-inner)*d.m)*d.t*Math.sin(d.α),Math.PI*(outer**2-inner**2)*params.gauge/25)
       }
       if(n===25){
          const phi=d.φ;
          for(let j=0;j<=20;j++){
             const r=1.56+.064*j,[x,y,z]=d.plane(r,d.β(r));
             near(Math.hypot(x,z),r);
             if(d.i){
                const h=x*Math.cos(phi)-z*Math.sin(phi),v=x*Math.sin(phi)+z*Math.cos(phi);
                near(Math.hypot(h-d.x0,v-d.z0),2.5)
             }else near(d.β(r),0);
             const q=d.cone(r,d.β(r));
             near(Math.hypot(...q),r);near(q[0]*d.c+q[1]*d.s,r*d.c);
             near(d.α*r*Math.sin(params.delta*Math.PI/180),r*phi);
             const a=d.plane(r,phi),b=d.cone(r,phi);
             near(Math.hypot(...a.map((x,l)=>x-b[l])),0)
          }
          if(!k)near(d.limit,1.56);if(k===40)near(d.limit,2.84)
       }
       if(n===23){
          let printed=0,upper=-.83;
          for(const v of m.root.children)if(v.name==='part'||v.name==='raft'){
            if(!v.visible)continue;
            assert(v.scale.x>0);if(v.name==='part')printed+=v.scale.x;
            upper=Math.max(upper,v.position.y+.074)
          }
          assert(upper<=d.yh+.000001);
          if(k===40)near(printed,.188*(8*params.foot+4*params.width));
          near(d.support,(1-i)*(params.width-params.foot)*8*.4)
       }
       if(n===24){
          const layers=m.root.getObjectByName('platform').children.filter(o=>o.name==='cure'&&o.visible);
          assert.equal(layers.length,d.done);assert(d.gap>=-1e-8);
          if(d.lit)near(d.gap,.10/(1+i));
          if(k===40)near(d.h*d.done,.4);
          for(const [j,o]of layers.entries()){
             const bottom=o.matrixWorld.elements[13]-o.scale.y/2;
             near(bottom,d.floor+(d.H-(j+1)*d.h)*2.32);
             assert(bottom>=d.floor-1e-6)
          }
       }
       if(n===1){
          const s=m.root.getObjectByName('screw'),v=m.root.getObjectByName('part');
          near(s.position.x,d.screw);
          near(.49**2*(d.stroke*d.meter+d.screw+.71),v.scale.z**2*.215);
          if(d.shot>0)near(s.rotation.x,-2*Math.PI*3.54);
          if(d.open>0&&d.p<.9)assert(d.gate);
          if(d.pin>0)near(d.open,1.73);
          if(v.visible){
            assert(v.position.x-.1075>=.18-1e-8);
            assert(v.position.x+.1075<=.395+d.open-d.pin+1e-7)
          }
          if(d.fall>0&&d.fall<1)assert(v.position.x+.1075<=.18+d.open+1e-8)
       }
       if(n===2){
         near(d.A0,.51);near(d.Af,.75**2-(i?.4:params.plug/20)**2);
         near(d.Af*d.V,.51*params.speed);
         near((d.vol(d.z)-d.vol(d.u))/.51,.156);
         near((d.vol(d.u)-d.vol(-2.45))/.51,params.speed*d.elapsed/10);
         if(k===40)assert(d.u>1.5&&d.z<2.9);
         if(!i)for(let j=-10;j<=10;j++)assert(d.r(j/10)+1e-9>=params.plug/20)
       }
       if(n===4){
         let total=0;
         for(let j=0;j<132;j++){
           const x=d.end*(2*(j+.5)/132-1),a=Math.PI*j/11;
           const inner=d.inner(x,a),outer=d.outer(x,a);
           assert(outer<=d.tool(x,a)+1e-7&&inner<outer&&inner>0);
           total+=(outer**2-inner**2)*2*d.end/132
         }
         near(total,4.7*(.7**2-.56**2),.00001);
         if(d.grow>0)near(d.gap,0);if(i)near(d.end,2.35);
         for(let j=-2;j<=2;j++){
           const x=d.point(.86*j);
           const v=Math.min(1.5,Math.max(-1.5,x));
           near(x+d.feed*(v/1.5+Math.sin(2*Math.PI*v/3)/Math.PI),.86*j)
         }
       }
       if(n===3){
         let depth=0;
         for(const tooth of m.root.getObjectByName('bar').children.filter(o=>o.name==='edge')){
           const box=new THREE.Box3().setFromObject(tooth);
           near(box.max.y,.76+(++depth)*.132*params.depth/d.N);
           near(box.max.x,d.x(depth-1))
         }
         for(let j=0;j<=30;j++){
           const x=(j/15-1)*1.04;
           const arrived=Math.floor((d.lead-x+1e-10)*((d.N-1)/2.25))+1;
           near(d.depth(x),Math.min(d.N,Math.max(arrived,0))*params.depth/d.N)
         }
         if(k===40)near(d.depth(1.04),params.depth);
       }
       if(n===26){
         assert(d.hub>=-1.140001);
         const key=m.root.getObjectByName('key');near(key.position.y-.155,d.key);
         assert(d.key>=.34-1e-8);
         if(d.hub<.96)near(d.key,.34);
         if(!i){
           assert(d.hub+1.56<=d.ring+1e-7);
           if(d.r<.51)assert(d.ring>=.42&&d.ring+.15<=.610001);
           if(k===40){near(d.hub+1.56,d.ring);near(d.ring+.15,.61)}
         }else if(k===40)near(20*d.shift,params.pull);
       }
       if(n===27){
         for(const [j,c]of [-1,1].entries()){
           const x=d.x-c,r=Math.hypot(x,d.y),alpha=Math.acos(d.rb/r),theta=Math.atan2(d.y,x);
           assert(d.rb<=r+1e-6&&r<=d.ra+1e-6);
           const inv=x=>Math.tan(x)-x;
           const az=(j?d.right:d.left)+d.t+inv(d.a)-inv(alpha);
           near(Math.cos(az),Math.cos(theta));near(Math.sin(az),Math.sin(theta));
           near(Math.abs(x*Math.cos(d.a)-d.y*Math.sin(d.a)),d.rb);
         }
         const root=m.root.getObjectByName('risk').getWorldPosition(new THREE.Vector3());
         near(d.arm,18*Math.abs((d.x-root.x)*Math.cos(d.a)-(d.y-root.y)*Math.sin(d.a)))
       }
       if(n===28){
          const f=m.root.getObjectByName('force');near(f.position.x,2.34);near(f.position.y,1.56);
          const y=20*Math.cos(params.angle*Math.PI/180),I=Math.PI*20**4/4;
          near(d.sigma,200*500*(1-k/40)*y/I);near(d.shear,d.Q*1000*20/(2*I));
          const center=d.sigma/2,r=Math.hypot(center,d.shear),a=center+r,b=center-r;
          near(d.e,Math.sqrt(a*a-a*b+b*b));
          for(let j=0;j<=100;j++)assert(d.at(j/100).e<=d.at(d.peak,1).e+1e-8)
       }
       if(n===30){
         near(d.temp(0),0);
         if(!i&&k>0){
           const x=51,q=.1;
           const dd=(d.temp(x+q)-2*d.temp(x)+d.temp(x-q))*(102/q)**2;
           near(dd,(d.temp(x,d.Fo+1e-6)-d.temp(x,d.Fo-1e-6))/2e-6,.0001);
           near(d.temp(102+q),d.temp(102-q));
           for(let j=1;j<=102;j++)assert(d.temp(j)+1e-7>=d.temp(j-1))
         }
         if(i){
            near(d.data[0][1],55);near(d.data[3][1],42);near(d.data[5][1],35);
            const tip=m.root.children.at(-1);
            assert(tip.position.z-.09>=(12.7-.38)/32);
            if(k===40)assert.equal(m.root.children.filter(o=>o.visible&&o.geometry?.type==='SphereGeometry').length,6)
         }
       }
       if(n===36){
         const S=5.670374419e-8;
         if(!i){
           near(S*(params.temp**4-d.Tm**4)/(.25+1/params.e),d.q);
           near(S*(d.Tm**4-300**4)/(2/3+1/params.e),d.q);assert(d.q<d.ref);
           for(const v of m.root.children.filter(o=>o.name==='wave'&&o.visible&&o.geometry.type==='SphereGeometry'))assert(Math.abs(v.position.x)>=.06-1e-6)
         }else near(d.q,d.ref);
       }
       if(n===10){
         near(d.N.dot(d.S),0);near(d.N.length(),1);near(d.S.length(),1);
         assert(d.scores.length===12&&Math.abs(d.m)<=.500001);
         if(!i)near(Math.max(...d.scores),d.tauR);
         if(d.tauR<28)near(d.u,0);
         const v=m.root.children[0].position;near(v.dot(d.N),0);near(v.length(),.405*Math.sqrt(2)*Math.abs(d.u));
       }
       if(n===16){
          const {t,a,b,q}=d;
          if(Math.abs(t-.95)<1e-6)near(q,.811879,.000002);
          near(d.raw(t,a),q);near(d.raw(t,b),q);
          let sum=0;const h=(b-a)/2048;
          for(let j=0;j<2048;j++)sum+=h*(d.raw(t,a+h*(j+.5))-q);
          near(sum,0,.000002);
          if(d.x!==null){near(d.v,(1-d.x)*a+d.x*b);near(d.pressure,q);near(d.temperature,t)}
          else near(d.raw(d.temperature,d.v),d.pressure);
          if(i)near(d.pressure,q);else near(d.temperature,t)
       }
       if(n===17){
         const q=d.temperatures;
         assert(q.length===65&&q.every((v,j)=>v>=20&&v<=500.00000001&&(!j||v<=q[j-1]+1e-8)));
         if(i){q.forEach(v=>near((v-20)/480,Math.exp(-3*d.B*d.Fo)))}
         else if(k>0){
           // Independent one-sided derivatives at the center and convective wall.
           near((-3*q[0]+4*q[1]-q[2])*32/480,0,.001);
           near((3*q[64]-4*q[63]+q[62])*32/480,-d.B*(q[64]-20)/480,.008)
         }
       }
       if(n===31){
         near(d.lambda,2*d.d*Math.sin(d.peak*Math.PI/180));
         const rays=m.root.children.filter(v=>v.geometry?.type==='CylinderGeometry');
         assert(rays.length===4);
         near((rays[2].scale.y+rays[3].scale.y-rays[0].scale.y-rays[1].scale.y)/2.22,d.offset)
       }
       if(n===32){
         near(d.u*.5+2.4*d.v,1.5);
         near(d.w*2.4*(1.4**2+1.8**2)/12,-d.J*d.b);
         near(d.v-d.w*d.b-d.u,3*params.e);
         const dx=d.bx-d.x;
         const left=Math.abs(dx*Math.cos(d.a)+d.b*Math.sin(d.a))-.7;
         const top=Math.abs(-dx*Math.sin(d.a)+d.b*Math.cos(d.a))-.9;
         assert(Math.hypot(Math.max(left,0),Math.max(top,0))>=.17-.000001)
       }
       if(n===33){
         const piston=m.root.getObjectByName('piston'),L=m.root.getObjectByName('left'),R=m.root.getObjectByName('right');
         near(piston.position.x-.1075,L.position.x+L.scale.y);
         near(piston.position.x+.1075,R.position.x);near(R.position.x+R.scale.y,1.68);
         near(d.f*1000/params.pressure,Math.PI*(50**2-i*params.diameter**2)/4);
         near(d.t*d.v,100);near(d.v*d.A,100000);
         m.root.children.filter(o=>o.name==='load').forEach(v=>assert(Math.abs(v.position.x)<1.68));
       }
       if(n===14){
         const section=m.root.children.find(o=>o.name==='surface').geometry.attributes.position;
         let volume=0;
         for(let j=0;j<24;j++){
           const r=(j+.5)/24,h=(section.getY(j)+section.getY(j+1))*.5;
           volume+=r*2*((h-.21)/1.68+.9)/24;
         }
         near(volume,.9,.000002);
         near((section.getY(24)-section.getY(0))/1.68,params.omega**2/19.62)
       }
       if(n===12){
         const marks=m.root.children.filter(o=>o.isGroup&&o.name==='index');
         assert.equal(marks.length,2*(i+1)+1);
         marks.forEach((o,j)=>near(o.rotation.x,j%2?0:(-1)**(j/2)*d.phi))
       }
     }
     assert(points>100);cases.push(points);CAD.dispose(m.root);
   }
 }
 result[key]={poses:cases.length*41,vertices:cases.reduce((a,b)=>a+b,0)};
}
console.log(JSON.stringify(result));
