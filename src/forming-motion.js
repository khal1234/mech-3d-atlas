/* Axisymmetric teaching models. An axial material coordinate is volume / inlet area.
   At every axial station the tool and the workpiece use the same boundary. */
(function(){
  'use strict';
  const T=window.THREE, PI=Math.PI, tau=PI*2, lerp=(a,b,t)=>a+(b-a)*t;
  const clamp=x=>Math.max(0,Math.min(1,x));
  const eased=t=>{t=clamp(t);return t*t*(3-2*t)};
  const hue=(color,metalness=.34)=>new T.MeshStandardMaterial({color,metalness,roughness:.39,side:T.DoubleSide});
  function fixture(root){
    const mat={navy:hue(0x20394e),steel:hue(0x889fb2),edge:hue(0x435d75),silver:hue(0xc1d0da),brass:hue(0xffb73a),
      teal:hue(0x146663),mint:hue(0x37b9ab),coal:hue(0x132638),red:hue(0x923522),orange:hue(0xdf7823)};
    function add(parent,obj,id,x=0,y=0,z=0){
      parent.add(obj);obj.position.set(x,y,z);CAD.tag(obj,id);return obj;
    }
    const box=(g,id,m,x,y,z,w,h,d)=>add(g,CAD.box(w,h,d,mat[m],{bevel:Math.min(.024,w*.06,h*.06)}),id,x,y,z);
    function shape(g,id,m,pts,cut=false,cap='silver'){
      return add(g,CAD.lathe([...pts,pts[0]].map(([x,r])=>[r,x]),mat[m],{axis:'x',segs:cut?36:72,
        phiStart:cut?PI/2:0,phiLength:cut?PI:tau,cutMat:mat[cap]}),id);
    }
    const tube=(g,id,m,x1,x2,ri,ro,cut,cap)=>shape(g,id,m,[[x1,ri],[x1,ro],[x2,ro],[x2,ri]],cut,cap);
    function base(w,y){
      box(root,null,'navy',0,y+.10,0,w,.20,2.05);
      box(root,null,'steel',0,y+.225,0,w-.08,.05,2.02);
      for(const sign of [-1,1])for(let x=.35;x<w*.5;x+=.7)
        add(root,CAD.cyl(.033,.033,.016,mat.steel,{axis:'z',radialSegs:6}),null,sign*x,y+.096,1.03);
    }
    return {mat,add,box,shape,tube,base};
  }
  // Nodes are [x, outer radius, bore radius]. Between nodes the sides are straight.
  function transport(nodes){
    const A=nodes[0][1]**2-nodes[0][2]**2;
    const integral=(a,b,f)=>{
      const poly=i=>a[i]**2+f*a[i]*(b[i]-a[i])+f*f*(b[i]-a[i])**2/3;
      return (b[0]-a[0])*f*(poly(1)-poly(2))/A;
    };
    const q=[0];
    for(let i=1;i<nodes.length;i++)q.push(q[i-1]+integral(nodes[i-1],nodes[i],1));
    function at(u){
      if(u<=0)return [nodes[0][0]+u,...nodes[0].slice(1)];
      const last=nodes.at(-1);
      if(u>=q.at(-1))return [last[0]+(u-q.at(-1))*A/(last[1]**2-last[2]**2),...last.slice(1)];
      let i=1;while(q[i]<u)i++;
      if(q[i]===u)return nodes[i];
      const a=nodes[i-1],b=nodes[i],du=u-q[i-1];
      let lo=0,hi=1;
      for(let j=0;j<30;j++){
        const f=(lo+hi)/2;
        if(integral(a,b,f)<du)lo=f;else hi=f;
      }
      return a.map((v,j)=>lerp(v,b[j],(lo+hi)/2));
    }
    return {at,q,A};
  }
  // The moving bands are partitions of one continuous solid, not overlay rings.
  function stream(parent,id,cut,nodes,back,front,mark,gap,rotation){
    const {at,q}=transport(nodes),end=q.at(-1)+front,moves=[back,end],half=gap*.15;
    for(let i=-45;i<45;i++)for(const side of [-1,1]){
      const b=mark+gap*i+side*(i===0?half:half*.36);
      if(b>back+1e-8&&b<end-1e-8)moves.push(b);
    }
    const n=moves.length+q.length-1,steps=cut?32:64,stride=(steps+1)*4+8;
    const vertices=n*stride+4*(steps+1),xyz=new Float32Array(vertices*3),rgb=new Float32Array(xyz.length),idx=[];
    const quad=(i,j,k,l)=>idx.push(i,j,k,i,k,l);
    function arc(k,rev){
      for(let j=0;j<steps;j++,k+=2)rev?quad(k,k+2,k+3,k+1):quad(k,k+1,k+3,k+2);
    }
    for(let i=0;i<n;i++){
      const start=i*stride;
      arc(start,false);arc(start+2*(steps+1),true);
      const f=start+4*(steps+1);
      if(cut){quad(f,f+1,f+3,f+2);quad(f+4,f+6,f+7,f+5)}
    }
    arc(n*stride,true);arc(n*stride+2*(steps+1),false);
    const geo=new T.BufferGeometry();
    for(const [k,a] of [['position',xyz],['color',rgb]])geo.setAttribute(k,new T.BufferAttribute(a,3).setUsage(T.DynamicDrawUsage));
    geo.setIndex(idx);
    const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,metalness:.2,roughness:.4}));
    mesh.frustumCulled=false;CAD.tag(mesh,id);mesh.name='material-stream';parent.add(mesh);
    const [orange,bright,rust,trail,spot,face]=[0xe87e29,0xffec72,0xb44c17,0xf0a85e,0x007f86,0xffb76b].map(c=>new T.Color(c));
    const angles=Array.from({length:steps+1},(_,j)=>{const a=(cut?PI:tau)*j/steps;return [Math.cos(a),-Math.sin(a)]});
    function vertex(i,x,y,z,c){xyz[i*3]=x;xyz[i*3+1]=y;xyz[i*3+2]=z;c.toArray(rgb,i*3)}
    function paint(push,theta=0){
      const slices=moves.map(x=>x+push).concat(q).sort((a,b)=>a-b);
      const points=slices.map(at),ux=Math.cos(theta),uz=Math.sin(theta);
      for(let i=0;i<n;i++){
        const s=i*stride,d=(slices[i]+slices[i+1])/2-push-mark,b=Math.round(d/gap);
        const on=Math.abs(d-b*gap)<(b===0?half:half*.36);
        const tone=on?(b===0?bright:rust):orange;
        for(let side=0;side<2;side++){
          const [x,ro,ri]=points[i+side];
          for(let j=0;j<=steps;j++){
            const [y,z]=angles[j],k=s+j*2+side;
            const tracer=rotation&&on&&y*ux+z*uz>.91;
            vertex(k,x,ro*y,ro*z,tracer?spot:tone);
            vertex(k+2*(steps+1),x,ri*y,ri*z,on?tone:rust);
            if(i===0&&side===0||i===n-1&&side===1){
              const cap=n*stride+2*side*(steps+1)+2*j;
              vertex(cap,x,ro*y,ro*z,face);vertex(cap+1,x,ri*y,ri*z,face);
            }
          }
          const k=s+4*(steps+1)+side;
          vertex(k,x,ro,0,on?tone:trail);vertex(k+2,x,ri,0,on?tone:trail);
          vertex(k+4,x,-ro,0,on?tone:trail);vertex(k+6,x,-ri,0,on?tone:trail);
        }
      }
      geo.attributes.position.needsUpdate=true;geo.attributes.color.needsUpdate=true;
      geo.computeVertexNormals();geo.computeBoundingSphere();
      return {first:points[0],last:points.at(-1),mark:at(mark+push),points};
    }
    return {mesh,paint,at,steps,stride,n};
  }
  function piercing(ctx){
    const root=new T.Group(),{mat,add,box,tube,shape,base}=fixture(root);
    const cut=!!ctx.cutaway,mid=-.12,tools=new T.Group();tools.position.y=mid;root.add(tools);
    const radius=.46,gap=radius*105/120,outer=.49,inner=.36,rr=.685;
    const area=radius**2/(outer**2-inner**2);
    // Schematic reduced roll diameter and shortened inlet and outlet cones.
    const ro=x=>Math.min(x<0?radius:outer,gap+.10*(Math.hypot(x,.2)-.2));
    const profile=[[-.76,0],[-.56,.035],[-.30,.17],[0,.278],[.34,.329],[.73,.36],[1.1,.36]];
    const shapeX=[-1,-.87,-.8,-.76,-.69,-.56,-.46,-.3,-.19,-.10,-.05,0,.05,.11,.19,.34,.52,.73,.87,.98,1.06,1.10];
    const bore=x=>{
      if(x<=-.76)return 0;
      const i=profile.findIndex(v=>v[0]>=x),a=profile[i-1],b=profile[i];
      return lerp(a[1],b[1],(x-a[0])/(b[0]-a[0]));
    };
    const path=shapeX.map(x=>[x,ro(x),bore(x)]);
    const flow=stream(tools,'workpiece',cut,path,-1.83,.02,.76,.233,true);
    const plug=shape(tools,'plug','brass',[[-.56,0],...profile.slice(1,-1),[.90,.36],[.96,.33],[.96,0]]);
    plug.name='fixed-plug';
    tube(tools,'frame','steel',.96,3.07,0,.112);
    box(tools,'frame','navy',3.21,-.62,0,.28,2.42,1.03);
    tube(tools,'frame','edge',2.99,3.07,.112,.28);
    base(7.36,-2.2);
    const banks=[],links=[];
    for(const side of [1,-1]){
      const bank=add(tools,new T.Group(),'skewRoll',0,side*(rr+gap),0);
      const rotor=add(bank,new T.Group(),'skewRoll');
      const barrel=shape(rotor,'skewRoll','edge',[[-1.12,0],[-1.12,rr-.2016],[0,rr],[1.12,rr-.2016],[1.12,0]]);
      barrel.name='barrel';
      for(const dir of [-1,1]){
        const x=dir*1.12;
        tube(rotor,'skewRoll','steel',Math.min(x,x+dir*.48),Math.max(x,x+dir*.48),0,.238);
        tube(rotor,'skewRoll','mint',Math.min(x,x+dir*.09),Math.max(x,x+dir*.09),.238,.402);
        const b=add(bank,CAD.tubeHollow(.36,.24,.30,'die',{axis:'x'}),'frame',dir*1.4);
        b.name='bearing';
        box(rotor,'skewRoll','brass',dir*1.605,.107,0,.010,.17,.039);
      }
      // Axial inlay on the roll surface. The cut through the billet stays fixed.
      for(const phi of [0,2.0944,4.1888]){
        const line=new T.Line(new T.BufferGeometry().setFromPoints([-1.1,0,1.1].map(x=>new T.Vector3(x,(rr+.001-.18*Math.abs(x))*Math.cos(phi),(rr+.001-.18*Math.abs(x))*Math.sin(phi)))),new T.LineBasicMaterial({color:0xbdcede}));
        add(rotor,line,'skewRoll');
      }
      banks.push({side,bank,rotor});
    }
    for(const dir of [-1,1]){
      box(tools,'frame','navy',dir*1.39,-.038,-1.087,.3,3.584,.35);
      for(const side of [1,-1]){
        links.push({dir,side,support:box(tools,'frame','edge',dir*1.39,side*(rr+gap),-.78,.21,.19,1)});
        add(tools,CAD.cyl(.18,.18,.28,mat.edge,{axis:'z',radialSegs:16}),'frame',dir*1.39,side*(rr+gap),-1.402);
      }
    }
    const push=.90;
    function update(s){
      const p=clamp(s.p),a=s.params.beta*PI/180,dx=push*p;
      for(const {dir,side,support} of links){
        const x0=dir*1.39,z0=-.912;
        const x1=1.4*dir*Math.cos(a),z1=1.4*dir*side*Math.sin(a)-.304;
        const vx=x1-x0,vz=z1-z0,len=Math.max(.08,Math.hypot(vx,vz));
        support.position.set((x0+x1)*.5,side*(rr+gap),(z0+z1)*.5);
        support.scale.z=len;
        support.rotation.y=Math.atan2(vx,vz);
      }
      const gorgeRatio=radius**2/(gap**2-bore(0)**2),dxGorge=dx*gorgeRatio;
      const turn=dxGorge/Math.tan(a)/gap;
      const state=flow.paint(dx,-turn);
      for(const {side,bank,rotor} of banks){
        bank.rotation.y=-side*a;
        rotor.rotation.x=dxGorge/(rr*Math.sin(a));
      }
      root.userData.transport={...state,dx,turn,area,a};
    }
    update(ctx);
    return {root,update,flow,anchors:s=>({
      skewRoll:[.42,mid+gap+rr+.41,.37],workpiece:[root.userData.transport.first[0]+.34,mid+.26,.38],
      plug:[.40,mid+.11,.31],frame:[3.17,mid+.42,.2]
    })};
  }
  function extrusion(ctx){
    const root=new T.Group(),{mat,add,box,tube,shape,base}=fixture(root),cut=!!ctx.cutaway;
    const R=ctx.params.ratio,direct=ctx.variantId==='direct',sign=direct?1:-1;
    const r0=.70,r1=r0/Math.sqrt(R),L=1.86,dieX=direct?-.84:-.57,dieLength=.55,cone=.36;
    const mid=-.49;
    const center=add(root,new T.Group(),null,dieX,mid,0);
    center.scale.x=sign;
    const movable=add(center,new T.Group(),null);
    const shellEnd=direct?0:1.26;
    tube(center,'container','steel',-L-.22,shellEnd,r0,.795,cut,'silver');
    tube(center,'container','navy',-L-.22,shellEnd,.795,.984,cut,'edge');
    for(const x of [-L-.22,shellEnd-.19]){
      tube(center,'container','teal',x,x+.19,.984,1.038,cut,'mint');
      box(center,'container','navy',x+.095,-1.219,cut?-.34:0,.37,.478,cut?.68:1.36);
    }
    const dieTop=direct?1.015:r0;
    // Direct extrusion through a flat die. The slow corner is separate from the flowing core.
    if(direct){
      shape(movable,'dmz','red',[[0,r0],[cone,r0],[cone,r1]],cut,'red');
      tube(movable,'die','edge',0,cone,r0,dieTop,cut,'steel');
      tube(movable,'die','teal',cone,dieLength,r1,dieTop,cut,'mint');
      tube(movable,'die','edge',dieLength,dieLength+.17,r1+.055,dieTop,cut,'steel');
    }else{
      shape(movable,'die','teal',[[0,r0],[dieLength,dieTop],[dieLength,r1],[cone,r1]],cut,'mint');
      tube(movable,'ram','steel',dieLength,2.45,r1+.052,.662,cut,'silver');
      for(let j=0;j<4;j++){
        const x=1.41+.29*j;
        tube(movable,'ram','brass',x,x+.072,.662,.68,cut,'orange');
      }
      tube(movable,'ram','edge',2.45,2.65,r1+.052,.73,cut,'steel');
      tube(center,'container','edge',-L-.54,-L-.22,0,1.05,cut,'steel');
      tube(center,'container','teal',-L-.22,-L,0,r0,cut,'mint');
    }
    const ram=new T.Group();center.add(ram);
    if(direct){
      tube(ram,'ram','teal',-.34,0,0,r0,cut,'mint');
      tube(ram,'ram','steel',-1.36,-.34,0,.497,cut,'silver');
      tube(ram,'ram','brass',-1.19,-1.125,.497,.512,cut,'orange');
    }
    base(8.96,-2.2);
    // Grounded left hydraulic press cylinder platen & active ram drive rods (untagged press frame)
    box(root,null,'navy',-4.32,-1.709,cut?-.34:0,.24,.478,cut?.68:1.36);
    tube(root,null,'navy',-4.44,-4.20,direct?0:.52,1.05,cut,'edge');
    root.children.at(-1).position.y=mid;
    const driveRods=(direct?[0]:[-.61,.61]).map(dy=>{
      const rod=add(root,CAD.cyl(direct?.20:.082,direct?.20:.082,1, fixture(new T.Group()).mat.steel,{axis:'x',radialSegs:20}),null,-4.12,mid+dy,cut?-.12:0);
      return rod;
    });
    // Rear-plane horizontal tension tiebars closing the axial press force loop (cutaway-safe at z=-1.18)
    const tieEndX=direct?(dieX-.095):(dieX+L+.30);
    const tieSpan=Math.max(.4,tieEndX-(-4.20));
    for(const sy of [-1,1]){
      add(root,CAD.cyl(.072,.072,tieSpan,mat.silver,{axis:'x',radialSegs:18}),null,-4.20+tieSpan*.5,mid+sy*.86,-1.18);
      box(root,null,'navy',-4.32,mid+sy*.86,-.98,.22,.26,.54);
      box(root,null,'navy',tieEndX,mid+sy*.86,-1.08,.22,.26,.34);
    }
    // Grounded runout support rollers under direct extrudate exit path
    const runoutRollers=direct?[0.75,1.95].map(rx=>{
      const baseY=-1.95,rolR=.14,rolTop=mid-r1-.012;
      const rolY=rolTop-rolR;
      const wheel=add(root,CAD.cyl(rolR,rolR,.68,mat.edge,{axis:'z',radialSegs:24}),null,rx,rolY,cut?-.32:0);
      const postH=Math.max(.12,rolY-baseY);
      const post=box(root,null,'navy',rx,baseY+postH*.5,cut?-.48:0,.20,postH,.32);
      wheel.userData.noCollision=true;post.userData.noCollision=true;
      return {wheel,post,rolR,baseY};
    }):[];
    for(let i=0;i<8;i++){
      const tick=box(center,'container','silver',-L+i*.22,-1.407,.782,.023,.105,.35);
      tick.userData.noCollision=true;
    }
    const flow=stream(movable,'billet',cut,[[0,r0,0],[cone,r1,0],[dieLength,r1,0]],-L,0,-.132,.223,false);
    const load=direct?add(center,new T.Group(),'container'):null;
    if(direct)for(const side of [-1,1]){
      const strip=box(load,'container','brass',-.50,.895*side,.009,1,.052,.016);
      strip.name='wall-force';
      strip.userData.noCollision=true;
    }
    function update(s){
      const dx=.78*eased(s.p),state=flow.paint(dx);
      if(direct){
        ram.position.x=-L+dx;
        load.scale.x=s.params.mu/.30*(L-dx)*.94;
        load.visible=cut;
      }else movable.position.x=-dx;
      const rodL=-4.198,rodR=direct?(dieX-L+dx-1.362):(dieX-2.652+dx);
      const rodLen=Math.max(.08,rodR-rodL);
      for(const rod of driveRods){
        rod.scale.y=rodLen;
        rod.position.x=rodL+rodLen*.5;
      }
      root.userData.transport={...state,dx,R,L,r0,r1,sign,dieX:dieX+sign*movable.position.x,
        nose:dieX+sign*(movable.position.x+state.last[0]),rear:dieX+sign*(movable.position.x+state.first[0])};
    }
    update(ctx);
    return {root,flow,update,anchors:s=>{
      const m=root.userData.transport;
      return {container:[dieX-sign*(L-.32),mid+1.06,.025],billet:[(m.dieX+m.rear)*.5,mid-.52,.12],
        ram:[direct?m.rear-.36:m.dieX-1.65,mid+.36,.10],die:[m.dieX+sign*.52,mid+.85,.10],
        dmz:direct&&cut?[m.dieX+.20,mid+.60,.025]:null};
    }};
  }
  window.formingMotion={piercing,extrusion};
})();
