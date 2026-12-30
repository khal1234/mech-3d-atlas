        // Fixed ligament at x>=0. Opposite face displacements vanish continuously at x=0.
        const front=ctx.cutaway?0:.70,depth=front+.70,midZ=(front-.70)*.5;
        const padH=y0-.78-(FLOOR_Y+.22);
        const stand=CAD.box(1.2,padH,depth*.9,'die',{bevel:.018});
        stand.position.set(.75,y0-.78-padH/2,midZ);
        const fixed=CAD.box(1.5,1.56,depth,'stock',{partId:'block'});
        fixed.position.set(.75,y0,midZ);root.add(stand,fixed);
        const pair=[1,-1].map(dir=>{
          const geo=new T.BoxGeometry(1.7,.78,depth,20,1,2);
          geo.translate(-.85,dir*.39,midZ);
          const obj=new T.Mesh(geo,CAD.makeMat(dir>0?0x67c3bd:0x337788));
          obj.position.y=y0;obj.name=dir>0?'upper-lip':'lower-lip';
          CAD.tag(obj,'block');
          const pos=geo.attributes.position,rest=pos.array.slice();
          const arrow=CAD.arrow3D([0,0,0],[1,0,0],0xe74430,{shaftR:.038,headLen:.16,headR:.090,partId:'modeArr'});
          const grip=CAD.box(.14,.42,.22,'dark',{bevel:0,partId:'block'});
          const ticks=[.35,.62,.89].map(u=>{
            const t=CAD.box(.046,.39,.022,'tool',{partId:'block'});root.add(t);return {t,u};
          });
          root.add(obj,arrow,grip);
          return {dir,obj,pos,rest,arrow,grip,ticks}
        });
        const trace=CAD.cyl(.018,.018,depth+.02,'tool',{axis:'z',partId:'crackFront'});
        trace.position.set(0,y0,midZ);root.add(trace);
        // Circle diameter depicts the corrected extent ahead of the tip, not a material cutout.
        const zone=new T.Mesh(new T.CircleGeometry(.5,64),new T.MeshBasicMaterial({color:0xf18d29,transparent:true,opacity:0.78,side:T.DoubleSide}));
        const zoneRing=new T.Mesh(new T.RingGeometry(.47,.505,64),new T.MeshBasicMaterial({color:0xfff3d1,transparent:true,opacity:0.85,side:T.DoubleSide}));
        zone.add(zoneRing);
        zone.name='mode-I-zone';CAD.tag(zone,'crackFront');root.add(zone);
        return {root,update(s){
          const c=fractureCalc(s),u=Math.sin(Math.PI*s.p)**2,amount=.49*c.dk/50*u;
          for(const {dir,obj,pos,rest,arrow,grip,ticks} of pair){
            const dx=c.modeIdx===2?-dir*amount:0,dy=c.modeIdx===1?dir*amount:0,dz=c.modeIdx===3?dir*amount:0;
            const gap=dir*.043;
            for(let j=0;j<pos.count;j++){
              const f=-rest[3*j]/1.7,fy=rest[3*j+1],g=f*(1-Math.abs(fy)/.78);
              pos.setXYZ(j,rest[3*j]+dx*f,fy+dy*f+gap*g,rest[3*j+2]+dz*f)
            }
            pos.needsUpdate=true;obj.geometry.computeVertexNormals();obj.geometry.computeBoundingBox();obj.geometry.computeBoundingSphere();
            for(const {t,u:f} of ticks){
              t.position.set((-1.7+dx)*f,y0+dir*.34+f*(dy+gap*(1-.34/.78)),front+.016+f*dz)
            }
            const fGrip=1.33/1.7;
            const x=-1.33+fGrip*dx,y=y0+dir*.44+fGrip*dy,z=front+.08+fGrip*dz;
            grip.position.set(-1.77+dx,y0+dir*.44+dy,midZ+dz);
            grip.rotation.z=0;
            grip.rotation.y=0;
            const loadScale=(0.35+0.65*(c.dk/50))*u;
            const start=[x,y,z],end=[x,y,z];
            if(c.modeIdx===1)end[1]+=.62*loadScale*dir;
            if(c.modeIdx===2){start[0]+=.42*loadScale*dir;end[0]-=.42*loadScale*dir}
            if(c.modeIdx===3){start[0]=end[0]=-1.78+dx;start[2]=midZ-.44*loadScale*dir+dz;end[2]=midZ+.44*loadScale*dir+dz}
            arrow.visible=u>1e-3;
            if(arrow.visible)CAD.updateArrow3D(arrow,start,end);
          }
          const r=(s.cutaway?c.rpStrain:c.rpStress)/5*u;
          zone.visible=c.modeIdx===1&&r>1e-3;
          if(zone.visible){zone.position.set(r/2,y0,front+.012);zone.scale.set(r,r,1);}
        },anchors(){return {block:[1.0,y0+.42,front],crackFront:[.04,y0,front+.03],modeArr:[-1.55,y0+1.16,front]}}};
      }
