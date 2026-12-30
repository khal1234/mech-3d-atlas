/* One illustrative threading pass, X spindle, Y up. One scene unit = 10 mm. */
(function () {
  'use strict';
  const T=window.THREE, TAU=2*Math.PI, clamp=x=>Math.max(0,Math.min(1,x));
  const ease=(x,a,b)=>{const u=clamp((x-a)/(b-a));return u*u*(3-2*u)};
  const mix=(a,b,u)=>a+(b-a)*u;
  window.demos.lathe=function(){
    const root=new T.Group();
    const mat=(color,metalness=.38,roughness=.34)=>new T.MeshStandardMaterial({color,metalness,roughness});
    const navy=mat(0x21374c),blue=mat(0x35536d),dark=mat(0x101e2c,.25),steel=mat(0x8299aa,.55),
      silver=mat(0xd0dce3,.48,.26),bright=mat(0xe3edf2,.46),teal=mat(0x158a87,.44),
      gold=mat(0xffb532,.34,.28),bronze=mat(0xb26b15,.5),slate=mat(0x547185,.3);
    const place=(g,obj,x,y,z,name)=>{
      obj.position.set(x,y,z);if(name)obj.name=name;g.add(obj);return obj;
    };
    const group=(g,x=0,y=0,z=0,name)=>place(g,new T.Group(),x,y,z,name);
    function box(g,w,h,d,m,x,y,z,name){
      const bevel=Math.min(.025,w*.08,h*.08,d*.08);
      return place(g,CAD.box(w,h,d,m,{bevel}),x,y,z,name);
    }
    function cyl(g,a,b,r0,r1,m,name){
      const obj=new T.Mesh(new T.CylinderGeometry(r1,r0,b-a,80),m);
      obj.rotation.z=-Math.PI/2;
      return place(g,obj,(a+b)/2,0,0,name);
    }
    function bolt(g,x,y,z,r,face=false){
      const head=new T.Mesh(new T.CylinderGeometry(r,r,.026,28),steel);
      const socket=new T.Mesh(new T.CylinderGeometry(.58*r,.58*r,.008,6),dark);
      if(face)head.rotation.z=socket.rotation.z=-Math.PI/2;
      place(g,head,x,y,z);
      place(g,socket,x+(face?.016:0),y+(face?0:.016),z);
    }
    // Fixed castings, ways and tailstock.
    const frame=group(root,0,0,0,'frame');
    box(frame,6.62,.31,2.27,navy,0,-1.75,.2);
    box(frame,6.46,.09,2.16,slate,0,-1.55,.2);
    for(const z of [-.58,.83]){
      box(frame,6.54,.22,.29,blue,0,-1.43,z);
      box(frame,6.55,.06,.24,steel,0,-1.31,z);
    }
    box(frame,.52,1.95,1.83,blue,-3.07,-.28,0);
    box(frame,.78,.18,1.95,navy,-2.93,-1.19,0);
    cyl(frame,-3.33,-2.84,1.04,1.04,blue);
    cyl(frame,-2.86,-2.785,.85,.85,dark);
    box(frame,.75,1.44,1.08,blue,2.88,-.47,0);
    box(frame,1.03,.21,1.78,navy,2.79,-1.175,0);
    cyl(frame,2.46,3.3,.46,.46,navy);
    cyl(frame,2.38,2.47,.39,.39,steel);
    cyl(frame,2.08,2.39,.28,.28,silver);
    cyl(frame,2.04,2.12,.31,.31,dark);
    // Synchronized leadscrew shaft mounted flush between grounded front bearing brackets
    const ls=new T.Mesh(new T.CylinderGeometry(.055,.055,5.74,24),bronze);
    ls.rotation.z=-Math.PI/2;place(frame,ls,0,-1.41,1.24,'leadscrew');
    for(const lx of [-2.94,2.94]){
      box(frame,.14,.19,.24,navy,lx,-1.425,1.21,'leadscrew-bearing');
    }
    const rotating=group(root,0,0,0,'spindle');
    const chuck=group(rotating,0,0,0,'chuck');
    cyl(chuck,-2.78,-2.73,.98,1.10,slate);
    cyl(chuck,-2.73,-2.30,1.10,1.10,steel);
    cyl(chuck,-2.30,-2.26,1.10,1.06,silver);
    cyl(chuck,-2.26,-2.23,1.06,1.06,slate);
    cyl(chuck,-2.64,-2.61,1.103,1.103,navy);
    cyl(chuck,-2.57,-2.555,1.103,1.103,silver);
    for(const r of [.778,.894,1.006]){
      const ring=new T.Mesh(new T.TorusGeometry(r,.007,6,96),steel);
      ring.rotation.y=Math.PI/2;place(chuck,ring,-2.228,0,0);
    }
    for(let j=0;j<3;j++){
      const jaw=group(chuck,0,0,0,'jaw-'+j);
      jaw.rotation.x=TAU*j/3+Math.PI/2;
      box(jaw,.075,.39,.34,dark,-2.21,.915,0);
      box(jaw,.29,.34,.295,steel,-2.05,.89,0);
      box(jaw,.15,.216,.268,silver,-1.875,.828,0);
      box(jaw,.175,.061,.253,navy,-2.066,1.079,0);
      for(let i=0;i<4;i++)box(jaw,.015,.009,.22,dark,-2.117+i*.033,1.11,0);
      bolt(jaw,-1.794,.833,0,.058,true);
      bolt(jaw,-2.221,-.913,0,.08,true);
      if(j===0)box(jaw,.13,.014,.154,gold,-1.876,.938,0);
    }
    const stock=group(rotating,0,0,0,'stock');
    cyl(stock,-2.23,-1.395,.72,.72,silver,'grip');
    cyl(stock,-1.395,-1.345,.72,.67,steel);
    cyl(stock,-1.345,-1.322,.67,.67,silver);
    cyl(stock,-1.322,-.95,.35,.35,teal,'relief');
    cyl(stock,-1.316,-1.291,.39,.35,steel);
    cyl(stock,-1.532,-1.516,.721,.721,slate);
    cyl(stock,-1.495,-1.484,.721,.721,slate);
    // The start is over a reduced pilot, the end inside the relief.
    cyl(stock,1.45,1.57,.35,.35,silver);
    cyl(stock,1.57,1.62,.35,.30,steel);
    cyl(stock,1.62,1.628,.104,.104,dark);
    cyl(rotating,1.628,2.035,.075,.30,silver,'centre');
    cyl(rotating,1.993,2.033,.27,.29,slate,'centre-collar');

    // Cut envelope of a 60 degree single-point tool. At each local angle,
    // only crossings already reached by the moving tool may remove metal.
    const start=1.60,stop=-1.10,pitch=.30,R=.56,depth=.15,tip=R-depth;
    const length=2.40,left=-.95,nx=8*40,na=72,cols=nx+3;
    const geo=new T.BufferGeometry();
    const pos=new Float32Array((na+1)*cols*3),colors=new Float32Array(pos.length),idx=[];
    const nodes=[];
    const blank=new T.Color(0xd2e0ea),cut=new T.Color(0x1ea39e),base=new T.Color(0x075c63);
    for(let i=0;i<=na;i++){
      const theta=TAU*i/na,s=-Math.sin(theta),c=Math.cos(theta);
      for(let j=0;j<cols;j++){
        const k=i*cols+j,off=3*k,x=left+length*clamp((j-1)/nx);
        const shoulder=j===0||j===cols-1;
        pos[off]=x;pos[off+1]=s*(shoulder?.35:R);pos[off+2]=c*(shoulder?.35:R);
        (shoulder?base:blank).toArray(colors,off);
        const cyc=(start-x)/pitch+i/na;
        const xc=start+pitch*(i/na-Math.round(cyc));
        const d=depth-Math.sqrt(3)*Math.abs(x-xc);
        if(!shoulder&&d>1e-7){
          const hue=cut.clone().lerp(base,Math.pow(d/depth,2)*.75);
          nodes.push({off,xc,d,s,c,hue});
        }
        if(i<na&&j<cols-1)idx.push(k,k+cols,k+1,k+1,k+cols,k+cols+1);
      }
    }
    geo.setIndex(idx);
    geo.setAttribute('position',new T.BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage));
    geo.setAttribute('color',new T.BufferAttribute(colors,3).setUsage(T.DynamicDrawUsage));
    const thread=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,metalness:.43,roughness:.30}));
    place(stock,thread,0,0,0,'thread');
    let lastFeed;
    function machine(xTool){
      if(lastFeed===xTool)return;
      lastFeed=xTool;
      for(const {off,xc,d,s,c,hue} of nodes){
        const f=clamp(1+(xc-xTool)*na/pitch),r=R-d*f;
        pos[off+1]=s*r;pos[off+2]=c*r;
        colors[off]=mix(blank.r,hue.r,f);colors[off+1]=mix(blank.g,hue.g,f);colors[off+2]=mix(blank.b,hue.b,f);
      }
      geo.attributes.position.needsUpdate=geo.attributes.color.needsUpdate=true;
      geo.computeVertexNormals();
      const normals=geo.attributes.normal;
      for(let j=0;j<cols;j++){
        const a=new T.Vector3().fromBufferAttribute(normals,j);
        a.add(new T.Vector3().fromBufferAttribute(normals,na*cols+j)).normalize();
        for(const k of [j,na*cols+j])normals.setXYZ(k,a.x,a.y,a.z);
      }
    }
    const saddle=group(root,0,0,0,'saddle');
    box(saddle,.83,.18,2.87,blue,0,-1.174,.53);
    for(const wz of [-.58,.83])box(saddle,.80,.032,.24,dark,0,-1.272,wz);
    box(saddle,.77,.065,1.75,steel,0,-1.056,1.12);
    const slide=group(saddle,0,0,0,'radial-slide');
    box(slide,.526,.16,1.15,slate,0,-.938,.94);
    box(slide,.49,.67,.70,navy,0,-.53,1.08);
    box(slide,.51,.095,.73,blue,0,-.17,1.08);
    box(slide,.386,.208,1.12,blue,0,-.096,.764,'shank');
    box(slide,.43,.074,.53,steel,0,.049,1.10);
    for(const z of [.94,1.23])bolt(slide,0,.098,z,.078);
    // Flat rake face at centre height. The underside retreats to give relief.
    const insertPts=[[-.16,.16*Math.sqrt(3)],[0,0],[.16,.16*Math.sqrt(3)],[.105,.408],[-.105,.408]];
    const insert=CAD.extrude(insertPts,.078,gold,{centerZ:false});
    const a=insert.geometry.attributes.position;
    for(let i=0;i<a.count;i++)a.setY(i,a.getY(i)+a.getZ(i)*.20);
    insert.geometry.computeVertexNormals();
    insert.rotation.x=Math.PI/2;
    place(slide,insert,0,0,0,'insert');
    const seat=CAD.extrude([[-.142,.24],[0,.185],[.142,.24],[.155,.415],[-.155,.415]],.102,bronze,{centerZ:false});
    seat.rotation.x=Math.PI/2;
    place(slide,seat,0,-.078,0);
    bolt(slide,0,.014,.31,.058);

    const steps=[{at:0,label:'고정과 접근'},{at:.16,label:'동기 절삭'},{at:.54,label:'도피홈'},{at:.65,label:'이탈과 복귀'}];
    function update(t){
      const phase=t<.16?0:t<.54?1:t<.65?2:3;
      const f=ease(t,.16,.54),back=ease(t,.765,.95),withdraw=ease(t,.65,.75);
      const xf=mix(start,stop,f),x=mix(xf,start,back),z=tip+.39*(1-ease(t,.055,.16)+withdraw);
      rotating.rotation.x=TAU*((start-xf)/pitch+2*ease(t,.65,.97));
      saddle.position.x=x;
      slide.position.z=z;
      machine(xf);
      const zoom=ease(t,.09,.34),close=ease(t,.34,.54),wide=ease(t,.69,.965);
      const cam=(a,b,c)=>mix(mix(mix(a,b,zoom),c,close),a,wide);
      const tx=cam(-.04,.35,-1.12),ty=cam(-.27,.00,.07),tz=cam(.12,.27,.46);
      const target=[tx,ty,tz],pos=[tx+cam(3.15,1.25,.78),ty+cam(4.3,6.1,9.5),tz+cam(8,6.4,2.45)];
      const info=phase===0?
        ['절삭 준비','접근','피치 3 mm','세 턱이 굵은 물림부를 잡고 오른쪽 센터가 회전축을 지지합니다.']:
        phase===1?['한 바퀴에 한 피치','절삭','3 mm/회전','주축의 회전에 맞춰 날이 왼쪽으로 이동하며 나선 홈을 깎습니다.']:
        phase===2?['척 앞에서 절삭 종료','도피홈','반경 틈 0.6 mm','날끝이 지름이 작은 도피홈에 도달해 소재와 떨어집니다.']:
        t<.765?['반경 방향으로 이탈','이탈','축 이송 정지','공구의 좌우 위치를 유지한 채 날을 바깥쪽으로 물립니다.']:
        ['가공면 밖으로 복귀','복귀','반경 틈 2.4 mm','날이 나사산 바깥으로 충분히 빠진 뒤 오른쪽으로 돌아갑니다.'];
      return {pos,target,span:cam(5.94,4.42,2.74),anchor:[x,0,z],title:info[0],tag:info[1],value:info[2],text:info[3],phase,hold:phase===2};
    }
    update(0);
    return {root,duration:20,steps,update};
  };
})();
