        // External short shoe. The linkage crosses the drum only in projection.
        const r=1.28,a=.5*r,pivX=r-c.arm*r,pivY=-a;
        const drum=new T.Group(),shoe=new T.Group();root.add(drum,shoe);
        drum.name='brake-rotor';shoe.name='brake-lever';
        const gt=(o,g,x,y,z)=>{o.position.set(x,y,z);g.add(o);return o};
        const cylinder=(g,id,R,h,m,x,y,z)=>gt(CAD.cyl(R,R,h,m,{axis:'z',radialSegs:96,partId:id}),g,x,y,z);
        const box=(g,id,w,h,d,m,x,y,z)=>gt(CAD.box(w,h,d,m,{partId:id}),g,x,y,z);
        cylinder(drum,'drum',r,.60,'die',0,0,0);
        cylinder(drum,'drum',.53,.086,'stock',0,0,.343);
        cylinder(drum,'drum',.24,.06,'dark',0,0,.416);
        for(let j=0;j<12;j++){
          const t=j*TAU/12,b=box(drum,'drum',j?.15:.56,j?.046:.12,.012,j?'steelLight':'tool',Math.cos(t)*(j?1.17:.93),Math.sin(t)*(j?1.17:.93),.306);
          b.rotation.z=t;
        }
        shoe.position.set(pivX,pivY,0);
        // Flat pad touches the drum at (r,0). At a negative angle the whole face clears the cylinder.
        const pad=box(shoe,'shoe',.145,.49,.51,'tool',r-pivX+.0725,a,0);
        pad.name='brake-lining';
        box(shoe,'shoe',.186,a+.55,.51,'machined',r-pivX+.238,a+.22,0);
        box(shoe,'shoe',.186,.24,.35,'machined',r-pivX+.238,a,.43);
        const dx=r-pivX+.238,span=Math.hypot(dx,a),barLen=Math.max(.08,span-.184),midFrac=(.184+barLen*.5)/span;
        const bar=box(shoe,'shoe',barLen,.17,.12,'machined',dx*midFrac,a*midFrac,.665);
        bar.rotation.z=Math.atan2(a,dx);
        gt(CAD.tubeHollow(.185,.124,.12,'machined',{axis:'z',segs:32,partId:'shoe'}),shoe,0,0,.665);
        // Grounded brake baseplate, rear drum bearing pedestal & front pivot clevis stanchion
        box(root,null,3.8,.18,1.55,'dark',.35,-1.43,.02);
        box(root,null,.52,1.34,.32,'die',0,-.67,-.48);
        cylinder(root,null,.24,.036,'steelLight',0,0,-.32);
        box(root,null,.22,.70,.11,'die',pivX,-.99,.485);
        cylinder(root,'pivot',.10,.24,'stock',pivX,pivY,.662);
        cylinder(root,'pivot',.056,.045,'dark',pivX,pivY,.805);
        const p=[r,0,.84],dir=c.isEnergizing?1:-1;
        const press=CAD.arrow3D([2.49,a,.38],[r+.33,a,.38],0xf17914,{partId:'actuator',shaftR:.04});
        const normal=CAD.arrow3D(p,[r+Math.min(1.25,.30+.54*c.N/2300),0,.84],0x007acb,{shaftR:.035});
        const friction=CAD.arrow3D(p,[r,dir*Math.min(1.10,.28+.57*c.mu*c.N/1600),.84],0xd53330,{shaftR:.035});
        root.add(press,normal,friction);
        const contact=new T.Mesh(new T.SphereGeometry(.076,18,12),new T.MeshBasicMaterial({color:c.locked?0xb91821:0xff9632}));
        contact.userData.noCollision=true;
        contact.position.set(...p);root.add(contact);
        function update(state){
          const f=smooth(state.p,.10,.35),t=state.p;
          shoe.rotation.z=-.23*(1-f);
          const stop=c.locked?.40:.87,d=stop-.35;
          const ramp=clamp((t-.35)/d,0,1);
          const stopped=t>=stop-1e-6;
          drum.rotation.z=dir*TAU*(Math.min(.35,t)+d*(ramp-ramp*ramp/2))*1.92;
          press.visible=t>=.10;press.position.x=2.49+.22*(1-f);
          contact.visible=f===1;
          const nVal=stopped?2*c.F:c.N;
          if(Number.isFinite(nVal)){
            CAD.updateArrow3D(normal,p,[r+Math.min(1.25,.30+.54*nVal/2300),0,.84]);
          }
          normal.visible=contact.visible&&(!c.locked||stopped);
          friction.visible=contact.visible&&!c.locked&&!stopped;
          root.userData.brake={pivX,pivY,r,stop,locked:c.locked,stopped};
        }
        return {root,update,anchors(){return {drum:[-.85,.61,.32],shoe:[1.51,.38,.36],
          pivot:[pivX,pivY,.83],actuator:[2.08,a,.38]}}};
