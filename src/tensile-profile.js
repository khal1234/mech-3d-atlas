        // Axisymmetric gauge with fixed material stations and constant volume.
        // Area outside the neck is held at its value at the force maximum.
        function gauge(q){
          const n=36,outer=1/(1+Math.min(q.e,.14)),inner=q.areaRatio;
          const sample=w=>{
            const pts=[new T.Vector2(.38*Math.sqrt(inner),0)];
            for(let j=1;j<=n;j++){
              const a=pts.at(-1),v=j/n;
              const r=.38*Math.sqrt(outer+(inner-outer)*Math.exp(-((v/w)**2)));
              // The volume of an axisymmetric frustum fixes the length of this station.
              const dz=3*.38**2*(1.2/n)/(a.x*a.x+a.x*r+r*r);
              pts.push(new T.Vector2(r,a.y+dz))
            }
            return pts
          };
          if(inner===outer)return sample(.5);
          let lo=.001,hi=2;
          for(let k=0;k<25;k++){
            const w=(lo+hi)/2;
            if(sample(w).at(-1).y<1.2*(1+q.e))lo=w;else hi=w
          }
          return sample((lo+hi)/2)
        }
        const paint=[-1,1].map(sign=>{
          const m=new T.Mesh(new T.TorusGeometry(1,.042,10,56),new T.MeshStandardMaterial({color:0x126591,roughness:.65}));
          m.rotation.x=Math.PI/2;m.userData.noCollision=true;root.add(m);
          return m
        });
        function shape(stations,half){
          const bottom=stations.map(a=>new T.Vector2(a.x,-a.y)).reverse();
          // A single continuous outer surface avoids a false parting line before rupture.
          if(!half)return new T.LatheGeometry([...bottom,...stations.slice(1)],56);
          const r=stations[0].x,lip=.31*r;
          const face=[new T.Vector2(0,lip),new T.Vector2(r-lip,lip),new T.Vector2(r,0)];
          return new T.LatheGeometry(half>0?[...face,...stations]:[...bottom,...face.reverse()],56);
        }
        const mSpec=makeDynMat(0x91abc5,{metalness:.46,roughness:.41});
        const sTop=new T.Mesh(new T.BufferGeometry(),mSpec);
        const sBot=new T.Mesh(new T.BufferGeometry(),mSpec);
        CAD.tag(sBot,'specimen');CAD.tag(sTop,'specimen');
        root.add(sBot,sTop);
        Object.assign(anim,{specTop:sTop,specBot:sBot,shape,gauge,paint,mSpec});
