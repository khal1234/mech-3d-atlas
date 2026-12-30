        // A fixed cut through the cup exposes the front of the rotating inner ring.
        const isDB=ctx.variantId==='taperDB', rm=1.01, h=.31, bore=.43;
        const alpha=c.alpha, tan=Math.tan(alpha), sin=Math.sin(alpha), cos=Math.cos(alpha);
        const offset=isDB?rm*c.B/(2*c.rm):0;
        const shaft=CAD.cyl(bore,bore,isDB?3.8:2.6,'steelLight',{axis:'x',partId:'shaft'});
        root.add(shaft);
        // Grounded bearing test-stand baseplate and lower housing saddles (open top so cutaway stays clear)
        const baseTopY=-1.74;
        const basePlate=CAD.box(isDB?4.4:3.2,.18,2.8,'dark',{bevel:.03});
        basePlate.position.set(0,baseTopY-.09,0);
        root.add(basePlate);
        for(const sgn of (isDB?[-1,1]:[0])){
          const hx=offset*sgn;
          const rOut=1.415, rBore=1.422, rHsg=1.58, sW=.56;
          // Lower half semicircular cradle (local +Y->+X, so bottom is along -Y)
          const saddlePts=[];
          for(let i=0;i<=24;i++){
            const a=Math.PI+(i/24)*Math.PI;
            saddlePts.push([rBore*Math.cos(a),rBore*Math.sin(a)]);
          }
          saddlePts.push([rHsg,-.18],[rHsg,baseTopY],[-rHsg,baseTopY],[-rHsg,-.18]);
          const saddle=CAD.extrude(saddlePts,sW,'die',{bevel:.015});
          saddle.rotation.y=Math.PI/2;
          saddle.position.set(hx,0,0);
          root.add(saddle);
        }
        const cages=[], rows=[], cupCut=ctx.cutaway;
        const balls=!isDB, rad=balls?.165:.145, stations=balls?[1]:[-1,1];
        // At the nominal outer contact, the normal passes through the roller center.
        // Continue both raceways to the same apex. At zero angle use the parallel limit.
        const beta=balls?0:Math.atan(rad*sin/rm), delta=alpha-beta;
        const outerR=x=>rm+x*tan;
        const innerR=x=>rm-2*rad/(cos*(1+2*rad*sin*tan/rm-(rad*sin/rm)**2))+x*Math.tan(alpha-2*beta);
        const ca=.012, arc=rad+ca;
        function profile(sign,outer){
          const points=[], add=(x,r)=>points.push([r,x*sign]);
          if(outer)add(-h,1.415);else add(-h,bore);
          if(balls){
            const d=outer?1:-1, cx=ca*sin*d, cy=rm-ca*cos*d;
            const side=x=>cy+d*Math.sqrt(Math.max(0,arc*arc-(x-cx)**2));
            add(-h,side(cx-.122));
            for(let i=0;i<=48;i++)add(cx+.122*(i/24-1),side(cx+.122*(i/24-1)));
            add(h,side(cx+.122));
          }else for(const x of [-h,h])add(x,(outer?outerR:innerR)(x));
          add(h,outer?1.415:bore);
          if(outer===(sign===1))points.reverse();
          points.push(points[0]);
          return points;
        }
        for(const sign of stations){
          const x=offset*sign, xa=x+sign*rm*tan;
          for(const outside of [false,true]){
            const open=outside&&cupCut;
            const ring=CAD.lathe(profile(sign,outside),outside?'die':'stock',{axis:'x',segs:96,
              phiStart:open?Math.PI*.53:0,phiLength:open?Math.PI*.94:TAU,partId:outside?'outer':'inner'});
            ring.position.x=x;root.add(ring);
          }
          const cage=new T.Group();cage.position.x=x;root.add(cage);
          const count=balls?10:12;
          const xc=balls?0:rad*sin, rc=balls?rm:rm-rad*cos;
          const half=.162;
          for(let i=0;i<count;i++){
            const holder=new T.Group();holder.rotation.x=TAU*i/count;
            // A cylinder section is normal to the roller axis, not to either race.
            const r0=rad/Math.cos(beta);
            const a=r0+half*Math.tan(beta), b=r0-half*Math.tan(beta);
            const el=balls?new T.Mesh(new T.SphereGeometry(rad,32,22),CAD.mat.tool):
              new T.Mesh(new T.CylinderGeometry(a,b,half*2,40),CAD.mat.tool);
            el.rotation.z=-sign*(Math.PI/2-delta);
            el.position.set(xc*sign,rc,0);el.userData.partId='roller';
            holder.add(el);cage.add(holder);
          }
          cages.push(cage);
          const contact=balls?[x-rad*sin,rm+rad*cos]:[x,rm];
          const rgb=sign===1?0x007478:0xd05b00;
          // An axial-section overlay. It represents a force line, not a shaft member.
          const axisPt=[xa,0,0], upper=[xa-sign*1.51*tan,1.51,0];
          const axisLine=makeLine([axisPt,upper],rgb,true);
          axisLine.traverse(o=>{if(o.material){o.material.depthTest=false;o.material.depthWrite=false;o.material.transparent=true;o.renderOrder=31}});
          CAD.tag(axisLine,'coneLine');root.add(axisLine);
          for(const p of [axisPt,[...contact,0]]){
            const mark=new T.Mesh(new T.SphereGeometry(.055,12,10),new T.MeshBasicMaterial({color:rgb,transparent:true,depthTest:false,depthWrite:false}));
            mark.position.set(...p);mark.renderOrder=32;CAD.tag(mark,'coneLine');root.add(mark);
          }
          rows.push({x,xa,sign,xc,rc,half,contact,outer:profile(sign,true),inner:profile(sign,false)});
        }
        root.userData.contact={rm,alpha,beta,delta,rows,rad,offset};
        const stripe=CAD.box(isDB?3.72:2.5,.009,.04,'tool',{partId:'shaft'});
        stripe.rotation.z=Math.PI/2;stripe.position.x=-(bore+.0045);shaft.add(stripe);
        const frArr=CAD.arrow3D([0,2.2,0],[0,1.46,0],0xf97316,{shaftR:.045,headR:.11});
        const x0=isDB?1.94:1.34;
        const faArr=CAD.arrow3D([x0+Math.max(.06,c.faFr*.72),0,0],[x0,0,0],0xef4444,{shaftR:.04,headR:.105});
        faArr.visible=c.faFr>0;root.add(frArr,faArr);
        function update(state){
          shaft.rotation.x=state.p*TAU;
          const pitchR=balls?rm:rm-rad*cos;
          const speed=.5*(1-rad*cos/pitchR);
          cages.forEach(cg=>cg.rotation.x=state.p*TAU*speed);
        }
        return {root,update,anchors(){
          const group=cages[cages.length-1], p=group.rotation.x, n=group.children.length;
          const a=p+Math.round((Math.PI*.50-p)*n/TAU)*TAU/n;
          const row=rows[rows.length-1];
          return {shaft:[isDB?-1.65:-1.05,.40,0],inner:[-offset,.46,.46],
            outer:[offset,1.30,-.42],roller:[offset+row.xc,row.rc*Math.cos(a),row.rc*Math.sin(a)],
            coneLine:[row.xa,0,0]};
        }};
