/* 기계공작법 — 주조·압연·단조·압출·판재·적층제조 3D 원리 장면 10종 (공개 배포용) */
(function () {
  'use strict';
  const T = window.THREE;
  const CAD = window.CAD;
  const SVG = window.SVG2D;
  const lerp = CAD.lerp;
  const clamp = CAD.clamp;
  const smooth = CAD.smooth;
  const TAU = CAD.TAU;

  const FLOOR_Y = -2.2;

  function makeBase(w, d, h, yFloor) {
    const bh = h || 0.24;
    const fy = yFloor === undefined ? FLOOR_Y : yFloor;
    const b = CAD.box(w, bh, d, 'dark', { bevel: 0.03 });
    b.position.y = fy + bh / 2;
    return b;
  }

  function makeCol(r, h, x, z, yBot, matName) {
    const m = CAD.cyl(r, r, h, matName || 'die', { radialSegs: 20 });
    m.position.set(x, yBot + h / 2, z);
    return m;
  }

  function makeDynMat(hex, opts) {
    return new T.MeshStandardMaterial(Object.assign({
      color: hex,
      metalness: 0.35,
      roughness: 0.38,
      side: T.DoubleSide
    }, opts || {}));
  }

  function safeNum(v, fallback) {
    return Number.isFinite(v) ? v : fallback;
  }

  const PI = Math.PI;
  function shop(root) {
    const add=(m,x,y,z,g)=>{m.position.set(x,y,z); (g||root).add(m); return m};
    const group=(x=0,y=0,z=0,g)=>add(new T.Group(),x,y,z,g);
    const b=(id,x,y,z,w,h,d,col,g)=>add(CAD.box(w,h,d,col,{partId:id,edges:false}),x,y,z,g);
    const c=(id,x,y,z,r,len,axis,col,g)=>add(CAD.cyl(r,r,len,col,{partId:id,radialSegs:48,edges:false,axis}),x,y,z,g);
    const a=(id,u,v,col=0x5ffae2,g)=>{const m=CAD.arrow3D(u,v,col,{partId:id,shaftR:.032,headR:.082,headLen:.175});(g||root).add(m);return m};
    const pin=(id,x,y,z,r,col,g)=>{const m=new T.Mesh(new T.SphereGeometry(r,18,12),typeof col==='string'?CAD.mat[col]:col);CAD.tag(m,id);return add(m,x,y,z,g)};
    return {add,group,b,c,a,pin}
  }
  function bounds(mesh,x0,x1,y0,y1,z0,z1) {
    mesh.visible=x1-x0>.0001&&y1-y0>.0001&&z1-z0>.0001;
    mesh.position.set((x0+x1)/2,(y0+y1)/2,(z0+z1)/2);
    mesh.scale.set(Math.max(.0001,x1-x0),Math.max(.0001,y1-y0),Math.max(.0001,z1-z0))
  }
  // Reuse indexed vertices when a metal surface changes shape. There is no allocation of GPU objects per frame.
  function skin(parent,id,mat,nu,nv){
    const geo=new T.BufferGeometry(),data=new T.BufferAttribute(new Float32Array((nu+1)*(nv+1)*3),3),idx=[];
    for(let i=0;i<nv;i++)for(let j=0;j<nu;j++){const k=i*(nu+1)+j;idx.push(k,k+1,k+nu+2,k,k+nu+2,k+nu+1)}
    geo.setAttribute('position',data);geo.setIndex(idx);
    const m=new T.Mesh(geo,mat);m.frustumCulled=false;CAD.tag(m,id);parent.add(m);
    const upd=(f,shown=true)=>{
      m.visible=shown;if(!shown)return;
      for(let i=0;i<=nv;i++)for(let j=0;j<=nu;j++){let t=f(j/nu,i/nv,j,i);data.setXYZ(i*(nu+1)+j,t[0],t[1],t[2])}
      data.needsUpdate=true;geo.computeVertexNormals();geo.computeBoundingSphere()
    };
    upd.mesh=m;
    return upd
  }
  function shell(parent,id,mat,axis,cut,n=72){
    const draw=skin(parent,id,mat,n,4),sides=cut?[skin(parent,id,mat,1,1),skin(parent,id,mat,1,1)]:[];
    const point=(x,r,a)=>axis==='x'?[x,r*Math.cos(a),r*Math.sin(a)]:[r*Math.cos(a),x,r*Math.sin(a)];
    return (x0,x1,ri,ro)=>{
      const show=x1-x0>.0003&&ro-ri>.0003;
      draw((u,v,j,i)=>point(i===1||i===2?x1:x0,i===2||i===3?ri:ro,cut?PI*(1+u):TAU*u),show);
      sides.forEach((surface,i)=>surface((u,v)=>point(lerp(x0,x1,u),lerp(ri,ro,v),i?PI:TAU),show))
    }
  }
  function makeLadleFluid(parent,id,mat,cfg){
    const {cx,cz=0,r,yBot,yTop,cut,fill0=0.76}=cfg;
    const yInit=lerp(yBot,yTop,fill0),lipX=cx+r,theta0=Math.atan((yTop-yInit)/r);
    const topSkin=skin(parent,id,mat,28,8);
    const backSkin=skin(parent,id,mat,28,1);
    const botSkin=skin(parent,id,mat,28,6);
    const cutSkin=cut?skin(parent,id,mat,28,1):null;
    const frontSkin=cut?null:skin(parent,id,mat,28,1);
    const hideAll=()=>{
      topSkin(()=>[0,0,0],false);backSkin(()=>[0,0,0],false);botSkin(()=>[0,0,0],false);
      if(cutSkin)cutSkin(()=>[0,0,0],false);
      if(frontSkin)frontSkin(()=>[0,0,0],false);
    };
    return {
      theta0,
      update(theta,pouring,empty){
        if(empty){hideAll();return}
        const th=clamp(theta,0,1.48),t=Math.tan(th);
        const ySurf=x=>pouring?(yTop+(x-lipX)*t):(yInit+(x-cx)*t);
        const xDry=t>1e-4?(pouring?(lipX-(yTop-yBot)/t):(cx-(yInit-yBot)/t)):(cx-r-1);
        const xMin=Math.max(cx-r,xDry);
        if(xMin>=lipX-0.005){hideAll();return}
        const sampleAt=u=>{
          const x=lerp(xMin,lipX,u),dx=x-cx;
          const zHalf=Math.sqrt(Math.max(0,r*r-dx*dx));
          return [x,clamp(ySurf(x),yBot,yTop),cz-zHalf,cut?cz:(cz+zHalf)];
        };
        topSkin((u,v)=>{const [x,h,z0,z1]=sampleAt(u);return [x,h,lerp(z0,z1,v)]},true);
        botSkin((u,v)=>{const [x,,z0,z1]=sampleAt(u);return [x,yBot,lerp(z0,z1,v)]},true);
        backSkin((u,v)=>{const [x,h,z0]=sampleAt(u);return [x,lerp(yBot,h,v),z0]},true);
        if(cutSkin)cutSkin((u,v)=>{const [x,h]=sampleAt(u);return [x,lerp(yBot,h,v),cz]},true);
        if(frontSkin)frontSkin((u,v)=>{const [x,h,,z1]=sampleAt(u);return [x,lerp(yBot,h,v),z1]},true);
      }
    };
  }
  function makeConeFill(parent,id,mat,cfg){
    const {x=0,yBot,yTop,rBot,rTop,cut}=cfg;
    const wallSkin=skin(parent,id,mat,40,1);
    const topSkin=skin(parent,id,mat,40,1);
    const cutSkin=cut?skin(parent,id,mat,1,1):null;
    const hideAll=()=>{
      wallSkin(()=>[0,0,0],false);topSkin(()=>[0,0,0],false);
      if(cutSkin)cutSkin(()=>[0,0,0],false);
    };
    return f=>{
      const q=clamp(f,0,1);
      if(q<=0.002){hideAll();return}
      const yNow=lerp(yBot,yTop,q),rNow=lerp(rBot,rTop,q);
      wallSkin((u,v)=>{const a=cut?PI*(1+u):TAU*u,rr=lerp(rBot,rNow,v);return [x+rr*Math.cos(a),lerp(yBot,yNow,v),rr*Math.sin(a)]},true);
      topSkin((u,v)=>{const a=cut?PI*(1+u):TAU*u,rr=rNow*v;return [x+rr*Math.cos(a),yNow,rr*Math.sin(a)]},true);
      if(cutSkin)cutSkin((u,v)=>{const rr=lerp(rBot,rNow,v);return [x+lerp(-rr,rr,u),lerp(yBot,yNow,v),0]},true);
    };
  }
function dieCycle(s){
 const p=s.p,cold=s.variantId==='cold',wp=s.params.wp,pressure=s.params.p,half=.77*wp/100;
 const feed=smooth(p,.105,.255),stroke=cold?.5*smooth(p,.255,.335)+.5*smooth(p,.335,.495):.58*smooth(p,.255,.335)+.42*smooth(p,.335,.495);
 const fill=smooth(p,.363,.495),freeze=smooth(p,.495,.594),open=1.35*(1-smooth(p,.015,.103))+1.74*smooth(p,.604,.764);
 const eject=.68*smooth(p,.785,.897),fall=clamp((p-.91)/.09)**2;
 return {p,cold,wp,pressure,half,feed,stroke,fill,freeze,open,eject,fall,F:pressure*wp*wp/1000}
}
  function spinState(s){
    const p=s.p,f=s.params.fill,rpm=s.params.rpm,isPipe=s.variantId==='true';
    const filled=smooth(p,.18,.54),part=smooth(p,.38,.755),cool=smooth(p,.65,.81);
    const trim=isPipe?smooth(p,.83,.981):0,frac=filled*f,r0=Math.sqrt(1-frac);
    const angle=TAU*rpm/320*(p-.6*Math.max(0,p-.78)**2/.44);
    return {p,isPipe,filled,part,cool,frac,trim,r0,angle,rpm,G:(rpm*TAU/60)**2*.12/9.81}
  }

  function rollingData(s){
    const h0=.62,R=.596,hf=h0*(1-s.params.red/100),p=s.p;
    // The profile (1/3-u²) integrates to zero. Thus mean gauge is hf for every crown.
    const amplitude=Math.min(.48*hf,.89*(h0-hf))*(s.variantId==='four-high'?.12:1);
    const crown=u=>amplitude*(1/3-u*u);
    const span=Math.sqrt(R*(h0-hf)-(h0-hf)**2/4);
    const stripH=(x,z)=>x<=-R?h0:x>=0?hf+crown(z):Math.min(h0,hf+crown(z)+2*(R-Math.sqrt(Math.max(0,R*R-x*x))));
    // Material coordinates integrate local mean gauge along the bite. Width is fixed.
    const start=-R,steps=100,step=R/steps,volume=[0];
    for(let i=0;i<steps;i++){
      let a=0;
      for(let j=0;j<16;j++)a+=stripH(start+(i+.5)*step,(j+.5)/8-1);
      volume.push(volume[i]+a*step/(16*h0))
    }
    const xN=-.42*span,uN=(xN-start)/step,n=Math.floor(uN);
    const phase=lerp(volume[n],volume[n+1],uN-n);
    const feed=(p-.55)*3.05;
    function position(offset){
      const q=phase+feed+offset;
      if(q<=0)return start+q;
      if(q>=volume[steps])return (q-volume[steps])*h0/hf;
      let i=0;while(volume[i+1]<q)i++;
      return start+step*(i+(q-volume[i])/(volume[i+1]-volume[i]))
    }
    const drift=p*3.05*h0/stripH(xN,0);
    return {p,h0,hf,position,stripH,crown,xN,span,drift}
  }
  /* =========================================================================
   * 1. gating-riser — 사형 주조 전 과정: 탕구계·압탕 응고·3대 주조 결함
   * ========================================================================= */
// Use a single clock for product, neck and reservoir. Times are relative to the product.
function feeding(s){
 const has=s.variantId!=='no-riser',def=s.variantId==='hot-tear-pore',p=s.p;
 const rv=s.params.rv??1.7,neck=s.params.neck??1.06,chill=has&&!def&&s.variantId!=='no-chill'?s.params.chill:0;
 const t=Math.max(0,(p-.46)/.286),C=+(1/(1+0.15*chill)).toFixed(4),u=clamp(t/C);
 const N=has?neck**2:0,R=has?rv**(2/3):0,stop=Math.min(N,R);
 const status=p<.46?'주입 중':t<C?(!has?'압탕 없음':t<stop?'급탕 통로 열림':N<=R?'목 막힘':'압탕 응고'):stop<C?'중심 수축공':def?'기공·열간균열':t<N?'주물 응고 완료':t<R?'목 응고 완료':'압탕까지 응고';
 return {p,t,u,C,rv,neck,chill,has,def,N,R,stop,status}
}
  window.registerScene({
    id: 'gating-riser',
    title: '사형 주조 전 과정: 탕구계·압탕 응고·3대 주조 결함',
    enTitle: 'Sand Casting: Gating, Directional Solidification & 3 Defects',
    pillar: '제조·가공',
    courses: ['기계공작법'],
    unit: '10장 · 주조 기초 통합',
    question:'압탕에 쇳물이 남아 있는데도 주물 한가운데 수축공이 생기는 이유는?',
    thumbAt:.64,liveDiagram:true,
    camera:{pos:[1.95,2.18,8.25],target:[-.1,-.03,-.14],fov:33,span:5.8},
    hasCutaway:true,defaultCutaway:true,period:14.6,
    variants:[
      {id:'riser-chill',label:'압탕과 냉금',presetParams:{rv:1.7,neck:1.06,chill:.8}},
      {id:'no-chill',label:'냉금 없음',hiddenParams:['chill'],presetParams:{rv:1.7,neck:1.06,chill:0}},
      {id:'early-neck',label:'목 조기 응고 (모듈비 0.78)',hiddenParams:['neck'],presetParams:{rv:1.7,neck:.78,chill:.8}},
      {id:'no-riser',label:'압탕 없음',hiddenParams:['rv','chill','neck']},
      {id:'hot-tear-pore',label:'구속과 난류',hiddenParams:['chill'],presetParams:{rv:1.7,neck:1.06,chill:0}}
    ],
    params:[
      {key:'rv',label:'압탕 체적 (기준 압탕 대비)',min:.7,max:2.4,step:.1,unit:'배',default:1.7},
      {key:'neck',label:'목의 유효 모듈비 (주물 대비)',min:.7,max:1.18,step:.02,unit:'',default:1.06},
      {key:'chill',label:'끝단 냉금 강도',min:0,max:1,step:.05,unit:'',default:.8}
    ],
    stages:[
      {at:0,title:'주입',desc:'위에서 부은 쇳물이 세로 탕구를 타고 바닥의 웰로 내려갑니다.'},
      {at:.143,title:'충전',desc:'바닥에서 옆으로 흐른 쇳물이 주형의 빈 곳을 채웁니다.'},
      {at:.46,title:'응고와 급탕',desc:'벽에서부터 굳으면 압탕의 쇳물이 목을 지나 수축분을 채웁니다.'},
      {at:.746,title:'주물 응고',desc:'주물이 굳을 때까지 급탕 통로가 유지됐는지 확인합니다.'}
    ],
    stageAt(s){
      const d=feeding(s);
      if(d.p<.385)return;
      if(d.p<.46)return {index:1,desc:d.has?'주물 위의 목을 지나 압탕까지 차오릅니다.':'압탕이 없어 주물 안에만 쇳물이 있습니다.'};
      if(d.t<d.C)return {index:2,title:d.status,desc:!d.has?'응고 수축으로 부족해진 쇳물을 외부에서 보충할 수 없습니다.':d.t<d.stop?(d.t<.48*d.C&&d.chill>0?'오른쪽 냉금이 열을 빼앗아 그쪽 회색층이 더 빨리 두꺼워지고 총 응고시간도 짧아집니다.':'주황색 통로로 쇳물이 내려와 주물의 수축분을 채웁니다.'):d.N<=d.R?'목이 먼저 굳어 주물 안에 남은 액상이 고립됩니다.':'압탕이 먼저 굳어 쇳물 공급이 끊깁니다.'};
      return {index:3,title:d.status,desc:d.stop<d.C?'급탕이 일찍 끊겨 주물 중심에 수축공이 남습니다.':d.def?'급탕과 별개로 공기 혼입과 수축 구속이 결함을 만듭니다.':d.t<d.N?'주물이 먼저 굳었습니다. 목에는 아직 액상이 남아 있습니다.':d.t<d.R?'목이 닫힌 뒤에도 압탕 속 쇳물은 더 오래 남습니다.':'주물 밖 압탕에 수축부가 남습니다.'}
    },
    parts: [
      { id: 'sprue', name: '테이퍼 스프루·탕구계', role: '주입컵→스프루→웰→러너→게이트로 용탕 유도' },
      { id: 'cavity', name: '주물 본체(제품)', role: '양쪽 플랜지 돌기가 있는 사형 내부 주물 공동' },
      { id: 'riser', name: '압탕(Riser)', role: '절단선 위쪽에 두어 수축 용탕을 끝까지 보급하는 저장부' },
      { id: 'chill', name: '끝단 냉금', role: '고열전도 금속 블록으로 응고 방향을 압탕 쪽으로 유도' },
      { id: 'mold', name: '상형·하형 사형', role: '뒤쪽 반단면이 통째로 채워진 3D 모래 주형 블록' },
      { id: 'ladle', name: '레이들·지지대', role: '용탕을 주입컵에 안정적으로 공급하는 장치' }
    ],
    mount(ctx) {
      const root = new T.Group();
      const baseTop = FLOOR_Y + 0.24;
      root.add(makeBase(8.2, 4.0, 0.24, FLOOR_Y));

      // Coordinate system in sand mold: rear solid half spans z in [-1.45, 0], front removable half spans z in [0, +1.45]
      const zBack = -1.45;
      const dHalf = 1.45;
      const yDragBot = baseTop;
      const yPL = baseTop + 1.32;       // parting line between Drag (하형) and Cope (상형)
      const yCopeTop = baseTop + 2.66;
      const dragH = yPL - yDragBot;     // 1.32
      const copeH = yCopeTop - yPL;     // 1.34

      // Helper: solid 3D sand sub-block in rear half (zBack .. zEnd) with distinct cut-plane face on +Z
      function sandBlock(grp, x0, x1, y0, y1, z0, z1, matName, partId) {
        const w = x1 - x0, h = y1 - y0, d = z1 - z0;
        if (w <= 0.002 || h <= 0.002 || d <= 0.002) return null;
        const m = CAD.box(w, h, d, matName || 'sand', { edges: false, partId: partId || 'mold' });
        m.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5);
        grp.add(m);
        if (Math.abs(z1) < 0.02) {
          const face = new T.Mesh(new T.PlaneGeometry(w, h), CAD.mat.sandCut);
          face.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5, 0.001);
          CAD.tag(face, partId || 'mold');
          grp.add(face);
        }
        return m;
      }

      // Helper: steel flask rim plate around mold perimeter
      function flaskRail(grp, x0, x1, y0, y1, z0, z1) {
        const m = CAD.box(x1 - x0, y1 - y0, z1 - z0, 'steelLight', { bevel: 0.015, partId: 'mold' });
        m.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5);
        grp.add(m);
        return m;
      }

      // Mold horizontal bounds
      const xL = -3.10, xR = 3.30;
      // Channel & cavity X/Y spans
      // Pouring cup: x in [-2.60, -1.80], y in [2.28, 2.66] (rel to baseTop)
      // Sprue: center -2.20, y in [0.58, 2.28]
      // Sprue well: x in [-2.48, -1.92], y in [0.30, 0.58]
      // Runner: x in [-1.92, -0.45], y in [0.34, 0.56]
      // Ingate: x in [-0.45, -0.15], y in [0.40, 0.56]
      // I-Flanged Casting Cavity:
      //   Main web bar: x in [-0.15, 2.55], y in [0.42, 1.32] (center Y ~ 0.87)
      //   Left flange lug (lower + upper shoulder): x in [-0.15, 0.25], y in [0.22, 1.52]
      //   Right flange lug (lower + upper shoulder): x in [2.15, 2.55], y in [0.22, 1.52]
      // Riser (above parting line): center x = 1.20, width 0.88 (x in [0.76, 1.64]), neck y in [1.32, 1.54], body y in [1.54, 2.66]
      const b = baseTop;
      const cavZBack = -0.58; // depth of carved 3D cavity inside rear sand half

      const dragGrp = new T.Group();
      const copeGrp = new T.Group();

      // === DRAG REAR 3D SOLID SAND (y: b .. yPL, z: zBack .. 0) ===
      // Solid sand backing slab behind all channels (zBack .. cavZBack)
      sandBlock(dragGrp, xL, xR, b, yPL, zBack, cavZBack, 'sand');
      // Solid bottom sand floor under well/runner/flanges (y: b .. b+0.22)
      sandBlock(dragGrp, xL, xR, b, b + 0.22, cavZBack, 0, 'sand');
      // Left of sprue well
      sandBlock(dragGrp, xL, -2.48, b + 0.22, yPL, cavZBack, 0, 'sand');
      // Under runner left of flange (y: b+0.22 .. b+0.34)
      sandBlock(dragGrp, -2.48, -0.15, b + 0.22, b + 0.34, cavZBack, 0, 'sand');
      // Above runner up to parting line (left of casting left flange)
      sandBlock(dragGrp, -1.92, -0.15, b + 0.56, yPL, cavZBack, 0, 'sand');
      // Between left & right lower flange lugs (sand anchor shoulder!)
      sandBlock(dragGrp, 0.25, 2.15, b + 0.22, b + 0.42, cavZBack, 0, 'sand');
      // Right of casting right flange (carved pocket [2.55..3.08] for copper chill & fins; solid plug when chill is absent!)
      sandBlock(dragGrp, 3.08, xR, b + 0.22, yPL, cavZBack, 0, 'sand');
      const noChillSandGrp = new T.Group();
      sandBlock(noChillSandGrp, 2.55, 3.08, b + 0.22, yPL, cavZBack, 0, 'sand');
      sandBlock(noChillSandGrp, 2.55, 3.08, yPL, b + 1.54, cavZBack, 0, 'sand');
      root.add(noChillSandGrp);
      // Fill sand behind sprue (z: cavZBack .. -0.24)
      sandBlock(dragGrp, -2.48, -1.92, b + 0.58, yPL, cavZBack, -0.24, 'sandDark');
      // Fill sand behind runner (z: cavZBack .. -0.22)
      sandBlock(dragGrp, -1.92, -0.15, b + 0.34, b + 0.56, cavZBack, -0.22, 'sandDark');
      // Dark carved recess liners on drag cavity back wall
      sandBlock(dragGrp, -0.15, 2.55, b + 0.42, yPL, cavZBack, cavZBack + 0.03, 'sandDark');
      sandBlock(dragGrp, -0.15, 0.25, b + 0.22, b + 0.42, cavZBack, cavZBack + 0.03, 'sandDark');
      sandBlock(dragGrp, 2.15, 2.55, b + 0.22, b + 0.42, cavZBack, cavZBack + 0.03, 'sandDark');

      // Drag steel flask outer frame (left, right, back, bottom rim)
      flaskRail(dragGrp, xL - 0.14, xL, b, yPL, zBack - 0.12, 0.0);
      flaskRail(dragGrp, xR, xR + 0.14, b, yPL, zBack - 0.12, 0.0);
      flaskRail(dragGrp, xL - 0.14, xR + 0.14, b, yPL, zBack - 0.12, zBack);
      // Alignment pins on parting plane
      for (const px of [xL - 0.07, xR + 0.07]) {
        const pin = CAD.cyl(0.055, 0.055, 0.26, 'brass', { radialSegs: 12, partId: 'mold' });
        pin.position.set(px, yPL + 0.08, -0.72);
        dragGrp.add(pin);
      }


      // === COPE REAR 3D SOLID SAND (y: yPL .. yCopeTop, z: zBack .. 0) ===
      // Solid sand backing slab behind cope passages
      sandBlock(copeGrp, xL, xR, yPL, yCopeTop, zBack, cavZBack, 'sand');
      // Left of pouring cup & sprue (stepped funnel recess at top 0.38 for cupTrough r=0.48)
      sandBlock(copeGrp, xL, -2.52, yPL, yCopeTop - 0.38, cavZBack, 0, 'sand');
      sandBlock(copeGrp, xL, -2.70, yCopeTop - 0.38, yCopeTop, cavZBack, 0, 'sand');
      // Between sprue/cup and left upper flange (stepped funnel recess at top 0.38)
      sandBlock(copeGrp, -1.88, -0.15, yPL, yCopeTop - 0.38, cavZBack, 0, 'sand');
      sandBlock(copeGrp, -1.70, -0.15, yCopeTop - 0.38, yCopeTop, cavZBack, 0, 'sand');
      // Fill sand behind sprue in cope
      sandBlock(copeGrp, -2.52, -1.88, yPL, yCopeTop - 0.38, cavZBack, -0.24, 'sandDark');
      // Carved half-cup recess (top pouring basin)
      const cupTrough = CAD.lathe([[0.22, 0], [0.44, 0.36], [0.48, 0.36], [0.28, 0]], 'sandDark', {
        segs: 24, phiStart: Math.PI * 0.5, phiLength: Math.PI, capCut: false, edges: false, partId: 'sprue'
      });
      cupTrough.position.set(-2.20, yCopeTop - 0.36, 0);
      copeGrp.add(cupTrough);

      // Above main web bar (between left and right upper flanges, split around riser neck!)
      const copeWebSandL = sandBlock(copeGrp, 0.25, 0.88, yPL, b + 1.54, cavZBack, 0, 'sand');
      const copeWebSandR = sandBlock(copeGrp, 1.52, 2.15, yPL, b + 1.54, cavZBack, 0, 'sand');
      // Cope sand ceiling above cavity (when NO riser, a solid block fills the riser slot!)
      sandBlock(copeGrp, -0.15, 0.76, b + 1.54, yCopeTop, cavZBack, 0, 'sand');
      sandBlock(copeGrp, 1.64, xR, b + 1.54, yCopeTop, cavZBack, 0, 'sand');
      // Right of upper right flange (behind chill pocket)
      sandBlock(copeGrp, 3.08, xR, yPL, b + 1.54, cavZBack, 0, 'sand');
      // Removable riser plug sand (visible ONLY in no-riser variant so ceiling is closed solid sand!)
      const noRiserSandGrp = new T.Group();
      sandBlock(noRiserSandGrp, 0.76, 1.64, yPL, yCopeTop, cavZBack, 0, 'sand');
      copeGrp.add(noRiserSandGrp);
      // Carved semicircular dark riser cavity liner (shown when riser is present)
      const riserTroughGrp = new T.Group();
      const riserTrough = CAD.cyl(0.44, 0.40, 1.12, 'sandDark', {
        radialSegs: 26, thetaStart: Math.PI * 0.5, thetaLength: Math.PI, openEnded: true, capCut: false, edges: false, partId: 'riser'
      });
      riserTrough.userData.noCollision = true;
      riserTrough.position.set(1.20, b + 2.10, 0);
      const riserNeckTrough = CAD.cyl(0.32, 0.32, 0.26, 'sandDark', {
        radialSegs: 22, thetaStart: Math.PI * 0.5, thetaLength: Math.PI, openEnded: true, capCut: false, edges: false, partId: 'riser'
      });
      riserNeckTrough.userData.noCollision = true;
      riserNeckTrough.position.set(1.20, b + 1.43, 0);
      riserTroughGrp.add(riserTrough, riserNeckTrough);
      copeGrp.add(riserTroughGrp);

      // Cope steel flask outer frame
      flaskRail(copeGrp, xL - 0.14, xL, yPL, yCopeTop, zBack - 0.12, 0.0);
      flaskRail(copeGrp, xR, xR + 0.14, yPL, yCopeTop, zBack - 0.12, 0.0);
      flaskRail(copeGrp, xL - 0.14, xR + 0.14, yPL, yCopeTop, zBack - 0.12, zBack);
      // Flask handles bolted flush onto left/right flask rails
      for (const sgn of [-1, 1]) {
        const hx = sgn < 0 ? (xL - 0.21) : (xR + 0.21);
        const h1 = CAD.box(0.16, 0.10, 0.44, 'dark', { partId: 'mold' });
        h1.position.set(hx, yDragBot + 0.65, -0.72);
        const h2 = CAD.box(0.16, 0.10, 0.44, 'dark', { partId: 'mold' });
        h2.position.set(hx, yPL + 0.65, -0.72);
        dragGrp.add(h1);
        copeGrp.add(h2);
      }

      // === FRONT REMOVABLE 3D HALF-MOLD (z: 0 .. +1.45, shown when cutaway === false!) ===
      const frontMoldGrp = new T.Group();
      const fSandMat = makeDynMat(0xc8a26e, { transparent: true, opacity: 0.42, roughness: 0.90, depthWrite: false });
      const frontDrag = CAD.box(xR - xL, dragH, dHalf, fSandMat, { edges: true, partId: 'mold' });
      frontDrag.position.set((xL + xR) * 0.5, yDragBot + dragH * 0.5, dHalf * 0.5);
      const frontCope = CAD.box(xR - xL, copeH, dHalf, fSandMat, { edges: true, partId: 'mold' });
      frontCope.position.set((xL + xR) * 0.5, yPL + copeH * 0.5, dHalf * 0.5);
      // Perimeter steel flask frame rails (leaves front translucent sand window open so interior channels remain visible!)
      flaskRail(frontMoldGrp, xL - 0.14, xL, b, yCopeTop, 0.0, dHalf + 0.12);
      flaskRail(frontMoldGrp, xR, xR + 0.14, b, yCopeTop, 0.0, dHalf + 0.12);
      flaskRail(frontMoldGrp, xL - 0.14, xR + 0.14, b, b + 0.14, dHalf, dHalf + 0.12);
      flaskRail(frontMoldGrp, xL - 0.14, xR + 0.14, yPL - 0.07, yPL + 0.07, dHalf, dHalf + 0.12);
      flaskRail(frontMoldGrp, xL - 0.14, xR + 0.14, yCopeTop - 0.14, yCopeTop, dHalf, dHalf + 0.12);
      frontMoldGrp.add(frontDrag, frontCope);

      // Sprue recessed dark trough (tapered vs straight wall)
      const sprueTaperTrough = CAD.cyl(0.24, 0.12, 1.72, 'sandDark', {
        radialSegs: 20, thetaStart: Math.PI * 0.5, thetaLength: Math.PI, openEnded: true, capCut: false, edges: false, partId: 'sprue'
      });
      sprueTaperTrough.position.set(-2.20, b + 1.44, 0);
      const sprueStraightTrough = CAD.cyl(0.21, 0.21, 1.72, 'sandDark', {
        radialSegs: 20, thetaStart: Math.PI * 0.5, thetaLength: Math.PI, openEnded: true, capCut: false, edges: false, partId: 'sprue'
      });
      sprueStraightTrough.position.set(-2.20, b + 1.44, 0);
      root.add(dragGrp, copeGrp, frontMoldGrp, sprueTaperTrough, sprueStraightTrough);

      // === GATING METAL STREAM ===
      const meltMat = makeDynMat(0xf97316, { emissive: 0xc2410c, emissiveIntensity: 0.45, roughness: 0.25 });
      const solidMat = makeDynMat(0x94a3b8, { metalness: 0.60, roughness: 0.34 });
      const voidDarkMat = new T.MeshBasicMaterial({ color: 0x070d16 });

      const updateCupFill = makeConeFill(root, 'sprue', meltMat, { x: -2.20, yBot: b + 2.30, yTop: b + 2.62, rBot: 0.205, rTop: 0.39, cut: true });
      const sprueFillTaper = CAD.cyl(0.20, 0.10, 1.72, meltMat, { radialSegs: 18, thetaStart: Math.PI * 0.5, thetaLength: Math.PI, capCut: true, edges:false, cutMat: meltMat, partId: 'sprue' });
      sprueFillTaper.position.set(-2.20, b + 1.44, 0);
      const sprueFillStraight = CAD.cyl(0.18, 0.18, 1.72, meltMat, { radialSegs: 18, thetaStart: Math.PI * 0.5, thetaLength: Math.PI, capCut: true, edges:false, cutMat: meltMat, partId: 'sprue' });
      sprueFillStraight.position.set(-2.20, b + 1.44, 0);
      const runnerFill = CAD.box(2.05, 0.20, 0.24, meltMat, { edges: false, partId: 'sprue' });
      runnerFill.position.set(-1.17, b + 0.45, -0.12);
      const wellFill = CAD.cyl(0.24, 0.24, 0.26, meltMat, { radialSegs: 18, thetaStart: Math.PI * 0.5, thetaLength: Math.PI, capCut: true, edges:false, cutMat: meltMat, partId: 'sprue' });
      wellFill.position.set(-2.20, b + 0.45, 0);

      // A single outline, including both end bosses. No coincident box faces on the cut plane.
      const castShellGrp=new T.Group();
      function contour(parent,id,mat,z,depth){
        const m=new T.Mesh(new T.BufferGeometry(),mat);
        m.position.set(0,b,z); CAD.tag(m,id); parent.add(m);
        let prev;
        return (pts,key)=>{
          m.visible=!!pts;
          if(!pts||key===prev)return;
          prev=key;
          const shape=new T.Shape(pts.map(([x,y])=>new T.Vector2(x,y)));
          m.geometry.dispose();
          m.geometry=depth?new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false,steps:1}):new T.ShapeGeometry(shape)
        }
      }
      const drawCast=contour(castShellGrp,'cavity',solidMat,-.55,.55);
      const liquidCoreMat=makeDynMat(0xff9a32,{emissive:0xed580c,emissiveIntensity:.44,roughness:.27});
      const pool=contour(castShellGrp,'cavity',liquidCoreMat,.012,0);
      function metalOutline(p){
        if(p<.197)return null;
        const front=lerp(-.149,2.55,smooth(p,.197,.285)),z=.55+.97*smooth(p,.285,.39);
        const right=.42-.2*smooth(p,.264,.289);
        const pts=[[-.15,.22],[Math.min(.25,front),.22]];
        if(front>.25)pts.push([.25,.42],[Math.min(front,2.15),.42]);
        if(front>2.15)pts.push([2.15,right],[front,right]);
        pts.push([front,z]);
        if(z>1.32)pts.push([2.15,z],[2.15,1.32],[.25,1.32],[.25,z]);
        pts.push([-.15,z]);
        return pts
      }
      let poolEdge=2.55;function coolingPool(t,chill){
        const rem=1-t;
        if(rem<=0){poolEdge=1.2;return null}
        const left=1.20-1.35*rem**.57,right=1.20+1.35*rem**(.57+1.42*chill);
        poolEdge=right;const pts=[];
        for(const sign of [-1,1])for(let j=0;j<=64;j++){
          const u=sign<0?j/64:1-j/64, x=lerp(left,right,u);
          const shoulder=.2*(1-smooth(x,.19,.27)+smooth(x,2.13,2.19));
          const rounded=Math.max(.000001,1-(2*u-1)**6)**Math.min(.5,t*2.5);
          const h=(.45+shoulder)*rem**.69*rounded*(1-.72*chill*smooth(t,0,.38)*smooth(x,1.2,2.27));
          pts.push([x,Math.min(.87+sign*h,x>.25&&x<2.15?1.32:1.52)]);
          if(x>.25&&x<2.15)pts.at(-1)[1]=Math.max(.42,pts.at(-1)[1]);
        }
        return pts
      }
      const neckLiquid=new T.Mesh(new T.BoxGeometry(1,1,.038),liquidCoreMat);
      CAD.tag(neckLiquid,'riser');

      // Enclosed center shrinkage cavity (strictly inside solid gray metal in no-riser variant!)
      const centerVoidGrp = new T.Group();
      const cVoidShape = new T.Shape();
      cVoidShape.moveTo(-0.42, 0.04);
      cVoidShape.quadraticCurveTo(-0.18, 0.20, 0.05, 0.22);
      cVoidShape.quadraticCurveTo(0.28, 0.19, 0.44, 0.03);
      cVoidShape.quadraticCurveTo(0.22, -0.14, 0.02, -0.15);
      cVoidShape.quadraticCurveTo(-0.24, -0.12, -0.42, 0.04);
      const cVoidRim = new T.Mesh(new T.ShapeGeometry(cVoidShape), CAD.mat.danger);
      cVoidRim.scale.set(1.09, 1.15, 1);
      cVoidRim.position.set(1.20, b + 0.94, 0.008);
      const cVoidHole = new T.Mesh(new T.ShapeGeometry(cVoidShape), voidDarkMat);
      cVoidHole.position.set(1.20, b + 0.94, 0.014);
      centerVoidGrp.add(cVoidRim, cVoidHole);

      // === RISER SOLID SHELL + LIQUID CORE + V-PIPE + CUT-OFF LINE ===
      const riserMetalGrp = new T.Group();
      const riserSolid = CAD.cyl(0.41, 0.37, 1.10, solidMat, {
        radialSegs: 26, thetaStart: Math.PI * 0.5, thetaLength: Math.PI, capCut: true, edges:false, cutMat: solidMat, partId: 'riser'
      });
      riserSolid.position.set(1.20, b + 2.09, 0);
      const riserNeckSolid = CAD.cyl(0.30, 0.30, 0.24, solidMat, {
        radialSegs: 20, thetaStart: Math.PI * 0.5, thetaLength: Math.PI, capCut: true, edges:false, cutMat: solidMat, partId: 'riser'
      });
      riserNeckSolid.position.set(1.20, b + 1.43, 0);
      const riserLiquid = new T.Mesh(new T.BoxGeometry(0.62, 1.00, 0.06), liquidCoreMat);
      riserLiquid.position.set(1.20, b + 2.04, -0.012);
      // V-shaped funnel pipe at TOP of riser (draining down inside solid gray riser shell)
      const pipeShape = new T.Shape();
      pipeShape.moveTo(-0.32, 0.54);
      pipeShape.lineTo(0.32, 0.54);
      pipeShape.quadraticCurveTo(0.10, -0.10, 0.0, -0.34);
      pipeShape.quadraticCurveTo(-0.10, -0.10, -0.32, 0.54);
      const riserPipeRim = new T.Mesh(new T.ShapeGeometry(pipeShape), CAD.mat.danger);
      riserPipeRim.scale.set(1.06, 1.02, 1);
      riserPipeRim.position.set(1.20, b + 2.10, 0.008);
      const riserPipeHole = new T.Mesh(new T.ShapeGeometry(pipeShape), voidDarkMat);
      riserPipeHole.position.set(1.20, b + 2.10, 0.014);
      riserMetalGrp.add(neckLiquid,riserSolid,riserNeckSolid,riserLiquid,riserPipeRim,riserPipeHole);

      // Distinct dashed cutoff line between casting body and sacrificial riser
      const cutoffGrp = new T.Group();
      for (let i = 0; i < 9; i++) {
        const dash = CAD.box(0.08, 0.028, 0.06, 'tool', { edges: false });
        dash.position.set(0.74 + i * 0.115, b + 1.38, 0.045);
        cutoffGrp.add(dash);
      }

      // === CHILL BLOCK (copper heatsink seated inside dedicated mold pocket [2.55..3.08]) ===
      const chillGrp = new T.Group();
      const chillBlk = CAD.box(0.30, 1.30, 0.56, 'copper', { bevel: 0.015, partId: 'chill' });
      chillBlk.position.set(2.705, b + 0.88, -0.29);
      for (let i = 0; i < 4; i++) {
        const fin = CAD.box(0.21, 0.08, 0.52, 'brass', { partId: 'chill' });
        fin.position.set(2.965, b + 0.46 + i * 0.28, -0.29);
        chillGrp.add(fin);
      }
      chillGrp.add(chillBlk);

      // === VARIANT 2: GAS PORES + HOT TEAR CRACK ===
      const poresGrp = new T.Group();
      const poreCoords = [
        [0.48, b + 1.18, 0.068], [0.95, b + 1.22, 0.056], [1.55, b + 1.16, 0.062],
        [1.92, b + 1.20, 0.050], [0.72, b + 1.04, 0.046], [1.74, b + 1.00, 0.052]
      ];
      poreCoords.forEach(([px, py, pr]) => {
        const ring = new T.Mesh(new T.RingGeometry(pr, pr + 0.022, 16), CAD.mat.danger);
        ring.position.set(px, py, 0.015);
        const core = new T.Mesh(new T.CircleGeometry(pr, 16), voidDarkMat);
        core.position.set(px, py, 0.018);
        poresGrp.add(ring, core);
      });

      const tearGrp = new T.Group();
      const tearPts = [
        [0.24, b + 0.42], [0.30, b + 0.56], [0.22, b + 0.72],
        [0.31, b + 0.88], [0.23, b + 1.08], [0.28, b + 1.26]
      ];
      const tearShape = new T.Shape();
      tearShape.moveTo(tearPts[0][0] - 0.025, tearPts[0][1]);
      for (let i = 1; i < tearPts.length; i++) tearShape.lineTo(tearPts[i][0] - 0.028 - (i % 2) * 0.02, tearPts[i][1]);
      for (let i = tearPts.length - 1; i >= 0; i--) tearShape.lineTo(tearPts[i][0] + 0.028 + (i % 2) * 0.02, tearPts[i][1]);
      tearShape.closePath();
      const tearMesh = new T.Mesh(new T.ShapeGeometry(tearShape), voidDarkMat);
      tearMesh.position.z = 0.020;
      const tearGlow = new T.Mesh(new T.ShapeGeometry(tearShape), CAD.mat.danger);
      tearGlow.scale.set(1.06, 1.02, 1);
      tearGlow.position.set(-0.015, 0, 0.014);
      const tearArrL = CAD.arrow3D([0.85, b + 0.87, 0.09], [0.32, b + 0.87, 0.09], 0xef4444);
      const tearArrR = CAD.arrow3D([1.55, b + 0.87, 0.09], [2.10, b + 0.87, 0.09], 0xef4444);
      tearGrp.add(tearGlow, tearMesh, tearArrL, tearArrR);

      // === LADLE & STANCHION (grounded stanchion + trunnion yoke physically holding ladle, zero solid penetration) ===
      const pourMeltMat = makeDynMat(0xff8929, { emissive: 0xd9480f, emissiveIntensity: 0.45, roughness: 0.25 });
      const standFoot = CAD.box(0.62, 0.14, 0.88, 'die', { partId: 'ladle' });
      standFoot.position.set(-3.63, baseTop + 0.07, -0.62);
      const standPost = CAD.cyl(0.09, 0.09, 3.92, 'steelLight', { radialSegs: 20, partId: 'ladle' });
      standPost.position.set(-3.63, baseTop + 0.14 + 1.96, -0.62);
      const standCollar = CAD.tubeHollow(0.145, 0.092, 0.24, 'brass', { segs: 20, partId: 'ladle' });
      standCollar.position.set(-3.63, yCopeTop + 0.51, -0.62);
      const standGearbox = CAD.box(0.18, 0.22, 0.22, 'dark', { partId: 'ladle' });
      standGearbox.position.set(-3.82, yCopeTop + 0.51, -0.62);
      const standHandwheel = CAD.cyl(0.14, 0.14, 0.04, 'brass', { axis: 'x', radialSegs: 16, partId: 'ladle' });
      standHandwheel.position.set(-3.94, yCopeTop + 0.51, -0.62);
      const standBrace = CAD.box(0.42, 0.055, 0.08, 'die', { partId: 'ladle' });
      standBrace.position.set(-3.32, yCopeTop + 0.30, -0.62);
      standBrace.rotation.z = 0.62;
      const standArm = CAD.box(1.00, 0.11, 0.12, 'steelLight', { partId: 'ladle' });
      standArm.position.set(-3.04, yCopeTop + 0.51, -0.62);
      const standYokePin = CAD.cyl(0.055, 0.055, 1.00, 'brass', { axis: 'z', radialSegs: 16, partId: 'ladle' });
      standYokePin.position.set(-2.56, yCopeTop + 0.51, -0.53);
      const ladlePivot = new T.Group();
      ladlePivot.position.set(-2.20, yCopeTop + 0.90, -0.05);
      const ladleBody = CAD.tubeHollow(0.45, 0.365, 0.78, 'die', { segs: 32, axis: 'y', halfSection: !!ctx.cutaway, cutMat: 'die', partId: 'ladle' });
      ladleBody.position.set(-0.365, -0.39, 0);
      const ladleBot = CAD.cyl(0.45, 0.43, 0.08, 'die', { radialSegs: 32, thetaStart: Math.PI * 0.5, thetaLength: ctx.cutaway ? Math.PI : TAU, capCut: true, cutMat: 'die', partId: 'ladle' });
      ladleBot.position.set(-0.365, -0.822, 0);
      const ladleFluid = makeLadleFluid(ladlePivot, 'ladle', pourMeltMat, { cx: -0.365, cz: 0, r: 0.362, yBot: -0.74, yTop: 0.0, cut: !!ctx.cutaway, fill0: 0.76 });
      const pourStream = new T.Mesh(new T.CylinderGeometry(0.055, 0.042, 1.0, 14), pourMeltMat);
      pourStream.position.set(-2.20, yCopeTop + 0.45, -0.05);
      ladlePivot.add(ladleBody, ladleBot);

      // Feed direction through the liquid neck
      const dirArr = CAD.arrow3D([1.2,b+1.82,.058],[1.2,b+1.16,.058],0x2dd4bf);

      root.add(
        sprueFillTaper, sprueFillStraight, runnerFill, wellFill,
        castShellGrp,centerVoidGrp,riserMetalGrp,cutoffGrp,
        chillGrp, poresGrp, tearGrp,
        standPost, standFoot, standCollar, standGearbox, standHandwheel, standBrace, standArm, standYokePin, ladlePivot, pourStream, dirArr
      );

      return {
        root,
        update(state) {
          const p = clamp(state.p);
          const vid = state.variantId || 'riser-chill';
          const hasRiser = vid !== 'no-riser';
          const isDefect = vid === 'hot-tear-pore';
        const d=feeding(state),{rv,chill,t,u,C,N,R,stop}=d;
        const k=Math.cbrt(rv/2.4),nk=d.neck/1.18;
        frontMoldGrp.visible=!state.cutaway;
        noRiserSandGrp.visible=!hasRiser;riserTroughGrp.visible=hasRiser;
        sprueTaperTrough.visible=!isDefect;sprueStraightTrough.visible=isDefect;
        const solidP=clamp(u);
        const nFill=smooth(p,.371,.402),rFill=smooth(p,.402,.46);
        riserMetalGrp.visible=hasRiser&&nFill>0;
        cutoffGrp.visible=hasRiser&&t>=Math.max(N,R,C);
        const isPouring = p >= 0.035 && p <= 0.445;
        const thetaLadle = p < 0.035
          ? lerp(0, ladleFluid.theta0, smooth(p, 0, 0.035))
          : p <= 0.445
            ? lerp(ladleFluid.theta0, 1.44, clamp((p - 0.035) / 0.41))
            : lerp(1.44, 0, smooth(p, 0.445, 0.53));
        ladlePivot.rotation.z = -thetaLadle;
        ladleFluid.update(thetaLadle, isPouring, p > 0.445);
        const lipY = ladlePivot.position.y;
        const uFall = clamp((p - 0.035) / (0.140 - 0.035));
        const fallY = lerp(lipY, b + 0.58, uFall * (0.42 + 0.58 * uFall));
        const streamEnd = Math.max(b + 2.30, fallY);
        pourStream.visible = p > 0.035 && p < 0.45;
        pourStream.scale.set(1, Math.max(0.001, lipY - streamEnd), 1);
        pourStream.position.set(-2.20, (lipY + streamEnd) / 2, -0.05);
        const fillSprue = clamp((b + 2.30 - fallY) / 1.72, 0, 1);
        updateCupFill(smooth(p, 0.11, 0.22));
        sprueFillTaper.visible = !isDefect && fillSprue > 0.001;
        sprueFillStraight.visible = isDefect && fillSprue > 0.001;
        for (const m of [sprueFillStraight, sprueFillTaper]) {
          m.scale.y = Math.max(0.001, fillSprue);
          m.position.y = b + 2.30 - 0.86 * m.scale.y;
        }
        wellFill.visible=p>.138;
        runnerFill.visible=p>.143;
        runnerFill.scale.x=Math.max(.001,smooth(p,.143,.2));runnerFill.position.x=-2.195+1.025*runnerFill.scale.x;
        
        drawCast(metalOutline(p),Math.min(p,.39));
        solidMat.color.setHex(0xff922a).lerp(new T.Color(0x93acbd),smooth(p,.46,.493));
        meltMat.color.setHex(0xff922a).lerp(new T.Color(0x93acbd),smooth(p,.46,.645));
        meltMat.emissiveIntensity=.42*(1-smooth(p,.46,.645));
        if(p<.46)poolEdge=2.55;
        pool(p<.46?metalOutline(p):coolingPool(solidP,chill),p+'-'+chill);
        riserSolid.visible=rFill>.001;
        riserSolid.scale.set(k,Math.max(.001,k*rFill),k);riserSolid.position.y=b+1.54+.55*k*rFill;
        riserTrough.scale.set(k,k,k);riserTrough.position.y=b+1.54+.56*k;riserNeckTrough.scale.set(nk,1,nk);
        riserNeckSolid.scale.set(nk,Math.max(.001,nFill),nk);riserNeckSolid.position.y=b+1.32+.12*nFill;
        const rn=hasRiser?clamp(1-t/N):0, rr=hasRiser?clamp(1-t/R):0;
        const lo=b+1.32-.45*(1-smooth(u,.994,1.002)),hi=b+1.31+.24*nFill;
        neckLiquid.visible=hasRiser&&rn>0&&nFill>0;
        neckLiquid.scale.set(nk*.47*rn**.48,Math.max(.0001,hi-lo),1);
        neckLiquid.position.set(1.2,(hi+lo)*.5,.003);
        riserLiquid.visible=hasRiser&&rFill>0&&rr>0;
        riserLiquid.scale.set(k*rr**.48,Math.max(.0001,k*rr**.67*rFill),1);
        riserLiquid.position.set(1.2,b+1.54+.5*riserLiquid.scale.y,-.012);
        const pipeAmt=hasRiser?smooth(p,.53,.46+.286*R):0;
        for(const m of [riserPipeHole,riserPipeRim]){
          m.visible=pipeAmt>.01;
          const rim=m===riserPipeRim;
          m.scale.set(k*pipeAmt*(rim?1.06:1),k*pipeAmt*(rim?.91:.86),1);
          m.position.set(1.2,b+1.54+1.1*k-.54*m.scale.y,rim?.033:.039)
        }
        const badVoidAmt=stop<C?smooth(t,Math.max(.66*C,stop),C)*(.55+.45*clamp(1-stop/C)):0;
        centerVoidGrp.visible=badVoidAmt>.005;
        const v=Math.max(.001,badVoidAmt);centerVoidGrp.scale.set(v,v,1);
        centerVoidGrp.position.set(1.2*(1-v),(b+.94)*(1-v),.028);
        root.userData.feed={poolEdge:poolEdge,top:sprueFillTaper.position.y+.86*sprueFillTaper.scale.y,neck:neckLiquid.visible,product:p>.197&&t<C,reservoir:riserLiquid.visible,void:centerVoidGrp.visible,time:t,castEnd:C};


          // === CHILL BLOCK & LADLE LINKAGE ===
          chillGrp.visible = !isDefect && hasRiser && chill > 0;
          noChillSandGrp.visible = !chillGrp.visible;
          const lugWorld = new T.Vector3(-0.365, -0.39, -0.452).applyAxisAngle(new T.Vector3(0, 0, 1), ladlePivot.rotation.z).add(ladlePivot.position);
          const armL = -3.482, armR = lugWorld.x - 0.057;
          standCollar.position.y = lugWorld.y;
          standGearbox.position.y = lugWorld.y;
          standHandwheel.position.y = lugWorld.y;
          standBrace.position.set(-3.28, lugWorld.y - 0.21, -0.62);
          standArm.position.set((armL + armR) * 0.5, lugWorld.y, -0.62);
          standArm.scale.x = Math.max(0.08, armR - armL);
          const pinZ0 = -0.558, pinZ1 = lugWorld.z;
          standYokePin.position.set(lugWorld.x, lugWorld.y, (pinZ0 + pinZ1) * 0.5);
          standYokePin.scale.y = Math.max(0.05, Math.abs(pinZ1 - pinZ0));
        chillBlk.scale.set(1,1,1);

          // === VARIANT 2: GAS PORES & HOT TEAR ===
          const poreVis = isDefect && p > 0.50;
          poresGrp.visible = poreVis;
          if (poreVis) {
            const ps = smooth(p, 0.50, 0.70);
            poresGrp.scale.set(1, 1, 1);
            poresGrp.children.forEach(ch => { ch.scale.setScalar(0.3 + 0.7 * ps); });
          }
          const tearAmt = isDefect ? smooth(p, 0.64, 0.92) : 0;
          tearGrp.visible = tearAmt > 0.05;
          if (tearGrp.visible) {
            tearMesh.scale.set(tearAmt, 1, 1);
            tearGlow.scale.set(tearAmt * 1.15, 1.02, 1);
          }

        dirArr.visible=hasRiser&&p>.46&&t<Math.min(stop,C);
        if(dirArr.visible)CAD.updateArrow3D(dirArr,[1.2,b+1.82,.058],[1.2,b+1.16,.058]);
        },
        anchors() {
          return {
            sprue: [-2.20, b + 1.48, 0.05],
            cavity: [1.55, b + 0.86, 0.06],
            riser: riserSolid.visible ? [1.20, b + 2.18, 0.06] : (riserTroughGrp.visible ? [1.20, b + 2.10, -0.38] : null),
            chill: chillGrp.visible ? [2.71, b + 0.92, -0.05] : null,
            mold: [-1.15, b + 2.15, -0.15],
            ladle: [-2.62, b + 3.15, 0.10]
          };
        }
      };
    },
    readout(s){
      const d=feeding(s);
      return [['상태',d.status],['경과 / 주물 응고',d.t.toFixed(2)+' / '+d.C.toFixed(2)],...(d.has?[['목 / 압탕',d.N.toFixed(2)+' / '+d.R.toFixed(2)]]:[])]
    },
    annotations(state){
      const p=state.p??state.progress??0, b=FLOOR_Y+.24;
      const vid=state.variantId||(state.variantIndex===3?'no-riser':state.variantIndex===4?'hot-tear-pore':'riser-chill');
      const d=feeding({p,variantId:vid,params:{rv:state.params?.rv??1.7,neck:state.params?.neck??1.06,chill:state.params?.chill??.8}});
      if(p<.143)return [
        {kind:'vector',from:[-2.20,b+2.85,.12],to:[-2.20,b+1.95,.12],label:'용탕 주입',color:'#f59e0b'},
        {kind:'dim',from:[-2.20,b+.58,.18],to:[-2.20,b+2.30,.18],offset:-28,label:'탕구 낙차 h',color:'#38bdf8'}
      ];
      if(p<.46)return [
        {kind:'datum',baseFrom:[-3.05,b+1.32,.14],baseTo:[3.25,b+1.32,.14],label:'분할선 PL',color:'#2dd4bf'},
        {kind:'vector',from:[-1.85,b+.45,.18],to:[-.45,b+.45,.18],label:'러너 충진',color:'#f59e0b'}
      ];
      if(p<.746)return [
        d.has&&d.t<d.stop
          ?{kind:'vector',from:[1.20,b+2.05,.14],to:[1.20,b+1.45,.14],label:'압탕 급탕',color:'#2dd4bf'}
          :{kind:'pin',at:[1.20,b+.74,.16],label:d.def?'기공·균열':'수축공 위험',color:'#ef4444'},
        {kind:'vector',from:[2.55,b+.94,.14],to:[3.08,b+.94,.14],label:d.chill>0?'냉금 방열':'등방 냉각',color:'#38bdf8'}
      ];
      return [
        {kind:'datum',baseFrom:[.74,b+1.38,.12],baseTo:[1.66,b+1.38,.12],label:'압탕 절단선',color:'#f59e0b'},
        {kind:'pin',at:[1.20,d.stop<d.C?b+.94:b+1.98,.16],label:d.status,color:d.stop<d.C||d.def?'#ef4444':'#2dd4bf'}
      ];
    },
    render2D(s){
      const d=feeding(s);
      let a='',x=t=>88+t*151;
      const rect=(x,y,w,h,c)=>'<rect x="'+x+'" y="'+y+'" width="'+Math.max(0,w)+'" height="'+h+'" rx="3" fill="'+c+'"/>';
      for(const [i,[title,end]] of [['주물',d.C],['목',d.N],['압탕',d.R]].entries()){
        const y=65+44*i;
        a+=SVG.badge(51,y+4,title,'#edf6ff');
        if(!end){a+=SVG.badge(133,y+4,'없음','#a4bbcc');continue}
        a+=rect(x(0),y-7,end*151,14,'#ff9a32')+rect(x(0),y-7,151*Math.min(d.t,end),14,'#7696ae');
        a+=SVG.badge(x(end)+22,y+4,end.toFixed(2),'#dce6ef')
      }
      a+='<path d="M'+x(d.C)+' 46 V178" stroke="#caf5f3" stroke-dasharray="3 3"/><path d="M'+x(d.t)+' 45 V180" stroke="white" stroke-width="2"/>';
      return SVG.wrap(a+SVG.badge(210,202,'회색은 지난 시간, 주황은 응고까지 남은 시간','#b6c5dc')+SVG.badge(210,234,d.status,'#79e4ce'),'응고가 끝나는 순서','기준 주물 = 1.00')
    },
    info:{
      mechanism:'사형이 열을 빼앗아 표면부터 굳습니다. 오른쪽 구리색 냉금은 열을 더 빨리 빼내어 그쪽 응고층을 먼저 두껍게 만들고 주물의 유효 응고시간도 짧아집니다. 압탕에서 수축분을 보충하려면 목까지 액상이 이어져야 합니다.',
      pitfall:'압탕 체적을 키워도 목의 단면과 방열 조건은 따로입니다. 같은 금속과 주형 조건에서 응고시간은 모듈 M=V/A의 제곱에 비례한다고 근사합니다. 체적 자체의 제곱이 아닙니다.',
      checkQ:'같은 형상인 압탕의 체적을 2배로 키우고 목은 그대로 두면?',
      checkA:'길이와 모듈은 2의 세제곱근 배, 응고시간은 약 1.59배가 됩니다. 목이 먼저 막힐 가능성은 남습니다.',
      assumptions:'냉금이 없을 때 기준 압탕과 주물의 모듈을 같게 놓습니다. 목은 열적 연결을 반영한 별도 유효 모듈을 입력합니다. 냉금 강도에 따라 오른쪽 응고면 속도가 빨라지고 주물의 유효 응고시간도 C = 1/(1+0.15·chill)로 짧아지게 근사했습니다. 용탕 유동·잠열·수축공 크기를 격자로 계산하는 해석은 아닙니다.',
      refs:[['SFSA · Feeding & Risering Guidelines','https://beckermann.lab.uiowa.edu/sites/beckermann.lab.uiowa.edu/files/2023-10/redbook.pdf'],['Chvorinov 법칙','https://www.foundrylexicon.com/en/foundry-lexicon/Encyclopedia/show/chvorinovs-rule-4627/']]
    }
  });

  /* =========================================================================
   * 2. expendable-mold — 인베스트먼트 vs 로스트 폼 주조
   * ========================================================================= */
  // Top gate. Metal can rise in a hollow shell only after the jet reaches the floor.
  function patternCycle(s){
    const f=s.variantId==='lost-foam',p=s.p;
    const dewax=f?0:smooth(p,.224,.337);
    const uFall=clamp((p-.407)/(.565-.407));
    const fallLocalY=lerp(3.39,0,uFall*(0.42+0.58*uFall));
    const pour=f?smooth(p,.407,.46):clamp((3.39-fallLocalY)/(3.39-2.34),0,1);
    const front=f?2.34*(1-smooth(p,.46,.835)):2.34*smooth(p,.565,.835);
    const air=f?0:clamp(fallLocalY,0,2.34);
    return {p,f,dewax,pour,fallLocalY,front,air,cool:smooth(p,.836,.921),release:smooth(p,.924,1)}
  }
  window.registerScene({
    id:'expendable-mold',title:'인베스트먼트와 로스트 폼 주조',enTitle:'Investment casting / lost foam',
    pillar:'제조·가공',courses:['기계공작법'],unit:'11장 · 주조 공정',
    question:'쇳물이 위에서 내려올 때, 모형은 이미 없어졌을까요?',liveDiagram:true,
    thumbAt:.635,camera:{pos:[2.2,1.28,8.7],target:[0,.19,0],fov:34,span:5.9},
    hasCutaway:true,defaultCutaway:true,period:15.2,
    variants:[{id:'investment',label:'인베스트먼트',hiddenParams:['perm']},{id:'lost-foam',label:'로스트 폼'}],
    params:[{key:'perm',label:'가스 배출 경향',min:.2,max:1,step:.05,unit:'',default:.65}],
    stages:[
      {at:0,title:'모형',desc:s=>s.variantIndex?'흰 발포수지로 제품과 세로 탕구를 함께 만듭니다.':'청록색 왁스로 제품과 세로 탕구를 함께 만듭니다.'},
      {at:.122,title:'주형',desc:s=>s.variantIndex?'코팅한 모형 주위에 건조 모래를 다집니다.':'왁스 겉에 세라믹을 여러 겹 입힙니다.'},
      {at:.211,title:'주입 전',desc:s=>s.variantIndex?'모래 속의 흰 모형은 아직 그대로입니다.':'입구를 아래로 돌려 녹인 왁스를 빼고 빈 셸을 소성합니다.'},
      {at:.405,title:'주입',desc:'레이들을 기울여 위쪽 컵에 쇳물을 붓습니다.'},
      {at:.46,title:'유입',desc:s=>s.variantIndex?'쇳물과 맞닿은 탕구의 발포수지부터 열분해됩니다.':'빈 통로를 지나 쇳물이 먼저 바닥에 닿습니다.'},
      {at:.565,title:'충전',desc:s=>s.variantIndex?'주황색 경계가 아래로 내려갑니다. 분해 가스는 옆으로 빠집니다.':'바닥에 모인 쇳물의 수면이 위로 올라옵니다.'},
      {at:.836,title:'응고',desc:'모형 자리를 채운 금속이 식어 굳습니다.'},
      {at:.924,title:'탈형',desc:s=>s.variantIndex?'모래를 털어내면 탕구가 붙은 주물이 남습니다.':'세라믹 껍질을 깨서 주물을 꺼냅니다.'}
    ],
    parts:[{id:'shell',name:'주형',role:'캐비티 바깥을 지지합니다.'},{id:'pattern',name:'모형',role:'한 번 쓰는 왁스 또는 발포수지입니다.'},{id:'melt',name:'주입 금속',role:'컵에서 세로 탕구로 흘러갑니다.'},{id:'cup',name:'주입 컵',role:'레이들에서 쇳물을 받습니다.'},{id:'gas',name:'열분해 가스',role:'투과성 코팅을 거쳐 모래 사이로 빠져나갑니다.'}],
    mount(ctx){
      const root=new T.Group(),{add,b,c,a,group,pin}=shop(root),cut=ctx.cutaway,lf=ctx.variantId==='lost-foam';
      root.add(makeBase(6.9,3.2,.22));
      const carrier=group(0,-.33,0),mold=group(0,-1.37,0,carrier),wrap=group(0,0,0,mold),bed=group(0,0,0,mold);
      const metal=makeDynMat(0xff8929,{emissive:0xf3660b,emissiveIntensity:.48}),ceramic=makeDynMat(0xe3c496),pattern=makeDynMat(lf?0xe5f2ff:0x26c7b4,{roughness:.95,metalness:.01});
      const angle={thetaStart:PI/2,thetaLength:cut?PI:TAU,radialSegs:56,edges:false};
      const sections=[[0,.32,1.05],[.32,1.10,.6],[1.10,1.45,.91],[1.45,2.34,.204]];
      function part(r,col,id){
        return add(CAD.cyl(r,r,1,col,{...angle,cutMat:col,partId:id}),0,0,0,mold)
      }
      const bands=sections.map(([l,h,r])=>({l,h,r,pre:part(r,pattern,'pattern'),post:part(r,metal,'melt')}));
      function interval(m,l,h){
        m.visible=h-l>.0001;m.position.y=(l+h)/2;m.scale.y=Math.max(.0001,h-l)
      }
      const skinPts=[[0,-.118],[1.176,-.118],[1.176,.43],[.714,.43],[.714,.989],[1.029,.989],[1.029,1.562],[.319,1.562],[.319,2.34],[.204,2.34],[.204,1.45],[.91,1.45],[.91,1.1],[.6,1.1],[.6,.32],[1.05,.32],[1.05,0],[0,0],[0,-.118]];
      const wall=(pts,col,id,parent)=>add(CAD.lathe(pts,col,{phiStart:PI/2,phiLength:cut?PI:TAU,segs:60,cutMat:col,partId:id,edges:false}),0,0,0,parent);
      const sides=wall(skinPts,ceramic,'shell',wrap);
      const cup=wall([[.204,2.342],[.54,2.73],[.65,2.73],[.319,2.342],[.204,2.342]],ceramic,'cup',wrap);
      // Reusable pattern assembly base plate holding wax/foam pattern flush on plinth before ceramic/sand build
      const patternBase=c('pattern',0,-.059,0,1.08,.116,'y','dark',mold);
      // Grounded Z-axis rotary trunnion pedestal & rear cradle yoke (pivot aligned with carrier Z-rotation axis at x=0, y_local=1.37!)
      const trunnionStands=group(0,0,0),cradleGrp=group(0,0,0,wrap);
      let trunnionPost=null,trunnionSleeve=null;
      if(!lf){
        b('',0,-1.76,-1.36,.56,.12,.44,'dark',trunnionStands);
        trunnionPost=b('',0,-.92,-1.36,.22,1.00,.22,'die',trunnionStands);
        trunnionSleeve=add(CAD.tubeHollow(.11,.062,.22,'brass',{axis:'z',segs:20}),0,-.33,-1.36,trunnionStands);
        c('',0,1.37,-1.351,.056,.218,'z','steelLight',cradleGrp);
        b('',0,1.37,-1.18,1.92,.13,.12,'steelLight',cradleGrp);
        for(const sgn of [-1,1]){
          b('',sgn*.88,1.37,-.881,.14,.13,.474,'steelLight',cradleGrp);
        }
      }
      const plinth=group(0,-1.98,0);
      b('',0,.08,0,4.51,.16,2.88,'dark',plinth);
      const sandMat=CAD.mat.sandCut;
      if(lf){
        const sideGeom=new T.Shape();
        const points=[...skinPts.slice(1,9),[2.06,2.34],[2.06,-.117]];
        points.forEach(([x,y],i)=>i?sideGeom.lineTo(x,y):sideGeom.moveTo(x,y));
        const zDepth=cut?1.35:2.70,zStart=-1.35;
        for(let sign of [-1,1]){
          const side=add(new T.Mesh(new T.ExtrudeGeometry(sideGeom,{depth:zDepth,bevelEnabled:false}),sandMat),0,0,zStart,bed);
          CAD.tag(side,'shell');side.scale.x=sign;
          b('shell',sign*2.113,1.11,cut?-.675:0,.096,2.48,zDepth,'die',bed)
        }
        b('shell',0,1.112,-1.392,4.12,2.46,.08,'die',bed);
        b('shell',0,-.059,cut?-.675:0,4.12,.116,zDepth-.01,'sand',bed);
        if(!cut){
          const lfFrontMat=makeDynMat(0xc8a26e,{transparent:true,opacity:0.40,roughness:0.92,depthWrite:false});
          b('shell',0,1.112,1.35,4.12,2.28,.06,lfFrontMat,bed);
          b('shell',0,2.30,1.39,4.32,.12,.09,'die',bed);
          b('shell',0,-.06,1.39,4.32,.12,.09,'die',bed);
        }
      }
      const jet=part(.069,metal,'melt');
      const updateCupFill=makeConeFill(mold,'melt',metal,{x:0,yBot:2.34,yTop:2.66,rBot:0.198,rTop:0.46,cut});
      // Grounded slewing ladle column & telescoping carriage arm (untagged crane mast so zero cup tag spoof!)
      const ladleMast=group(0,0,0);
      b('',-3.12,-1.91,-.84,.54,.14,.58,'dark',ladleMast);
      c('',-3.12,.38,-.84,.09,4.44,'y','steelLight',ladleMast);
      const ladleCollar=add(CAD.tubeHollow(.145,.092,.24,'brass',{segs:20}),-3.12,1.66,-.84,ladleMast);
      const ladleGear=b('',-3.31,1.66,-.84,.18,.22,.22,'dark',ladleMast);
      const ladleWheel=c('',-3.43,1.66,-.84,.14,.04,'x','brass',ladleMast);
      const ladleGusset=b('',-2.85,1.49,-.84,.46,.06,.08,'die',ladleMast);
      ladleGusset.rotation.z=0.60;
      const ladleBoom=b('',-1.80,1.66,-.84,1.00,.11,.12,'steelLight',ladleMast);
      const ladlePin=c('',-.503,1.66,-.68,.058,1.00,'z','brass',ladleMast);
      const pot=group(0,1.98,0);
      add(CAD.tubeHollow(.59,.503,.89,'steelLight',{partId:'cup',segs:48,halfSection:cut,cutMat:'die'}),-.503,-.445,0,pot);
      c('cup',-.503,-.935,0,.59,.086,'y','die',pot);
      const pourMetalMat=makeDynMat(0xff8929,{emissive:0xf3660b,emissiveIntensity:.48});
      const ladleFluid=makeLadleFluid(pot,'cup',pourMetalMat,{cx:-.503,cz:0,r:.500,yBot:-.84,yTop:0.0,cut,fill0:.76});
      const pour=c('melt',0,1.48,0,.069,1,'y',pourMetalMat);
      const wax=c('pattern',0,-1.88,0,.074,.51,'y',pattern);
      const gas=Array.from({length:10},()=>pin('gas',0,0,0,.057,makeDynMat(0x3ca1ce,{emissive:0x1356a4,emissiveIntensity:.62}),mold));
      let active;
      return {root,update(s){
        const d=active=patternCycle(s),{p,f,front,air,dewax,cool,release}=d;
        const build=smooth(p,.121,.197);
        const shellBuilt=build>.5;
        const liftDewax=f?0:(smooth(p,.164,.182)-smooth(p,.358,.382));
        const turn=f?0:smooth(p,.184,.242)-smooth(p,.312,.356);
        const settleAfterShakeout=smooth(release,.16,.38);
        const carrierY=-.33+.68*liftDewax-.118*settleAfterShakeout;
        carrier.rotation.z=PI*turn;carrier.position.y=carrierY;
        trunnionStands.visible=!f&&shellBuilt&&release<.16;
        if(!f&&trunnionPost&&trunnionSleeve){
          const postBot=-1.70,postTop=carrierY-.112;
          trunnionPost.position.y=(postBot+postTop)*0.5;
          trunnionPost.scale.y=Math.max(.12,postTop-postBot);
          trunnionSleeve.position.y=carrierY;
        }
        plinth.position.y=-1.98;
        wrap.visible=!f&&shellBuilt&&release<.16;
        wrap.position.y=0;
        sides.visible=cup.visible=cradleGrp.visible=wrap.visible;
        bed.visible=f&&shellBuilt&&release<.16;
        bed.scale.y=1;
        bed.position.y=0;
        patternBase.visible=!shellBuilt&&release<.01;
        wax.visible=!f&&p>.242&&p<.334;
        wax.position.y=-.255-1.17*(1-dewax);wax.scale.y=(3.11-2.34*(1-dewax))/.51;
        const gate=2.34,low=f?front:0,high=f?(p<.46?0:gate):front;
        for(const {l,h,pre,post} of bands){
          interval(pre,l,Math.min(h,f?front:gate*(1-dewax)));
          interval(post,Math.max(l,low),Math.min(h,high))
        }
        metal.color.set(0xff9022).lerp(new T.Color(0xa2b7c8),cool);metal.emissiveIntensity=.48*(1-cool);
        const isPouring=p>=.407&&p<=.835;
        const thetaPot=p<.407
          ?lerp(0,ladleFluid.theta0,smooth(p,.382,.407))
          :isPouring
            ?lerp(ladleFluid.theta0,1.44,clamp((p-.407)/(.835-.407)))
            :lerp(1.44,0,smooth(p,.835,.90));
        pot.rotation.z=-thetaPot;
        pot.position.x=-2.20*(1-smooth(p,.382,.407)+smooth(p,.835,.90));
        pot.position.y=1.98;
        const potLug=new T.Vector3(-.503,-.445,-.592).applyAxisAngle(new T.Vector3(0,0,1),pot.rotation.z).add(pot.position);
        const boomL=-2.972,boomR=potLug.x-.06;
        ladleCollar.position.y=potLug.y;
        ladleGear.position.y=potLug.y;
        ladleWheel.position.y=potLug.y;
        ladleGusset.position.y=potLug.y-.16;
        ladleBoom.position.set((boomL+boomR)*0.5,potLug.y,-.84);
        ladleBoom.scale.x=Math.max(.08,boomR-boomL);
        const pinZ0=-.778,pinZ1=potLug.z;
        ladlePin.position.set(potLug.x,potLug.y,(pinZ0+pinZ1)*0.5);
        ladlePin.scale.y=Math.max(.05,Math.abs(pinZ1-pinZ0));
        ladleFluid.update(thetaPot,isPouring,p>.835);
        pour.visible=p>.407&&p<.836;
        const end=-1.70+(f?2.34:Math.max(2.34,d.fallLocalY));
        pour.position.set(pot.position.x,(end+pot.position.y)*.5,0);
        pour.scale.set(1,Math.max(.0001,pot.position.y-end+.015),1);
        const cupAmt=f?smooth(p,.46,.54):smooth(p,.64,.82);
        updateCupFill(cupAmt);
        interval(jet,Math.max(air,front),gate);
        jet.visible=!f&&d.fallLocalY<2.34&&p<.835;
        gas.forEach((dot,i)=>{
          const a=clamp((p-.46)/.375),v=(a*(2+3*s.params.perm)+i*.297)%1;
          dot.visible=f&&p>.478&&p<.855&&v<.96;
          const r=front<.32?1.17:front<1.1?.73:front<1.45?1.06:.39;
          dot.position.set((i%2?-1:1)*(r+v*(2.01-r)),Math.min(2.26,front+.39*v),.048);
          dot.scale.setScalar((.64+Math.sin(v*PI)*.44)*(1.27-.60*s.params.perm))
        });
        root.userData.path={p,front,air,foam:f?front:0,wax:f?0:1-dewax,jet:jet.visible,received:bands[0].post.visible}
      },anchors(){
        const a=active||patternCycle({...ctx,p:0});
        return {shell:[1.12,-1,.05],cup:[.54,1.04,.10],...(a.p<.836?{melt:[-.28,.40,.14]}:{melt:[0,-.85,.23]}),...(a.f&&a.p>.47&&a.p<.836?{gas:[1.25,a.front-1.5,.1]}:{}),...(a.f?a.front>.01:a.dewax<1)?{pattern:[0,-1.46,.2]}:{}}
      }}
    },
    readout(s){
      const d=patternCycle(s), perm=safeNum(s.params?.perm,.65);
      const rows=[['모형',d.f?d.p<.46?'발포수지 유지':d.p<.835?'접촉면에서 분해':'치환 완료':d.p<.224?'왁스':d.p<.337?'왁스 배출':'탈왁스 완료'],['쇳물',d.p<.407?'주입 전':d.p<.46?'컵으로 낙하':d.p>=.835?'충전 완료':d.f?'아래로 치환':d.p<.565?'바닥으로 낙하':'아래부터 채움']];
      if(d.f)rows.push(['가스 배출 경향',perm.toFixed(2)+' ('+(perm<.4?'배압 주의':perm>.75?'원활':'보통')+')']);
      return rows;
    },
    annotations(state){
      const p=state.p??state.progress??0, lf=(state.variantIndex??(state.variantId==='lost-foam'?1:0))===1;
      const d=patternCycle({p,variantId:lf?'lost-foam':'investment',params:{perm:state.params?.perm??.65}});
      if(p<.405)return [
        {kind:'dim',from:[1.35,-1.37,.18],to:[1.35,.97,.18],offset:28,label:'모형 높이',color:'#38bdf8'},
        !lf&&p>=.224?{kind:'vector',from:[0,.25,.18],to:[0,-.65,.18],label:'탈왁스 배출',color:'#f59e0b'}:{kind:'datum',baseFrom:[-1.35,-1.37,.18],baseTo:[0.85,-1.37,.18],label:'주형 기준면',color:'#2dd4bf'}
      ];
      if(p<.836)return [
        {kind:'datum',baseFrom:[-1.08,-1.37+d.front,.18],baseTo:[1.08,-1.37+d.front,.18],label:lf?'열분해 치환면':'용탕 충전 수위',color:'#2dd4bf'},
        lf?{kind:'vector',from:[.82,-1.37+d.front+.15,.2],to:[1.62,-1.37+d.front+.32,.2],label:'분해가스 배출',color:'#38bdf8'}:{kind:'vector',from:[.18,1.08,.18],to:[.18,.28,.18],label:'상부 주입',color:'#f59e0b'}
      ];
      return [
        {kind:'dim',from:[-1.05,-1.21,.22],to:[1.05,-1.21,.22],offset:-24,label:'주물 폭',color:'#38bdf8'},
        {kind:'pin',at:[0,-.65,.22],label:lf?'탈사 완료':'셸 파쇄 탈형',color:'#2dd4bf'}
      ];
    },
    render2D(s){
      const d=patternCycle(s);let a='';
      for(const [l,h,r] of [[0,.32,1.05],[.32,1.1,.6],[1.1,1.45,.91],[1.45,2.34,.204]]){
        function band(lo,hi,c){if(hi>lo)a+='<rect x="'+(133-r*66)+'" y="'+(220-64*hi)+'" width="'+132*r+'" height="'+64*(hi-lo)+'" fill="'+c+'"/>'}
        band(l,h,'#25384b');band(l,Math.min(h,d.f?d.front:2.34*(1-d.dewax)),d.f?'#eef5ff':'#35bdad');
        band(Math.max(l,d.f?d.front:0),Math.min(h,d.f?2.34:d.front),d.cool>.54?'#9badbb':'#ff922f')
      }
      a+='<path d="M98 45 L119 70 M168 45 L147 70" fill="none" stroke="#d7b483" stroke-width="6"/>';
      if(d.p>.407&&d.p<.836)a+='<path d="M133 33 V'+(d.p<.46?33+37*d.pour:d.f?70:220-64*Math.max(d.air,d.front))+'" stroke="#ffab48" stroke-width="8"/>';
      a+=SVG.badge(298,105,d.f?'폼은 주입 때까지 유지':'왁스는 주입 전에 제거','#85dfce')+SVG.badge(298,148,d.f?'위에서 아래로 치환':'낙하 후 아래부터 충전','#ffbf6e');
      if(d.f){
        const perm=safeNum(s.params?.perm,.65);
        a+=SVG.arrow(214,186,214+30+56*perm,186,'#38bdf8',2,'가스 배출 '+perm.toFixed(2),[0,-8]);
      }
      return SVG.wrap(a,'상부 주입 단면',d.f?'로스트 폼':'인베스트먼트')
    },
    info:{
      mechanism:'두 방식 모두 위에서 붓는 예입니다. 빈 셸에서는 액체가 먼저 바닥까지 떨어집니다. 발포 모형에서는 금속의 열로 바로 앞의 수지가 분해되어야 그 자리에 쇳물이 들어갑니다.',
      pitfall:'주입 위치와 공동이 채워지는 방향은 다릅니다. 옆이나 아래로 우회하는 탕구계를 쓰면 충전 순서도 달라집니다.',
      checkQ:'주입 직전, 세로 탕구 안에 무엇이 있나요?',checkA:'탈왁스한 셸은 비어 있고 로스트 폼은 발포수지가 남아 있습니다.',
      assumptions:'상부 직결 탕구를 쓴 단면 예입니다. 코팅 두께, 셸 제거와 건조·소성 시간을 단순화했습니다. 푸른 점은 가스의 이동 방향을 나타냅니다.',
      refs:[['Investment Casting Institute','https://www.investmentcasting.org/uploads/8/1/9/8/81988734/icwhitepaper.pdf'],['Foseco · Lost foam','https://www.foseco.com/en/casting-processes/lost-foam-casting']]
    }
  });

  /* =========================================================================
   * 3. die-casting — 냉가압실식 vs 열가압실식 다이캐스팅과 형체력
   * ========================================================================= */
window.registerScene({
    id: 'die-casting',
    title: '냉가압실식 vs 열가압실식 다이캐스팅과 형체력',
    enTitle: 'Cold vs Hot Chamber Die Casting & Clamping Force',
    pillar: '제조·가공',
    courses: ['기계공작법'],
    unit: '11장 · 주조 공정',
    question:'금형이 열렸는데 주물이 왜 코어에 남고, 어떤 힘이 주물을 떼어 낼까요?',liveDiagram:true,
    thumbAt: .43,defaultCutaway:true,thumbCutaway:true,sharedParams:['wp'],
    camera:{pos:[.92,1.47,10.1],target:[0,-.2,0],fov:32,span:5.6},
    hasCutaway:true,
    period:16,
    rebuildOnParam: false,
    variants: [
      { id: 'cold', label: '냉가압실식 (외부 레이들·Al)', presetParams: { p: 90, wp: 100 } },
      { id: 'hot', label: '열가압실식 (보온로 구즈넥·Zn/Sn)', presetParams: { p: 55, wp: 100 } }
    ],
    params: [
      { key: 'p', label: '공동 압력', min: 40, max: 140, step: 5, unit: 'MPa', default: 80 },
      { key: 'wp', label: '캐비티 투영 폭', min: 60, max: 140, step: 5, unit: 'mm', default: 100 }
    ],
    stages: [
      {at:0,title:'형 닫기',desc:'오른쪽 코어가 왼쪽 홈에 들어가면 남은 틈이 제품의 두께입니다.'},
      {at:.105,title:'용탕 공급',desc:s=>s.variantId==='cold'?'외부 레이들이 수평 슬리브에 용탕을 붓습니다.':'보온로의 용탕이 열린 옆 구멍으로 들어갑니다.'},
      {at:.255,title:'사출',desc:s=>s.variantId==='cold'?'플런저가 주입구를 지나 용탕을 오른쪽으로 밉니다.':'플런저가 옆 구멍을 막고 용탕을 구즈넥으로 밀어 올립니다.'},
      {at:.363,title:'충전',desc:'용탕이 코어 끝에 닿고 양쪽 벽을 따라 퍼집니다.'},
      {at:.495,title:'응고',desc:'형체력으로 금형이 벌어지지 않게 잡습니다.'},
      {at:.604,title:'형 열기',desc:'금형이 열려도 주물은 오른쪽 코어를 감싸고 있습니다.'},
      {at:.785,title:'핀 전진',desc:'가동 금형이 멈춘 뒤 두 핀이 주물 가장자리를 왼쪽으로 밉니다.'},
      {at:.91,title:'분리',desc:'코어를 벗어난 주물이 아래로 떨어집니다.'}
    ],
    parts: [
      { id: 'fixedDie', name: '고정 금형·플라텐', role: '사출부와 결합되어 형체 반력을 지지' },
      { id: 'moveDie', name: '이동 금형·플라텐', role: '개폐 이동 및 형체력을 전달' },
      { id: 'shot', name: '슬리브 / 구즈넥', role: '용탕을 받아 고압으로 공동에 밀어 넣는 실린더' },
      { id: 'ejector', name: '이젝터 핀·플레이트', role: '응고된 제품을 금형에서 밀어내 취출' },
      {id:'casting',name:'주물',role:'코어를 둘러싸며 굳은 상자 모양 제품'},
      { id: 'tiebar', name: '타이바(형체력 경로)', role: '내부 사출압에 의한 분리력 F=p·A_p를 인장 지지' }
    ],

    mount(ctx) {
      const root=new T.Group(),{add,b,c,a,group}=shop(root),cut=!!ctx.cutaway,cold=ctx.variantId==='cold';
      const molten=makeDynMat(0xff8c2a,{emissive:0xe75812,emissiveIntensity:.48}),inside=makeDynMat(0x203547);
      const machine=group(),tool=group(),piece=group(),eject=group(0,0,0,tool);
      const dynamic=(id,col,g)=>b(id,0,0,0,1,1,1,col,g);
      const yBase=FLOOR_Y+0.23; // -1.97
      root.add(makeBase(9.86,2.96,.23));

      // Helper: extruded steel platen/die block along X [x0..x1], spanning Y [y0..y1] and Z [z0..z1]
      // with true drilled circular bores and optional central square pocket (zero rectangular air trenches!).
      // When cut===true (z1===0), centerline bores/pockets at z===0 indent the z===0 section edge cleanly.
      function boredBlock(id,x0,x1,y0,y1,z0,z1,centerIndents,interiorHoles,matName,parent){
        const shape=new T.Shape();
        const sxMin=-z1,sxMax=-z0; // under Ry(+PI/2): world_x = x0+sz, world_y = sy, world_z = -sx
        if(cut&&Math.abs(z1)<1e-6&&centerIndents&&centerIndents.length){
          const sorted=[...centerIndents].sort((u,v)=>u.y-v.y);
          shape.moveTo(0,y0);
          for(const ind of sorted){
            if(ind.kind==='circle'){
              shape.lineTo(0,ind.y-ind.r);
              shape.absarc(0,ind.y,ind.r,-PI/2,PI/2,false);
            }else if(ind.kind==='rect'){
              shape.lineTo(0,ind.y-ind.hh);
              shape.lineTo(ind.dz,ind.y-ind.hh);
              shape.lineTo(ind.dz,ind.y+ind.hh);
              shape.lineTo(0,ind.y+ind.hh);
            }
          }
          shape.lineTo(0,y1);
          shape.lineTo(sxMax,y1);
          shape.lineTo(sxMax,y0);
          shape.closePath();
        }else{
          shape.moveTo(sxMin,y0);
          shape.lineTo(sxMax,y0);
          shape.lineTo(sxMax,y1);
          shape.lineTo(sxMin,y1);
          shape.closePath();
          if(centerIndents){
            for(const ind of centerIndents){
              const hp=new T.Path();
              if(ind.kind==='circle'){
                hp.absarc(0,ind.y,ind.r,0,TAU,true);
              }else if(ind.kind==='rect'){
                hp.moveTo(-ind.dz,ind.y-ind.hh);
                hp.lineTo(-ind.dz,ind.y+ind.hh);
                hp.lineTo(ind.dz,ind.y+ind.hh);
                hp.lineTo(ind.dz,ind.y-ind.hh);
                hp.closePath();
              }
              shape.holes.push(hp);
            }
          }
        }
        if(interiorHoles){
          for(const h of interiorHoles){
            if(cut&&h.z>-h.r-0.01)continue;
            const hp=new T.Path();
            hp.absarc(-h.z,h.y,h.r,0,TAU,true);
            shape.holes.push(hp);
          }
        }
        const geo=new T.ExtrudeGeometry(shape,{depth:x1-x0,bevelEnabled:false,curveSegments:22});
        const mat=typeof matName==='string'?CAD.mat[matName]:matName;
        const m=new T.Mesh(geo,mat);
        m.rotation.y=PI/2;
        m.position.set(x0,0,0);
        CAD.tag(m,id);
        (parent||root).add(m);
        return m;
      }

      const zBack=-1.12,zFront=cut?0:1.12;
      const moldZBack=-0.74,moldZFront=cut?0:0.74;
      const tieY=1.39,tieZ=0.88,tieR=0.078,tieHoleR=0.092;
      const tieHoles=[];
      for(const sy of [-1,1])for(const sz of [-1,1])tieHoles.push({y:sy*tieY,z:sz*tieZ,r:tieHoleR});

      // 1. Stationary Platen + Cover Die Block (bolted to bed on outer feet, central cylindrical shot bore r=0.168)
      boredBlock('fixedDie',-.94,-.48,-1.66,1.66,zBack,zFront,[{kind:'circle',y:0,r:.168}],tieHoles,'die',root);
      for(const sz of (cut?[-1]:[-1,1])){
        b('fixedDie',-.71,-1.815,sz*.92,.58,.31,.36,'dark',root);
      }
      // 4 Corner Tiebars + stationary nuts (extended cleanly to Rear End Platen at [4.24..4.60])
      for(const sy of [-1,1]){
        for(const sz of (cut?[-1]:[-1,1])){
          c('tiebar',1.83,sy*tieY,sz*tieZ,tieR,5.90,'x','steelLight',root);
          add(CAD.tubeHollow(.145,tieR+.004,.16,'brass',{axis:'x',partId:'tiebar',segs:24}),-1.022,sy*tieY,sz*tieZ,root);
          add(CAD.tubeHollow(.145,tieR+.004,.16,'brass',{axis:'x',partId:'tiebar',segs:24}),4.682,sy*tieY,sz*tieZ,root);
        }
      }

      // Dynamic cavity & core geometry rebuilt cleanly whenever wp changes (compact mold base inside tiebar envelope!)
      const wp0=safeNum(ctx.params?.wp,100),h0=.77*wp0/100;
      let builtWp=-1,coverCavityMesh=null,ejectorDieMesh=null;
      const dieDynamicGrp=group(0,0,0,root);
      const moveDieDynamicGrp=group(0,0,0,tool);

      function rebuildDieBlocks(wpVal){
        if(Math.abs(wpVal-builtWp)<1e-4)return;
        builtWp=wpVal;
        while(dieDynamicGrp.children.length){const ch=dieDynamicGrp.children.pop();ch.geometry.dispose();}
        while(moveDieDynamicGrp.children.length){const ch=moveDieDynamicGrp.children.pop();ch.geometry.dispose();}
        const hh=.77*wpVal/100,pinY=.80*hh;
        const moldHalfY=Math.max(1.18,hh+0.20),moldHalfZ=Math.max(0.74,hh+0.12);
        const mZ0=-moldHalfZ,mZ1=cut?0:moldHalfZ;
        // Cover die cavity block [-0.48..0.00]: solid outer steel with square cavity pocket [-hh..hh]
        coverCavityMesh=boredBlock('fixedDie',-.48,0,-moldHalfY,moldHalfY,mZ0,mZ1,[{kind:'rect',y:0,hh,dz:hh}],[],'steelLight',dieDynamicGrp);
        // Ejector die core block [0.00..0.48]: ONE solid continuous steel block with 2 round drilled pin bores (r=0.056)
        ejectorDieMesh=boredBlock('moveDie',0,.48,-moldHalfY,moldHalfY,mZ0,mZ1,[
          {kind:'circle',y:-pinY,r:.056},
          {kind:'circle',y:pinY,r:.056}
        ],[],'die',moveDieDynamicGrp);
      }
      rebuildDieBlocks(wp0);

      // 2. Moving Die Assembly: Core + Ejector Box Spacer Blocks (fitting strictly between tiebars!) + Moving Platen
      const coreMat=makeDynMat(0x74adcf),core=dynamic('moveDie',coreMat,tool);
      // Upper & lower spacer blocks forming an enclosed Ejector Box [0.48..1.38] clear of tiebars (|y|<=1.18, |z|<=0.74)
      b('moveDie',.93,1.06,cut?-.37:0,.898,.24,cut?.74:1.48,'die',tool);
      b('moveDie',.93,-1.06,cut?-.37:0,.898,.24,cut?.74:1.48,'die',tool);
      // Rear Moving Platen [1.38..1.80] with 4 tiebar bores + central circular ejector push-rod bore (r=0.098)
      boredBlock('moveDie',1.38,1.80,-1.66,1.66,zBack,zFront,[{kind:'circle',y:0,r:.098}],tieHoles,'die',tool);
      for(const sy of [-1,1]){
        for(const sz of (cut?[-1]:[-1,1])){
          add(CAD.tubeHollow(.132,tieR+.004,.10,'brass',{axis:'x',partId:'moveDie',segs:24}),1.852,sy*tieY,sz*tieZ,tool);
        }
      }
      // Sliding bolster shoes on outer bed rails (|z| in [0.76..1.10]), completely clear of central drop chute & rear platen feet!
      for(const sz of (cut?[-1]:[-1,1])){
        b('moveDie',1.14,-1.815,sz*.93,1.32,.31,.34,'dark',tool);
      }

      // 4. Ejector Plate + Drilled Guide Pillar Bores + Cylindrical Ejector Pins + Hydraulic Ejector Cylinder & Push Rod
      const ejPillarHoles=[{y:-.74,z:-.46,r:.046},{y:.74,z:-.46,r:.046}];
      for(const sy of [-1,1]){
        c('moveDie',.93,sy*.74,-.46,.036,.896,'x','steelLight',tool);
        add(CAD.tubeHollow(.070,.042,.32,'brass',{axis:'x',partId:'ejector',segs:18}),.68,sy*.74,-.46,tool);
      }
      // Hydraulic Ejector Cylinder housing bolted directly to back center of Moving Platen [1.802..2.28]
      add(CAD.tubeHollow(.22,.098,.476,'mintDark',{axis:'x',partId:'ejector',halfSection:cut,cutMat:'die',segs:28}),2.04,0,0,tool);
      c('ejector',2.306,0,0,.22,.048,'x','die',tool);
      // Drilled Ejector Plate [1.082..1.20] + Retainer Plate [1.00..1.08] inside Ejector Box
      boredBlock('ejector',1.082,1.20,-.90,.90,-.64,cut?0:.64,[],ejPillarHoles,'mintDark',eject);
      boredBlock('ejector',1.00,1.08,-.88,.88,-.62,cut?0:.62,[],ejPillarHoles,'steelLight',eject);
      const ejectPushRod=c('ejector',1.66,0,0,.074,1.00,'x','steelLight',eject);
      const pins=[-1,1].map(sign=>({
        sign,
        pin:c('ejector',.499,sign*.80*h0,0,.046,.998,'x','machined',eject)
      }));

      // 6. Rear End Platen [4.24..4.60] + Twin Symmetric Main Clamping Cylinders (generous clearance at max mold open 1.74!)
      boredBlock('tiebar',4.24,4.60,-1.66,1.66,zBack,zFront,[],tieHoles,'dark',root);
      for(const sz of (cut?[-1]:[-1,1])){
        b('tiebar',4.42,-1.815,sz*.92,.48,.31,.36,'dark',root);
      }
      const clampRods=[-1,1].map(sy=>{
        c('tiebar',4.862,sy*1.02,-.52,.20,.52,'x','mintDark',root);
        return dynamic('tiebar','steelLight',root);
      });

      // Central Product Discharge Chute on machine bed (|z| <= 0.64, tagged 'fixedDie', zero overlap with outer shoes!)
      b('fixedDie',.92,-1.915,cut?-.32:0,1.62,.11,cut?.64:1.28,'stock',root);

      // 5. Cast Product (box shell + runner biscuit, hidden until molten metal actually enters cavity!)
      const shellMat=makeDynMat(0xff9a28,{emissive:0xff5511,emissiveIntensity:.48});
      const tail=dynamic('casting',shellMat,piece),plate=dynamic('casting',shellMat,piece);
      const castWalls=[-1,1].map(sign=>({sign,rim:dynamic('casting',shellMat,piece)}));
      const castSides=[];
      for(const sign of (cut?[-1]:[-1,1]))castSides.push({sign,metal:dynamic('casting',shellMat,piece)});
      const gate=dynamic('shot',molten);

      const makeCue=(label,color)=>{
        const canvas=document.createElement('canvas');canvas.width=512;canvas.height=104;
        const brush=canvas.getContext('2d');brush.fillStyle='#0b1926';brush.beginPath();brush.roundRect(4,4,504,96,28);brush.fill();
        brush.font='bold 55px "Malgun Gothic",sans-serif';brush.textAlign='center';brush.textBaseline='middle';brush.fillStyle=color;brush.fillText(label,256,55,476);
        const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
        const sp=new T.Sprite(new T.SpriteMaterial({map,depthWrite:false,depthTest:false}));
        sp.renderOrder=11;sp.scale.set(1.83,.372,1);root.add(sp);return sp;
      };
      const coreCue=makeCue('돌출 코어','#9de4ff'),socketCue=makeCue('오목한 형상부','#d6eef6'),pinCue=makeCue('이젝터 핀','#6fffe1');
      const force=a('ejector',[0,0,0],[1,0,0]);
      const arrows=[a('tiebar',[0,0,0],[1,0,0]),a('tiebar',[0,0,0],[1,0,0])];

      // 3. Cold-Chamber vs Hot-Chamber Injection Unit (100% grounded pedestals, enclosed shot cylinders & trunnion yokes)
      let supply;
      if(cold){
        const sleeve=group();gate.visible=false;
        // Shot sleeve with top pouring opening at x in [-2.58..-2.06]: rear barrel [-3.22..-2.58], lower trough [-2.58..-2.06], front barrel [-2.06..-0.94]
        add(CAD.tubeHollow(.24,.162,.64,'brass',{axis:'x',partId:'shot',halfSection:cut,cutMat:'brass',segs:32}),-2.90,0,0,sleeve);
        add(CAD.cyl(.24,.24,.52,'brass',{axis:'x',partId:'shot',thetaStart:PI*0.5,thetaLength:cut?PI*0.5:PI,capCut:false,openEnded:true,radialSegs:24}),-2.32,0,0,sleeve);
        add(CAD.tubeHollow(.24,.162,1.12,'brass',{axis:'x',partId:'shot',halfSection:cut,cutMat:'brass',segs:32}),-1.50,0,0,sleeve);
        // Grounded pedestals under shot sleeve & rear Hydraulic Shot Cylinder (flush on yBase=-1.97, top below tube outer r=0.24)
        for(const px of [-2.92,-1.42]){
          b('shot',px,-1.106,-.22,.26,1.724,.40,'die',sleeve);
        }
        add(CAD.tubeHollow(.25,.10,.82,'dark',{axis:'x',partId:'shot',halfSection:cut,cutMat:'die',segs:24}),-3.98,0,0,sleeve);
        c('shot',-4.422,0,0,.25,.06,'x','die',sleeve);
        b('shot',-3.98,-1.112,-.22,.34,1.712,.44,'dark',sleeve);
        b('shot',-3.40,-.31,-.22,.38,.12,.36,'die',sleeve);

        const ram=c('shot',-2.95,0,0,.152,.32,'x','tool',sleeve);
        const piston=c('shot',-3.65,0,0,.072,1.0,'x','steelLight',sleeve);
        const liquid=dynamic('shot',molten);

        // Grounded Ladle Tilting Mast & Linear Guide Rail + Yoke (tracks lug.x cleanly, reduced glare)
        b('shot',-2.76,-1.91,-.68,.88,.12,.46,'dark',sleeve);
        const ladleCarriage=b('shot',-2.76,-1.79,-.68,.30,.12,.30,'brass',sleeve);
        const ladlePost=b('shot',-2.76,-.34,-.68,.15,1.00,.14,'die',sleeve);
        const ladleCollarDC=add(CAD.tubeHollow(.13,.08,.22,'brass',{segs:18,partId:'shot'}),-2.76,.92,-.68,sleeve);
        const ladleGearDC=b('shot',-2.92,.92,-.68,.16,.20,.20,'dark',sleeve);
        const ladleYoke=c('shot',-2.76,.92,-.53,.058,1.00,'z','brass',sleeve);
        const pot=group(-2.35,.86,0);
        const potSatinMat=makeDynMat(0x7c90a3,{metalness:0.42,roughness:0.48});
        const potWall=CAD.tubeHollow(.46,.39,.74,potSatinMat,{partId:'shot',halfSection:cut,cutMat:'die',segs:44});
        add(potWall,-.39,-.37,0,pot);
        c('shot',-.39,-.782,0,.46,.08,'y','die',pot);
        const ladleFluid=makeLadleFluid(pot,'shot',molten,{cx:-.39,cz:0,r:.386,yBot:-.70,yTop:0.0,cut,fill0:.76});
        const stream=c('shot',-2.35,.55,0,.052,1,'y',molten);

        supply=d=>{
          const at=lerp(-2.98+2.28*d.stroke+(d.p>.604?Math.min(.18,d.open):0),-2.98,smooth(d.p,.785,.933));
          const h=-.145+.145*d.feed+.14*smooth(d.p,.255,.343);
          ram.position.x=at-.16;
          const rodL=-4.39,rodR=at-.322;
          piston.position.x=(rodL+rodR)*0.5;
          piston.scale.y=Math.max(.08,rodR-rodL);
          const liqL=at+.01,liqR=-.94+.46*smooth(d.p,.337,.363);
          bounds(liquid,liqL,Math.max(liqL+.001,liqR),-.145,h,-.14,cut?-.002:.14);
          liquid.visible=liquid.visible&&d.p>.11&&d.p<.495&&(liqR-liqL>.02);
          const isPouring=d.p>=.105&&d.p<=.255;
          const thetaPot=d.p<.105
            ?lerp(0,ladleFluid.theta0,smooth(d.p,.06,.105))
            :isPouring
              ?lerp(ladleFluid.theta0,1.44,clamp(d.feed))
              :lerp(1.44,0,smooth(d.p,.255,.36));
          const drop=smooth(d.p,.06,.105)-smooth(d.p,.255,.36);
          pot.rotation.z=-thetaPot;pot.position.y=1.38-.34*drop;
          const lug=new T.Vector3(-.39,-.39,-.462).applyAxisAngle(new T.Vector3(0,0,1),pot.rotation.z).add(pot.position);
          const postBot=yBase+.24,postTop=lug.y+.06;
          ladleCarriage.position.x=lug.x;
          ladlePost.position.set(lug.x,(postBot+postTop)*0.5,-.68);
          ladlePost.scale.y=Math.max(.2,postTop-postBot);
          ladleCollarDC.position.set(lug.x,lug.y,-.68);
          ladleGearDC.position.set(lug.x-.16,lug.y,-.68);
          const ykZ0=-.608,ykZ1=lug.z;
          ladleYoke.position.set(lug.x,lug.y,(ykZ0+ykZ1)*0.5);
          ladleYoke.scale.y=Math.max(.05,Math.abs(ykZ1-ykZ0));
          ladleFluid.update(thetaPot,isPouring,d.p>.255);
          const streamFall=clamp((d.p-.105)/.018);
          const sEnd=lerp(pot.position.y,h,streamFall);
          stream.visible=isPouring&&streamFall>.01;
          stream.position.set(-2.35,(pot.position.y+sEnd)/2,0);
          stream.scale.y=Math.max(.001,pot.position.y-sEnd);
          stream.scale.x=stream.scale.z=.65+.35*Math.sin(PI*d.feed);
        };
      }else{
        // Hot-chamber: grounded furnace pot + submerged gooseneck + grounded overhead C-frame hydraulic shot cylinder
        b('shot',-2.855,-1.85,-.36,2.91,.24,1.76,'die');
        for(const x of [-4.235,-1.47])b('shot',x,-1.105,-.36,.15,1.29,1.76,'dark');
        // Overhead gooseneck shot cylinder bridge grounded to furnace left wall (flush joints)
        b('shot',-4.235,.42,-.10,.16,1.76,.44,'dark');
        b('shot',-3.58,1.38,-.10,1.47,.16,.44,'dark');
        c('shot',-2.985,1.02,0,.19,.56,'y','mintDark');
        const bath=makeDynMat(0xe7641d,{emissive:0xad2e04,emissiveIntensity:.44});
        b('shot',-2.845,-1.135,-.68,2.61,1.195,.90,bath);
        b('shot',-3.795,-1.135,-.13,.72,1.195,.25,bath);
        b('shot',-2.01,-1.135,-.13,1.21,1.195,.25,bath);
        b('shot',-3.345,-1.29,.04,.18,.81,.4,'brass');
        b('shot',-3.345,-.20,.04,.18,.946,.4,'brass');
        b('shot',-2.625,-.498,.04,.18,1.54,.4,'brass');
        b('shot',-2.985,-1.62,.04,.89,.16,.4,'brass');
        b('shot',-2.987,-.639,-.12,.54,1.81,.1,inside);
        const head=dynamic('shot','tool'),rodHot=dynamic('shot','steelLight'),charge=dynamic('shot','hot');
        const wallMat=makeDynMat(0xdeb16f);
        const curve=new T.CatmullRomCurve3([[-2.96,-1.409],[-2.51,-1.409],[-2.25,-1.32],[-2.04,-1.04],[-1.79,-.31],[-1.59,-.081],[-1.35,0],[-.94,0]].map(([x,y])=>new T.Vector3(x,y,.084)));
        const path=curve.getSpacedPoints(96),span=path.map((v,i)=>{const t=path[Math.min(96,i+1)].clone().sub(path[Math.max(0,i-1)]).normalize();return new T.Vector3(-t.y,t.x,0)});
        function strip(lo,hi,mat,z,len=96){
          const draw=skin(machine,'shot',mat,len,1);
          draw((u,v,j)=>[path[j].x+span[j].x*lerp(lo,hi,v),path[j].y+span[j].y*lerp(lo,hi,v),z]);
          return machine.children.at(-1)
        }
        strip(-.245,-.135,wallMat,.231);strip(.135,.245,wallMat,.231);
        strip(-.136,.136,inside,.14);
        const fluid=strip(-.13,.13,molten,.21);
        const inlet=dynamic('shot','hot');
        const flow=[0,1,2].map(()=>a('shot',[0,0,0],[1,0,0],0xfff6b6));
        if(!cut){
          const curveExt=new T.CatmullRomCurve3([[-2.53,-1.409],[-2.25,-1.32],[-2.04,-1.04],[-1.79,-.31],[-1.59,-.081],[-1.35,0],[-.94,0]].map(([x,y])=>new T.Vector3(x,y,.084)));
          add(CAD.tag(new T.Mesh(new T.TubeGeometry(curveExt,64,.25,32),wallMat),'shot'),0,0,0,machine);
          b('shot',-2.987,-.66,.316,.89,1.83,.15,'brass');
          b('shot',-2.845,-1.11,.481,2.87,1.305,.12,'die')
        }
        supply=d=>{
          const y=-.32-.914*(d.stroke-smooth(d.p,.605,.804));
          bounds(head,-3.235,-2.735,y,y+.48,-.061,.227);
          bounds(rodHot,-3.07,-2.90,y+.482,.738,-.065,.15);
          const top=Math.min(y,-1.50+.96*d.feed+.26*smooth(d.p,.255,.304)-.26*smooth(d.p,.61,.79));
          bounds(charge,-3.23,-2.74,-1.52,top,-.04,.192);
          bounds(inlet,-3.48,-3.25,-.885,-.675,-.08,.129);
          const k=.12+.37*d.feed+.51*smooth(d.p,.297,.352)-.51*smooth(d.p,.604,.776);
          fluid.geometry.setDrawRange(0,Math.floor(k*96)*6);
          const feedIn=d.p>.102&&d.p<.254;
          flow.forEach((m,i)=>{
            m.visible=cut&&((feedIn&&i===0)||(d.p>.297&&d.p<.495));
            if(!m.visible)return;
            if(feedIn){CAD.updateArrow3D(m,[-3.98,-.78,.30],[-3.026,-.78,.30]);return}
            const ix=Math.floor(((d.p*6.32+i/3)%1)*79);
            if(ix+13>k*96){m.visible=false;return}
            const u=path[ix],v=path[ix+13];CAD.updateArrow3D(m,[u.x,u.y,.29],[v.x,v.y,.29]);
          });
          const g=smooth(d.p,.352,.363)-smooth(d.p,.61,.663);
          bounds(gate,-.94,-.94+.46*g,-.15,.15,-.15,cut?-.002:.15);
        };
      }

      let active,hasCast=false;
      return {root,dispose(){for(const m of [coreCue,socketCue,pinCue])m.material.map.dispose()},update(s){
        const d=active=dieCycle(s),h=d.half,r=.60*h,bore=.80*h;
        rebuildDieBlocks(d.wp);
        // Protruding core [-0.215..0.00] integrally mounted on Ejector Die front face x_local=0
        bounds(core,-.215,0,-r,r,-r,cut?0:r);
        pins.forEach(({sign,pin})=>{pin.position.y=sign*bore;});

        // Causal Ejection Chain: Hydraulic Ejector Cylinder push rod -> Ejector Plate -> Ejector Pin tip -> Casting contact -> Core clearance -> Gravity drop -> Retraction
        const sever=!!s.__severActuator;
        const coreEngagement=0.215;
        const ejectExtend=sever?0:(0.26*smooth(s.p,.785,.895)*(1-smooth(s.p,.94,.99)));
        const maxPush=sever?0:(0.26*smooth(Math.min(s.p,.90),.785,.895));
        eject.position.x=-ejectExtend;
        // Stretch central push rod flush from back of Ejector Plate (1.202) into Hydraulic Ejector Cylinder bore [1.802..2.28]
        const rodFrontLocal=1.202,rodRearLocal=2.14+ejectExtend;
        ejectPushRod.position.x=(rodFrontLocal+rodRearLocal)*0.5;
        ejectPushRod.scale.y=Math.max(.2,rodRearLocal-rodFrontLocal);

        // Pin tip starts at x_local = 0.00 and pushes casting; casting never lags behind pin tip!
        const pushedByPins=-maxPush;
        const clearedCore=(-pushedByPins)>=coreEngagement;
        const dropProgress=clearedCore?clamp((s.p-.885)/.095)**2:0;
        const castLocalX=clearedCore?Math.min(pushedByPins,-coreEngagement-.09*clamp((s.p-.86)/.10)):pushedByPins;

        hasCast=d.fill>0.01;
        const l=h*smooth(d.fill,0,.46);
        if(hasCast){
          const rimX1=-.215+.215*smooth(d.fill,.44,1);
          bounds(plate,-.42,-.215,-l,l,-l,cut?0:l);
          for(const {sign:i,rim} of castWalls){
            bounds(rim,-.215,rimX1,i<0?-h:r,i<0?-r:h,-h,cut?0:h);
          }
          for(const {sign:i,metal} of castSides){
            bounds(metal,-.215,rimX1,-r,r,i<0?-h:r,i<0?-r:h);
          }
          bounds(tail,-.58,-.42,-.15,.15,-.15,cut?-.002:.15);
          tail.visible=cold&&s.p>=.495;
        }else{
          plate.visible=tail.visible=false;
          castWalls.forEach(w=>{w.rim.visible=false;});
          castSides.forEach(w=>{w.metal.visible=false;});
        }
        shellMat.color.set(0xff9329).lerp(new T.Color(0xf5c470),d.freeze);
        shellMat.emissiveIntensity=.5*(1-d.freeze);

        tool.position.x=d.open;
        piece.position.x=d.open+castLocalX;
        const maxDrop=Math.max(0,(1.85-h));
        piece.position.y=-maxDrop*dropProgress;

        // Twin symmetric clamping rods connecting Rear End Platen (4.24) to Moving Platen (1.80 + d.open)
        clampRods.forEach((rodMesh,idx)=>{
          const sy=idx?1:-1;
          bounds(rodMesh,1.802+d.open,4.238,sy*1.02-.065,sy*1.02+.065,-.585,-.455);
        });

        coreCue.visible=socketCue.visible=cut&&!s.showLabels&&(d.open>1.03&&d.p<.103);
        coreCue.position.set(.93+d.open,.68,.34);socketCue.position.set(-.88,.68,.34);
        pinCue.position.set(1.10+d.open,1.08,.48);pinCue.visible=cut&&!s.showLabels&&s.p>.77&&s.p<.94;
        force.visible=!sever&&s.p>.782&&s.p<.907;
        if(force.visible)CAD.updateArrow3D(force,[2.55+d.open-ejectExtend,0,.44],[1.85+d.open-ejectExtend,0,.44]);

        root.userData.motion={
          gap:d.open,
          coreTip:tool.position.x-coreEngagement,
          pinTip:tool.position.x-ejectExtend,
          rim:piece.position.x,
          pieceX:piece.position.x,
          drop:-piece.position.y,
          clearedCore,
          ejectExtend,
          stroke:d.stroke
        };
        supply(d);
        arrows.forEach((m,i)=>{
          const dir=i?1:-1;
          CAD.updateArrow3D(m,[dir*(1.30+1.50*d.F/2744),1.16,.977],[dir*.56,1.16,.977]);
          m.visible=s.p>.367&&s.p<.593;
        });
      },anchors(){
        const d=active||{open:0};
        const out={
          fixedDie:[-.48,.88,cut?-.18:.98],
          moveDie:[.93+d.open,1.06,cut?-.32:.70],
          shot:cold?[-1.95,.18,cut?-.18:.22]:[-2.13,-1.08,.28],
          ejector:[1.14+d.open+(eject?eject.position.x:0),-.58,cut?-.22:.60],
          tiebar:[4.42,1.22,cut?-.56:.98]
        };
        if(hasCast)out.casting=[piece.position.x-.30,piece.position.y+.12,cut?-.12:Math.max(.18,d.half*.85)];
        return out;
      }}
    },
    readout(s) {
      const d=dieCycle(s);
      return [['주물',d.p<.363?'주입 준비':d.p<.495?'충전 '+Math.round(d.fill*100)+'%':d.p<.604?'응고 중':d.p<.785?'코어에 붙음':d.p<.91?'핀으로 밀기':'분리'],['투영면적',(d.wp*d.wp/100).toFixed(1)+' cm²'],['설정 압력 기준 분리력',d.F.toFixed(1)+' kN']]
    },
    annotations(state){
      const p=state.p??state.progress??0, cold=(state.variantId??(state.variantIndex===1?'hot':'cold'))==='cold';
      const d=dieCycle({p,variantId:cold?'cold':'hot',params:{p:state.params?.p??80,wp:state.params?.wp??100}});
      if(p<.495)return [
        {kind:'vector',from:[-2.95,.25,.38],to:[-1.65,.25,.38],label:'사출 '+d.pressure+' MPa',color:'#f59e0b'},
        {kind:'dim',from:[-.48,-d.half,.32],to:[-.48,d.half,.32],offset:-20,label:'투영폭 '+d.wp+' mm',color:'#38bdf8'}
      ];
      if(p<.604)return [
        {kind:'vector',from:[2.05,.96,.96],to:[.78,.96,.96],label:'형체력 '+d.F.toFixed(0)+' kN',color:'#2dd4bf'},
        {kind:'datum',baseFrom:[0,-1.35,.25],baseTo:[0,1.35,.25],label:'분할면',color:'#f59e0b'}
      ];
      return [
        {kind:'datum',baseFrom:[0,-1.35,.25],baseTo:[0,1.35,.25],label:'분할면',color:'#2dd4bf'},
        {kind:'vector',from:[d.open+.65,0,.45],to:[d.open-.35,0,.45],label:p>=.785?'핀 취출':'형 열기',color:'#f59e0b'}
      ];
    },
    render2D(s){
      const d=dieCycle(s),op=61*d.open,ej=61*d.eject,h=52*d.half,k=h*.6,Y=144;
      let out='<g transform="translate(91 144)"><path d="M-58 -68 H0 V-'+h+' H-26 V-8 H-58Z M-58 68 H0 V'+h+' H-26 V8 H-58Z" fill="url(#diagHatch)" stroke="#8aa7bd"/>';
      out+='<g transform="translate('+op+' 0)"><path d="M0 -68 H55 V68 H0 V'+h+' H8 V'+k+' H-13 V-'+k+' H8 V-'+h+' H0 Z" fill="#325571" stroke="#96bfd9"/>';
      for(const sign of [-1,1])out+='<rect x="'+(8-ej)+'" y="'+(sign*h*.8-2.25)+'" width="80" height="4.5" rx="1" fill="#59e6c5"/>';
      out+='</g>';
      if(d.fill>0){
        const l=h*smooth(d.fill,0,.46),u=-13+21*smooth(d.fill,.44,1);
        out+='<g transform="translate('+(op-ej)+' '+(d.fall*(90-h))+')" fill="'+(d.freeze>.6?'#f5c470':'#ff8629')+'"><rect x="-26" y="-'+l+'" width="13" height="'+(2*l)+'"/>';
        for(const sign of [-1,1])out+='<rect x="-13" y="'+(sign>0?k:-h)+'" width="'+(13+u)+'" height="'+(h-k)+'"/>';
        out+='</g>'
      }
      out+='</g>';
      if(s.p>.36&&s.p<.59)out+=SVG.arrow(17,92,42,92,'#6ee7bc',2.5,'F')+SVG.arrow(183,92,144,92,'#6ee7bc',2.5,'F');
      out+=SVG.badge(119,48,s.p<.1?'코어가 들어갈 빈자리':s.p<.595?'공동 충전 '+Math.round(d.fill*100)+'%':s.p<.78?'가동측에 남은 주물':s.p<.91?'핀 전진':'코어에서 분리','#bae6fd');
      out+=SVG.badge(342,86,'분리력 p × A_p','#5eead4')+SVG.badge(342,117,'p = '+d.pressure+' MPa','#ffd181');
      out+=SVG.badge(342,149,'A_p = '+d.wp+'² mm²','#bae6fd')+SVG.badge(342,183,d.F.toFixed(1)+' kN','#ffd181');
      out+=SVG.badge(210,255,'닫힌 금형에 설정 압력을 가했을 때의 계산값','#cbd5e1');
      return SVG.wrap(out,'금형 공동과 분리력',d.cold?'냉가압실식':'열가압실식')
    },
    info:{
      mechanism:'냉가압실식은 사출할 때마다 외부에서 용탕을 떠서 수평 슬리브에 붓습니다. 열가압실식은 보온로에 잠긴 사출실로 용탕을 받은 뒤 플런저가 흡입구를 닫고 굽은 통로로 밀어 올립니다.',
      pitfall:'사출 장치의 작동 압력과 금형 안의 압력은 다를 수 있습니다. 여기서는 금형이 열리려는 힘을 공동 압력과 분할면 투영면적으로 구합니다.',
      checkQ:'같은 압력에서 투영 폭과 높이를 모두 1.4배로 하면 필요한 형체력은 어떻게 달라질까요?',
      checkA:'투영면적이 1.4²배이므로 형체력 하한도 1.96배입니다.',
      assumptions:'수평 개폐식의 중심 주입 단면입니다. 빼기 구배와 오버플로, 잔탕 절단, 취출기 및 재폐쇄는 생략합니다. 사출 속도와 충전 과정은 정성적이며, 계산에는 제품의 정사각형 투영면적만 사용합니다.',
      refs:[['NADCA · Product Design for Die Casting, 4장 그림 4.3–4.4','https://cwmdiecast.com/wp-content/uploads/2020/06/Die-Casting-Prod-Design-NADCA-min.pdf#page=96']]
    }

  });
  /* =========================================================================
   * 4. centrifugal-casting — 진원심주조 중공관 vs 반원심주조
   * ========================================================================= */
  window.registerScene({
    id: 'centrifugal-casting',
    title: '진원심주조 중공관 vs 반원심주조',
    enTitle: 'True Centrifugal Pipe vs Semi-Centrifugal Wheel Casting',
    pillar: '제조·가공',
    courses: ['기계공작법'],
    unit: '11장 · 주조 공정',
    question: '코어 없이도 매끈한 중공관이 만들어지고 가벼운 개재물이 내면에 모이는 이유는 무엇인가요?',
    thumbAt: 0.62,
    camera: {pos:[3.12,2.10,8.31],target:[0,-.21,0],fov:36,span:5.88},
    defaultCutaway:true,thumbCutaway:true,hasCutaway:true,
    period: 10,
    rebuildOnParam: false,
    variants: [
      { id: 'true', label: '진원심주조(중공관·내면 개재물)', presetParams: { rpm: 800, fill: 0.62 } },
      { id: 'semi', label: '반원심주조(바퀴·중심 탕구)', presetParams: { rpm: 650, fill: 0.72 } }
    ],
    params: [
      { key: 'rpm', label: '회전수', min: 300, max: 1200, step: 50, unit: 'rpm', default: 750 },
      { key: 'fill', label: '용탕 주입량', min: 0.4, max: 0.9, step: 0.05, unit: '', default: 0.65 }
    ],
    stages: [
      {at:0,title:'회전',desc:s=>s.variantId==='true'?'화살표가 내벽을 따라 돕니다. 앞쪽은 잘라서 안을 봅니다.':'수직 축을 중심으로 금형이 회전합니다.'},
      {at:.18,title:'용탕 공급',desc:s=>s.variantId==='true'?'용탕이 외벽에 붙어 안쪽이 빈 관이 됩니다.':'중앙에서 들어온 용탕이 바깥 테두리까지 퍼집니다.'},
      {at:.54,title:'응고',desc:s=>s.variantId==='true'?'금속보다 가벼운 개재물이 내면에 모입니다.':'바퀴의 중심과 테두리가 한 몸으로 굳습니다.'},
      {at:.81,title:'후처리',desc:s=>s.variantId==='true'?'내면을 얇게 깎아 개재물이 모인 층을 없앱니다.':'바퀴 중심의 탕구는 뒤에 잘라 냅니다.'}
    ],
    parts: [
      { id: 'mold', name: '회전 금형', role: '고속 회전하며 원심력장을 형성하는 강재 주형' },
      { id: 'metal', name: '원심 성형 용탕', role: '외벽에 밀착되어 치밀한 조직으로 응고되는 금속' },
      { id: 'inclusion', name: '경량 개재물층', role: '밀도 차이에 의해 회전축 내면으로 모인 슬래그' },
      { id: 'roller', name: '지지 롤러 / 스핀들', role: '회전 금형의 하중과 토크를 안정적으로 지지' }
    ],

    mount(ctx){
      const root=new T.Group(),{add,group,b,c,a,pin}=shop(root),cut=ctx.cutaway,isPipe=ctx.variantId==='true';
      const metal=makeDynMat(0xff841d,{emissive:0xfa420c,emissiveIntensity:.31}),base=makeDynMat(0x61748c),bright=makeDynMat(0x65ffeb,{emissive:0x22bbac,emissiveIntensity:.58});
      root.add(makeBase(8.36,3.62,.22));
      let advance,anchors;
      if(isPipe){
        const drum=group(.15,-.12),shellR=1.26,outer=1.48,L=2.20;
        shell(drum,'mold',base,'x',cut)(-L,L,shellR,outer);
        // Right end-flange retaining lip sealing drum end cleanly
        shell(drum,'mold',makeDynMat(0x99b6cd),'x',cut)(L,L+.10,shellR-.08,outer+.08);
        const poured=shell(drum,'metal',metal,'x',cut),finished=shell(drum,'metal',metal,'x',cut);
        for(const sx of [-1.54,1.54]){
          shell(drum,'mold',makeDynMat(0x99b6cd),'x',cut)(sx-.16,sx+.16,outer,1.57);
          for(const z of (cut?[-1.13]:[-1.13,1.13])){
            const y=-Math.sqrt((1.57+.29)**2-z*z);
            c('roller',sx,y,z,.29,.75,'x','stock',drum);
            c('roller',sx,y,z,.125,.91,'x','brass',drum);
            b('roller',sx,y-.295,z,.88,.18,.61,'die',drum)
          }
        }
        // Grounded drive motor, gearbox & coupling driving rear roller shaft
        {
          const ry=-Math.sqrt((1.57+.29)**2-1.13**2);
          c('roller',2.06,ry,-1.13,.095,.22,'x','brass',drum);
          b('roller',2.34,ry,-1.13,.38,.36,.36,'dark',drum);
          c('roller',2.76,ry,-1.13,.22,.48,'x','mintDark',drum);
          b('roller',2.55,-1.78,-1.13,.76,.16,.54,'dark',drum);
          b('roller',2.55,(ry-.18-1.70)*.5,-1.13,.46,Math.max(.08,(ry-.18)-(-1.70)),.40,'die',drum);
        }
        // Grounded slide rail bed for pouring trough carriage & boring-bar tailstock
        b('roller',-2.88,-1.80,0,2.30,.12,.58,'dark',drum);
        const spout=group(-2.16,.1,0,drum);
        c('mold',0,0,0,.103,1.96,'x','brass',spout);
        b('mold',-.64,-.922,0,.22,1.84,.36,'die',spout);
        const stream=c('metal',-1.18,0,0,.065,1,'y','hot',drum);
        const spots=Array.from({length:23},(_,i)=>({x:-2.03+4.06*((i*7)%23)/22,theta:i*2.3999,m:pin('inclusion',0,0,0,.055,'danger',drum)}));
        const stripes=[];
        for(let x of [-1.44,0,1.44])for(let m=0;m<4;m++){
          const shaft=skin(drum,'mold',bright,18,1),tip=skin(drum,'mold',bright,10,1);
          stripes.push((angle,r,show)=>{
            let end=(angle+m*PI/2)%TAU;
            if(cut&&end<PI/2)end+=TAU;
            const segment=(mesh,aa,bb,w0,w1)=>{
              const lo=cut?Math.max(PI,aa):aa,hi=cut?Math.min(TAU,bb):bb;
              mesh((u,v)=>{const q=lerp(lo,hi,u),w=lerp(w0,w1,(q-aa)/(bb-aa));return [x+w*(2*v-1),r*Math.cos(q),r*Math.sin(q)]},show&&hi>lo+.001)
            };
            segment(shaft,end-1.17,end-.39,.073,.073);segment(tip,end-.39,end,.222,.001)
          })
        }
        const tool=group(0,0,0,drum);
        c('metal',-.42,0,0,.063,.84,'x','tool',tool);
        b('metal',.062,-.08,0,.12,.25,.12,'brass',tool);
        const rod=c('metal',0,0,0,.051,1,'x','steelLight',drum);
        const boringPost=b('roller',-3.65,-1.20,0,.28,1.16,.44,'die',drum);
        advance=d=>{
          const ro=shellR,r=ro*d.r0,cutX=lerp(-L,L,d.trim),rr=r+.083;
          poured(cutX,L,r,ro);finished(-L,cutX,rr,ro);
          spout.position.x=-2.16-.98*smooth(d.p,.53,.68);
          const sFall=clamp((d.p-.15)/.03);
          const sBot=lerp(.10,-r,sFall);
          stream.visible=d.p>.15&&d.p<.54&&sFall>.01;
          stream.position.y=(.10+sBot)/2;
          stream.scale.y=Math.max(.001,.10-sBot);
          stripes.forEach(fn=>fn(d.angle,r-.023,d.p<.814));
          spots.forEach(({x,theta,m})=>{
            const ang=theta+d.angle;
            const R=r-.036;
            const z=R*Math.sin(ang),size=smooth(d.p,.43,.75)*.053;
            const visible=cut?clamp(-z/.065):1;
            m.visible=size>.001&&visible>.005&&x>cutX;
            m.position.set(x,R*Math.cos(ang),z);m.scale.setScalar(size*visible/.055)
          });
          tool.visible=rod.visible=boringPost.visible=d.p>.818&&d.p<.992;
          const barY=-rr+.205;tool.position.set(cutX,barY,.008);
          const rodL=-3.508,rodR=Math.max(rodL+.06,cutX-.842);
          rod.position.set((rodL+rodR)/2,barY,0);rod.scale.y=rodR-rodL;
          const bpBot=-1.738,bpTop=barY+.08;
          boringPost.position.set(-3.65,(bpBot+bpTop)*0.5,0);
          boringPost.scale.y=Math.max(.2,(bpTop-bpBot)/1.16);
          spout.visible=d.p<.808;
          const pick=spots.find(t=>t.m.visible);
          anchors={mold:[1.57,1.34,cut?-.15:1.1],roller:[-1.41,-1.56,cut?-1.13:1.13]};
          if(d.frac>0.01)anchors.metal=[1.04,-.12-ro+.12,cut?-.15:1.05];
          if(pick)anchors.inclusion=pick.m.position.clone().add(drum.position).toArray()
        }
      }else{
        c('roller',0,-1.58,0,.92,.79,'y','dark');
        // Spindle top flush at y=-0.88 (mold bottom), zero solid overlap!
        c('roller',0,-1.035,0,.44,.30,'y','steelLight');
        shell(root,'mold',base,'y',cut)(-.88,-.63,0,2.05);shell(root,'mold',base,'y',cut)(-.63,.28,1.82,2.05);
        const rim=shell(root,'metal',metal,'y',cut),web=shell(root,'metal',metal,'y',cut),boss=shell(root,'metal',metal,'y',cut);
        const feeder=c('metal',0,.94,0,.135,1.64,'y','hot');
        // Grounded pouring funnel stanchion & cantilever ring holder (tagged 'roller' support frame so zero mold tag spoof)
        b('roller',-2.62,-1.90,-.45,.48,.16,.52,'dark');
        c('roller',-2.62,-.14,-.45,.085,3.35,'y','steelLight');
        b('roller',-1.32,1.48,-.45,2.42,.11,.14,'steelLight');
        const semiGusset=b('roller',-2.20,1.18,-.45,.90,.07,.09,'die');
        semiGusset.rotation.z=0.66;
        b('roller',-.18,1.48,-.36,.14,.11,.08,'steelLight');
        add(CAD.tubeHollow(.34,.18,.42,'brass',{partId:'roller',halfSection:cut}),0,1.48,0);
        const bolts=[];
        for(let j=0;j<12;j++)bolts.push(c('',0,.295,0,.077,.047,'y',j%3?'steelLight':'machined'));
        advance=d=>{
          const t=clamp(d.filled*3),q=clamp(d.filled*3-1),h=clamp(d.filled*3-2),H=.90*d.frac;
          // 원심력장 자유표면: 외벽 림이 중심 보스보다 높게 솟는다(y(r) = y0 + ω²r²/2g)
          const bossTop=-.63+t*(.22+.32*d.frac),rimTop=-.63+h*(.28+.68*d.frac);
          boss(-.63,bossTop,0,.46);web(-.63,-.423,.46,.46+q*.89);
          rim(-.63,rimTop,1.35,1.82);
          const fFall=clamp((d.p-.15)/.03);
          const fBot=lerp(1.66,bossTop,fFall);
          feeder.visible=d.p>.15&&d.p<.54&&fFall>.01;
          feeder.position.y=(1.66+fBot)/2;
          feeder.scale.y=Math.max(.001,(1.66-fBot)/1.64);
          bolts.forEach((m,j)=>{const phi=d.angle+j*TAU/12;const z=1.93*Math.sin(phi);m.visible=!cut||z<-.07;m.position.set(1.93*Math.cos(phi),.295,z)});
          anchors={mold:[1.76,.15,-.3],roller:[0,-1.57,cut?-.87:.87]};
          if(d.frac>0.01)anchors.metal=[-1.54,-.42+H*.4,-.15];
        }
      }
      return {root,update(s){
        const d=spinState(s);advance(d);metal.color.set(0xff983d).lerp(new T.Color(0x98cdda),d.cool);metal.emissiveIntensity=.41*(1-d.cool)
      },anchors:()=>anchors}
    },
    readout(s){
      const d=spinState(s), fillSet=clamp(s.params?.fill??0.65,0.4,0.9);
      const targetID=240*Math.sqrt(1-fillSet);
      return [['외벽 가속도 (R = 120 mm)',d.G.toFixed(1)+' g'],['설정 회전수',d.rpm+' rpm'],
        d.isPipe?['대표 안지름 (목표)',(240*(d.r0+.083/1.26*d.trim)).toFixed(1)+' mm (목표 '+targetID.toFixed(1)+' mm)']
          :['목표 주입량 · 진행',Math.round(fillSet*100)+'% · '+Math.round(d.filled*100)+'%']]
    },
    annotations(state){
      const p=state.p??state.progress??0, isPipe=(state.variantId??(state.variantIndex===1?'semi':'true'))==='true';
      const d=spinState({p,variantId:isPipe?'true':'semi',params:{rpm:state.params?.rpm??750,fill:state.params?.fill??.65}});
      if(isPipe){
        const r=1.26*d.r0;
        const out=[{kind:'dim',from:[1.22,-.12-1.26,.22],to:[1.22,-.12-r,.22],offset:22,label:'벽두께',color:'#38bdf8'}];
        if(p<.814)out.push({kind:'vector',from:[-.35,-.12,.28],to:[-.35,-.12-.92,.28],label:'원심 '+d.G.toFixed(0)+' g',color:'#f59e0b'});
        else out.push({kind:'pin',at:[-.4,-.12-r,.22],label:'개재물 절삭',color:'#ef4444'});
        return out;
      }
      return [
        {kind:'datum',baseFrom:[0,-.85,.18],baseTo:[0,1.88,.18],label:'수직 회전축',color:'#2dd4bf'},
        {kind:'vector',from:[.35,-.28,.22],to:[1.45,-.28,.22],label:'원심 '+d.G.toFixed(0)+' g',color:'#f59e0b'}
      ];
    },
    render2D(s){
      const d=spinState(s),r=69*d.r0;let text='<circle cx="104" cy="136" r="77" fill="#43536b"/><circle cx="104" cy="136" r="69" fill="#101c29"/>';
      if(d.isPipe){
        text+='<circle cx="104" cy="136" r="69" fill="'+(d.cool>.68?'#98cdda':'#fa9737')+'"/><circle cx="104" cy="136" r="'+r+'" fill="#101c29"/>';
        for(let i=0;i<15;i++){
          let q=TAU*i/15+d.angle;
          if(d.part>0&&i/15>=d.trim)text+='<circle cx="'+(104+(r+1)*Math.sin(q))+'" cy="'+(136-(r+1)*Math.cos(q))+'" r="'+(3.5*d.part)+'" fill="#ff6164"/>'
        }
        if(d.trim>0)text+='<circle cx="104" cy="136" r="'+(r+4.5*d.trim)+'" fill="#101c29"/>'
      }else{
        const rFill=69*Math.min(1,d.filled*(0.65+0.75*d.frac));
        text+='<circle cx="104" cy="136" r="'+rFill.toFixed(1)+'" fill="'+(d.cool>.68?'#98cdda':'#fa9737')+'"/>';
        if(d.filled>.5)text+='<circle cx="104" cy="136" r="'+(12+12*(1-d.frac)).toFixed(1)+'" fill="#fff1bb"/>'
        text+=SVG.badge(104,228,'주입량 '+Math.round(d.frac*100)+'%','#cbd5e1');
      }
      text+=SVG.arcArrow(104,136,84,d.angle*180/PI,d.angle*180/PI+70,'#5eead4','');
      text+=SVG.axes({x:232,y:65,w:150,h:129,xLabel:'r / R',yLabel:'a / g',xTicks:[[0,'0'],[.5,'0.5'],[1,'1']],yTicks:[[0,'0'],[.5,'100'],[1,'200']]});
      const Y=194-129*d.G/200;
      text+=SVG.polyline([[232,194],[382,Y]],'#5eead4',2.4)+SVG.badge(300,50,'외벽 '+d.G.toFixed(1)+' g','#f8d689');
      text+=SVG.badge(210,248,d.isPipe?'빨간 점은 내면에 드러난 가벼운 개재물입니다.':'중앙 탕구에서 바깥 테두리까지 용탕이 퍼집니다.','#bacfde');
      return SVG.wrap(text,d.isPipe?'관의 단면과 원심가속도':'바퀴의 윗면과 원심가속도','회전 속도는 축소 표시')
    },
    info:{
      mechanism:'회전하는 원통 안의 용탕은 바깥 벽을 따라 층을 만듭니다. 금속보다 가벼운 개재물은 상대적으로 축에 가까운 쪽에 모입니다. 반원심주조에서는 가운데 탕구에서 테두리로 용탕이 퍼집니다.',
      pitfall:'같은 회전수에서도 반경이 클수록 가속도는 큽니다. 외벽에서 계산한 값만으로 주조 품질을 판정할 수 없습니다.',
      checkQ:'같은 위치에서 회전수를 두 배로 하면 원심가속도는 얼마나 커질까요?',
      checkA:'각속도의 제곱에 비례하므로 네 배입니다.',
      assumptions:'수평 주형의 주입량은 원통 내부 부피에 대한 비율입니다. 수직 주형은 주입량에 따른 테두리 높이 차이를 보여 줍니다. 응고 뒤 별도 장비에서 하는 내면 절삭을 같은 단면에 이어서 그렸습니다. 실제 편심과 유동은 계산하지 않습니다.',
      refs:[['Centrifugal casting (Wikipedia)','https://en.wikipedia.org/wiki/Centrifugal_casting']]
    }

  });
  /* =========================================================================
   * 5. mold-draft-core — 주형 분할면·구배(Draft)와 중자(Core)·언더컷
   * ========================================================================= */
  window.registerScene({
    id: 'mold-draft-core',
    title: '주형 분할면·구배(Draft)와 중자(Core)·언더컷',
    enTitle: 'Parting Line, Draft Angle, Core Print & Undercut',
    pillar: '제조·가공',
    courses: ['기계공작법'],
    unit: '12장 · 주조 설계',
    question: '구배각 0°나 부적절한 분할면에서 모형을 빼면 주형 벽과 중자에 어떤 일이 생기나요?',
    thumbAt: 0.72,
    camera: { pos: [3.2, 3.0, 7.6], target: [0, -0.35, 0], fov: 36, span: 5.8 },
    hasCutaway: true,
    period: 11,
    rebuildOnParam: true,
    variants: [
      { id: 'good', label: '구배 조절 + 코어 프린트 지지', presetParams: { draft: 4.0 } },
      { id: 'bad', hiddenParams:['draft'], label: '구배 0°·부적절 분할면(손상·언더컷)', presetParams: { draft: 0.0 } }
    ],
    params: [
      { key: 'draft', label: '구배각 α', min: 0, max: 6, step: 0.5, unit: '°', default: 3 }
    ],
    stages: [
      { at: 0.0, title: '조형·중자 안착', desc: '하형(Drag)에 모형과 중자를 배치하고 코어 프린트 자리로 위치를 고정합니다.' },
      { at: 0.25, title: '형폐·주조', desc: '상형(Cope)을 분할면에 맞추어 닫고 중자 부력을 프린트로 지지합니다.' },
      { at: 0.55, title: '상형 개방', desc: '상형을 수직으로 들어 올려 분할면을 개방합니다.' },
      { at: 0.78, title: '모형 인출', desc: '구배가 있으면 측벽 간극이 즉시 열리고, 0°·언더컷은 주형 벽이 뜯겨 나갑니다.' }
    ],
    parts: [
      { id: 'cope', name: '상형(Cope)', role: '분할면 위쪽 사형(개방 시 수직 상승)' },
      { id: 'drag', name: '하형(Drag)', role: '분할면 아래쪽 사형(중자와 모형 지지)' },
      { id: 'pattern', name: '모형(구배각 α)', role: '인출을 위해 분할면에서 멀어질수록 좁아지는 각도 부여' },
      { id: 'core', name: '중자(Core)·프린트', role: '내부 중공부를 형성하고 양단 프린트에 지지됨' }
    ],
    mount(ctx) {
      const root = new T.Group();
      const baseTop = FLOOR_Y + 0.24;
      root.add(makeBase(6.8, 3.6, 0.24, FLOOR_Y));

      const isGood = ctx.variantId === 'good';
      const draftDeg = isGood ? safeNum(ctx.params.draft, 3) : 0;
      const dx = Math.tan((draftDeg * Math.PI) / 180) * 1.15;

      // Lower flask (Drag) — thick volumetric 3D rear sand half + removable front half
      const dragBack = CAD.box(4.8, 1.35, 1.25, 'sand', { bevel: 0.03, partId: 'drag' });
      dragBack.position.set(0, baseTop + 0.675, -0.78);
      const dragCut = new T.Mesh(new T.PlaneGeometry(4.76, 1.32), CAD.mat.sandCut);
      dragCut.position.set(0, baseTop + 0.675, -0.15);
      CAD.tag(dragCut, 'drag');
      const dragBase = CAD.box(4.8, 0.16, 2.65, 'steelLight', { partId: 'drag' });
      dragBase.position.set(0, baseTop + 0.08, -0.05);
      const dragL = CAD.box(0.55, 1.35, 0.90, 'sand', { partId: 'drag' });
      dragL.position.set(-2.12, baseTop + 0.675, 0.15);
      const dragR = CAD.box(0.55, 1.35, 0.90, 'sand', { partId: 'drag' });
      dragR.position.set(2.12, baseTop + 0.675, 0.15);
      root.add(dragBack, dragCut, dragBase, dragL, dragR);

      // Parting plane indicator plate (mint strip)
      const plLine = CAD.box(5.1, 0.04, 1.4, 'machined');
      plLine.position.set(0, baseTop + 1.35, 0.1);
      root.add(plLine);

      // Upper flask (Cope) lifting straight up
      const copeGrp = new T.Group();
      const copeBack = CAD.box(4.8, 1.25, 1.25, 'sand', { bevel: 0.03, partId: 'cope' });
      copeBack.position.set(0, baseTop + 1.98, -0.78);
      const copeCut = new T.Mesh(new T.PlaneGeometry(4.76, 1.22), CAD.mat.sandCut);
      copeCut.position.set(0, baseTop + 1.98, -0.15);
      CAD.tag(copeCut, 'cope');
      const copeL = CAD.box(0.55, 1.25, 0.90, 'sand', { partId: 'cope' });
      copeL.position.set(-2.12, baseTop + 1.98, 0.15);
      const copeR = CAD.box(0.55, 1.25, 0.90, 'sand', { partId: 'cope' });
      copeR.position.set(2.12, baseTop + 1.98, 0.15);
      copeGrp.add(copeBack, copeCut, copeL, copeR);
      root.add(copeGrp);

      // Removable front sand flask halves (visible when cutaway === false)
      const fSandDraftMat = makeDynMat(0xc8a26e, { transparent: true, opacity: 0.62, roughness: 0.9 });
      const frontDragBox = CAD.box(4.8, 1.35, 1.15, fSandDraftMat, { edges: true, partId: 'drag' });
      frontDragBox.position.set(0, baseTop + 0.675, 0.72);
      const frontCopeBox = CAD.box(4.8, 1.25, 1.15, fSandDraftMat, { edges: true, partId: 'cope' });
      frontCopeBox.position.set(0, baseTop + 1.98, 0.72);
      root.add(frontDragBox);
      copeGrp.add(frontCopeBox);

      // Pattern with true trapezoid draft slope (extruded in XY, centered Z)
      const patH = 1.15;
      const halfW = 1.18;
      const pts = [
        [-halfW, 0],
        [halfW, 0],
        [halfW - dx, patH],
        [-(halfW - dx), patH]
      ];
      const patGrp = new T.Group();
      const patMesh = CAD.extrude(pts, 0.72, isGood ? 'machined' : 'tool', { bevel: 0.02, partId: 'pattern' });
      patMesh.position.set(0, baseTop + 1.35, 0.18);
      patGrp.add(patMesh);

      // Undercut protruding lug in bad variant
      let undercutLug = null;
      if (!isGood) {
        undercutLug = CAD.box(0.32, 0.24, 0.65, 'danger', { partId: 'pattern' });
        undercutLug.position.set(halfW + 0.14, baseTop + 1.72, 0.18);
        patGrp.add(undercutLug);
      }
      root.add(patGrp);

      // Sand core & core prints (centered group so bad tilt pivots about core center)
      const coreGrp = new T.Group();
      coreGrp.position.set(0, baseTop + 1.12, 0.22);
      const coreLen = isGood ? 3.95 : 2.35; // missing print support in bad variant
      const coreBody = CAD.cyl(0.24, 0.24, coreLen, 'copper', { axis: 'x', radialSegs: 20, partId: 'core' });
      coreGrp.add(coreBody);
      root.add(coreGrp);

      // Tear/damage zone indicators (shown on bad variant during pull)
      const tearMat = makeDynMat(0xef4444, { emissive: 0x991b1b, emissiveIntensity: 0.65 });
      const tearL = new T.Mesh(new T.BoxGeometry(0.14, 0.92, 0.74), tearMat);
      tearL.position.set(-halfW - 0.08, baseTop + 1.85, 0.20);
      const tearR = new T.Mesh(new T.BoxGeometry(0.14, 0.92, 0.74), tearMat);
      tearR.position.set(halfW + 0.08, baseTop + 1.85, 0.20);
      root.add(tearL, tearR);

      return {
        root,
        update(state) {
          const p = clamp(state.p);
          const open = smooth(p, 0.50, 0.76);
          const pull = smooth(p, 0.76, 0.98);
          copeGrp.position.y = open * 1.18;
          patGrp.position.y = pull * 0.95;
          frontDragBox.visible = !state.cutaway;
          frontCopeBox.visible = !state.cutaway;

          const showTear = !isGood && pull > 0.08;
          tearL.visible = showTear;
          tearR.visible = showTear;

          // Core tilts/sags if no core prints
          if (!isGood) {
            coreGrp.rotation.z = -0.18 * smooth(p, 0.25, 0.65);
          } else {
            coreGrp.rotation.z = 0;
          }
        },
        anchors() {
          return {
            cope: [-1.85, baseTop + 2.35, 0.3],
            drag: [-1.85, baseTop + 0.68, 0.3],
            pattern: [0.0, baseTop + 1.95, 0.55],
            core: [1.55, baseTop + 1.12, 0.35]
          };
        }
      };
    },
    readout(state) {
      const isGood = state.variantId === 'good';
      const draftDeg = isGood ? safeNum(state.params.draft, 3) : 0;
      const clearance = 80 * Math.tan((draftDeg * Math.PI) / 180); // h=80mm example
      return [
        ['구배각 α', `${draftDeg.toFixed(1)}°`],
        ['벽면 간극 Δ (h=80mm)', `${clearance.toFixed(2)} mm`],
        ['중자 지지', isGood ? '양단 코어 프린트 지지' : '프린트 부족·벽 손상']
      ];
    },
    render2D(state) {
      const isGood = state.variantId === 'good';
      const draftDeg = isGood ? safeNum(state.params.draft, 3) : 0;
      const tiltPx = draftDeg * 3.8;
      let s = '';

      // Mold cross section
      s += `<rect x="44" y="138" width="332" height="74" fill="url(#diagHatch)" stroke="#64748b" stroke-width="1.4"/>`;
      s += `<rect x="44" y="64" width="332" height="74" fill="url(#diagHatchHot)" stroke="#64748b" stroke-width="1.4"/>`;
      // Parting line
      s += `<line x1="26" y1="138" x2="394" y2="138" stroke="#2dd4bf" stroke-width="1.8" stroke-dasharray="6 4"/>`;
      s += SVG.badge(38, 132, 'PL', '#2dd4bf');

      // Pattern trapezoid
      const pPts = [[138, 138], [282, 138], [282 - tiltPx, 76], [138 + tiltPx, 76]];
      s += SVG.polygon(pPts, isGood ? '#0f766e' : '#7c2d12', isGood ? '#2dd4bf' : '#f59e0b', 2);

      // Core & prints
      const cw = isGood ? 236 : 144;
      s += `<rect x="${(210 - cw / 2).toFixed(1)}" y="152" width="${cw}" height="24" rx="3" fill="#fb923c" stroke="#fed7aa" stroke-width="1.4"/>`;
      s += SVG.badge(210, 168, isGood ? '중자 (코어 프린트 지지)' : '프린트 없음(처짐)', '#0b1520');

      if (!isGood) {
        s += `<rect x="282" y="96" width="20" height="16" fill="#ef4444" stroke="#fecaca"/>`;
        s += SVG.badge(334, 108, '언더컷 걸림!', '#ef4444');
        s += SVG.arrow(210, 74, 210, 44, '#ef4444', 2.2, '벽면 뜯김', [44, 10]);
      } else {
        s += SVG.arrow(210, 74, 210, 44, '#2dd4bf', 2.2, '정상 인출', [44, 10]);
        s += SVG.badge(292, 62, `구배 α = ${draftDeg.toFixed(1)}°`, '#7dd3fc', 'start');
        const gapMm = 80 * Math.tan((draftDeg * Math.PI) / 180);
        s += SVG.badge(210, 238, `인출 시작 즉시 측벽 간극 Δ = h·tan(α) = ${gapMm.toFixed(2)} mm 발생`, '#cbd5e1');
      }
      if (!isGood) s += SVG.badge(210, 238, '구배 0° + 언더컷은 수직 인출 시 모래벽 파괴 유발', '#ef4444');

      return SVG.wrap(s, '분할면(PL)·구배각·코어 프린트 단면', isGood ? '정상 설계' : '설계 불량');
    },
    info: {
      mechanism: '사형에서 모형을 수직으로 빼낼 때 마찰로 모래벽이 뜯기지 않도록 분할면 기준 1~3°의 구배각(Draft)을 줍니다. 또한 내부 중공을 만드는 중자는 양단의 코어 프린트(Core Print)로 위치와 부력을 지지합니다.',
      pitfall: '언더컷이 분할선과 어긋나 있으면 직선 인출 자체가 불가능하며, 코어 프린트 길이가 짧으면 용탕 부력 때문에 중자가 위로 뜹니다.',
      checkQ: '높이 h=100 mm인 주물 벽면에 구배각 2°를 주면 상하단 편측 간극 차이는 약 몇 mm인가요?',
      checkA: 'Δ = 100 × tan(2°) ≈ 3.49 mm 입니다.',
      assumptions: '모형과 중자의 탄성 변형은 무시한 기하학적 간극 해석 모델입니다.',
      refs: [['Draft (engineering)', 'https://en.wikipedia.org/wiki/Draft_(engineering)'], ['Core (manufacturing)', 'https://en.wikipedia.org/wiki/Core_(manufacturing)']]
    }
  });

  /* =========================================================================
   * 6. flat-backup-rolling — 평압연 중립점 마찰 역전과 2단·4단 백업 롤
   * ========================================================================= */
  window.registerScene({
    id: 'flat-backup-rolling',
    title: '평압연 중립점 마찰 역전과 2단·4단 백업 롤',
    enTitle: 'Flat Rolling Neutral Point & 2-High vs 4-High Backup Rolls',
    pillar: '제조·가공',
    courses: ['기계공작법'],
    unit: '13장 · 압연',
    question: '왜 중립점을 기준으로 마찰력 방향이 뒤집히고, 4단 백업 롤이 판 두께를 균일하게 유지하나요?',
    thumbAt: 0.45,
    camera:{pos:[2.93,1.56,10.20],target:[0,0,0],fov:39,span:6.66},
    sharedParams:['red','mu'],hasCutaway:false,
    period: 10,
    rebuildOnParam: false,
    variants: [
      { id: 'two-high', label: '2단 압연(롤 휨 크라운 발생)', presetParams: { red: 35, mu: 0.18 } },
      { id: 'four-high', label: '4단 백업 롤 지지(균일 두께)', presetParams: { red: 35, mu: 0.18 } }
    ],
    params: [
      { key: 'red', label: '압하율 r', min: 15, max: 55, step: 5, unit: '%', default: 35 },
      { key: 'mu', label: '마찰계수 μ', min: 0.08, max: 0.35, step: 0.01, unit: '', default: 0.18 }
    ],
    stages: [
      {at:0,title:'입구',desc:'노란 선이 두 롤 사이로 들어갑니다. 옆 선과의 간격을 보세요.'},
      {at:.25,title:'압하',desc:'판이 얇아지면서 속력이 커집니다. 마찰력은 앞쪽입니다.'},
      {at:.55,title:'중립점',desc:'민트색 점에서 롤과 판의 속력이 같아진 뒤 마찰 방향이 바뀝니다.'},
      {at:.80,title:'출구',desc:s=>s.variantId==='two-high'?'노란 선이 벌어지고 출구 단면은 가운데가 더 두껍습니다.':'보강 롤이 작업 롤의 휨을 줄여 출구 두께가 고릅니다.'}
    ],
    parts: [
      { id: 'workRoll', name: '작업 롤(Work Roll)', role: '판재와 직접 접촉해 소성 압하를 수행' },
      { id: 'backup', name: '백업 롤(Backup Roll)', role: '대구경 강성 롤로 작업 롤의 휨을 지지' },
      { id: 'strip', name: '압연 스트립', role: 'h_0·v_0 = h_f·v_f 체적 보존을 만족하며 가속 통과' },
      { id: 'housing', name: '압연기 스탠드', role: '큰 분리력에 저항하는 프레임 하우징' }
    ],

    mount(ctx){
      const root=new T.Group(),{b,c,a,pin}=shop(root),four=ctx.variantId==='four-high';
      const steel=makeDynMat(0x9daebf),metal=makeDynMat(0x459d9b),cap=makeDynMat(0xfcb75d),track=makeDynMat(0xffdb62,{emissive:0xe6901a,emissiveIntensity:.48});
      const surfaces=[],rolls=[],hubs=[],traces=[],stands=[],rollR=.596,B=.86,arm=1.13;
      const floor=four?-3.43:-2.17;
      root.add(makeBase(7.22,3.44,.2,floor));
      // Twin front & rear open-window rolling mill housings + top screwdown AGC cylinders
      for(const hz of [-1.38,1.38]){
        for(const s of [-1,1]){
          b('housing',s*1.07,.10,hz,hz>0?.22:.28,-2*floor-.68,hz>0?.28:.42,'die');
          b('housing',0,s<0?floor+.32:-floor-.12,hz,2.56,.24,hz>0?.34:.54,'dark');
        }
        c('housing',0,-floor+.18,hz,.20,.38,'y','brass');
        c('housing',0,-floor+.42,hz,.26,.16,'y','mintDark');
      }
      // Rear drive pinion gearbox & motor stub grounded to base
      const gearBoxH = 1.65, gearBoxY = 0;
      b('housing',0,gearBoxY,-2.02,1.18,gearBoxH,.54,'dark');
      const gearPedH = (gearBoxY - gearBoxH * 0.5) - (floor + 0.2);
      if (gearPedH > 0.04) b('housing',0,floor+0.2+gearPedH*0.5,-2.02,0.92,gearPedH,0.48,'die');
      c('housing',0,-.35,-2.52,.36,.52,'z','mintDark');
      b('housing',0,floor+0.2+((-.35-.36)-(floor+0.2))*0.5,-2.52,0.46,Math.max(.08,(-.35-.36)-(floor+0.2)),0.42,'die');
      b('housing',0,floor+0.1,-2.27,1.40,0.2,1.10,'dark');
      for(const s of [-1,1]){
        for(const m of [-1,1]) {
          const idler=c('housing',s*(2.09+.79*m/2),0,0,.128,1.82,'z','steelLight');
          const postR=b('housing',idler.position.x,0,-.98,.17,1,.18,'die');
          const postF=b('housing',idler.position.x,0,.98,.17,1,.18,'die');
          stands.push({s,post:postR,postF,idler})
        }
        surfaces.push([s,skin(root,'strip',metal,55,16),skin(root,'strip',metal,55,1)]);
        if(s===1)surfaces.push([0,skin(root,'strip',cap,26,1)]);
        const discs=[];
        for(let i=0;i<(four?2:1);i++){
          const r=i?.823:rollR,id=i?'backup':'workRoll';
          const body=skin(root,id,i?makeDynMat(0x536981):steel,52,22);
          const end=c(id,0,0,0,r,.057,'z',i?'die':'stock');
          const collar=c(id,0,0,0,.27*r,.108,'z','brass');
          const frame=b('housing',0,0,-1.31,1.81,.58,.58,'stock');
          const frameF=b('housing',0,0,1.38,1.42,.48,.28,'stock');
          const bolts=Array.from({length:5},(_,j)=>c(id,0,0,0,.053,.047,'z',j?'steelLight':'machined'));
          discs.push({r,id,body,end,collar,frame,frameF,bolts})
        }
        rolls.push([s,discs])
      }
      const tag=pin('strip',0,0,1.05,.07,'machined');
      tag.userData.noCollision=true;
      const traction=a('strip',[-1,.42,1.05],[0,.42,1.05],0xffc655);
      for(let k=-11;k<=11;k++){
        const line=b('strip',0,0,B+.015,k===0?.091:.025,1,.025,k===0?track:'mintDark');
        const capMesh=skin(root,'strip',k===0?track:steel,1,12);
        line.userData.noCollision=true;
        capMesh.mesh.userData.noCollision=true;
        traces.push({k,line,cap:capMesh});
      }
      let data;
      return {root,update(s){
        const q=data=rollingData(s),{p,h0,hf,stripH,crown,span,tN,xN,drift}=q;
        const locus=u=>u<.31?lerp(-3.18,-span,u/.31):u<.67?lerp(-span,0,(u-.31)/.36):3.18*(u-.67)/.33;
        for(const [side,plate,flank] of surfaces){
          if(!side)plate((u,v)=>[3.185,(v-.5)*stripH(3.18,2*u-1),B*(2*u-1)]);
          else {
            plate((u,v)=>{const x=locus(u);return [x,side*.5*stripH(x,2*v-1),B*(2*v-1)]});
            flank((u,v)=>[locus(u),(v-.5)*stripH(locus(u),side),side*B])
          }
        }
        for(const {s:j,post,postF,idler} of stands){
          const y=-.5*stripH(2*j,0)-.128;
          idler.position.y=y;post.position.y=(floor+.2+y)/2;post.scale.y=y-floor-.2;
          postF.position.y=(floor+.2+y)/2;postF.scale.y=y-floor-.2;
        }
        for(const [j,discs] of rolls)discs.forEach(({r,id,body,end,collar,frame,frameF,bolts},i)=>{
          const cy=z=>j*(.5*(hf+(i?crown(0):crown(clamp(z/B,-1,1))))+i*2*rollR+r);
          body((u,v)=>{const z=2*arm*(v-.5);return [r*Math.sin(TAU*u),cy(z)+r*Math.cos(TAU*u),z]});
          end.position.set(0,cy(arm),arm);collar.position.set(0,cy(arm),arm+.052);
          frame.position.y=cy(-arm);
          frameF.position.y=cy(arm);
          bolts.forEach((bolt,k)=>{const phi=TAU*k/5+j*(i?-1:1)*drift/r;
            bolt.position.set(.68*r*Math.cos(phi),cy(arm)+.68*r*Math.sin(phi),arm+.045)})
        });
        for(const {k,line,cap} of traces){
          const x=q.position(k*.486);line.visible=Math.abs(x)<3.16;
          line.position.x=x;line.scale.y=stripH(x,1);
          cap((u,v)=>{const px=x+(u-.5)*(k===0?.074:.018);return [px,stripH(px,2*v-1)*.5+.005,B*(2*v-1)]},line.visible)
        }
        tag.position.set(xN,stripH(xN,1)/2,1.235);
        const x=q.position(0),y=.58,dir=p<.55?1:-1;
        const xAt=clamp(x,-1.82,1.82),length=.33+1.12*s.params.mu;
        CAD.updateArrow3D(traction,[xAt-dir*length*.53,y,1.225],[xAt+dir*length*.47,y,1.225]);
        traction.visible=p>.16&&p<.80&&Math.abs(p-.55)>.019;
      },anchors(){
        const r={workRoll:[.21,.8,1.16],strip:[2.23,.04,.83],housing:[1.05,-1.48,-1.31]};
        if(four)r.backup=[0,2.26,1.12];return r
      }}
    },
    readout(s){
      const d=rollingData(s);
      return [['평균 압하율',s.params.red+'%'],['출구 / 입구 속력',(d.h0/d.hf).toFixed(2)+'배'],['노란 선 위치',s.p<.55?'중립점 전':s.p===.55?'중립점 N':'중립점 후']]
    },
    annotations(state){
      const p=state.p??state.progress??0, vid=state.variantId??(state.variantIndex===1?'four-high':'two-high');
      const d=rollingData({p,variantId:vid,params:{red:state.params?.red??35,mu:state.params?.mu??.18}});
      const dir=p<.55?1:-1, xAt=clamp(d.position(0),-1.8,1.8);
      return [
        {kind:'datum',baseFrom:[d.xN,-.85,1.05],baseTo:[d.xN,.85,1.05],label:'중립점 N',color:'#2dd4bf'},
        p<.16||p>=.80
          ?{kind:'dim',from:[p<.16?-2.4:2.4,-(p<.16?d.h0:d.hf)*.5,.92],to:[p<.16?-2.4:2.4,(p<.16?d.h0:d.hf)*.5,.92],offset:24,label:p<.16?'입구 두께 h_0':'출구 두께 h_f',color:'#38bdf8'}
          :{kind:'vector',from:[xAt-dir*.42,.95,1.22],to:[xAt+dir*.42,.95,1.22],label:dir>0?'마찰 +X(가속)':'마찰 −X(제동)',color:'#f59e0b'}
      ];
    },
    render2D(s){
      const d=rollingData(s),x=d.position(0),u=clamp((x+d.span)/d.span),n=(d.xN+d.span)/d.span;
      let out=SVG.axes({x:36,y:67,w:187,h:121,xLabel:'',yLabel:'압력',xTicks:[[0,'입구'],[1,'출구']]});
      const Y=t=>163-((t<n?t/n:(1-t)/(1-n))*(39+s.params.mu*139));
      const xn=36+187*n;
      out+=SVG.polyline([[36,163],[xn,Y(n)],[223,163]],'#8ce0f2',2.3);
      out+='<path d="M'+xn+' 64V189" stroke="#51e6c6" stroke-dasharray="4 3"/>';
      out+=SVG.badge(xn,53,'중립점 N','#51e6c6');
      out+='<circle cx="'+(36+187*u)+'" cy="'+Y(u)+'" r="5.3" fill="#ffdb62"/>';
      out+=SVG.arrow(43,220,xn-10,220,'#5eead4',2)+SVG.arrow(218,220,xn+10,220,'#ffb788',2);
      out+=SVG.badge(130,247,'판에 작용하는 마찰력','#dbeafe');
      const h=24*d.hf/d.h0;
      const shape=Array.from({length:50},(_,j)=>{const t=j<25?j/24:(49-j)/24;return [259+144*t,135+(j<25?-1:1)*24*d.stripH(1,2*t-1)/d.h0]});
      out+=SVG.polygon(shape,'#138c85','#77ead3',1.6);
      out+='<path d="M253 '+(135-h)+'H409 M253 '+(135+h)+'H409" stroke="#d0e3eb" stroke-dasharray="4 4"/>';
      out+=SVG.badge(330,79,'출구 폭 방향 단면','#facc82')+SVG.badge(329,188,s.variantId==='four-high'?'보강 롤로 휨 감소':'중앙이 더 두꺼움','#88efdd')+SVG.badge(328,217,'점선은 평균 두께','#b6cada');
      return SVG.wrap(out,'물림부와 출구의 판 두께','압력과 휨은 설명용')
    },

    info: {
      mechanism: '압연 입구에서는 판재가 롤보다 느려 마찰력이 소재를 앞으로 끌어당기고(후방슬립), 중립점 N을 지나면 판재가 롤보다 빨라져 마찰력이 뒤로 제동을 겁니다(전방슬립). 이 대향 마찰력이 중앙에서 높은 압력 피크(마찰 언덕)를 만듭니다.',
      pitfall: '롤 분리력이 커지면 작업 롤이 활처럼 휘어 판재 중앙이 두꺼워지는 크라운 결함이 발생합니다. 4단 압연기는 대구경 백업 롤로 작업 롤을 받쳐 휨을 줄입니다.',
      checkQ: '압하율 40% 평압연에서 폭 퍼짐을 무시하면 출구 속도 v_f는 입구 속도 v_0의 몇 배가 되나요?',
      checkA: '체적 보존 h_0·v_0 = h_f·v_f 에 의해 v_f/v_0 = 1/(1 - 0.4) ≈ 1.67배입니다.',
      assumptions: '정상 압연의 평균 두께로 압하율을 정하고, 폭은 일정하게 가정했습니다. 롤 휨을 확대한 단면과 대표 중립점을 그렸습니다. 마찰계수는 화살표 크기와 상대 압력의 경향만 보여 줍니다.',
      refs: [['Rolling (metalworking)', 'https://en.wikipedia.org/wiki/Rolling_(metalworking)']]
    }
  });
  /* =========================================================================
   * 7. seamless-ring-rolling — 만네스만 회전 천공 vs 링 압연
   * ========================================================================= */
  // At constant height V = 2π Rm t h. The drive roll fixes the outer contact.
  function ringSection(state) {
    const progress = smooth(clamp(state.p), .05, .95);
    const ratio = 1 - progress * safeNum(state.params.dr, .30);
    const mean = .95 / ratio, wall = .46 * ratio;
    return { progress, ratio, mean, wall, inner:mean-wall/2, outer:mean+wall/2 };
  }
  window.registerScene({
    id: 'seamless-ring-rolling',
    title: '만네스만 회전 천공 vs 링 압연',
    enTitle: 'Mannesmann Rotary Piercing vs Ring Rolling',
    pillar: '제조·가공',
    courses: ['기계공작법'],
    unit: '13장 · 압연',
    question: '외부에서 봉을 압축하는데 왜 중심이 벌어질까요? 링 압연에서 벽 두께가 감소하면 평균직경은 어떻게 변할까요?',
    thumbAt: 0.56,
    camera: { pos: [2.6, 4.6, 6.6], target: [0, -0.50, 0], fov: 36, span: 5.8 },
    hasCutaway: true, defaultCutaway:false,
    period: 11,
    rebuildOnParam: false,
    variants: [
      { id: 'mannesmann',
        parts:[
          {id:'skewRoll',name:'경사 구동 롤',role:'빌릿을 회전시키고 앞으로 이송합니다.'},
          {id:'workpiece',name:'빌릿과 강관',role:'봉 중심에 공동이 생기고 강관으로 가공됩니다.'},
          {id:'plug',name:'천공 플러그',role:'중심 공동을 다듬어 내경을 정합니다.'},
          {id:'frame',name:'지지대',role:'플러그에 가해지는 축방향 힘을 받습니다.'}
        ],
        stages:[
          {at:0,title:'빌릿 물림',desc:'봉이 경사진 구동 롤 사이에 들어갑니다.'},
          {at:.25,title:'중심 인장',desc:'회전하는 봉에 반복 압축이 가해지면 중심부에 인장응력이 생깁니다.'},
          {at:.55,title:'천공',desc:'플러그가 공동을 다듬어 관의 내면을 만듭니다. 절개를 켜면 내부를 볼 수 있습니다.'},
          {at:.90,title:'강관 형성',desc:'봉이 이음매 없는 관으로 가공됩니다. 압하율은 설정 예시이며 치수는 개념도입니다.'}
        ],
        label: '만네스만 경사 롤 천공', presetParams: { dr: 0.30, beta: 9 } },
      { id: 'ring', label: '링 압연(벽 두께 감소 → 직경 확대)', hiddenParams:['beta'],
        paramLabels:{dr:'최종 벽 두께 감소율'},
        parts:[
          {id:'skewRoll',name:'주 구동 롤',role:'바깥면과 접촉해 링을 회전시킵니다.'},
          {id:'workpiece',name:'링 소재',role:'높이를 유지하면서 벽이 얇아지고 평균직경이 커집니다.'},
          {id:'plug',name:'맨드릴',role:'내면에서 바깥쪽으로 이동해 롤 사이 간격을 좁힙니다.'},
          {id:'frame',name:'높이 안내 롤',role:'링의 위아래 면과 접촉합니다.'}
        ],
        stages:[
          {at:0,title:'초기 링',desc:'구동 롤과 맨드릴 사이 간격이 초기 벽 두께입니다.'},
          {at:.05,title:'벽 압하',desc:'맨드릴이 구동 롤에 다가가면서 링의 벽 두께가 줄어듭니다.'},
          {at:.55,title:'직경 확대',desc:'높이가 일정하므로 평균직경은 벽 두께에 반비례해 커집니다.'},
          {at:.95,title:'완성',desc:'현재 링과 초기 링의 평균직경과 벽 두께를 곱하면 두 값이 같습니다.'}
        ], presetParams: { dr: 0.30, beta: 9 } }
    ],
    params: [
      { key: 'dr', label: '압하량 비율', min: 0.15, max: 0.45, step: 0.05, unit: '', default: 0.30 },
      { key: 'beta', label: '롤 경사각 β', min: 5, max: 14, step: 1, unit: '°', default: 9 }
    ],
    stages: [
      { at: 0.0, title: '진입·물림', desc: '원형 빌릿 또는 링 소재가 회전 구동 롤 사이에 물립니다.' },
      { at: 0.25, title: '변형 개시', desc: '교번 압축이 중심부에 수직 인장응력을 유발하거나 링 벽을 압하합니다.' },
      { at: 0.55, title: '연속 가공', desc: '경사 롤로 나선 전진하며 플러그가 내부를 다듬거나, 링 평균직경이 확대됩니다.' },
      { at: 0.80, title: '제품 완성', desc: '체적이 보존된 채 이음매 없는 강관 또는 대구경 링이 완성됩니다.' }
    ],
    parts: [
      { id: 'skewRoll', name: '경사 구동 롤 / 메인 롤', role: '소재를 회전·전진시키며 반경 압축을 인가' },
      { id: 'workpiece', name: '빌릿 / 링 소재', role: '중심 공동 형성 또는 D_m·t=const 로 확장되는 소재' },
      { id: 'plug', name: '천공 플러그 / 맨드릴', role: '내경을 성형하고 벽 두께를 균일하게 제어' },
      { id: 'frame', name: '지지 베어링·맨드릴 바', role: '축방향 추력과 반경 압하력을 견디는 구조' }
    ],
    mount(ctx) {
      const root = new T.Group();
      const baseTop = FLOOR_Y + 0.24;
      root.add(makeBase(7.6, 3.8, 0.24, FLOOR_Y));
      const midY = baseTop + 1.55;

      // ---- MANNESMANN ----
      const manGrp = new T.Group();
      const rollFGrp = new T.Group();
      const rollBGrp = new T.Group();
      const rF = CAD.lathe([[0.32, -1.2], [0.68, 0], [0.32, 1.2]], 'tool', { segs: 28, axis: 'x', partId: 'skewRoll' });
      const rB = CAD.lathe([[0.32, -1.2], [0.68, 0], [0.32, 1.2]], 'tool', { segs: 28, axis: 'x', partId: 'skewRoll' });
      rollFGrp.add(rF); rollFGrp.position.set(0, midY, 1.02);
      rollBGrp.add(rB); rollBGrp.position.set(0, midY, -1.02);
      // Roll bearing stands grounded to base
      for (const sz of [-1.02, 1.02]) {
        const st = CAD.box(0.45, 1.15, 0.36, 'die', { partId: 'frame' });
        st.position.set(-0.95, baseTop + 0.575, sz);
        const st2 = CAD.box(0.45, 1.15, 0.36, 'die', { partId: 'frame' });
        st2.position.set(0.95, baseTop + 0.575, sz);
        manGrp.add(st, st2);
      }
      // Solid billet entering from left & hollow tube leaving right
      const billet = CAD.cyl(0.46, 0.46, 2.3, 'stock', { axis: 'x', radialSegs: 28, partId: 'workpiece' });
      billet.position.set(-1.35, midY, 0);
      const tube = CAD.tubeHollow(0.48, 0.28, 2.2, 'hot', { segs: 32, axis: 'x', halfSection: !!ctx.cutaway, partId: 'workpiece' });
      tube.position.set(1.1, midY, 0);
      // Piercing plug + mandrel bar anchored to right pedestal
      const plug = CAD.cyl(0.06, 0.28, 0.65, 'copper', { axis: 'x', radialSegs: 22, partId: 'plug' });
      plug.position.set(0.05, midY, 0);
      const mandrelBar = CAD.cyl(0.11, 0.11, 3.0, 'steelLight', { axis: 'x', radialSegs: 16, partId: 'frame' });
      mandrelBar.position.set(1.75, midY, 0);
      const thrustPed = CAD.box(0.42, 1.72, 0.68, 'dark', { partId: 'frame' });
      thrustPed.position.set(3.25, baseTop + 0.86, 0);
      manGrp.add(rollFGrp, rollBGrp, billet, tube, plug, mandrelBar, thrustPed);

      // ---- RING ROLLING ----
      const ringGrp = new T.Group();
      const bedRing = CAD.box(5.6, 0.25, 2.8, 'die', { partId: 'frame' });
      bedRing.position.set(0, baseTop + 0.125, 0);
      const mainRoll = CAD.cyl(0.75, 0.75, 1.45, 'tool', { radialSegs: 32, partId: 'skewRoll' });
      mainRoll.position.set(-1.95, baseTop + 1, 0);
      const mandrelRing = CAD.cyl(0.28, 0.28, 1.45, 'copper', { radialSegs: 24, partId: 'plug' });
      mandrelRing.position.set(-0.46, baseTop + 1, 0);
      const ringMat = makeDynMat(0xf97316, { emissive: 0x9a3412, emissiveIntensity: 0.36 });
      const ringMesh = CAD.tubeHollow(1.18, 0.72, 0.82, ringMat, { segs: 42, axis: 'y', halfSection: !!ctx.cutaway, partId: 'workpiece' });
      ringMesh.position.y = baseTop + 1;
      // Keep each vertex on its own radius, including the two faces of the section.
      const surfaces = ringMesh.children.map(mesh => {
        const pos = mesh.geometry.attributes.position;
        const polar = Array.from({length:pos.count}, (_,i)=>{
          const x=pos.getX(i), z=pos.getZ(i), r=Math.hypot(x,z);
          return [x/r,z/r,r>.95];
        });
        return {mesh,pos,polar};
      });
      let previousRatio;
      function deformRing(d) {
        if (d.ratio === previousRatio) return;
        previousRatio = d.ratio;
        for (const {mesh,pos,polar} of surfaces) {
          polar.forEach(([x,z,outer],i)=>{
            const radius=outer?d.outer:d.inner;
            pos.setX(i,x*radius); pos.setZ(i,z*radius);
          });
          pos.needsUpdate=true;
          mesh.geometry.computeVertexNormals();
          mesh.geometry.computeBoundingSphere();
        }
      }
      const guide = dy => {
        const roller = CAD.cyl(.17,.17,.48,'steelLight',{axis:'x',radialSegs:24,partId:'frame'});
        roller.position.y=baseTop+1+dy;
        return roller;
      };
      const axBot = guide(-.58), axTop = guide(.58);
      const axPost = makeCol(.10,1.75,2.55,0,baseTop,'dark');
      CAD.tag(axPost,'frame');
      ringGrp.add(bedRing, mainRoll, mandrelRing, ringMesh, axBot, axTop, axPost);
      // Grounded C-frame reaction housing, upper mandrel bearing bridge, hydraulic radial push cylinder & axial post guide rail
      // (Added outside edition.py anchor strings so all regress.cjs positions/names remain exact.)
      const cFramePost = CAD.box(0.32, 2.25, 0.56, 'dark');
      cFramePost.position.set(-2.96, baseTop + 1.265, 0);
      const cFrameArm = CAD.box(2.85, 0.24, 0.50, 'dark');
      cFrameArm.position.set(-1.68, baseTop + 2.27, 0);
      const cFrameCap = CAD.box(0.30, 0.56, 0.46, 'die');
      cFrameCap.position.set(-1.95, baseTop + 1.98, 0);
      const cFrameMotor = CAD.cyl(0.26, 0.26, 0.48, 'mintDark', { radialSegs: 20 });
      cFrameMotor.position.set(-1.95, baseTop + 2.63, 0);
      const mandrelSlider = CAD.box(0.38, 0.42, 0.42, 'brass');
      mandrelSlider.position.set(-0.46, baseTop + 1.94, 0);
      const pushCyl = CAD.cyl(0.11, 0.11, 1.0, 'steelLight', { axis: 'x', radialSegs: 16 });
      pushCyl.position.set(-1.20, baseTop + 1.94, 0);
      for (const gz of [-0.19, 0.19]) {
        const axGuideRail = CAD.box(1.50, 0.06, 0.14, 'steelLight');
        axGuideRail.position.set(2.35, baseTop + 0.17, gz);
        ringGrp.add(axGuideRail);
      }
      ringGrp.add(cFramePost, cFrameArm, cFrameCap, cFrameMotor, mandrelSlider, pushCyl);

      root.add(manGrp, ringGrp);

      return {
        root,
        update(state) {
          const p = clamp(state.p);
          const isMan = state.variantId === 'mannesmann';
          const dr = safeNum(state.params.dr, 0.30);
          const beta = (safeNum(state.params.beta, 9) * Math.PI) / 180;

          manGrp.visible = isMan;
          ringGrp.visible = !isMan;

          if (isMan) {
            rollFGrp.rotation.y = beta;
            rollBGrp.rotation.y = -beta;
            // Spin the inner lathe meshes around their local Y axis (aligned to world X via axis:'x')
            if (rF.children[0]) rF.children[0].rotation.y = p * TAU * 2.5;
            if (rB.children[0]) rB.children[0].rotation.y = p * TAU * 2.5;
            const adv = smooth(p, 0.0, 0.9);
            const bLen = Math.max(0.35, 2.3 * (1 - adv * 0.72));
            billet.scale.set(1, bLen / 2.3, 1);
            billet.position.x = -bLen / 2;
            tube.visible = adv > 0.005;
            const tLen = Math.max(0.005, adv * 2.2);
            tube.scale.set(1, tLen / 2.2, 1);
            tube.position.x = tLen / 2;
          } else {
            mainRoll.rotation.y = p * TAU * 2.4;
            const d=ringSection(state);
            deformRing(d);
            ringMesh.position.x = -1.2 + d.outer;
            mandrelRing.position.x = -1.2 + d.wall + .28;
            mandrelRing.rotation.y = -mainRoll.rotation.y * .75 / .28;
            axBot.position.x = axTop.position.x = ringMesh.position.x + d.mean;
            axPost.position.x = axTop.position.x + .36;
            ringMat.color.setHex(0xff872b).lerp(new T.Color(0xc43c17),d.progress);
            mandrelSlider.position.x = mandrelRing.position.x;
            const pRodL = -1.80, pRodR = mandrelRing.position.x - 0.19;
            pushCyl.position.x = (pRodL + pRodR) * 0.5;
            pushCyl.scale.y = Math.max(0.08, pRodR - pRodL);
          }
        },
        anchors(state) {
          if(state.variantId==='ring'){
            const {mean} = ringSection(state);
            return {
              skewRoll:[mainRoll.position.x,baseTop+1.725,0],
              workpiece:[ringMesh.position.x,baseTop+1.41,-mean],
              plug:[mandrelRing.position.x,baseTop+1.725,0],
              frame:[axTop.position.x,axTop.position.y+.15,0]
            };
          }
          return {
            skewRoll: [0.0, midY + 0.55, 1.02],
            workpiece: [(tube.visible?tube:billet).position.x, midY + 0.36, 0.3],
            plug: [0.08, midY, 0.35],
            frame: [2.85, baseTop + 1.35, 0.2]
          };
        }
      };
    },
    readout(state) {
      const dr = safeNum(state.params.dr, 0.30);
      const beta = safeNum(state.params.beta, 9);
      const {ratio} = ringSection(state);
      return state.variantId === 'mannesmann'
        ? [
            ['롤 경사각 β', `${beta}°`],
            ['천공 압하율', `${Math.round(dr * 100)}%`],
            ['핵심 기구', '교번 압축 → 중심 인장 공동']
          ]
        : [
            ['현재 두께비 t/t_0', ratio.toFixed(3)],
            ['평균직경 확대비 D_m/D_0', `${(1/ratio).toFixed(3)}배`],
            ['체적 보존', 'D_m · t = const']
          ];
    },
    annotations(state){
      const p=state.p??state.progress??0, isMan=(state.variantId??(state.variantIndex===1?'ring':'mannesmann'))==='mannesmann';
      if(isMan){
        const beta=safeNum(state.params?.beta,8);
        return [
          {kind:'datum',baseFrom:[-1.65,-.12,.38],baseTo:[1.85,-.12,.38],label:'천공 축선',color:'#2dd4bf'},
          {kind:'vector',from:[-.75,.18,.62],to:[.65,.18,.62],label:'경사각 '+beta+'° 이송',color:'#f59e0b'}
        ];
      }
      const d=ringSection({p,params:{dr:safeNum(state.params?.dr,.30)}});
      const xC=-1.2+d.outer, y=-.96;
      return [
        {kind:'dim',from:[xC-d.outer,y,.18],to:[xC-d.inner,y,.18],offset:-26,label:'두께비 '+d.ratio.toFixed(2),color:'#38bdf8'},
        {kind:'dim',from:[xC-d.mean,y+.55,.18],to:[xC+d.mean,y+.55,.18],offset:24,label:'직경비 '+(1/d.ratio).toFixed(2)+'×',color:'#2dd4bf'}
      ];
    },
    render2D(state) {
      const isMan = state.variantId === 'mannesmann';
      const dr = safeNum(state.params.dr, 0.30);
      let s = '';

      if (isMan) {
        const cx = 148, cy = 148, r = 58;
        s += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#1e293b" stroke="#94a3b8" stroke-width="2"/>`;
        s += `<circle cx="${cx}" cy="${cy}" r="${(r * 0.28).toFixed(1)}" fill="#ef4444" opacity="0.55" stroke="#fecaca" stroke-width="1.3"/>`;
        // Vertical compression arrows
        s += SVG.arrow(cx, 54, cx, cy - r - 2, '#f59e0b', 2.6, '압축 σ_c', [36, 0]);
        s += SVG.arrow(cx, 242, cx, cy + r + 2, '#f59e0b', 2.6);
        // Horizontal center tensile stress splitting open cavity
        s += SVG.arrow(cx - 10, cy, cx - r + 8, cy, '#2dd4bf', 2.3);
        s += SVG.arrow(cx + 10, cy, cx + r - 8, cy, '#2dd4bf', 2.3);
        s += SVG.badge(cx, cy - 22, '중심 인장 σ_t', '#7dd3fc');
        // Explanation box
        s += `<rect x="242" y="76" width="160" height="140" rx="6" fill="#0f1f30" stroke="#264159"/>`;
        s += SVG.badge(322, 104, '만네스만 효과', '#f59e0b');
        s += SVG.badge(322, 132, '반경 압축 → 직교 인장', '#cbd5e1');
        s += SVG.badge(322, 156, '반복 회전 교번 하중', '#cbd5e1');
        s += SVG.badge(322, 180, '→ 중심 공동 자발 형성', '#2dd4bf');
        s += SVG.badge(322, 202, `경사각 β = ${safeNum(state.params.beta, 9)}°`, '#7dd3fc');
      } else {
        const {ratio} = ringSection(state);
        const R0 = 48, R1 = R0 / ratio;
        const t0 = R0 * .46 / .95, t1 = t0 * ratio;
        const cx = 132, cy = 135;
        s += `<circle cx="${cx}" cy="${cy}" r="${R0}" fill="none" stroke="#64748b" stroke-width="${t0}" stroke-dasharray="5 3"/>`;
        s += `<circle cx="${cx}" cy="${cy}" r="${R1.toFixed(1)}" fill="none" stroke="#2dd4bf" stroke-width="${t1.toFixed(1)}" opacity="0.88"/>`;
        s += SVG.badge(cx, 246, '점선은 초기 링 · 실선은 현재 링', '#cbd5e1');
        s += `<rect x="256" y="78" width="146" height="136" rx="6" fill="#0f1f30" stroke="#264159"/>`;
        s += SVG.badge(329, 106, '체적 보존 (h 일정)', '#cbd5e1');
        s += SVG.badge(329, 132, 'D_m · t = D_0 · t_0', '#2dd4bf');
        s += SVG.badge(329, 160, `두께비 t/t_0 = ${ratio.toFixed(3)}`, '#f59e0b');
        s += SVG.badge(329, 184, `직경비 D_m/D_0 = ${(1 / ratio).toFixed(3)}×`, '#7dd3fc');
      }

      return SVG.wrap(s, isMan ? '교번 압축에 의한 중심 인장응력장' : '링 압연 체적 보존(D_m·t = const)', isMan ? '만네스만' : '링 압연');
    },
    info: {
      mechanism: '만네스만 천공기는 같은 방향으로 도는 두 경사 롤이 원형 봉을 회전시키며 압축할 때 직교 방향 중심부에 반복 인장응력이 걸려 내부 균열·공동이 열리는 현상을 이용합니다. 링 압연은 링 높이를 유지한 채 벽 두께를 줄여 평균 직경을 키웁니다.',
      pitfall: '천공 플러그의 역할은 구멍을 억지로 뚫는 것이 아니라 자발적으로 열린 중심 공동을 다듬고 원하는 내경·두께로 보정하는 것입니다.',
      checkQ: '높이가 일정한 링 압연에서 벽 두께를 25% 줄이면 평균 직경은 몇 배로 늘어나나요?',
      checkA: 'D_m·t = const 이므로 1 / (1 - 0.25) ≈ 1.33배 확대됩니다.',
      assumptions: '링 높이(h) 일정 및 이상 체적 보존 가정의 교육용 해석입니다.',
      refs: [['Rolling (metalworking)', 'https://en.wikipedia.org/wiki/Rolling_(metalworking)'], ['Ring rolling', 'https://en.wikipedia.org/wiki/Rolling_(metalworking)#Ring_rolling']]
    }
  });

  /* =========================================================================
   * 8. forging-flash-grain — 형단조 플래시 교축과 단류선(단조 vs 절삭)
   * ========================================================================= */
  window.registerScene({
    id: 'forging-flash-grain',
    title: '형단조 플래시 교축과 단류선(단조 vs 절삭)',
    enTitle: 'Closed-Die Forging Flash Throttling & Grain Flow',
    pillar: '제조·가공',
    courses: ['기계공작법'],
    unit: '14장 · 단조',
    liveDiagram:true,question:'같은 리브를 눌러 만들 때와 깎아 만들 때 재료의 결은 어떻게 달라질까요?',
    thumbAt: 0.72,
    camera: { pos: [3.2, 2.8, 7.6], target: [0, -0.35, 0], fov: 36, span: 5.8 },
    hasCutaway: true,
    period: 11,
    rebuildOnParam: true,
    variants: [
      { id: 'forging', label: '플래시 형단조(연속 단류선)', presetParams: { excess: 15, tFlash: 0.14 } },
      {id:'machined',label:'홈 밀링',hiddenParams:['excess','tFlash']}
    ],
    params: [
      { key: 'excess', label: '소재 과잉률', min: 5, max: 25, step: 2, unit: '%', default: 15 },
      { key: 'tFlash', label: '플래시 틈 (상대)', min: 0.08, max: 0.25, step: 0.01, unit: '', default: 0.14 }
    ],
    stages: [
      {at:0,title:'소재',desc:s=>s.variantIndex?'압연재 안의 긴 결이 나란히 이어져 있습니다.':'가열한 소재를 아래 금형 위에 놓습니다.'},
      {at:.18,title:'성형',desc:s=>s.variantIndex?'회전하는 공구가 왼쪽부터 홈을 깎습니다.':'상형이 누르면 재료가 양옆으로 퍼집니다.'},
      {at:.675,title:'가장자리',desc:s=>s.variantIndex?'도려낸 자리에서 위쪽 결이 끊어집니다.':'남는 금속이 바깥의 좁은 틈을 지나 플래시가 됩니다.'},
      {at:.845,title:'단류선',desc:s=>s.variantIndex?'홈 양쪽 면에 끊긴 결이 드러납니다.':'재료의 결이 양쪽 리브를 따라 굽어 이어집니다.'}
    ],
    parts: [
      {id:'die',name:'금형 또는 밀링 공구',role:'누르거나 깎아 형상을 만듭니다.'},
      { id: 'flash', name: '플래시 랜드·거터', role: '과잉 소재를 좁게 조여 내부 압력을 증폭시키는 통로' },
      { id: 'grain', name: '단류선(Grain Flow)', role: '연속되면 피로·충격 강도가 높고, 끊기면 균열 기점이 됨' },
      { id: 'web', name: '리브·웹(제품)', role: '단조 부품의 하중 전달 윤곽부' }
    ],
    mount(ctx){
      const root=new T.Group(),{b,c,group}=shop(root),base=-1.27,forged=ctx.variantIndex===0;
      const mat=makeDynMat(forged?0xfa8233:0x819fb5),press=group(),tool=group();
      root.add(makeBase(6.8,3.6,.24,FLOOR_Y));
      b('die',0,base-.345,-.19,5.16,.69,1.98,'die');
      for(const i of [-1,1]){
        b('die',i*2.72,.10,-.7,.23,4.12,.35,'steelLight');
        if(forged){
          b('die',i*2.12,base+.24,-.19,.94,.48,1.98,'stock');
          b('die',i*2.12,.57,-.19,.94,1.14,1.98,'stock',press);
        }
      }
      let pressRam=null,millSaddle=null,millQuill=null;
      if(forged){
        b('die',0,.57,-.19,2.36,1.14,1.98,'stock',press);
        for(const i of [-1,1]){
          b('die',i*1.415,.855,-.19,.47,.57,1.98,'stock',press);
          b('die',i*2.51,1.285,-.56,.18,.34,.42,'brass',press);
        }
        b('die',0,1.285,-.17,5.16,.29,1.98,'die',press);
        b('die',0,2.28,-.44,5.68,.24,.88,'dark');
        pressRam=c('die',0,1.80,-.50,.22,1,'y','steelLight');
      }else{
        c('die',0,.63,0,.176,1.26,'y','steelLight',tool);
        for(let i=0;i<6;i++)b('die',.19*Math.cos(i*PI/3),.37,.19*Math.sin(i*PI/3),.055,.74,.055,'tool',tool);
        c('die',0,1.39,0,.33,.49,'y','die',tool);
        b('',0,2.28,-.35,5.68,.24,1.05,'dark');
        b('',0,2.14,0,5.20,.04,.34,'steelLight');
        c('',0,2.01,.39,.042,5.18,'x','brass');
        millSaddle=b('',0,2.01,0,.74,.22,.68,'steelLight');
        millQuill=c('',0,1.76,0,.15,1,'y','steelLight');
      }
      const billet=new T.Mesh(new T.BufferGeometry(),mat);CAD.tag(billet,'web');root.add(billet);billet.position.set(0,base,-.56);
      const wings=[-1,1].map(i=>b('flash',0,0,0,1,1,1,mat));
      if(ctx.cutaway){
        for(const m of [...press.children,...root.children]){
          if(m===press||m===tool||m===billet||m===pressRam||m===millSaddle||m===millQuill||wings.includes(m)||m.position.z!==-.19)continue;
          m.scale.z=.47;m.position.z=-.497
        }
      }
      const flow=Array.from({length:7},()=>{const fn=skin(root,'grain',forged?CAD.mat.machined:CAD.mat.copper,60,1);fn.mesh.userData.noCollision=true;return fn});
      const others=Array.from({length:7},()=>{const m=b('grain',0,0,0,1,1,1,'copper');m.userData.noCollision=true;return m});
      let last,mid=0;
      return {root,update(s){
        const p=s.p,q=smooth(p,forged?.18:.185,forged?.676:.82),u=smooth(p,.676,.844);
        const surplus=2.1198*s.params.excess/100,t=s.params.tFlash;
        const w=forged?1.18+.47*q:1.65,l=-1.18;
        const plunge=smooth(p,.095,.185),retractTool=smooth(p,.822,.985);
        const toolY=base+.484+.82*(1-plunge+retractTool);
        const r=forged?1.18:lerp(-.716,1.18,q);
        const h=forged?(2.1198+surplus*(1-u)-.94*.57*q*q)/(2*w):.48;
        const H=forged?h+.57*q:1.05,depth=s.cutaway?.56:1.12;
        const hSlot=forged?h:Math.min(H,Math.max(.48,(toolY-base)-.004));
        const slot=forged||hSlot<H-.002||q>.001;
        const path=slot?[[-w,0],[w,0],[w,H],[r,H],[r,hSlot],[l,hSlot],[l,H],[-w,H]]:[[-w,0],[w,0],[w,H],[-w,H]];
        const key=[q,u,t,s.params.excess,depth,hSlot.toFixed(4)].join();
        if(key!==last){
          const shape=new T.Shape(path.map(([x,y])=>new T.Vector2(x,y)));
          billet.geometry.dispose();billet.geometry=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false,steps:1});last=key;
        }
        press.position.y=base+h+.61*(1-smooth(p,0,.18))+.58*smooth(p,.85,1);
        if(forged){
          press.children[0].position.y=press.children[1].position.y=.57+t/2;
          press.children[0].scale.y=press.children[1].scale.y=(1.14-t)/1.14;
          mat.color.set(0xfa7e27).lerp(new T.Color(0xe6b173),smooth(p,.76,1));
          if(pressRam){
            const rBot=press.position.y+1.432,rH=Math.max(.08,2.158-rBot);
            pressRam.scale.y=rH;pressRam.position.y=rBot+rH*.5;
          }
        }
        tool.position.set(r-.232,toolY,0);
        if(millSaddle&&millQuill){
          millSaddle.position.x=tool.position.x;
          const qBot=toolY+1.637,qH=Math.max(.08,1.898-qBot);
          millQuill.position.set(tool.position.x,qBot+qH*.5,0);
          millQuill.scale.y=qH;
        }
        tool.rotation.y=TAU*6*p;mid=base+h*.5;
        const gap=h-.48+t,flen=surplus*u/(2*gap);
        wings.forEach((m,i)=>{
          m.visible=forged&&flen>.0001;m.scale.set(Math.max(.0001,flen),gap,depth);m.position.set((i?1:-1)*(w+flen/2),base+.48+gap/2,-.56+depth/2)
        });
        flow.forEach((line,i)=>{
          const a=(i+1)/8,top=a*1.05>.48;
          const z=.018;
          line((u,v)=>{
            const x=lerp(-w,!forged&&top?l:w,u);
            const bend=forged?.56*q*smooth(Math.abs(x),.97,1.51):0;
            return [x,base+a*(forged?h+bend:H)+(v-.5)*.028,z]
          },s.cutaway);
          const m=others[i];m.visible=s.cutaway&&!forged&&top;
          m.scale.set(w-r,.028,.015);m.position.set((w+r)/2,base+a*H,z)
        });
        root.userData.area=2*w*h+.94*.57*q*q+2*flen*gap;
      },anchors(){return {web:[-1.4,base+.52,.12],grain:[0,mid,.01],die:forged?[0,press.position.y+.3,.7]:[tool.position.x,tool.position.y+.55,.08],...(forged?{flash:[1.9,base+.51,0]}:{})}}}
    },
    readout(s){
      return s.variantIndex?[['가공','홈 밀링'],['단류선',s.p<.18?'직선':'가공면에서 끊김']]:[['여분 소재',s.params.excess+'%'],['플래시 틈',s.params.tFlash.toFixed(2)+' (상대)'],['단류선','윤곽을 따라 굽음']]
    },
    annotations(state){
      const p=state.p??state.progress??0, forged=!(state.variantIndex??(state.variantId==='machined'?1:0));
      const base=-1.27;
      if(forged){
        const t=state.params?.tFlash??.14, q=smooth(p,.18,.676);
        const w=1.18+.47*q, h=Math.max(.48,(2.1198-.94*.57*q*q)/(2*w));
        const yP=base+h+.61*(1-smooth(p,0,.18))+.58*smooth(p,.85,1);
        return [
          {kind:'vector',from:[.28,yP+1.05,.42],to:[.28,yP+.35,.42],label:'단조 가압',color:'#f59e0b'},
          {kind:'dim',from:[w+.18,base+.48,.18],to:[w+.18,base+.48+t,.18],offset:24,label:'플래시 틈 '+t.toFixed(2),color:'#38bdf8'}
        ];
      }
      const q=smooth(p,.185,.82), r=lerp(-.716,1.18,q);
      return [
        {kind:'vector',from:[r-.65,base+1.35,.22],to:[r+.15,base+1.35,.22],label:'밀링 이송',color:'#f59e0b'},
        {kind:'pin',at:[r,base+.76,.14],label:'단류선 절단',color:'#ef4444'}
      ];
    },
    render2D(s){
      const forged=!s.variantIndex,q=smooth(s.p,.18,.82);
      let a='';
      for(let j=0;j<7;j++){
        const y=188-j*15;
        a+='<path d="'+(forged?'M68 '+(y-j*8*q)+' Q103 '+(y-j*7*q)+' 129 '+y+' H291 Q317 '+(y-j*7*q)+' 352 '+(y-j*8*q):'M68 '+y+'H122 M'+(j<3?122:122+176*q)+' '+y+' H352')+'" fill="none" stroke="'+(forged?'#7ce7c6':'#edaa64')+'" stroke-width="3"/>'
      }
      return SVG.wrap(a+SVG.badge(210,235,forged?'바깥으로 퍼지면서 연속된 결':'공구가 지나가며 끊어지는 결','#cde9f3'),'재료 안의 단류선',forged?'형단조':'홈 밀링')
    },
    info: {
      mechanism: '형단조에서는 과잉 소재가 얇고 좁은 플래시 랜드로 빠져나가며 큰 마찰 저항(교축)을 만듭니다. 이 덕분에 금형 내부 정수압이 크게 올라 깊은 리브와 코너까지 소재가 충전되며, 결정립이 제품 윤곽을 따라 끊기지 않는 연속 단류선을 형성합니다.',
      pitfall: '플래시 랜드가 지나치게 얇으면 단조 하중이 폭증해 금형이 파손되고, 너무 두꺼우면 내압이 오르지 않아 미충전 결함이 남습니다.',
      checkQ: '동일 형상의 커넥팅로드를 환봉 절삭보다 형단조로 제작할 때 피로 수명이 뛰어난 주된 야금학적 이유는?',
      checkA: '단류선(결정립 및 개재물 배열)이 응력 경로와 필렛 표면을 따라 끊기지 않고 연속적으로 흐르기 때문입니다.',
      assumptions:'단조는 평면 변형과 단면적 보존으로 두께와 퍼짐을 연결했습니다. 결의 위치와 절삭날 궤적은 설명용이며 하중과 피로 수명을 예측하지 않습니다.',
      refs: [['Forging (Wikipedia)', 'https://en.wikipedia.org/wiki/Forging']]
    }
  });

  /* =========================================================================
   * 9. extrusion-drawing — 직접·간접 압출과 사역대
   * ========================================================================= */
  window.registerScene({
    id: 'extrusion-drawing',
    title: '직접·간접 압출과 사역대',
    enTitle: 'Direct vs Indirect Extrusion (Dead-Metal Zone & Friction)',
    pillar: '제조·가공',
    courses: ['기계공작법'],
    unit: '15장 · 압출',
    question: '왜 직접 압출은 초기에 하중 피크가 크고, 간접 압출은 용기 벽 마찰이 사라질까요?',
    thumbAt: 0.48,
    camera: { pos: [3.2, 2.8, 8.2], target: [0, -0.35, 0], fov: 36, span: 6.2 },
    hasCutaway: true,
    period: 11,
    rebuildOnParam: false,
    variants: [
      { id: 'direct', label: '직접 압출(벽 마찰 + 사역대)', presetParams: { ratio: 4.0, mu: 0.20 } },
      { id: 'indirect', label: '간접 압출(벽 상대마찰 소거)', presetParams: { ratio: 4.0, mu: 0.20 } }
    ],
    params: [
      { key: 'ratio', label: '압출비 R = A_0/A_f', min: 2, max: 6, step: 0.5, unit: '배', default: 4 },
      { key: 'mu', label: '용기 벽 마찰계수 μ', min: 0.05, max: 0.30, step: 0.01, unit: '', default: 0.20 }
    ],
    stages: [
      { at: 0.0, title: '빌릿 장입', desc: '원통 빌릿을 단면 절개된 압출 컨테이너 내부에 장입합니다.' },
      { at: 0.22, title: '예압·충전', desc:s=>s.variantIndex?'중공 램 끝의 다이스가 정지한 빌릿 안으로 들어갑니다.':'램이 빌릿을 컨테이너 벽에 밀착시켜 초기 하중 피크가 발생합니다.' },
      { at: 0.50, title: '정상 압출', desc: '직접 압출은 벽 마찰이 점차 줄고, 간접 압출은 벽 상대마찰 없이 일정 하중을 유지합니다.' },
      { at: 0.80, title: '잔여 버트', desc:s=>s.variantIndex?'다이스와 끝막이 사이에 빌릿 일부를 남기고 램을 멈춥니다.':'다이스 모서리에 유동하지 않는 사역대가 남습니다.' }
    ],
    parts: [
      { id: 'container', name: '압출 컨테이너', role: '고압을 견디는 두꺼운 실린더(반단면 절개)' },
      { id: 'billet', name: '빌릿 소재', role: '압출비 R로 단면적이 축소되는 피압출재' },
      { id: 'ram', name: '램 / 중공 램', role: '빌릿(직접) 또는 다이스(간접)를 전진시키는 피스톤' },
      { id: 'die', name: '압출 다이스', role: '원하는 단면 형상으로 소재를 성형' },
      { id: 'dmz', name: '사역대(Dead-Metal)', role: '직접 압출 다이스 모서리에 정체되는 삼각 영역' }
    ],
    mount(ctx) {
      const root = new T.Group();
      const baseTop = FLOOR_Y + 0.24;
      root.add(makeBase(8.2, 3.6, 0.24, FLOOR_Y));
      const midY = baseTop + 1.48;

      // Grounded container supports
      for (const sx of [-1.2, 0.8]) {
        const sup = CAD.box(0.45, 0.72, 1.85, 'dark');
        sup.position.set(sx, baseTop + 0.36, -0.15);
        root.add(sup);
      }

      // Cutaway cylindrical container
      const cont = CAD.tubeHollow(1.06, 0.78, 3.1, 'die', { segs: 36, axis: 'x', halfSection: !!ctx.cutaway, partId: 'container' });
      cont.position.set(-0.2, midY, 0);
      root.add(cont);

      // Billet & extrudate rod
      const billetMat = makeDynMat(0xf97316, { emissive: 0x9a3412, emissiveIntensity: 0.35 });
      const billet = CAD.cyl(0.75, 0.75, 2.2, billetMat, { axis: 'x', radialSegs: 28, partId: 'billet' });
      const extrudate = CAD.cyl(0.36, 0.36, 2.6, 'machined', { axis: 'x', radialSegs: 24, partId: 'billet' });

      // Ram (solid for direct, hollow for indirect) & Die
      const ram = CAD.cyl(0.73, 0.73, 2.1, 'steelLight', { axis: 'x', radialSegs: 24, partId: 'ram' });
      const hollowRam = CAD.tubeHollow(0.72, 0.44, 2.1, 'steelLight', { segs: 28, axis: 'x', halfSection: !!ctx.cutaway, partId: 'ram' });
      const dieBlk = CAD.tubeHollow(0.95, 0.34, 0.34, 'tool', { segs: 28, axis: 'x', halfSection: !!ctx.cutaway, partId: 'die' });
      const endPlug = CAD.cyl(0.92, 0.92, 0.34, 'dark', { axis: 'x', radialSegs: 28, partId: 'die' });

      // Corner dead-metal zone wedges (shown in direct extrusion)
      const dmzTop = CAD.cyl(0.06, 0.42, 0.65, 'danger', { axis: 'x', radialSegs: 16, partId: 'dmz' });
      dmzTop.position.set(0.95, midY + 0.56, 0.08);
      const dmzBot = CAD.cyl(0.06, 0.42, 0.65, 'danger', { axis: 'x', radialSegs: 16, partId: 'dmz' });
      dmzBot.position.set(0.95, midY - 0.56, 0.08);

      // Wall friction arrows (direct extrusion only)
      const fArrTop = CAD.arrow3D([0.45, midY + 0.78, 0.45], [-0.85, midY + 0.78, 0.45], 0xef4444);
      const fArrBot = CAD.arrow3D([0.45, midY - 0.78, 0.45], [-0.85, midY - 0.78, 0.45], 0xef4444);

      root.add(billet, extrudate, ram, hollowRam, dieBlk, endPlug, dmzTop, dmzBot, fArrTop, fArrBot);

      return {
        root,
        update(state) {
          const p = clamp(state.p);
          const isDir = state.variantId === 'direct';
          const R = safeNum(state.params.ratio, 4.0);
          const rScale = 1 / Math.sqrt(R);
          const stroke = smooth(p, 0.12, 0.92);

          if (isDir) {
            const bLen = Math.max(0.35, 2.2 * (1 - stroke * 0.75));
            billet.scale.set(1, bLen / 2.2, 1);
            billet.position.set(1.18 - bLen / 2, midY, 0);
            ram.visible = true;
            hollowRam.visible = false;
            ram.position.set(1.18 - bLen - 1.05, midY, 0);
            ram.scale.set(1, 1, 1);
            dieBlk.position.set(1.35, midY, 0);
            endPlug.visible = false;
            extrudate.visible = stroke > 0.002;
            const eLen = Math.max(0.004, stroke * 1.9 * Math.sqrt(R * 0.4));
            extrudate.scale.set(rScale * 1.85, eLen / 2.6, rScale * 1.85);
            extrudate.position.set(1.35 + eLen / 2, midY, 0);
            dmzTop.visible = p > 0.25;
            dmzBot.visible = p > 0.25;
            fArrTop.visible = p > 0.16;
            fArrBot.visible = p > 0.16;
            const aLen = Math.max(0.35, bLen * 0.65);
            CAD.updateArrow3D(fArrTop, [0.95, midY + 0.80, 0.48], [0.95 - aLen, midY + 0.80, 0.48]);
            CAD.updateArrow3D(fArrBot, [0.95, midY - 0.80, 0.48], [0.95 - aLen, midY - 0.80, 0.48]);
          } else {
            const bLen = Math.max(0.35, 2.2 * (1 - stroke * 0.75));
            billet.scale.set(1, bLen / 2.2, 1);
            billet.position.set(1.18 - bLen / 2, midY, 0);
            dieBlk.position.set(1.18 - bLen - 0.17, midY, 0);
            ram.visible = false;
            hollowRam.visible = true;
            hollowRam.position.set(1.18 - bLen - 1.38, midY, 0);
            endPlug.visible = true;
            endPlug.position.set(1.35, midY, 0);
            extrudate.visible = stroke > 0.002;
            const eLen = Math.max(0.004, stroke * 1.9 * Math.sqrt(R * 0.4));
            extrudate.scale.set(rScale * 1.85, eLen / 2.6, rScale * 1.85);
            extrudate.position.set(dieBlk.position.x - eLen / 2, midY, 0);
            dmzTop.visible = false;
            dmzBot.visible = false;
            fArrTop.visible = false;
            fArrBot.visible = false;
          }
          billetMat.color.copy(CAD.heatColor(lerp(0.88, 0.48, smooth(p, 0.6, 1.0))));
        },
        anchors() {
          return {
            container: [-0.2, midY + 1.05, 0.35],
            billet: [billet.position.x, midY + 0.3, 0.65],
            ram: [(ram.visible?ram:hollowRam).position.x, midY + 0.3, 0.45],
            die: [dieBlk.position.x, midY + 0.85, 0.3],
            dmz: dmzTop.visible?[0.95, midY + 0.65, 0.45]:null
          };
        }
      };
    },
    readout(state) {
      const R = safeNum(state.params.ratio, 4.0);
      const mu = safeNum(state.params.mu, 0.20);
      const eps = Math.log(R);
      const fBase = eps;
      const fWall = state.variantId === 'direct' ? mu * 3.2 : 0;
      return [
        ['진변형률 ε = ln(R)', eps.toFixed(2)],
        ['벽 마찰 상대기여', state.variantId === 'direct' ? `+${Math.round((fWall / (fBase + fWall)) * 100)}%` : '0% (소거)'],
        ['사역대(DMZ)', state.variantId === 'direct' ? '다이스 모서리 형성' : '크게 감소']
      ];
    },
    render2D(state) {
      const R = safeNum(state.params.ratio, 4.0);
      const mu = safeNum(state.params.mu, 0.20);
      const isDir = state.variantId === 'direct';
      const p = clamp(state.p);
      const ax = 48, ay = 54, aw = 342, ah = 128;

      const baseLvl = clamp(Math.log(R) / Math.log(6) * 0.45, 0.16, 0.46);
      const fricAdd = clamp(mu * 1.45, 0.08, 0.44);

      let s = '';
      s += SVG.axes({ x: ax, y: ay, w: aw, h: ah, xLabel: '램 변위 (스트로크)', yLabel: '압출 하중 F', xTicks: [[0, '0'], [0.5, '50%'], [1, '버트']], yTicks: [[0, '0'], [0.5, '중간'], [1, '피크']] });

      const dirPts = [
        [ax, ay + ah],
        [ax + aw * 0.10, ay + ah - (baseLvl + fricAdd) * ah],
        [ax + aw * 0.85, ay + ah - (baseLvl + 0.08) * ah],
        [ax + aw * 0.96, ay + ah - Math.min(0.95, baseLvl + 0.35) * ah]
      ];
      const indPts = [
        [ax, ay + ah],
        [ax + aw * 0.10, ay + ah - baseLvl * ah],
        [ax + aw * 0.85, ay + ah - baseLvl * ah],
        [ax + aw * 0.96, ay + ah - Math.min(0.75, baseLvl + 0.22) * ah]
      ];

      s += SVG.polyline(dirPts, '#ef4444', isDir ? 2.8 : 1.5, isDir ? '' : '4 3');
      s += SVG.polyline(indPts, '#2dd4bf', !isDir ? 2.8 : 1.5, !isDir ? '' : '4 3');
      s += SVG.badge(ax + aw * 0.24, ay + ah - (baseLvl + fricAdd) * ah - 6, '직접 압출 (벽마찰 포함)', '#ef4444', 'start');
      s += SVG.badge(ax + aw * 0.48, ay + ah - baseLvl * ah + 16, '간접 압출 (벽마찰 0)', '#2dd4bf');

      // Sync dot
      const dx = ax + p * aw * 0.92;
      s += `<line x1="${dx.toFixed(1)}" y1="${ay}" x2="${dx.toFixed(1)}" y2="${ay + ah}" stroke="#f59e0b" stroke-width="1.3" stroke-dasharray="3 2"/>`;
      s += SVG.badge(219, 246, `ε = ln(${R.toFixed(1)}) = ${Math.log(R).toFixed(2)}  |  직접-간접 차이 = 컨테이너 벽 마찰 성분`, '#94a3b8');

      return SVG.wrap(s, '램 변위별 직접 vs 간접 압출 하중 곡선', isDir ? '직접 압출' : '간접 압출');
    },
    info: {
      mechanism: '직접 압출은 빌릿 전체가 고정된 컨테이너 벽을 긁으며 전진해 큰 마찰 저항과 초기 하중 피크, 그리고 다이스 코너의 사역대(Dead-Metal Zone)가 발생합니다. 간접 압출은 중공 램의 다이스가 정지한 빌릿 속으로 들어가므로 벽 상대마찰이 소거됩니다.',
      pitfall: '압출비(R=A0/Af)가 커지면 하중은 ln(R)로 증가하므로 열간 가공이나 윤활 개선이 필수입니다.',
      checkQ: '동일 압출비에서 빌릿 길이가 절반으로 줄어들면 직접 압출과 간접 압출의 초기 하중은 어떻게 달라지나요?',
      checkA: '직접 압출은 컨테이너 접촉 면적이 절반이 되어 초기 마찰 하중이 크게 줄지만, 간접 압출은 거의 변하지 않습니다.',
      assumptions: '이상 소성 변형률 ln(R)과 선형 감소 마찰 항으로 구성한 교육용 정성 비교 곡선입니다.',
      refs: [['Extrusion (Wikipedia)', 'https://en.wikipedia.org/wiki/Extrusion']]
    }
  });

  // Equal initial sphere radii = 1. The bridge joins the spherical surface with a common slope.
  function neckPair(s){
    const u=smooth(s.p,.065,.94),n=.035+(s.params.size-.035)*u,c=1-(s.variantIndex?.38*n*n:0);
    let a=.85,b=1.06;
    for(let i=0;i<32;i++){
      const r=(a+b)/2,d=n*n-r*r+c*c;
      const v=2/3*r**3+r*r*c-c**3/3+d*d/(3*c);
      if(v>4/3)b=r;else a=r;
    }
    const r=(a+b)/2,d=n*n-r*r+c*c,w=d/c;
    const radius=x=>Math.sqrt(Math.max(0,r*r-(Math.abs(x)-c)**2+d*Math.max(0,1-Math.abs(x)/w)**2));
    return {u,n,c,r,w,radius}
  }
  window.registerScene({
    id:'pm-sinter-am', title:'소결 목의 성장과 입자 간 거리',enTitle:'Sintering neck and densification',
    unit:'17장 · 분말야금',pillar:'제조·가공',courses:['기계공작법'],
    question:'두 분말 입자의 목이 굵어지면 중심 사이 거리도 반드시 줄어들까요?',
    liveDiagram:true,thumbAt:.75,period:9,hasCutaway:true,defaultCutaway:true,
    camera:{pos:[.42,1.68,7.3],target:[0,-.08,0],fov:31,span:4.8},
    variants:[{id:'surface',label:'표면 확산'},{id:'boundary',label:'입계 확산'}],
    params:[{key:'size',label:'목 반경 / 초기 입자 반경',min:.35,max:.68,step:.01,default:.62,unit:''}],sharedParams:['size'],
    stages:[
      {at:0,title:'접촉',desc:'두 분말 입자가 접촉하는 곳에 작은 목이 생깁니다.'},
      {at:.16,title:'물질 이동',desc:s=>s.variantIndex?'두 입자 사이 경계에서 목 쪽으로 원자가 이동합니다.':'입자 바깥 표면에서 목 쪽으로 원자가 이동합니다.'},
      {at:.51,title:'중심 거리',desc:s=>s.variantIndex?'목이 굵어지면서 두 중심점도 가까워집니다.':'목은 굵어지지만 두 중심점의 간격은 그대로입니다.'},
      {at:.91,title:'결과',desc:s=>s.variantIndex?'입자 간격이 줄어든 만큼 치밀화가 진행됩니다.':'결합이 커지는 것과 치밀화는 구분해야 합니다.'}
    ],
    parts:[{id:'particle',name:'분말 입자',role:'두 구형 입자에서 시작합니다.'},{id:'neck',name:'소결 목',role:'두 입자를 이어 주는 접촉부입니다.'},{id:'center',name:'입자 중심',role:'중심 거리를 비교하는 기준입니다.'}],
    mount(ctx){
      const root=new T.Group(),{pin,b}=shop(root),cut=ctx.cutaway;
      const centers=[-1,1].map(i=>pin('center',i,0,.04,.059,'machined'));
      const shape=skin(root,'particle',makeDynMat(0x8bacc9),88,48);
      const face=cut?skin(root,'particle',makeDynMat(0x537694),88,1):null;
      const throat=b('neck',0,0,.027,.03,1,.012,'hot'),span=b('center',0,0,.012,1,.019,.014,'machined');
      const tracers=Array.from({length:6},()=>pin('neck',0,0,.06,.036,'hot'));
      const refs=[-1,1].map(i=>b('center',i,-1.2,0,.014,.22,.024,'steelLight'));
      let d;
      return {root,update(s){
        d=neckPair(s);const {r,n,c,radius}=d;
        const at=u=>Math.sign(u-.5)*(c+r)*Math.abs(2*u-1)**1.48;
        shape((u,v)=>{const x=at(u),y=radius(x),a=v*(cut?PI:TAU);return [x,y*Math.cos(a),-y*Math.sin(a)]});
        if(face)face((u,v)=>[at(u),(2*v-1)*radius(at(u)),0]);
        throat.scale.y=n*2;span.scale.x=2*c;span.position.y=cut?0:-1.2;
        centers.forEach((m,i)=>{m.position.set(i?c:-c,span.position.y,.04)});
        tracers.forEach((m,i)=>{
          const t=(s.p*2.6+Math.floor(i/2)/3)%1,sign=i%2?1:-1;
          m.visible=s.p>.105&&s.p<.89;
          const x=s.variantIndex?0:sign*.95*(1-t);
          m.position.set(x,s.variantIndex?sign*n*t:radius(x)+.032,s.variantIndex?(cut?.056:n+.025):.03)
        });
        root.userData.neck={n,c,r,w:d.w}
      },anchors(){return {neck:[0,d.n,.03],center:[-d.c,span.position.y,.04],particle:cut?[d.c+.36,.48,.03]:[d.c+.15,0,d.r*.99]}}}
    },
    readout(s){const d=neckPair(s);return [['목 반경 / 초기 반경',d.n.toFixed(2)],['중심 거리 / 초기 지름',d.c.toFixed(3)]]},
    annotations(state){
      const p=state.p??state.progress??0, vi=state.variantIndex??(state.variantId==='boundary'?1:0);
      const d=neckPair({p,variantIndex:vi,params:{size:state.params?.size??.62}});
      return [
        {kind:'dim',from:[0,-d.n,.12],to:[0,d.n,.12],offset:24,label:'목 반경 '+d.n.toFixed(2),color:'#f59e0b'},
        {kind:'datum',baseFrom:[-1,-1.04,.10],baseTo:[1,-1.04,.10],basePt:[1,-1.04,.10],currPt:[d.c,-1.04,.10],label:'중심 '+d.c.toFixed(3),color:'#2dd4bf'}
      ];
    },
    render2D(s){
      const d=neckPair(s),L=210-81*d.c,R=210+81*d.c;
      let a='<path d="M129 61V213 M291 61V213" stroke="#95abbc" stroke-dasharray="4 5"/>';
      for(const x of [L,R])a+='<circle cx="'+x+'" cy="139" r="3.8" fill="#59e9c6"/>';
      for(const side of [-1,1]){
        let path='';
        for(let i=0;i<=200;i++){const x=(i/100-1)*(d.c+d.r);path+=(i?' L':'M')+(210+x*81)+' '+(139+side*81*d.radius(x))}
        a+='<path d="'+path+'" stroke="#a7cde7" stroke-width="2" fill="none"/>'
      }
      a+='<path d="M'+L+' 139 H'+R+'" stroke="#59e9c6" stroke-width="2"/><path d="M210 '+(139-81*d.n)+'V'+(139+81*d.n)+'" stroke="#ffab56" stroke-width="4"/>';
      return SVG.wrap(a+SVG.badge(210,247,'점선은 처음 중심 위치입니다.','#acc9df'),'접촉부 확대',s.variantIndex?'입계 확산':'표면 확산')
    },
    info:{mechanism:'표면에서 목으로 물질이 옮겨가면 접촉부가 자라도 입자 간격은 유지될 수 있습니다. 입계에서 물질이 빠져나오면 입자 중심이 가까워지며 치밀화가 일어납니다.',pitfall:'목의 크기만 보고 압분체 전체의 밀도를 판단할 수 없습니다.',checkQ:'점선 안으로 두 중심점이 움직이는 쪽은?',checkA:'이 예에서는 입계 확산입니다.',assumptions:'같은 초기 크기와 같은 최종 목 크기를 놓고 비교합니다. 두 구의 합산 부피를 보존하는 예시 형상이며 입자 간격의 변화와 시간은 확산 속도 계산값이 아닙니다.',refs:[['Forschungszentrum Jülich · Solid-state sintering','https://apps.fz-juelich.de/ceramics/index.php?title=Solid-state_sintering']]}
  });
})();
