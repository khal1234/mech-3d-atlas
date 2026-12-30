      // Open fracture face on a specimen. Coordinates are millimetres divided by 4.
      const R=1.25,Z=.62,origin=y0-R;
      const shaft=CAD.cyl(R,R,1.66,'stock',{axis:'z',radialSegs:120,partId:'block'});
      shaft.position.set(0,y0,Z-.83);root.add(shaft);
      const bottom=FLOOR_Y+.22;
      const base=CAD.box(1.58,origin-bottom,1.58,'die',{bevel:.03,partId:'block'});
      base.position.set(0,(bottom+origin)*.5,-.22);root.add(base);
      for(const sign of [-1,1]){
        const stop=CAD.box(.24,.16,1.37,'dark',{partId:'block'});
        stop.position.set(sign*.895,origin+.006,-.22);root.add(stop);
      }
      // A ray at angle theta from the surface origin travels 2 R sin(theta) to the far edge.
      const n=144;
      function strip(name,col,z,id='crackFront'){
        const g=new T.BufferGeometry(),pos=new T.BufferAttribute(new Float32Array(6*(n+1)),3);
        g.setAttribute('position',pos);
        const idx=[];
        for(let j=0;j<n;j++){const k=j*2;idx.push(k,k+1,k+2,k+1,k+3,k+2)}
        g.setIndex(idx);
        const mesh=new T.Mesh(g,new T.MeshStandardMaterial({color:col,side:T.DoubleSide,metalness:.13,roughness:.54}));
        mesh.name=name;mesh.frustumCulled=false;mesh.position.set(0,origin,Z+z);
        CAD.tag(mesh,id);root.add(mesh);
        return (lo,hi,active=true)=>{
          mesh.visible=active&&hi>lo;
          if(!mesh.visible)return;
          for(let j=0;j<=n;j++){
            const a=Math.PI*j/n,c=Math.cos(a),s=Math.sin(a),cap=2*R*s;
            for(const [k,d] of [[0,lo],[1,hi]]){
              const r=Math.min(d,cap);
              pos.setXYZ(j*2+k,r*c,r*s,0);
            }
          }
          pos.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere();
        };
      }
      const initial=strip('starter',0x1f3244,.003);
      const fatigue=strip('fatigue-zone',0x117f82,.003);
      const final=strip('overload-zone',0xbc5b33,.003);
      const active=strip('active-front',0xffce52,.008);
      const marks=Array.from({length:4},(_,i)=>strip('arrest-'+i,0x93ece0,.005));
      const dot=new T.Mesh(new T.SphereGeometry(.043,16,12),CAD.makeMat(0xffcf43));
      CAD.tag(dot,'crackFront');root.add(dot);
      const key=CAD.box(.066,.066,.066,'tool',{partId:'modeArr'});
      key.position.set(0,origin,Z+.04);root.add(key);
      const gaugeStandH=origin-bottom;
      const gaugeStand=CAD.box(.12,gaugeStandH,.14,'die',{bevel:.012,partId:'modeArr'});
      gaugeStand.position.set(1.47,bottom+gaugeStandH*.5,Z);root.add(gaugeStand);
      const gaugeFoot=CAD.box(.30,.045,.30,'dark',{bevel:.008,partId:'modeArr'});
      gaugeFoot.position.set(1.47,bottom+.0225,Z);root.add(gaugeFoot);
      const gauge=CAD.box(.035,2*R,.032,'dark',{partId:'modeArr'});
      gauge.position.set(1.47,y0,Z);root.add(gauge);
      for(let k=0;k<=10;k++){
        const w=k%5===0?.18:.09,tick=CAD.box(w,.019,.024,'dark',{partId:'modeArr'});
        tick.position.set(1.45+w/2,origin+k*.25,Z);root.add(tick);
      }
      const marker=CAD.box(.26,.048,.072,'tool',{partId:'modeArr'});
      marker.position.set(1.50,0,Z+.046);root.add(marker);
      return {root,
        update(s){
          const c=fractureCalc(s);
          const cyc=Number.isFinite(c.cycles)?c.cycles:Math.round(4000*CAD.clamp(s.p/.72));
          const advMM=Number.isFinite(c.advanceMM)?c.advanceMM:cyc*(c.dadN_nm||0)/1e6;
          // Paris 가속 적분 형태(da/dN ∝ a^1.5)를 유지하면서 최종 진전량 advMM 에 정규화
          const aFrac=t=>Math.pow(CAD.clamp(t,0,1),1.55);
          const a=.25+Math.min(2*R-.25,advMM/4);
          initial(0,.25);fatigue(.25,a);
          active(Math.max(0,a-.026),a);
          const load=CAD.smooth(s.p,.8,.96);
          final(a,a+load*(2*R-a),load>0);
          const maxAdv=Math.min(2*R-.25,4000*(c.dadN_nm||0)/4e6);
          marks.forEach((paint,i)=>{
            const N=800*(i+1),pos=.25+maxAdv*aFrac(N/4000);
            paint(Math.max(.25,pos-Math.min(.012,.33*(pos-.25)/(i+1))),pos,cyc>=N&&pos<=a+1e-6);
          });
          dot.position.set(0,origin+a,Z+.048);marker.position.y=origin+a;
          root.userData.front={cycles:cyc,advanceMM:advMM,radius:a,load};
        },
        anchors(){return {block:[-1.18,y0,-.35],crackFront:[0,dot.position.y,Z+.07],modeArr:[1.55,marker.position.y,Z+.06]}}
      };
