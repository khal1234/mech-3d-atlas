/* 분말야금, 고분자 성형, 적층제조 • 기계공작법 17, 19, 20장 */
(() => {
'use strict';
const T=THREE, C=CAD, S=SVG2D, {smooth:sm,clamp,lerp,TAU}=C;
const base={courses:['기계공작법'],pillar:'제조·가공',liveDiagram:true};
function add(parent,m,x,y,z){parent.add(m);m.position.set(x,y,z);return m}
function box(par,dims,xyz,col,id,bevel=.018){
  return add(par,C.box(...dims,col,{edges:false,partId:id,bevel}),...xyz);
}
function tube(par,r,R,height,x,y,z,col,id,cut=false){
  const pts=[[r,-height/2],[R,-height/2],[R,height/2],[r,height/2],[r,-height/2]];
  return shell(par,pts,col,id,cut, x,y,z);
}
function shell(par,profile,col,id,cut,x=0,y=0,z=0){
  const mat=typeof col==='string'?C.mat[col]:col;
  const geo=new T.LatheGeometry(profile.map(t=>new T.Vector2(...t)),64,cut?Math.PI/2:0,cut?Math.PI:TAU);
  const obj=C.tag(new T.Mesh(geo,mat),id);
  if(cut){
    const cutMat=C.makeMat(0x93aac0,{metalness:.28});
    for(const sign of [-1,1]){
      const face=new T.Shape(profile.map(([r,y])=>new T.Vector2(r*sign,y)));
      obj.add(C.tag(new T.Mesh(new T.ShapeGeometry(face),cutMat),id));
    }
  }
  return add(par,obj,x,y,z);
}
const part=(id,name,role)=>({id,name,role});
const step=(at,title,desc)=>({at,title,desc});
const label=(x,y,s,col='#c9dcec')=>S.badge(x,y,s,col);
const rect=(x,y,w,h,c,rx=1)=>'<rect x="'+x+'" y="'+y+'" width="'+Math.max(0,w)+'" height="'+Math.max(0,h)+'" fill="'+c+'" rx="'+rx+'"/>';
const mint='#57dcbd',amber='#ffbf69',muted='#8da8bf';
function grains(parent,n,r,id,color){
  const mesh=C.tag(new T.InstancedMesh(new T.IcosahedronGeometry(r,0),C.makeMat(color,{metalness:.12,roughness:.72}),n),id);
  mesh.userData.noCollision=true;
  mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const m=new T.Matrix4();
  parent.add(mesh);
  return {render(fn){
    let k=0;
    const place=(x,y,z,s=1)=>{m.makeScale(s,s,s);m.setPosition(x,y,z);mesh.setMatrixAt(k++,m)};
    fn(place);mesh.count=k;mesh.visible=k>0;mesh.instanceMatrix.needsUpdate=true;
    return k;
  }};
}
function rand(i){const a=Math.sin(i*43.3817+23.321)*3534.62;return a-Math.floor(a)}
function powderState(s){
  const D=sm(s.p,.19,.6), retract=sm(s.p,.64,.78), eject=sm(s.p,.79,.975);
  const bottom=-1.12+(s.variantIndex===1?.4:0)*D;
  const height=2.22-.80*D;
  const lift=(1.19-bottom)*eject;
  const y=bottom+lift,fric=s.params.friction;
  const density=u=>D*(1-fric*(s.variantIndex===1?Math.min(u,1-u):1-u));
  return {D,retract,eject,y,height,top:y+height,upper:bottom+height+1.24*(1-sm(s.p,.03,.19))+(2.93-bottom-height)*retract,density};
}
window.registerScene({...base,id:'powder-press',title:'분말을 한쪽과 양쪽에서 누를 때',enTitle:'Die compaction',unit:'17장 · 분말야금',
 question:'같은 높이까지 눌러도 가장 헐거운 곳의 위치가 왜 달라질까요?',
 camera:{pos:[3.5,2.6,11.2],target:[0,.85,0],span:7.8},period:11,thumbAt:.57,thumbCutaway:true,defaultCutaway:true,hasCutaway:true,
 variants:[{id:'upper',label:'위에서만 압축'},{id:'both',label:'위아래 동시 압축'}],
 params:[{key:'friction',label:'벽 마찰의 영향',min:.1,max:.8,step:.05,default:.55}],sharedParams:['friction'],
 stages:[step(0,'분말 충전','아래 펀치가 금속 분말을 받칩니다.'),step(.19,'압축','펀치에서 멀수록 벽 마찰로 압력이 덜 전달됩니다.'),
 step(.6,'압력 해제',s=>s.variantIndex?'두 펀치에서 가장 먼 가운데가 상대적으로 덜 조밀합니다.':'아래쪽은 위 펀치에서 멀어 상대적으로 덜 조밀합니다.'),
 step(.79,'밀어내기','아래 펀치가 압분체를 들어 올립니다. 아직 소결 전입니다.')],
 parts:[part('top','상부 펀치','분말에 압력을 가합니다.'),part('die','금형 벽','안쪽 벽과 분말 사이에 마찰이 생깁니다.'),part('grain','분말과 압분체','밝은 청록색일수록 더 조밀합니다.'),part('lower','하부 펀치','아래를 지지하고 압분체를 밀어냅니다.')],
 mount(ctx){
  const root=new T.Group();
  box(root,[5.6,.34,3.7],[0,-2,0],'dark');
  for(const x of [-2.22,2.22]){
    box(root,[.53,.27,.72],[x,-1.695,-.36],'die');
    add(root,C.cyl(.13,.13,5.41,'steelLight'),x,1.145,-.36);
    box(root,[.38,.32,.24],[x>0?1.89:-1.89,-.18,-.36],'die','die');
  }
  box(root,[5.04,.28,.92],[0,3.99,-.18],'dark');
  const topRam=add(root,C.cyl(.28,.28,1,'steelLight'),0,3.6,0);
  tube(root,1.06,1.69,.680,0,-1.490,0,'dark',undefined,ctx.cutaway);
  tube(root,.52,.80,.32,0,-1.67,0,'die','lower',ctx.cutaway);
  const outer=tube(root,1.05,1.69,2.30,0,0,0,'die','die',ctx.cutaway);
  const top=add(root,C.cyl(1.03,1.03,.52,'tool',{partId:'top'}),0,0,0);
  const lower=add(root,C.cyl(1.03,1.03,.36,'steelLight',{partId:'lower'}),0,0,0);
  const stem=add(root,C.cyl(.49,.49,1,'stock',{partId:'lower'}),0,0,0);
  const rings=Array.from({length:30},(_,i)=>add(root,C.cyl(1.035,1.035,1,C.makeMat(0x4197a5),{radialSegs:48,edges:false,partId:'grain'}),0,0,0));
  const beads=grains(root,1360,.099,'grain',0xead2ae);
  const arrows=[1,-1].map(sign=>add(root,C.arrow3D([0,1,0],[0,0,0],sign>0?0xffb13c:0x54daba),0,0,0));
  return {root,update(s){
    const f=powderState(s);
    const stemH=Math.max(.1,(f.y-.36)-(-1.83));
    top.position.y=f.upper+.26;lower.position.y=f.y-.18;stem.scale.y=stemH;stem.position.y=-1.83+stemH/2;
    const ramBot=f.upper+.522,ramH=Math.max(.08,3.848-ramBot);
    topRam.scale.y=ramH;topRam.position.y=ramBot+ramH/2;
    const solid=sm(s.p,.36,.61);
    rings.forEach((r,i)=>{
      const u=(i+.5)/rings.length;
      r.visible=solid>0;
      r.position.y=f.y+u*f.height;r.scale.set(solid,1.001*f.height/rings.length,solid);
      r.children[0].material.color.setHSL(.486,.49,.065+.57*Math.pow(f.density(u),3));
    });
    beads.render(draw=>{for(let i=0;i<1360;i++){
      const r=.95*Math.sqrt(rand(i+6000)),a=i*2.39996;
      if(solid>=1||r<solid*.96)continue;
      const u=(i+.5)/1360;
      const dy=s.variantIndex?-.065*Math.sin(TAU*u):.16*Math.sin(Math.PI*u);
      draw(r*Math.sin(a),f.y+.09+(u+dy*s.params.friction*f.D)*(f.height-.18),r*Math.cos(a),1-.2*f.D);
    }});
    arrows[0].visible=s.p<.65;
    arrows[1].visible=s.variantIndex===1&&s.p>=.19&&s.p<.65||s.p>.79&&s.p<.98;
    if(arrows[0].visible)C.updateArrow3D(arrows[0],[0,f.upper+1.18,1.25],[0,f.upper+.24,1.25]);
    if(arrows[1].visible)C.updateArrow3D(arrows[1],[0,f.y-.91,1.25],[0,f.y-.16,1.25]);
  },anchors(s){
    const f=powderState(s);return {top:[0,f.upper+.23,1],lower:[0,f.y-.16,1],grain:[0,f.y+f.height/2,1],die:[1.4,0,.03]};
  }};
 },
 readout(s){
  const f=powderState(s);
  return [['압축 전 대비 높이',Math.round(100*f.height/2.22)+'%'],['덜 조밀한 위치',f.D<.04?'압축 전':s.variantIndex?'가운데':'아래쪽']];
 },
 annotations(state){
  const p=state.p??state.progress??0, vi=state.variantIndex??(state.variantId==='both'?1:0);
  const f=powderState({p,variantIndex:vi,params:{friction:state.params?.friction??.55}});
  const out=[{kind:'dim',from:[1.62,f.y,.25],to:[1.62,f.y+f.height,.25],offset:12,label:'높이 '+Math.round(100*f.height/2.22)+'%',color:'#38bdf8'}];
  if(p<.60)out.push({kind:'vector',from:[0,f.upper+1.02,.45],to:[0,f.upper+.28,.45],label:'상부 가압',color:'#f59e0b'});
  else if(p<.79){
   const ly=f.y+(vi?.5*f.height:.08*f.height);
   out.push({kind:'datum',baseFrom:[-1.08,ly,.25],baseTo:[1.08,ly,.25],label:vi?'최저 밀도(중앙)':'최저 밀도(하단)',color:'#2dd4bf'});
  }else out.push({kind:'vector',from:[0,f.y-.82,.45],to:[0,f.y-.16,.45],label:'하부 취출',color:'#2dd4bf'});
  return out;
 },
 render2D(s){
  const f=powderState(s);let d=label(112,52,'압분체 단면')+label(306,52,'상대적인 치밀화');
  const pts=[];
  for(let i=0;i<=48;i++){
    const u=i/48,k=f.density(u),y=212-u*142;
    d+=rect(54,y,116,3.2,'hsl(175,49%,'+(6+57*k**3)+'%)',0);
    pts.push([239+k*144,y]);
  }
  d+=S.polyline([[239,64],[239,217],[392,217]],muted,1.2)+S.polyline(pts,mint,3);
  d+=label(202,75,'위')+label(202,213,'아래')+label(242,238,'낮음')+label(380,238,'높음')+label(113,238,'밝을수록 조밀',mint);
  return S.wrap(d,'벽 마찰과 밀도 분포',s.variantIndex?'양방향':'단방향');
 },
 info:{mechanism:'금형 벽과 분말 사이에 마찰이 있으면 펀치에서 멀어질수록 압력이 덜 전달됩니다. 양쪽에서 가압하면 압력이 이동할 최대 거리가 짧아집니다.',
 pitfall:'압분체는 금형을 빠져나와도 입자가 완전히 결합하지 않은 상태입니다. 소결은 별도 공정입니다.',
 checkQ:'양방향 가압에서 벽 마찰을 줄이면 가운데와 양 끝의 차이는 어떻게 됩니까?',checkA:'가운데까지 압력이 더 잘 전달되어 차이가 작아집니다.',
 refs:[['분말 야금 · 단방향/양방향 압축과 밀도 구배','https://en.wikipedia.org/wiki/Powder_metallurgy'],['금속 분말의 양방향 압축과 벽 마찰 · Metals 8, 537','https://www.mdpi.com/2075-4701/8/7/537']],
 assumptions:'같은 압분 높이에서 압력 전달 거리를 비교하는 정성 모형입니다. 입자 수와 색은 실제 밀도 측정값이 아닙니다.'}
});

// One bed coordinate for the recoater, powder particles, bonded sections and drawing.
function am(s){
 const n=s.params.layers,h=2.10/n;
 const pass=Math.min(n-1,Math.floor(s.p/.76*n)),t=clamp(s.p/.76*n-pass);
 const spread=sm(t,0,.42),scan=sm(t,.46,.92),drop=pass===n-1?0:sm(t,.92,1);
 const lift=sm(s.p,.76,.94),clean=sm(s.p,.795,.99);
 const bottom=.83-(pass+drop+1)*h+lift*1.84;
 return {n,h,pass,t,spread,scan,drop,lift,clean,bottom,tip:2.42-4.84*scan};
}
function spans(i,n){
 const ratio=(i+.5)/n;
 const inner=ratio>.79?0:ratio<.46?.79:Math.sqrt(Math.max(0,1-((ratio-.46)/.33)**2))*.79;
 const outer=1.52-Math.max(0,ratio-.74)*1.24;
 return inner?[[ -outer,-inner],[inner,outer]]:[[-outer,outer]];
}
function segments(f,i){
 return spans(i,f.n).map(([a,b])=>[i<f.pass?a:Math.max(f.tip,a),b]).filter(([a,b])=>b-a>.001);
}
window.registerScene({...base,id:'binder-jetting',title:'바인더 분사와 레이저 소결',enTitle:'Binder jetting / polymer SLS',unit:'20장 · 적층제조',
 question:'다리 아래를 가득 채운 가루는 언제, 어떻게 빠질까요?',period:18,thumbAt:.93,
 camera:{pos:[3.4,3.7,9.05],target:[0,.64,0],span:6.4},rebuildOnParam:true,
 variants:[{id:'binder',label:'바인더 분사'},{id:'sls',label:'고분자 레이저 소결'}],
 params:[{key:'layers',label:'같은 높이를 나눈 층수',min:6,max:12,step:2,unit:'층',default:8}],
 defaultCutaway:true,thumbCutaway:true,hasCutaway:true,
 stages:[step(0,'첫 층','롤러가 분말을 펼칩니다. 돌아오는 헤드는 단면만 결합합니다.'),
 step(.19,'반복 적층','한 층씩 내려가며 양쪽 기둥 사이에는 가루가 남습니다.'),
 step(.48,'아치 형성','결합하지 않은 가루가 윗층의 아랫면을 받칩니다.'),
 step(.76,'분말 제거',s=>s.variantIndex?'냉각한 뒤 주변 가루를 털면 아치 아래가 열립니다.':'결합제를 굳힌 뒤 가루를 털면 아치 아래가 열립니다.')],
 parts:[part('head','선택 결합부','분말을 펼친 뒤 단면에 해당하는 곳만 결합합니다.'),part('free','분말','나중에 제거할 부분도 적층 중에는 윗층을 받칩니다.'),part('arch','결합된 단면','아래층에 이어져 형상을 만듭니다.'),part('bed','조형판','윗면을 일정하게 유지하도록 한 층씩 내려갑니다.')],
 mount(ctx){
  const n=ctx.params.layers,h=2.10/n,root=new T.Group(),laser=ctx.variantIndex===1;
  const y0=.83,cut=ctx.cutaway;
  box(root,[6.12,.25,3.9],[0,-1.89,0],'dark');
  for(const sign of [-1,1]){
    box(root,[.17,2.59,3.17],[sign*2.23,-.47,0],'die','bed');
    box(root,[.29,.12,3.3],[sign*2.23,.82,0],'steelLight','bed');
    for(const sz of [-1.68,1.68]){
      box(root,[.21,3.72,.25],[sign*2.78,.097,sz],'stock');
    }
    box(root,[5.94,.08,.13],[0,2.00,sign*1.64],'die');
  }
  box(root,[4.36,2.59,.12],[0,-.468,-1.54],'dark','bed');
  const frontGlassMat=C.makeMat(0xbae6fd,{transparent:true,opacity:.20,roughness:.18,metalness:.08,depthWrite:false});
  const frontWall=box(root,[4.36,2.59,.08],[0,-.468,1.54],frontGlassMat,'bed',0);
  const frontRim=box(root,[4.36,.10,.14],[0,.82,1.54],'steelLight','bed');
  frontWall.visible=frontRim.visible=!cut;
  const plate=box(root,[4.3,.22,3],[0,0,0],'stock','bed');
  const lift=box(root,[1.6,1,1.5],[0,0,0],'die','bed');
  const carriage=add(root,new T.Group(),0,2.042,0);
  for(const sz of [-1.64,1.64])box(carriage,[.42,.12,.20],[0,.06,sz],'die','head');
  box(carriage,[.38,.12,3.48],[0,.182,0],'die','head');
  if(laser)box(carriage,[.46,.28,.46],[0,.382,0],'dark','head');
  const headDropL=box(root,[.14,1,.12],[0,2.0,-1.38],'die','head');
  const headDropR=box(root,[.14,1,.12],[0,2.0,1.38],'die','head');
  const track=add(root,new T.Group(),0,0,0);
  const roller=add(track,C.cyl(.17,.17,2.96,'steelLight',{axis:'z',radialSegs:40,partId:'head'}),0,0,0);
  for(const z of [-1.54,1.54])box(track,[.32,.62,.12],[0,.28,z],'die','head');
  box(track,[.38,.26,3.18],[0,.65,0],laser?'die':'tool','head');
  box(track,[.19,.16,2.6],[0,.44,0],laser?'copper':'dark','head');
  const mark=add(root,new T.Group(),0,0,0);
  mark.userData.noCollision=true;
  for(let j=0;j<(laser?1:10);j++)box(mark,[.033,.52,laser?1.38:.03],[0,.27,laser?0:(j-4.5)*.15],laser?'hot':'fluid','head',0);
  const partMat=C.makeMat(laser?0xb7d4e8:0x1acad0,{roughness:.68});
  const layers=Array.from({length:n},()=>[0,1].map(()=>box(root,[1,h,1.54],[0,0,0],partMat,'arch',0)));
  // Flush leveled cutaway powder-bed cake slabs surrounding the bound arch (zero spilled-cereal gap!)
  const bedZMin=-1.46,bedZMax=cut?0.02:1.46,bedD=bedZMax-bedZMin,bedZC=(bedZMin+bedZMax)/2;
  const powderMat=C.makeMat(0xd8b88a,{metalness:0.02,roughness:0.94,clearcoat:0.0,envMapIntensity:0.32});
  const powderSlabs=Array.from({length:n},(_,j)=>{
    const slabs=[];
    const segs=spans(j,n);
    const gaps=[];
    let cur=-2.08;
    for(const [a,b] of segs){if(a>cur+0.01)gaps.push([cur,a]);cur=Math.max(cur,b);}
    if(cur<2.07)gaps.push([cur,2.08]);
    // Front/back powder filler slabs behind/around the arch depth (|z| in [0.77..1.46])
    const backD=Math.max(0.01,(-0.77)-bedZMin);
    const backFill=box(root,[4.16,h*0.995,backD],[0,0,bedZMin+backD/2],powderMat,'free',0);
    slabs.push({m:backFill,a:-2.08,b:2.08,mode:'back'});
    if(!cut){
      const frontD=bedZMax-0.77;
      const frontFill=box(root,[4.16,h*0.995,frontD],[0,0,0.77+frontD/2],powderMat,'free',0);
      slabs.push({m:frontFill,a:-2.08,b:2.08,mode:'front'});
    }
    // Mid-depth powder blocks filling between and beside arch columns (supporting the overhang!)
    const midZMin=-0.77,midZMax=Math.min(0.77,bedZMax),midD=midZMax-midZMin,midZC=(midZMin+midZMax)/2;
    if(midD>0.02){
      for(const [a,b] of gaps){
        const sm=box(root,[b-a,h*0.995,midD],[(a+b)/2,0,midZC],powderMat,'free',0);
        slabs.push({m:sm,a,b,mode:'gap'});
      }
    }
    return slabs;
  });
  // Thin fine powder dust band only along recoater roller & depowdering blowout
  const clouds=grains(root,n*90,.048,'free',0xe6ca9c);
  const sample=Array.from({length:n*90},(_,i)=>({
    j:Math.floor(i/90),x:(rand(i)-.5)*4.08,z:(rand(i+4123)-.5)*(cut?1.4:2.75)-(cut?0.7:0),
    dy:rand(i+10245)*.78+.1,r:.55+.42*rand(i+2347),jitter:rand(i+4415)
  }));
  const spansList=Array.from({length:n},(_,i)=>spans(i,n));
  let looseCount=0;
  const dust=add(root,new T.Group(),0,0,0);
  const dustStand=add(root,C.cyl(.085,.085,1,'dark'),-2.90,0,.40);
  const nozzle=add(dust,C.cyl(.15,.24,.94,'tool',{axis:'x',partId:'free'}),-.47,0,0);
  for(const dz of [-.48,0,.48])dust.add(C.arrow3D([.08,0,0],[.92,-.24,dz],0x75dffc,{shaftR:.014,headR:.047,headLen:.13}));
  return {root,update(s){
    const f=am(s),on=f.t>.44;
    const jet=spansList[f.pass].some(([a,b])=>f.tip>=a&&f.tip<=b);
    const x=on?f.tip:lerp(-2.42,2.42,f.spread);
    const trY=1.055+(on?.24:0);
    track.position.set(x,trY,0);
    carriage.position.x=x;
    carriage.visible=headDropL.visible=headDropR.visible=s.p<.76;
    const dropBot=trY+.782,dropH=Math.max(.05,2.162-dropBot);
    headDropL.scale.y=headDropR.scale.y=dropH;
    headDropL.position.set(x,dropBot+dropH/2,-1.38);
    headDropR.position.set(x,dropBot+dropH/2,1.38);
    track.visible=s.p<.76;roller.position.y=on?.08:0;roller.rotation.set(Math.PI/2,on?0:-x/.17,0);
    mark.scale.y=1.56;mark.visible=s.p<.76&&on&&jet;mark.position.set(x,y0,0);
    plate.position.y=f.bottom-.11;
    const liftH=Math.max(.1,(f.bottom-.22)-(-1.763));
    lift.scale.y=liftH;lift.position.y=-1.763+liftH/2;
    layers.forEach((row,j)=>{
      const seg=j>f.pass?[]:segments(f,j);
      row.forEach((m,k)=>{m.visible=k<seg.length;if(m.visible){
        const [a,b]=seg[k];m.position.set((a+b)/2,f.bottom+h*(j+.5),0);m.scale.x=b-a;
      }});
    });
    // Update flush solid powder-bed cake layers (swept smoothly by recoater & eroded top->bottom during depowdering!)
    const spreadX=f.spread*4.84-2.42;
    powderSlabs.forEach((slabs,j)=>{
      const layerVis=j<=f.pass;
      const ly=f.bottom+h*(j+0.5);
      const cleanFrac=clamp((f.clean-(1-j/n)*0.32)/0.62);
      slabs.forEach(sl=>{
        if(!layerVis||cleanFrac>=0.98){sl.m.visible=false;return;}
        const rightEdge=j===f.pass&&!on?Math.min(sl.b,spreadX):sl.b;
        const leftEdge=sl.a+cleanFrac*(sl.b-sl.a);
        const w=rightEdge-leftEdge;
        if(w<0.02){sl.m.visible=false;return;}
        sl.m.visible=true;
        sl.m.scale.x=w/(sl.b-sl.a);
        sl.m.position.x=(leftEdge+rightEdge)/2;
        sl.m.position.y=ly;
      });
    });
    looseCount=clouds.render(place=>{
      if(s.p<0.76){
        // Small crisp powder wave ahead of recoater roller on active layer only
        for(const a of sample){
          if(a.j!==f.pass||on)continue;
          const dist=a.x-spreadX;
          if(dist<-0.12||dist>0.36)continue;
          place(a.x,f.bottom+(a.j+0.92)*h,a.z,a.r*0.72);
        }
      }else{
        for(const a of sample){
          const u=clamp((f.clean-.45*((a.x+2.1)/4.2)-.24*(1-a.dy)-.12*a.jitter)/.24);
          if(u<=0||u>=1)continue;
          const inside=Math.abs(a.x)<.85&&a.j/n<.77;
          const px=a.x+u*(inside?.4:2.95),py=f.bottom+(a.j+a.dy)*h+u*(inside?.16:1.9)-u*u*(inside?.36:2.55);
          place(px,py,a.z+u*(inside?2.9:1.18)*(1+a.jitter),a.r*(1-u*u));
        }
      }
    });
    const yDust=1.55+.37*Math.sin(f.clean*TAU);
    dust.visible=dustStand.visible=s.p>.792&&s.p<.98;
    dust.position.set(-2.26,yDust,.4);
    if(dustStand.visible){
      const dTop=yDust-.222,dH=Math.max(.1,dTop-(-1.763));
      dustStand.scale.y=dH;dustStand.position.y=-1.763+dH/2;
    }
  },anchors(s){
    const f=am(s),points={bed:[0,f.bottom-.11,1.5]};
    if(track.visible)points.head=[track.position.x,1.43,.68];
    const arch=layers[0].findLast(m=>m.visible);
    if(arch)points.arch=[arch.position.x,arch.position.y,.76];
    const slab=powderSlabs[0].find(sl=>sl.m.visible);
    if(slab)points.free=slab.m.position.toArray();
    else if(looseCount||dust.visible)points.free=[-1.75,f.bottom+.24,0];
    return points;
  }};
 },
 readout(s){
  const f=am(s);
  return [['현재 층',(f.pass+1)+' / '+f.n],['작업',s.p>=.99?'탈분 완료':s.p>=.79?'잔여 분말 제거':s.p>=.76?(s.variantIndex?'냉각 후 상승':'경화 후 상승'):f.t<.44?'분말 도포':f.t<.92?(s.variantIndex?'레이저 조사':'결합제 분사'):'조형판 하강']];
 },
 annotations(state){
  const p=state.p??state.progress??0, laser=(state.variantIndex??(state.variantId==='sls'?1:0))===1;
  const f=am({p,params:{layers:state.params?.layers??8}});
  if(p<.76){
   const on=f.t>.44, x=on?f.tip:lerp(-2.42,2.42,f.spread), dir=on?-1:1;
   return [
    {kind:'datum',baseFrom:[-2.08,.83,.85],baseTo:[2.08,.83,.85],label:(f.pass+1)+' / '+f.n+'층 작업면',color:'#2dd4bf'},
    {kind:'vector',from:[x-dir*.35,1.62,.35],to:[x+dir*.55,1.62,.35],label:on?(laser?'레이저 주사':'바인더 분사'):'분말 도포',color:'#f59e0b'}
   ];
  }
  return [
   {kind:'dim',from:[1.72,f.bottom,.55],to:[1.72,f.bottom+2.10,.55],offset:20,label:'적층 높이',color:'#38bdf8'},
   {kind:'vector',from:[-2.15,1.52,.45],to:[-.92,1.28,.45],label:'잔여 분말 제거',color:'#38bdf8'}
  ];
 },
 render2D(s){
  const f=am(s),h=145/f.n;let d='';
  for(let i=0;i<=f.pass;i++){
    const y=207-(i+1)*h;
    d+=rect(60+300*f.clean,y,300*((i===f.pass?f.spread:1)-f.clean),h,'#765f47',0);
    for(const [a,b] of segments(f,i))d+=rect(210+a*70,y,(b-a)*70,h-.6,s.variantIndex?'#b6d7ef':mint,0);
  }
  d+=rect(48,208,324,9,muted)+label(116,242,'갈색 · 남는 분말','#edbf8f')+label(286,242,'밝은 면 · 결합부',mint);
  if(s.p<.76)d+=S.arrow(210+70*(f.t<.44?lerp(-2.42,2.42,f.spread):f.tip),34,210+70*(f.t<.44?lerp(-2.42,2.42,f.spread):f.tip),202-(f.pass+1)*h,amber,1.7);
  return S.wrap(d,'층별 단면과 아랫면 지지',(f.pass+1)+' / '+f.n+'층');
 },
 info:{mechanism:'바인더 분사는 액체 결합제로 입자를 잇습니다. 고분자 선택적 레이저 소결은 분말을 국부 가열해 서로 붙입니다. 결합되지 않은 분말은 돌출부를 받치다가 탈분할 때 빠집니다.',
 pitfall:'레이저가 모든 분말을 굳히지는 않습니다. 금속 바인더 분사 부품은 탈분 뒤 별도의 탈지·소결 등이 필요할 수 있습니다.',
 checkQ:'같은 높이의 아치를 더 많은 층으로 나누면 어떤 차이가 납니까?',checkA:'한 층이 얇아지므로 곡면의 계단 높이가 작아집니다. 필요한 반복 횟수는 늘어납니다.',
 assumptions:'단면 모드에서는 앞쪽 가루를 걷어 냅니다. 레이저 경로는 주사 영역으로 묶었으며 층 두께와 가루 크기를 확대하고 경화·냉각 시간을 줄였습니다.',
 refs:[['Virginia Tech · Binder jetting','https://dreams.me.vt.edu/research/binder-jetting.html'],['Formlabs · 고분자 SLS','https://formlabs.com/blog/what-is-selective-laser-sintering/']]}
});

})();
