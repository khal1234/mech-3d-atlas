        // Ray paths illustrate individual directions. F12 is still integrated over both entire faces.
        const rays=[];
        for(const sy of [-.17,0,.29,.48])for(const sz of [-.28,0,.28]){
          const geo=new T.BufferGeometry();
          geo.setAttribute('position',new T.BufferAttribute(new Float32Array(6),3));
          const mat=new T.LineBasicMaterial({transparent:true,opacity:.68,depthWrite:false});
          const line=new T.Line(geo,mat);
          line.frustumCulled=false;
          const dot=new T.Mesh(new T.SphereGeometry(.035,12,8),new T.MeshBasicMaterial());
          dot.name='ray tip';
          line.name='ray path';
          for(const child of [line,dot]){CAD.tag(child,'rays');root.add(child);}
          rays.push({sy,sz,geo,mat,dot,line});
        }
        plate1.name='emitter';plate2.name='receiver';
        const source=new T.Mesh(new T.SphereGeometry(.066,18,12),new T.MeshBasicMaterial({color:0xfff7c5}));
        CAD.tag(source,'rays');root.add(source);
        function update(state){
          const ph=finRadPhysics(state.params),p=clamp(state.p,0,1);
          const dist=ph.lw*plateSize,x1=-dist/2,x2=dist/2;
          // H is the clear gap. Each slab extends 0.14 behind its active surface.
          plate1.position.x=x1-.07;plate2.position.x=x2+.07;
          // 수신판(plate2) 색상과 발광을 형태계수 F12에 비례해 갱신 (H/W 슬라이더 연동)
          const heat=clamp(ph.F12*1.9,0,1);
          mat2.color.setHex(0x38bdf8).lerp(new T.Color(0xf97316),heat);
          mat2.emissive.setHex(0x0369a1).lerp(new T.Color(0xc2410c),heat);
          mat2.emissiveIntensity=.22+.45*heat;
          const high=p>=.5,step=Math.max(.18,2*p-(high?1:0));
          const y0=yMid+(high?.8:0);
          source.position.set(x1+.006,y0,0);
          for(const {sy,sz,mat,geo,dot,line} of rays){
            const hit=Math.abs(y0+sy*dist-yMid)<=plateSize/2+1e-9&&Math.abs(sz*dist)<=plateSize/2+1e-9;
            const lengthFactor=Math.hypot(1,sy,sz);
            const stop=dist+(hit?0:Math.min(.43,dist*.19));
            const x=Math.min(stop,step*dist*1.7/lengthFactor);
            const endpoint=new T.Vector3(x1+x,y0+sy*x,sz*x);
            const a=geo.attributes.position;
            a.setXYZ(0,x1,y0,0);a.setXYZ(1,endpoint.x,endpoint.y,endpoint.z);a.needsUpdate=true;
            const reached=x>=dist-1e-7;
            const color=!reached?0x087c8b:hit?0xeb7305:0x47627d;
            mat.color.setHex(color);mat.opacity=reached&&!hit?.41:.9;
            dot.material.color.setHex(color);
            dot.position.copy(endpoint);
            // Keep the marker outside both faces. Only the line itself contacts the boundary.
            dot.position.x=Math.min(x2-.036,dot.position.x);
            dot.visible=x>.036&&x<dist-.036;
            line.userData.arrived=reached&&hit;
          }
        }
