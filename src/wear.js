/* Orthogonal cutting, magnified flank land and rake crater. World Y up.
 * The front section, two witness lines and chip contact curve are all
 * derived from the worn insert's perimeter, without a second "damage" mesh.
 */
(function () {
  'use strict';
  window.demos=window.demos||{};
  window.demos.wear=function(){
    const T=window.THREE, root=new T.Group(), tool=new T.Group();
    root.add(tool);tool.name='Cutting tool';
    const clamp=v=>Math.max(0,Math.min(1,v)), mix=(a,b,u)=>a+(b-a)*u;
    const ease=(t,a,b)=>{const u=clamp((t-a)/(b-a));return u*u*(3-2*u)};
    const metal=(color,m=.42,r=.32)=>new T.MeshStandardMaterial({
      color,metalness:m,roughness:r,side:T.DoubleSide
    });
    function add(p,o,x=0,y=0,z=0){
      p.add(o);o.position.set(x,y,z);return o;
    }
    function block(p,w,h,d,m,x,y,z){
      return add(p,new T.Mesh(new T.BoxGeometry(w,h,d),m),x,y,z);
    }
    const navy=metal(0x142f4a), steel=metal(0x788fa1), silver=metal(0xbccbd4),
          tip=metal(0xdbaa53,.45),side=metal(0xefca81,.4),
          worn=metal(0x985318), polished=metal(0xffe3a8),
          teal=metal(0x1cafa4), copper=metal(0xd85c1e,.21),light=metal(0xff9e40,.24);
    // A reusable dynamic triangle mesh with independent flat face normals.
    function solid(parent,name,budget,mats){
      const geometry=new T.BufferGeometry();
      const data=new Float32Array(9*budget);
      geometry.setAttribute('position',new T.BufferAttribute(data,3).setUsage(T.DynamicDrawUsage));
      const obj=add(parent,new T.Mesh(geometry,mats));obj.name=name;
      obj.frustumCulled=false;obj.castShadow=obj.receiveShadow=true;
      let cursor=0,last=null;
      function tri(a,b,c,mat){
        if(mat!==last){geometry.addGroup(cursor/3,0,mat); last=mat;}
        geometry.groups[geometry.groups.length-1].count+=3;
        data.set(a,cursor);data.set(b,cursor+3);data.set(c,cursor+6);cursor+=9;
      }
      function quad(a,b,c,d,mat){tri(a,b,c,mat);tri(a,c,d,mat)}
      function begin(){geometry.clearGroups();cursor=0;last=null}
      function end(){
        geometry.setDrawRange(0,cursor/3);geometry.attributes.position.needsUpdate=true;
        geometry.computeVertexNormals();
      }
      return {obj,begin,end,quad,tri};
    }
    const rake=.235, clearance=.195, s=Math.sin(rake), c=Math.cos(rake);
    const crater=.235, station=.79, halfWidth=.47, maxRise=.145, back=1.77;
    const width=.62, top=1.47, N=64, rows=14;
    const land=h=>h/clearance-h*s/c;
    // Coordinate along the original rake face and a depth normal to it.
    function face(u,w,z=0){
      const v=(u-station)/halfWidth;
      const d=crater*w*Math.pow(Math.max(0,1-v*v),2)*(1-ease(Math.abs(z),.44,.61));
      return [u*s+d*c,u*c-d*s,z];
    }
    const insert=solid(tool,'Insert',2*(N+6)*(rows+2),[tip,side,worn,polished]);
    function outline(w,z){
      const h=maxRise*w;
      const pts=[face(h/c,w,z)];
      for(let i=0;i<=N;i++)pts.push(face(station+halfWidth*(2*i/N-1),w,z));
      pts.push([top*s/c,top,z],[back,top,z],[back,clearance*back,z],[h/clearance,h,z]);
      return pts;
    }
    function shape(w,section){
      const geom=insert;
      geom.begin();
      const contours=Array.from({length:rows+1},(_,l)=>outline(w,mix(-width,width*(1-section),l/rows)));
      const last=contours[0].length-1;
      // Quad strips follow the profile in depth. A moving section reveals z=0.
      for(let l=0;l<rows;l++){
        const a=contours[l], b=contours[l+1];
        for(let j=0;j<=last;j++){
          const k=(j+1)%(last+1);
          const mat=j===last?3:(w>.03 && Math.abs(b[j][2])<.60 && j>0 && j<=N?2:0);
          geom.quad(a[j],b[j],b[k],a[k],mat);
        }
      }
      for(const l of [0,rows]){
        const pts=contours[l], center=[1.27,.78,pts[0][2]];
        for(let j=0;j<=last;j++){
          const k=(j+1)%(last+1);
          geom.tri(center,pts[l?k:j],pts[l?j:k],1);
        }
      }
      geom.end();
    }
    const holder=add(tool,new T.Group());holder.name='Holder';
    block(holder,1.15,1.18,1.34,navy,back+.575,.91,0);
    block(holder,1.57,.17,1.10,steel,1.965,top+.085,0);
    block(holder,.41,.032,.85,navy,1.425,top+.186,0);
    add(holder,new T.Mesh(new T.CylinderGeometry(.132,.132,.07,36),steel),1.425,top+.235,0);
    add(holder,new T.Mesh(new T.CylinderGeometry(.067,.067,.008,6),navy),1.425,top+.274,0);
    // Persistent rear metrology clamp & stage dovetail rail (stays visible during cutaway when holder hides)
    const rearClamp=add(tool,new T.Group());rearClamp.name='RearClamp';
    block(rearClamp,1.20,1.02,.026,steel,1.16,.93,-width-.014);
    block(rearClamp,.26,1.12,.024,navy,1.62,.88,-width-.038);
    for(const by of [.58,1.24]){
      const bHead=add(rearClamp,new T.Mesh(new T.CylinderGeometry(.048,.048,.012,18),silver),1.62,by,-width-.002);
      bHead.rotation.x=Math.PI/2;
    }
    const rearGuide=add(root,new T.Group());rearGuide.name='RearGuide';
    block(rearGuide,.56,2.04,.020,navy,1.52,.32,-width-.060);
    // Moving stock. The uncut top joins the underside of the chip at a shear plane.
    const work=solid(root,'Workpiece',36,[steel,silver,teal,navy]);
    const span=.44, thickness=.205, run=.31;
    const markers=add(root,new T.Group());
    for(let i=0;i<26;i++)block(markers,.02,.42,.008,navy,0,-.376,span+.004);
    function stock(t){
      const front=mix(-.9,7,clamp(t/.69))+4*ease(t,.505,.61);
      const tail=front-4.86;
      const left=Math.max(tail,-4.5),right=Math.min(front,5);
      work.obj.visible=markers.visible=left<right;
      if(!work.obj.visible)return {front,tail};
      const bottom=-.705;
      const pts=[[left,bottom]];
      if(left<-run)pts.push([left,thickness]);
      if(left<0&&right>-run)pts.push([Math.max(-run,left),Math.min(thickness,-left*thickness/run)]);
      if(right>0)pts.push([Math.max(0,left),0]);
      pts.push([right,clamp(-right/run)*thickness],[right,bottom]);
      work.begin();
      for(let i=0;i<pts.length;i++){
        const j=(i+1)%pts.length,a=pts[i],b=pts[j];
        const top=a[1]!==bottom&&b[1]!==bottom;
        const mat=top?(b[0]>0?2:1):0;
        work.quad([...a,-span],[...a,span],[...b,span],[...b,-span],mat);
      }
      // Split each x-interval into its own pair of side faces.
      for(const z of [-span,span])for(let i=1;i<pts.length-2;i++){
        const a=pts[i],b=pts[i+1];
        const q=[[a[0],bottom,z],[b[0],bottom,z],[...b,z],[...a,z]];
        if(z<0)q.reverse();work.quad(...q,1);
      }
      work.end();
      markers.children.forEach((mark,i)=>{
        const x=tail+.12+i*.185; mark.position.x=x;
        mark.visible=x>left+.01&&x<right-.01;
      });
      return {front,tail};
    }
    // The chip clings to the tool up to its release point, then curls away.
    const chip=solid(root,'Chip',1300,[copper,light,tip]);
    const curl=1.48, radius=.52;
    function chipPoint(q,w,outer,z){
      const h=maxRise*w, u=h/c+Math.min(q,curl);
      const p=face(u,w,z);p[0]-=h*s/c;p[1]-=h;
      if(q<=curl){
        if(outer){
          const a=1-ease(q,0,.47);
          p[0]-=mix(.215,run,a);p[1]+=thickness*a;
        }
      }else{
        const a=(q-curl)/radius;
        const r=radius-(outer ? .215 : 0);
        p[0]+=r*Math.cos(a)-radius;p[1]+=r*Math.sin(a);
      }
      return p;
    }
    function turn(t,w,front,tail){
      const progress=Math.max(0,(t-.0786)*10.65);
      const start=Math.max(0,tail)*1.7;
      const stop=Math.min(curl+radius*(4.34+.12*Math.sin(progress*10)),progress);
      chip.obj.visible=front>0&&start<stop;
      chip.begin();
      if(!chip.obj.visible){chip.end();return}
      let prev;
      for(let i=0;i<=144;i++){
        const q=mix(start,stop,i/144);
        const p=[chipPoint(q,w,false,-span),chipPoint(q,w,false,span),
                 chipPoint(q,w,true,span),chipPoint(q,w,true,-span)];
        if(i===0)chip.quad(...p,0);
        if(prev)for(let j=0;j<4;j++){
          const k=(j+1)%4, mark=Math.cos((q-progress)*55);
          chip.quad(prev[j],prev[k],p[k],p[j],j===1||j===3?0:mark>.6?2:1);
        }
        prev=p;
      }
      chip.quad(...prev.slice().reverse(),0);
      chip.end();
    }
    function line(parent,points,color,dashed=false){
      const mat=dashed ? new T.LineDashedMaterial({color,dashSize:.042,gapSize:.025})
        :new T.LineBasicMaterial({color});
      const path=points.map(p=>new T.Vector3(p[0],p[1],.014));
      const g=add(parent,new T.Line(new T.BufferGeometry().setFromPoints(path),mat));
      if(dashed)g.computeLineDistances();
    }
    const guide=add(tool,new T.Group()), vb=add(guide,new T.Group()),kt=add(guide,new T.Group());
    guide.name='Original profile';vb.name='VB';kt.name='KT';
    const old=0x455c74, colorVB=0x006e84,colorKT=0xff6420;
    const h=maxRise, x0=h*s/c, x1=h/clearance;
    line(guide,[[1.45,1.45*clearance],[0,0],[s*top/c,top]],old,true);
    line(guide,outline(1,0).map(p=>p.slice(0,2)).concat([[x0,h]]),0x172e44);
    function rod(p,a,b,r,col){
      const v=new T.Vector3(b[0]-a[0],b[1]-a[1],0);
      const body=add(p,new T.Mesh(new T.CylinderGeometry(r,r,v.length(),10),
        new T.MeshBasicMaterial({color:col})),(a[0]+b[0])/2,(a[1]+b[1])/2,.022);
      body.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());
    }
    function dimension(p,a,b,col){
      rod(p,a,b,.008,col);
      for(const [e,f] of [[a,b],[b,a]]){
        const dir=new T.Vector3(e[0]-f[0],e[1]-f[1],0).normalize();
        const arrow=add(p,new T.Mesh(new T.ConeGeometry(.026,.069,14),
          new T.MeshBasicMaterial({color:col})),e[0]-.0345*dir.x,e[1]-.0345*dir.y,.022);
        arrow.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir);
      }
    }
    // VB is measured along the land. KT is normal to the unworn rake face.
    const lineY=-.19,base=face(station,0),pit=face(station,1);
    for(const x of [x0,x1])line(vb,[[x,h-.022],[x,lineY-.062]],colorVB);
    dimension(vb,[x0,lineY],[x1,lineY],colorVB);
    rod(vb,[x0,h],[x1,h],.014,colorVB);
    for(const p of [base,pit])line(kt,[[p[0]-.048*s,p[1]-.048*c],[p[0]+.048*s,p[1]+.048*c]],colorKT);
    dimension(kt,base,pit,colorKT);
    line(kt,[[base[0]+.069*s,base[1]+.069*c],[base[0]+.069*(s+c),base[1]+.069*(c-s)],
      [base[0]+.069*c,base[1]-.069*s]],colorKT);
    const steps=[{at:0,label:'새 절삭날'},{at:.17,label:'칩 흐름'},{at:.61,label:'여유면 VB'},{at:.81,label:'경사면 KT'}];
    const cameras=[
      [0,[-3.7,2.58,6.5],[.03,.52,.1],3.97],
      [.18,[-2.1,1.5,7],[.18,.49,.12],3.22],
      [.36,[-.6,.9,7],[.08,.59,.1],3.53],
      [.50,[-2.3,.6,7],[.16,.61,.12],3.83],
      [.59,[-3.8,-.5,6.4],[.56,.91,.02],2.4],
      [.655,[0,0,7],[.47,.74,0],2.07],
      [.765,[0,0,7],[.47,.74,0],2.07],
      [.825,[0,0,7],[.37,.93,0],1.92],
      [1,[0,0,7],[.37,.93,0],1.92]
    ];
    function camera(t){
      let k=1;while(k+1<cameras.length&&cameras[k][0]<t)k++;
      const a=cameras[k-1],b=cameras[k],f=ease(t,a[0],b[0]);
      const interp=j=>a[j].map((x,i)=>mix(x,b[j][i],f));
      const target=interp(2);
      return {target,pos:interp(1).map((x,i)=>x+target[i]),span:mix(a[3],b[3],f)};
    }
    function update(t){
      const phase=t<.17?0:t<.61?1:t<.81?2:3;
      const w=ease(t,.155,.49), cut=ease(t,.59,.65);
      const lift=.32*ease(t,.509,.59);
      tool.position.set(-w*x0,-w*h+lift,0);
      shape(w,cut);
      const {front,tail}=stock(t);
      turn(t,w,front,tail);
      chip.obj.position.set(-1.6*ease(t,.51,.56),lift,0);
      holder.visible=cut<.05;
      guide.visible=t>=.65;vb.visible=phase===2;kt.visible=phase===3;
      const hold=(t>=.655&&t<=.765)||t>=.825;
      const info=t<.079?['새 날의 두 면','날끝','절삭 전','은색 소재가 오른쪽으로 움직여 새 절삭날에 접근합니다.']:
        t<.17?['처음 생기는 칩','인선','절삭 시작','날끝에서 갈라진 소재의 윗부분이 경사면을 따라 올라갑니다.']:
        t<.50?['칩이 닿는 면과 소재가 스치는 면','칩','마멸 확대 모형','칩이 흐르는 경사면은 파이고 가공면과 맞닿는 아래쪽 여유면은 평평하게 닳습니다.']:
        t<.65?['절삭날을 꺼내 단면 확인','여유면','마멸 확대 모형','소재가 지나가면 공구를 들어 올려 절삭날 가운데의 단면을 드러냅니다.']:
        phase===2?['여유면의 마멸 폭','VB','점선 · 마멸 전','점선은 마멸 전 윤곽이며 새 가공면을 따라 평평하게 닳은 부분의 폭이 VB입니다.']:
        ['경사면의 최대 파임 깊이','KT','점선 · 마멸 전','원래 경사면을 나타내는 점선에서 가장 깊게 파인 곳까지 수직으로 잰 거리가 KT입니다.'];
      let anchor=[0,lift,width*(1-cut)];
      if(t>=.17&&t<.50){
        const cp=chipPoint(Math.min(.84,(t-.0786)*10.65),w,true,span);
        anchor=cp;
      }else if(t>=.50&&t<.65)anchor=[land(h)*.5,lift,width*(1-cut)];
      else if(t>=.65)anchor=phase===2?[.10,lineY-h+lift,.024]:
        [base[0]-x0,base[1]-h+lift,.024];
      return {...camera(t),anchor,title:info[0],tag:info[1],value:info[2],text:info[3],phase,hold};
    }
    update(0);
    return {root,steps,duration:20,update};
  };
})();

