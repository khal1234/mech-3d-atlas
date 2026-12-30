/* Single-start spur hobbing. Dimensions are scene units. Y is the blank axis.
 * The stock mesh stores the smallest radius swept by actual leading edges,
 * indexed in blank coordinates. No completion morph or per-ring depth ramp. */
(function () {
  'use strict';
  window.demos = window.demos || {};
  window.demos.hob = function () {
    const T = window.THREE, tau = 2 * Math.PI, root = new T.Group();
    const clamp = x => Math.min(1, Math.max(0, x));
    const smooth = x => (x = clamp(x), x * x * (3 - 2 * x));
    const mix = (a,b,f) => a + (b-a)*f;
    const material = (color, metalness=.47, roughness=.34) =>
      new T.MeshStandardMaterial({color, metalness, roughness});
    const navy = material(0x172f4b), slate = material(0x425e77),
          steel = material(0x8ba5b8), light = material(0xd2dfea),
          dark = material(0x0d2236), yellow = material(0xffb632,.45,.25),
          bronze = material(0xb26415,.52), teal = material(0x03a699);
    const group = (parent, name, x=0, y=0, z=0) => {
      const g = new T.Group(); g.name=name; g.position.set(x,y,z); parent.add(g); return g;
    };
    function mesh(parent, geo, mat, x=0, y=0, z=0) {
      const m = new T.Mesh(geo, mat); m.position.set(x,y,z);
      m.castShadow = m.receiveShadow = true; parent.add(m); return m;
    }
    function cylinder(parent,r,h,y,mat,top=r) {
      return mesh(parent,new T.CylinderGeometry(top,r,h,80),mat,0,y,0);
    }
    function axle(parent,r,h,z,mat) {
      const m = mesh(parent,new T.CylinderGeometry(r,r,h,56),mat,0,0,z);
      m.rotation.x = Math.PI/2; return m;
    }
    const Z = 16, mod = .15, pitchR = Z*mod/2, outside = pitchR+mod, half = .40;
    const toolPitchR = .56, toolTip = toolPitchR + 1.25*mod, core = .35;
    const sinL = -mod/(2*toolPitchR), cosL = Math.sqrt(1-sinL*sinL);
    const lead = Math.PI*mod/cosL, spacing = pitchR+toolPitchR;
    const flutes = 8, step = tau/flutes, turns = 4, maxAngle = turns*Z*tau;
    const height = rev => rev < .55 ? mix(1.22,half,rev/.55)
      : mix(half,-half,clamp((rev-.55)/2.45));
    // Machine bed, isolated rotary spindle and engraved indexing disk.
    const table = group(root,'Rotary spindle');
    cylinder(root,1.08,.25,-1.155,navy,1.05);
    cylinder(root,1.05,.07,-.995,slate);
    cylinder(table,1.03,.18,-.87,steel);
    cylinder(table,1.03,.04,-.76,light,.99);
    cylinder(table,.84,.23,-.625,slate);
    cylinder(table,.92,.11,-.455,steel);
    for(let k=0;k<64;k++){
      const a=k*tau/64;
      const mark = mesh(table,new T.BoxGeometry(.014,k%4?.04:.104,.008),
        k===0?yellow:navy,1.03*Math.sin(a),-.8-(k%4?.02:.052),1.03*Math.cos(a));
      mark.rotation.y = a;
    }
    // A face clamp bears on the upper cap. No hidden through-shaft in the solid.
    const cap = group(table,'Face clamp',0,half,0);
    cylinder(cap,.52,.05,.025,slate);
    cylinder(cap,.47,.065,.0825,steel,.43);
    cylinder(cap,.22,.09,.16,navy);
    cylinder(cap,.22,.025,.2175,light,.19);
    for(let k=0;k<6;k++){
      const a=tau*k/6, b=group(cap,'Socket',.335*Math.cos(a),.115,.335*Math.sin(a));
      cylinder(b,.049,.012,.006,dark);
      mesh(b,new T.CylinderGeometry(.028,.028,.008,6),steel,0,.016,0);
    }
    mesh(cap,new T.BoxGeometry(.10,.015,.044),yellow,.36,.13,.126).rotation.y=-.34;
    const head = group(root,'Carriage'), tilted = group(head,'Lead angle');
    // Rigid swivel mounting plate bridging hobSaddle front (z=-2.02) flush to tilted hob housing (z=-1.98)
    mesh(head,new T.BoxGeometry(.62,.56,.04),slate,0,0,-2.00);
    axle(head,.42,.04,-2.00,steel);
    tilted.rotation.x = -Math.asin(sinL);
    const rotor = group(tilted,'Hob');
    axle(rotor,.17,3.33,-.18,steel);
    axle(rotor,core,2.46,0,navy);
    for(const sign of [-1,1]) {
      axle(rotor,.31,.09,1.275*sign,slate);
      axle(rotor,.245,.04,1.34*sign,light);
    }
    axle(rotor,.235,.11,1.415,navy);
    axle(rotor,.13,.03,1.478,yellow);
    axle(rotor,.07,.025,1.50,dark);
    mesh(rotor,new T.BoxGeometry(.082,.034,.012),yellow,.182,0,1.475);
    axle(tilted,.39,.58,-1.69,navy);
    axle(tilted,.415,.08,-1.45,steel);
    axle(tilted,.425,.05,-1.58,teal);
    // Axial rack profile on each flute. Adjacent rows differ by 1/8 lead.
    const tanP = Math.tan(Math.PI/9);
    const width = r => (Math.PI*mod/4 - (r-toolPitchR)*tanP)/cosL;
    const profile = [[-.189,core-.009],[-width(toolTip-.017),toolTip-.017],
      [-width(toolTip)+.008,toolTip],[width(toolTip)-.008,toolTip],
      [width(toolTip-.017),toolTip-.017],[.189,core-.009]];
    const points=[];
    for(let j=1;j<profile.length;j++){
      const [l,r] = profile[j-1], [l1,r1] = profile[j];
      const count=Math.ceil(Math.hypot(l1-l,r1-r)/.008);
      for(let n=0;n<count;n++)points.push([mix(l,l1,n/count),mix(r,r1,n/count)]);
    }
    const edges=[];
    for(let i=0;i<flutes;i++){
      const a=i*step;
      for(let k=-3;k<=3;k++){
        const centre=(k+i/flutes)*lead;
        if(Math.abs(centre)>1.055)continue;
        edges.push({a,centre});
        // A swept trapezoidal cutter segment with radial clearance behind the lip.
        const body=[],lip=[];
        function quad(dst,A,B,C,D){dst.push(...A,...B,...C,...A,...C,...D)}
        const at=(j,d)=>{
          const [z,r]=profile[j], t=a-d;
          const radius=r-(r-core)*d*.32;
          return [-radius*Math.cos(t),-radius*Math.sin(t),centre+z-d*lead/tau];
        };
        const last=profile.length-1, arc=.40;
        for(let j=0;j<last;j++){
          for(let m=0;m<5;m++){
            const u=m*arc/5,v=(m+1)*arc/5;
            quad(m===0?lip:body,at(j,u),at(j+1,u),at(j+1,v),at(j,v));
          }
        }
        for(let j=1;j<last;j++){
          lip.push(...at(0,0),...at(j,0),...at(j+1,0));
          body.push(...at(0,arc),...at(j+1,arc),...at(j,arc));
        }
        for(const [v,mat] of [[body,bronze],[lip,yellow]]){
          const g=new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(v,3));
          g.computeVertexNormals(); mat.side=T.DoubleSide;
          mesh(rotor,g,mat).name='Cutting tooth';
        }
      }
    }
    // Stock is a closed radial mesh. Duplicate cap vertices keep the end faces flat.
    const N=Z*40, M=40, slots=(M+1)*N, vertices=slots+2*(N+1);
    const geo=new T.BufferGeometry(), xyz=new Float32Array(vertices*3), rgb=new Float32Array(vertices*3), index=[];
    const silver=new T.Color(0xc6d3de), machined=new T.Color(0x16b9ac), rootColor=new T.Color(0x087c83);
    const dx=[],dz=[];
    for(let i=0;i<N;i++){
      dx.push(Math.cos(tau*i/N)); dz.push(Math.sin(tau*i/N));
      const j=(i+1)%N;
      for(let l=0;l<M;l++){
        const a=l*N+i,b=l*N+j;
        index.push(a,a+N,b,b,a+N,b+N);
      }
      const lo=slots,hi=slots+N+1;
      index.push(lo+N,lo+i,lo+j,hi+N,hi+j,hi+i);
    }
    geo.setAttribute('position',new T.BufferAttribute(xyz,3));
    geo.setAttribute('color',new T.BufferAttribute(rgb,3));geo.setIndex(index);
    const stock=mesh(table,geo,new T.MeshStandardMaterial({vertexColors:true,metalness:.39,roughness:.34}));
    stock.name='Solid blank';
    // Sweep cutting lips through the blank in stock space. Deposit a sample in
    // the four corners of its cell; this is a conservative discretization, not
    // an involute formula. Replaying the recorded minima also handles scrubbing.
    const ticks = turns*Z*flutes*64, offsets=new Uint32Array(ticks+2);
    const keys=[],cuts=[],radius=new Float32Array(slots);
    radius.fill(outside);
    function remove(j,r) {
      if(r<radius[j]-.0001){radius[j]=r; keys.push(j); cuts.push(r)}
    }
    for(let tick=0;tick<=ticks;tick++){
      const angle=tick*maxAngle/ticks, rev=angle/(tau*Z), h=height(rev);
      offsets[tick]=keys.length;
      for(const edge of edges){
        const a=edge.a+angle, ca=Math.cos(a), sa=Math.sin(a);
        if(ca<(spacing-outside)/toolTip)continue;
        for(const [u,r] of points){
          const x=spacing-ca*r;
          if(x>outside)continue;
          const axial=edge.centre+u;
          const y=h+sinL*axial-cosL*r*sa;
          if(y < -half || y>half)continue;
          const z=cosL*axial+sinL*r*sa;
          const depth=Math.sqrt(x*x+z*z)-.003;
          if(depth>=outside)continue;
          const col=Math.floor((Math.atan2(z,x)+angle/Z)*N/tau+N)%N;
          const row=Math.min(M-1,Math.floor((y+half)*M/(2*half)));
          const j=row*N+col, k=row*N+(col+1)%N;
          remove(j,depth); remove(j+N,depth);remove(k,depth); remove(k+N,depth);
        }
      }
    }
    offsets[ticks+1]=keys.length;
    const indices=new Uint16Array(keys), depths=new Float32Array(cuts);
    keys.length=cuts.length=0;
    let prev=-1;
    function paint(tick){
      if(prev===tick)return;
      if(prev<0||prev>tick){radius.fill(outside);prev=-1}
      for(let j=offsets[prev+1];j<offsets[tick+1];j++)radius[indices[j]]=depths[j];
      prev=tick;
      for(let l=0;l<=M;l++){
        const y=mix(-half,half,l/M);
        for(let i=0;i<N;i++){
          const j=N*l+i, r=radius[j], d=clamp((outside-r)/.32);
          const x=dx[i]*r,z=dz[i]*r;
          const hue=d<.002?silver:machined;
          xyz[3*j]=x;xyz[3*j+1]=y;xyz[3*j+2]=z;
          rgb[3*j]=mix(hue.r,rootColor.r,d);
          rgb[3*j+1]=mix(hue.g,rootColor.g,d);
          rgb[3*j+2]=mix(hue.b,rootColor.b,d);
          if(l===0||l===M){
            const c=slots+(l===0?0:N+1)+i;
            xyz[3*c]=x;xyz[3*c+1]=y;xyz[3*c+2]=z;
            silver.toArray(rgb,3*c);
          }
        }
      }
      for(const i of [slots+N,slots+2*N+1]){
        xyz[3*i+1]=i===slots+N?-half:half;
        silver.toArray(rgb,3*i);
      }
      geo.attributes.position.needsUpdate=true;geo.attributes.color.needsUpdate=true;
      geo.computeVertexNormals();
    }
    // Slow the first engagement, freeze the same physical tick and resume.
    const steps=[{at:0,label:'동기 회전'},{at:.20,label:'첫 절삭'},{at:.43,label:'날과 홈'},{at:.75,label:'치폭 관통'}];
    const viewKeys=[
      [0,[-2.45,3.8,6.3],[.42,.30,0],4.8],
      [.18,[.66,4.8,6.3],[.95,.62,.04],3.62],
      [.38,[2.1,2.95,6.5],[1.21,.31,.08],2.65],
      [.54,[2.1,2.95,6.5],[1.21,.31,.08],2.65],
      [.73,[.03,.70,6.5],[.81,.02,0],3.0],
      [.84,[-2.2,2.35,6.2],[.45,-.1,0],3.83],
      [1,[.53,4.6,6.3],[.75,.04,0],5.08]
    ];
    function view(t){
      let k=1; while(k<viewKeys.length-1&&viewKeys[k][0]<t)k++;
      const a=viewKeys[k-1], b=viewKeys[k], v=smooth((t-a[0])/(b[0]-a[0]));
      const arr=j=>a[j].map((x,i)=>mix(x,b[j][i],v));
      return {pos:arr(1),target:arr(2),span:mix(a[3],b[3],v)};
    }
    function update(t){
      t=clamp(t);
      const hold=t>=.43&&t<=.53;
      const n=t<.20 ? .34*t/.20 : t<.43 ? mix(.34,1.25,(t-.20)/.23)
        : hold ? 1.25 : t<.75 ? mix(1.25,2.82,(t-.53)/.22)
          : t<.91 ? mix(2.82,4,(t-.75)/.16) : 4;
      const retract=smooth((t-.91)/.085)*.68;
      const tick=Math.floor(n*ticks/turns+1e-8);
      const rotation=tick*maxAngle/ticks;
      head.position.set(spacing+retract,height(n),0);
      rotor.rotation.z=rotation;
      table.rotation.y=rotation/Z;
      paint(tick);
      const phase=t<.2?0:t<.43?1:t<.75?2:3;
      const edge=[hold?spacing-toolTip:t<.34?1.31:1.14,clamp((height(n)+half)/(2*half))*2*half-half,0];
      const anchor=t<.2?[spacing-.44,height(n)+.14,.57]:
          t>=.91?[outside*Math.cos(Math.PI/Z),half,outside*Math.sin(Math.PI/Z)]:edge;
      const tag=t<.2?'호브':t>=.91?'치형':hold?'절삭점':'절삭부';
      const title=['한 줄 호브와 원통 소재','지나간 자리에 남는 홈','한 피치씩 이어지는 절삭','치폭 끝까지 이어진 이'][phase];
      const text=t<.20?'금빛 날이 나선 모양으로 배열되어 있습니다. 호브가 돌며 원통 윗부분으로 내려옵니다.':
        t<.43?'절삭날이 지나간 부분부터 은색 소재에 청록색 홈이 생깁니다.':
        hold?'맞물린 날의 끝은 홈 바닥을, 양 옆은 이의 옆면을 깎습니다.':
        t<.75?'호브가 한 바퀴 돌 때마다 소재는 한 피치인 22.5°씩 돌아갑니다.':
        t<.91?'호브가 아래쪽 끝에 도달한 뒤에도 소재는 한 바퀴 더 돌아 남은 부분을 깎습니다.':
        '호브가 옆으로 물러나면 소재의 전체 둘레에 이어진 열여섯 개의 이를 볼 수 있습니다.';
      return {...view(t),anchor,tag,title,text,phase,hold,value:'호브 '+(n*Z).toFixed(1)+'회전 · 소재 '+n.toFixed(2)+'회전'};
    }
    update(0);
    return {root,steps,duration:20,update};
  };
})();

