      // Discrete slot milling. The Z-dependent cutter profile and swept volume share the same radial function.
      const Z=Math.round(ctx.params.teeth),mod=1.70/Z,rP=.85,rO=rP+mod,rR=rP-1.25*mod;
      const fw=1.05,blankBotY=-.28,blankTopY=blankBotY+fw,gx=-.55,deck=-1.97;
      const segA=Z*40,segY=48;
      root.rotation.y=-2.20;
      function mountPart(parent,obj,x,y,z,id){
        obj.position.set(x,y,z);parent.add(obj);CAD.tag(obj,id);return obj;
      }
      function roundPart(g,r,h,x,y,z,id,m='die',axis='y'){
        return mountPart(g,CAD.cyl(r,r,h,m,{axis,radialSegs:72}),x,y,z,id)
      }
      function rect(g,w,h,d,x,y,z,id,m='die'){
        return mountPart(g,CAD.box(w,h,d,m),x,y,z,id)
      }
      rect(root,4.76,.23,3.46,.16,deck-.115,.19,'table');
      const dial=new T.Group();root.add(dial);dial.position.set(gx,0,0);
      roundPart(dial,1.09,.235,0,deck+.1175,0,'table');
      roundPart(dial,.48,blankBotY-deck-.235,0,(deck+.235+blankBotY)/2,0,'table','steelLight');
      roundPart(dial,.24,fw+.016,0,blankBotY+fw/2,0,'table','steelLight');
      roundPart(dial,.38,.07,0,blankTopY+.035,0,'table');
      roundPart(dial,.18,.11,0,blankTopY+.125,0,'table','steelLight');
      for(let k=0;k<Z;k++){
        const t=TAU*(k+.5)/Z;
        const notch=rect(dial,.071,.092,.15,1.13*Math.cos(t),deck+.15,1.13*Math.sin(t),'table','steelLight');
        notch.rotation.y=-t;
      }
      const pin=roundPart(root,.047,.35,0,deck+.15,0,'indexPin','brass','x');
      rect(root,.25,.042,.31,gx-1.58,deck+.021,0,'table');
      mountPart(root,CAD.tubeHollow(.108,.052,.25,'die',{axis:'x',segs:28}),gx-1.58,deck+.15,0,'table');
      roundPart(root,.09,.18,gx-1.795,deck+.15,0,'table','dark','x');
      // The quill and post stay behind the milling plane, outside the blank radius.
      rect(root,1.56,4.12,.35,1.18,deck+2.06,1.54,'column');
      const carriage=new T.Group();root.add(carriage);
      rect(carriage,.56,.52,.46,0,0,1.135,'column');
      const rotor=new T.Group();carriage.add(rotor);
      const R=.64,C=rR+R,tanA=Math.tan(20*DEG),tip=.3304*mod;
      const profile=z=>Math.max(.178,R-Math.max(0,Math.abs(z)-tip)/tanA);
      const side=tip+(R-.178)*tanA;
      roundPart(carriage,.155,.91-side-.006,0,0,(side+.916)*.5,'column','steelLight','z');
      const pp=[[-side,.178],[-tip,R],[tip,R],[side,.178]];
      const path=pp.map(([z,r])=>new T.Vector2(r,z));
      const core=new T.Mesh(new T.LatheGeometry(path,96),new T.MeshStandardMaterial({color:0xe2a02c,side:T.DoubleSide,metalness:.35,roughness:.43}));
      core.rotation.x=Math.PI/2;mountPart(rotor,core,0,0,0,'hob');
      roundPart(rotor,.178,2*side,0,0,0,'hob','steelLight','z');
      roundPart(rotor,.11,.038,0,0,-side-.019,'hob','die','z');
      // The lips lie on the swept surface. Their separation indicates actual rotation.
      for(let k=0;k<12;k++){
        const geo=new T.LatheGeometry(path.map(p=>new T.Vector2(p.x+.001,p.y)),3,TAU*k/12,.086);
        const edge=new T.Mesh(geo,new T.MeshStandardMaterial({color:k?0x916233:0x103641,side:T.DoubleSide}));
        edge.rotation.x=Math.PI/2;mountPart(rotor,edge,0,0,0,'hob')
      }
      function boundary(theta,dy){
        if(dy>=R)return rO;
        const a=Math.cos(theta),b=Math.sin(theta);
        const inside=r=>(C-r*a)**2+dy*dy<=profile(b*r)**2;
        if(!inside(rO))return rO;
        let l=rR,h=rO;
        for(let j=0;j<19;j++){const r=(l+h)/2;if(inside(r))h=r;else l=r}
        return l
      }
      const pitch=TAU/Z,shape=Array.from({length:40},(_,i)=>boundary((i-20)*pitch/40,0));
      /*CAPS*/
      mountPart(gearMesh,CAD.tubeHollow(.44,.246,.04,'stock',{segs:48}),0,.02,0,'blank');
      mountPart(gearMesh,CAD.tubeHollow(.44,.246,.04,'stock',{segs:48}),0,fw-.02,0,'blank');
      rect(gearMesh,rO-.446,.04,.05,(rO+.446)/2,.02,0,'blank','stock');
      const raw=new T.Color(0xabc0d5),fresh=new T.Color(0x008f8d);
      function update(state){
        const {k,u,turn}=formCycle(state.p),a=(turn+.5)*pitch;
        const retract=.56*CAD.smooth(u,.56,.60)*(1-CAD.smooth(u,.715,.755));
        const h=fw+.70-(fw+1.4)*(CAD.smooth(u,0,.56)-CAD.smooth(u,.60,.715));
        const index=CAD.smooth(u,.73,.79)*(1-CAD.smooth(u,.965,1));
        const phi=TAU*state.p*66;
        gearMesh.rotation.y=dial.rotation.y=a;
        carriage.position.set(gx+C+retract,h+blankBotY,0);rotor.rotation.z=phi;
        pin.position.x=gx-1.26-.18*index;
        const color=new T.Color();
        for(let iy=0;iy<=segY;iy++){
          const y=fw*iy/segY,dy=Math.max(0,h-y);
          for(let ia=0;ia<=segA;ia++){
            const slot=Math.floor(ia/40),i=ia%40,theta=TAU*ia/segA;
            const r=slot<k||slot===k&&u>=.56?shape[i]:
              slot===k?boundary((i-20)*pitch/40,dy):rO;
            const o=3*(iy*(segA+1)+ia);
            posArr[o]=r*Math.cos(theta);posArr[o+1]=y;posArr[o+2]=r*Math.sin(theta);
            color.copy(raw).lerp(fresh,Math.min(1,(rO-r)/(.55*mod))).toArray(colArr,o);
          }
        }
        geoG.attributes.position.needsUpdate=true;geoG.attributes.color.needsUpdate=true;
        geoG.computeVertexNormals();syncGearCaps();
        root.userData.form={segA,segY,C,R,h,retract,rO,rR,fw,deck,blankBotY,angle:a,k,u,side,tip,mod};
      }
      function anchors(){
        const A=(x,y,z)=>new T.Vector3(x,y,z).applyQuaternion(root.quaternion).toArray();
        return {table:A(gx-.48,-1.35,0),blank:A(gx,.46,-.79),hob:A(carriage.position.x,carriage.position.y,-.2),
          column:A(1.4,1.57,1.36),indexPin:A(pin.position.x,deck+.15,0)}
      }
      return {root,update,anchors};
    },
