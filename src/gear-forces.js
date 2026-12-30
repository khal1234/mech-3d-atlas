        // Show the pitch surfaces used by the force model. Paint reference helices on them.
        const bevel=ctx.variantId==='bevel',worm=ctx.variantId==='worm',lead=c.psiDeg*DEG;
        const unit=new T.Group();unit.position.set(-1.14,bevel?.38:0,0);root.add(unit);
        function wheel(part,color,rLo,rHi,h,N,phase,hand,ax){
          const frame=new T.Group(),spin=new T.Group();
          unit.add(frame);frame.add(spin);spin.name=part+'-rotation';
          if(ax==='x')frame.rotation.z=-Math.PI/2;
          if(ax==='z')frame.rotation.x=Math.PI/2;
          const body=CAD.cyl(rHi,rLo,h,color,{radialSegs:96,partId:part});spin.add(body);
          const n=Math.max(4,Math.ceil(h*Math.abs(hand)*18));
          const pts=[],tri=[];
          for(let i=0;i<N;i++){
            const start=pts.length/3;
            for(let j=0;j<=n;j++){
              const u=j/n,r=rLo+(rHi-rLo)*u,y=(u-.5)*h;
              for(const side of [-1,1]){
                const a=phase+TAU*(i+side*(N===1?.12:.094))/N+hand*y;
                pts.push(r*Math.sin(a),y,r*Math.cos(a))
              }
              const k=start+2*j;
              if(j<n)tri.push(k,k+1,k+2,k+2,k+1,k+3)
            }
          }
          const geo=new T.BufferGeometry();
          geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));geo.setIndex(tri);
          const paint=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide,color:N===1?0xf2af42:0xefffff,
            polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-6}));
          CAD.tag(paint,part);spin.add(paint);
          for(const dir of [-1,1]){
            if(bevel&&dir===1)continue;
            const radius=dir===1?rHi:rLo,stub=radius*.24;
            const shaft=CAD.cyl(stub,stub,.48,'die',{partId:part});shaft.position.y=dir*(h+.48)/2;spin.add(shaft);
            const band=CAD.box(radius*.68,.012,Math.min(.097,radius*.19),'dark',{partId:part});
            band.position.set(radius*.60,dir*(h/2+.006),0);spin.add(band);
          }
          return {frame,spin}
        }
        let w1,w2,contact;
        if(bevel){
          w1=wheel('driver','tool',1.25,.59,.66,16,Math.PI/2,0,'x');
          w2=wheel('driven','machined',1.25,.59,.66,16,-Math.PI/2,0,'y');
          w1.frame.position.x=w2.frame.position.y=-.92;contact=[-.92,-.92,0];
        }else if(worm){
          const R=1.20,r=R/(22*Math.tan(lead));
          w1=wheel('driver','die',r,r,2.42,1,Math.PI/2,22/R,'x');
          w2=wheel('driven','tool',R,R,.47,22,Math.PI,Math.tan(lead)/R,'z');
          w1.frame.position.y=.80+r;w2.frame.position.y=.80-R;contact=[0,.80,0];
        }else{
          const r=.791,R=r*20/14;
          w1=wheel('driver','tool',r,r,.80,14,Math.PI/2,Math.tan(lead)/r,'z');
          w2=wheel('driven','machined',R,R,.80,20,-Math.PI/2,-Math.tan(lead)/R,'z');
          w1.frame.position.x=-R;w2.frame.position.x=r;contact=[r-R,0,0];
        }
        const pt=new T.Vector3(...contact).add(unit.position);
        // Grounded baseplate & bearing pedestals supporting driver/driven stub shafts without altering pitch geometry
        function pedestalBlock(cx,cy,zCenter,stubR,baseTopY,axis){
          const g=new T.Group();
          const outerR=Math.max(.11,stubR+.085), innerR=stubR+.006, width=.28;
          if(axis==='z'){
            const ring=CAD.tubeHollow(outerR,innerR,width,'die',{axis:'z',segs:28});
            ring.position.set(cx,cy,zCenter);
            const pedTop=cy-outerR+.02;
            const pedH=Math.max(.08,pedTop-baseTopY);
            const ped=CAD.box(Math.max(.26,outerR*1.5),pedH,width,'die',{bevel:.015});
            ped.position.set(cx,baseTopY+pedH/2,zCenter);
            g.add(ring,ped);
          }else if(axis==='x'){
            const ring=CAD.tubeHollow(outerR,innerR,width,'die',{axis:'x',segs:28});
            ring.position.set(cx,cy,zCenter);
            const pedTop=cy-outerR+.02;
            const pedH=Math.max(.08,pedTop-baseTopY);
            const ped=CAD.box(width,pedH,Math.max(.26,outerR*1.5),'die',{bevel:.015});
            ped.position.set(cx,baseTopY+pedH/2,zCenter);
            g.add(ring,ped);
          }else{
            const pedH=Math.max(.16,cy+.18-baseTopY);
            const ring=CAD.tubeHollow(Math.max(.44,outerR),innerR,pedH,'die',{axis:'y',segs:32});
            ring.position.set(cx,baseTopY+pedH/2,zCenter);
            g.add(ring);
          }
          return g;
        }
        if(bevel){
          const baseTopY=-1.44;
          const bp=CAD.box(3.6,.18,2.8,'dark',{bevel:.03});
          bp.position.set(-1.82,baseTopY-.09,0);
          root.add(bp);
          root.add(pedestalBlock(-1.14,-1.20,0,1.25*.24,baseTopY,'y'));
          root.add(pedestalBlock(-2.64,.38,0,1.25*.24,baseTopY,'x'));
        }else if(worm){
          const R=1.20,r=R/(22*Math.tan(lead));
          const baseTopY=-1.86;
          const bp=CAD.box(4.2,.18,1.76,'dark',{bevel:.03});
          bp.position.set(-1.14,baseTopY-.09,-.20);
          root.add(bp);
          // Worm wheel rear stub shaft bearing pedestal
          root.add(pedestalBlock(-1.14,-.40,-.49,R*.24,baseTopY,'z'));
          // Worm shaft end bearing pedestals (clear of worm wheel radius R=1.20)
          for(const sgn of [-1,1]){
            root.add(pedestalBlock(-1.14+sgn*1.48,.80+r,0,r*.24,baseTopY,'x'));
          }
        }else{
          const r=.791,R=r*20/14;
          const baseTopY=-1.46;
          const bp=CAD.box(3.9,.18,1.82,'dark',{bevel:.03});
          bp.position.set(-1.31,baseTopY-.09,-.26);
          root.add(bp);
          root.add(pedestalBlock(-1.14-R,0,-.66,r*.24,baseTopY,'z'));
          root.add(pedestalBlock(-1.14+r,0,-.66,R*.24,baseTopY,'z'));
        }
        const origin=[1.63,bevel||worm?-.23:.57,1.10];
        const line=new T.Line(new T.BufferGeometry().setFromPoints([pt,new T.Vector3(...origin)]),
          new T.LineDashedMaterial({color:0x355673,dashSize:.065,gapSize:.045,transparent:true,opacity:.8,depthTest:false}));
        line.computeLineDistances();line.renderOrder=5;root.add(line);
        const dot=new T.Mesh(new T.SphereGeometry(.069,18,12),new T.MeshBasicMaterial({color:0x943333,depthTest:false}));
        dot.position.copy(pt);dot.renderOrder=6;root.add(dot);
        const scale=1.78/calc({...ctx.params,tq:300},ctx.variantId).Wn;
        const ends={},vectors=[];
        function force(id,value,axis,color){
          const tip=origin.map((x,i)=>x+axis[i]*scale*value),len=scale*value;
          const vec=CAD.arrow3D(origin,tip,color,{partId:id,shaftR:Math.min(.043,len*.12),headR:Math.min(.10,len*.28),headLen:Math.min(.21,len*.52)});
          if(value>0&&len<.03){
            // Draw sub-centimetre force components to scale instead of suppressing them.
            CAD.updateArrow3D(vec,origin,origin.map((x,i)=>x+axis[i]*.1));vec.scale.setScalar(len/.1)
          }
          vec.name=id;root.add(vec);ends[id]=value>0?tip:null;vectors.push(vec)
        }
        force('vecWt',c.Wt,bevel||worm?[0,0,1]:[0,-1,0],0xd5800d);
        force('vecWr',c.Wr,bevel||worm?[0,1,0]:[-1,0,0],0x0078cb);
        force('vecWa',c.Wa,bevel?[-1,0,0]:worm?[1,0,0]:[0,0,1],0xce2a32);
        root.userData.forces={origin,contact:pt.toArray(),scale};
        function update(state){
          const a=TAU*state.p*(worm?4:1);
          w1.spin.rotation.y=a;w2.spin.rotation.y=worm?a/22:bevel?-a:-a*14/20;
          const active=state.p<.35?0:state.p<.70?1:2;
          vectors.forEach((vec,i)=>vec.traverse(o=>{
            if(o.material){o.material.transparent=true;o.material.opacity=i===active?1:.62}
          }));
        }
        return {root,update,anchors(){
          const pos=w=>w.frame.position.clone().add(unit.position).toArray();
          return {driver:pos(w1),driven:pos(w2),...ends}
        }};
