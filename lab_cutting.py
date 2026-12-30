"""Build the variable-condition scenes from the same cutter paths as the six guided lessons."""
from pathlib import Path
from lab_geometry import change
def source(name):return Path('src',name+'.js').read_text('utf8')
def span(s,a,b,new):
    i=s.index(a);j=s.index(b,i+len(a))
    return s[:i]+new+s[j:]
def mill():
    s=source('mill').split('    return {root,duration:22')[0]
    s=change(s,'  window.demos.mill=function(){','')
    s=change(s,'  const N=6','  window.atlasMill=function(ctx){\n  const N=6')
    s=change(s,'cy=1.38','cy=R-.49*ctx.params.ap')
    s=change(s,'const down=t>=.5, sign=down?-1:1, p=paths[+down], u=down?2*t-1:2*t;', 'const down=ctx.variantIndex===1, sign=down?-1:1, p=paths[+down], u=t;')
    s=span(s,'      const first=p.entry','      const {k,phase',"""      const mid=(p.entry+p.exit)*.5;\n      const U=mid+(u-.55)*10*pitch;
""")
    s=span(s,'      const phaseIndex=', '    update(0);',"""      root.userData.cut={tip,level,U,sign,phase,cy,k,ap:ctx.params.ap,depth:cy-R,contact:cutting,
         stockY:height(tip),workX:table.position.x,thickness:h,chipFront:front};
    }
""")
    s=change(s,"    update(0);","")
    s=change(s,'      const start=p.entry-.04, end=p.exit+.055;','')
    s=change(s,'const dash=block(stock,steel,i*.45,-.568,.581,.032,.095,.002)','const dash=block(stock,i===0?copperMark:steel,i*.45,-.568,.581,i===0?.095:.032,i===0?.35:.095,.002)')
    s=change(s,'const stock=group(table);','const stock=group(table),copperMark=material(0xc84214);')
    s=span(s,'      const hold=u','      const progress=','')
    return s+"""
    // Grounded knee-and-column milling base & rear spindle column; mark 2D HUD overlays non-solid
    block(root,dark,0,-2.06,0,12.2,.22,2.60);
    block(root,navy,0,-1.76,-.10,11.6,.38,1.42);
    block(root,navy,0,.12,-2.26,1.50,4.14,.54);
    arrow.userData.noCollision=true;marker.userData.noCollision=true;angleArc.userData.noCollision=true;chipHost.userData.noCollision=true;
    // Separate flank section fixed to the nut. This is a detail of the clearance, not a second cutter.
    const gap=ctx.params.lash*1.92, gauge=group(),tongue=block(gauge,gold,0,0,0,.51,.245,.12);
    const left=block(gauge,steel,-.355-gap/2,0,0,.20,.36,.16);
    const right=block(gauge,steel,.355+gap/2,0,0,.20,.36,.16);
    block(gauge,navy,0,.22,0,.91+gap,.08,.16);
    gauge.position.set(0,-1.767,1.04);
    CAD.tag(rotor,'cutter');CAD.tag(table,'table');CAD.tag(stock,'work');CAD.tag(gauge,'nut');CAD.tag(tongue,'screw');
    CAD.tag(chipHost,'cutter');
    rotor.name='slab-mill';table.name='feed-table';stock.name='slab';tongue.name='flank';
    return {root,paths,update(state){
      update(state.p);
      const d=root.userData.cut;
      gauge.position.x=d.workX;
      tongue.position.x=ctx.variantIndex?gap/2:-gap/2;
      d.flankGap=[tongue.position.x-left.position.x-.355,right.position.x-tongue.position.x-.355];
    },anchors(){
      const d=root.userData.cut;
      return {cutter:[0,cy,.90],work:[2.16+d.workX,-.45,.57],table:[-2.0+d.workX,-1.21,.87],
        screw:[d.workX+tongue.position.x,-1.76,1.11],nut:[d.workX+.39+gap/2,-1.67,1.13]}
    }};
  };
})();
"""
def wear():
    s=source('wear').split('    const steps=')[0]
    s=change(s,'window.demos.wear=function(){','window.atlasWear=function(ctx){')
    s=change(s,'const rake=.235, clearance=.195','const factor=ctx.params.vc/240, rake=0, clearance=Math.tan(ctx.params.gamma*Math.PI/180)')
    s=change(s,'crater=.235','crater=.188*factor')
    s=change(s,'maxRise=.145','maxRise=.094*factor')
    s=change(s,'const curl=1.48','const curl=1.365')
    s=change(s,'side=metal(0xefca81,.4)','side=metal(0xe39930,.42)')
    s=change(s,'old=0x455c74, colorVB=0x006e84,colorKT=0xff6420','old=0x25374a, colorVB=0x006e84,colorKT=0xb13a00')
    s=change(s,'dimension(kt,base,pit,colorKT);',"""rod(kt,base,pit,.008,colorKT);
    rod(kt,[-.30,station],[0,station],.008,colorKT);
    rod(kt,pit,[crater+.30,station],.008,colorKT);
    for(const [end,dir] of [[0,1],[crater,-1]]){
      const tip=add(kt,new T.Mesh(new T.ConeGeometry(.023,.059,16),new T.MeshBasicMaterial({color:colorKT})),end-dir*.0295,station,.024);
      tip.rotation.z=-dir*Math.PI/2;
    }""")
    s=change(s,"const arrow=add(p,new T.Mesh(new T.ConeGeometry(.026,.069,14),","const len=Math.min(.069,.41*Math.hypot(a[0]-b[0],a[1]-b[1]));const arrow=add(p,new T.Mesh(new T.ConeGeometry(.38*len,len,14),")
    s=s.replace('-.0345*dir.', '-.5*len*dir.')
    return s+"""
    // Label the physical measuring lines in the section plane, in model units.
    function letters(group,name,x,y,color){
      const strokes={V:[[0,1],[.32,0],[.64,1]],B:[[0,0],[0,1],[.48,1],[.61,.88],[.61,.63],[.45,.5],[0,.5],[.45,.5],[.63,.39],[.63,.1],[.47,0],[0,0]],
        K:[[0,1],[0,0],[0,.425],[.62,1],[.135,.55],[.65,0]],T:[[0,1],[.68,1],[.34,1],[.34,0]]};
      for(const c of name){
        const pts=strokes[c].map(([u,v])=>[x+u*.123,y+v*.123]);
        for(let i=1;i<pts.length;i++)rod(group,pts[i-1],pts[i],.011,color);
        x+=.116;
      }
    }
    letters(vb,'VB',x1+.075,lineY-.055,colorVB);
    letters(kt,'KT',crater+.346,station-.06,0x802800);
    // A separate, uncut witness section at identical scale enters during the pullback.
    const fresh=new T.Group();tool.add(fresh);
    const boundary=new T.Shape(outline(0,0).map(([x,y])=>new T.Vector2(x,y)));
    const newEdge=add(fresh,new T.Mesh(new T.ExtrudeGeometry(boundary,{depth:width,bevelEnabled:false}),metal(0x496783)),0,0,-width);
    const baseLine=outline(0,0).map(p=>p.slice(0,2));line(fresh,[...baseLine,baseLine[0]],0x192b3d);
    CAD.tag(fresh,'insert');
    guide.userData.noCollision=true;markers.userData.noCollision=true;
    // Grounded dynamometer slide bed & rear metrological specimen stage behind z = -width (zero occlusion of front section!)
    block(root,12.2,.16,1.50,navy,-1.8,-.787,-.16);
    const stageBack=block(root,10.6,2.14,.10,navy,-1.8,.285,-width-.102);
    CAD.tag(insert.obj,'insert');CAD.tag(holder,'holder');CAD.tag(guide,'wear');
    CAD.tag(chip.obj,'chip');CAD.tag(work.obj,'work');
    function update(state){
      const t=state.p,phase=t<.17?0:t<.61?1:t<.81?2:3;
      const w=ease(t,.155,.49),cut=ease(t,.59,.65),lift=.32*ease(t,.509,.59);
      tool.position.set(-w*x0,-w*h+lift,0);
      shape(w,cut);
      const {front,tail}=stock(t);turn(t,w,front,tail);
      chip.obj.position.set(-1.6*ease(t,.51,.56),lift,0);
      holder.visible=cut<.05;guide.visible=t>=.65;vb.visible=phase===2||t>=.95;kt.visible=phase===3;
      fresh.visible=t>=.919;fresh.position.x=-2.26-4*(1-ease(t,.919,.979));
      root.userData.wear={width:land(h*w),crater:w*crater,front,tail,phase,cut,lift,w};
    }
    return {root,update,anchors(s){
      const d=root.userData.wear,z=width*(1-d.cut);
      return {holder:holder.visible?[2.22,.82,.67]:null,insert:[1.27,.78+d.lift,z],work:work.obj.visible&&d.tail<2.55?[Math.max(d.tail+.1,Math.min(2,d.front-.25)),-.44,.44]:null,
        chip:chip.obj.visible&&d.tail<=.01?chipPoint(Math.min(.75,Math.max(0,(s.p-.0786)*10.65)),d.w,true,span):null,wear:d.w>0?(d.phase===3?[crater,station-h+d.lift,0]:[d.width*.5,d.lift,z]):null}
    }};
  };
})();
"""
def hob():
    s=source('hob').split('    // Slow the first engagement')[0]
    s=change(s,'window.demos.hob = function ()','window.atlasHob = function (ctx)')
    s=change(s,'const Z = 16, mod = .15','const Z = ctx.params.teeth, mod = 2.40/Z')
    s=change(s,'core = .35;', 'core = .56-1.40*mod;')
    s=change(s,'turns = 4, maxAngle','turns = 1.55+2.45/ctx.params.feedRate, maxAngle')
    s=change(s,'(rev-.55)/2.45','(rev-.55)/(turns-1.55)')
    s=change(s,'cylinder(table,.92,.11','cylinder(table,.82,.11')
    s=change(s,'cylinder(table,.84,.23','cylinder(table,.82,.23')
    s=change(s,'const profile = [[-.189,core-.009]','const profile = [[-1.26*mod,core-.009]')
    s=change(s,'[.189,core-.009]', '[1.26*mod,core-.009]')
    s=change(s,'const ticks = turns*Z*flutes*64','const ticks = Math.ceil(turns*Z*flutes*64)')
    s=change(s,'for(let k=-3;k<=3;k++)','for(let k=-4;k<=4;k++)')
    s=change(s,'if(Math.abs(centre)>1.055)continue;', 'if(Math.abs(centre)>1.23-1.26*mod-.4*lead/tau)continue;')
    s=s.replace('cylinder(root,1.08,.25,-1.155,navy,1.05)','cylinder(root,.88,.25,-1.155,navy,.855)').replace('cylinder(root,1.05,','cylinder(root,.855,')
    s=s.replace('cylinder(table,1.03,','cylinder(table,.864,').replace('light,.99)','light,.845)').replace('1.03*Math.', '.864*Math.')
    s=change(s,'axle(rotor,.17,3.33,-.18,steel);','axle(rotor,.17,2.88,.045,steel);')
    return s+"""
    // Concealed inner clamp stud connecting lower rotary spindle to upper face clamp + grounded rear hobbing column
    cylinder(table,.22,2*half+.10,0,steel);
    mesh(root,new T.BoxGeometry(5.6,.22,4.6),dark,.6,-1.39,-.75);
    mesh(root,new T.BoxGeometry(3.2,3.42,.36),navy,1.65,.43,-2.54);
    const hobSaddle=mesh(root,new T.BoxGeometry(.72,.56,.34),slate,spacing,1.22,-2.19);
    CAD.tag(table,'table');CAD.tag(stock,'blank');CAD.tag(head,'column');CAD.tag(rotor,'hob');
    stock.name='cut-blank';
    function update(state){
      const u=clamp(state.p/.91),tick=Math.round(u*ticks),rotation=tick*maxAngle/ticks;
      const n=rotation/(Z*tau),retract=.71*smooth((state.p-.91)/.09);
      head.position.set(spacing+retract,height(n),0);
      hobSaddle.position.set(spacing+retract,height(n),-2.19);
      rotor.rotation.z=rotation;table.rotation.y=rotation/Z;paint(tick);
      root.userData.hob={n,total:turns,Z,tick,N,M,retract,mod,height:height(n),pitchR,core,toolTip,spacing};
    }
    return {root,update,anchors(){return {table:[-.38,-.82,.95],blank:[0,.41,1.18],
      hob:[head.position.x,head.position.y,.42],column:[head.position.x,head.position.y+.20,-1.52]}}};
  };
})();
"""
def adapt(s):
    def segment(s,key):
        start=s.index("    id: '"+key+"'")
        return s[:start],s[start:]
    pre,t=segment(s,'tool-wear-coating')
    t=t.replace('rebuildOnParam: false','rebuildOnParam: true',1)
    t=t.replace('      const isCoat = ctx.variantId',"""      if(ctx.variantId==='wear')return window.atlasWear(ctx);
      const isCoat = ctx.variantId""",1)
    t=change(t,"{ id: 'wear', label: '여유면(VB)·경사면(KT) 마멸 진행',","""{ id: 'wear', label: '절삭과 마멸 단면 측정',parts:[
        {id:'holder',name:'공구 홀더',role:'인서트를 받치는 몸체입니다.'},
        {id:'insert',name:'인서트',role:'왼쪽 면은 칩이 흐르는 경사면, 밑면은 가공면과 만나는 여유면입니다.'},
        {id:'work',name:'공작물',role:'오른쪽으로 전진합니다. 공구를 지난 윗면이 낮아집니다.'},
        {id:'chip',name:'칩',role:'경사면을 따라 올라가며 굽습니다.'},
        {id:'wear',name:'마멸 단면',role:'점선으로 마멸 전 모양을 표시합니다. 폭과 깊이는 서로 다른 면에서 잽니다.'}
      ],""")
    t=span(t,"      { at: 0.0, title: '1. 초기 길들이기'","    ],\n    parts:", """      {at:0,title:'새 날에 접근',desc:'소재의 표점을 보세요. 오른쪽으로 전진하는 동안 공구를 통과한 면은 낮아집니다.'},
      {at:.17,title:'칩의 흐름',desc:'공구 왼쪽을 스치는 칩이 올라가며 경사면이 파이고, 가공면을 스치는 아래쪽은 평평해집니다.'},
      {at:.51,title:'공구 분리',desc:'절삭이 끝나면 소재가 빠져나가고 인서트 가운데가 드러납니다.'},
      {at:.65,title:'여유면 마멸 폭 VB',desc:'점선은 원래 날입니다. 아래쪽에 생긴 평평한 면의 폭을 청록색 선으로 표시합니다.'},
      {at:.81,title:'경사면 파임 KT',desc:'주황색 선은 원래 경사면에서 가장 깊게 파인 곳까지 수직으로 잰 거리입니다.'},
      {at:.95,title:'같은 배율로 비교',desc:'왼쪽의 푸른 단면은 새 날입니다. 오른쪽의 마멸된 단면에서 청록색 폭 VB와 주황색 깊이 KT를 비교하세요.'}
""")
    t=change(t,"Flank/Crater Wear, Thermal Field & Multilayer Coating","Flank and crater wear · Multilayer coating")
    t=change(t,'마멸 탭의 Taylor 수명과 온도 경향은 이 피복의 실측치가 아닙니다.','마멸 탭의 Taylor 수명은 별도 계산 예시입니다.')
    t=change(t,"pos: [3.4, 2.7, 6.4], target: [0.0, -0.2, 0.0]", "pos: [-2.52, 1.84, 7.34], target: [0, .43, 0]")
    t=change(t,'const deltaR = 0.04; // illustrative radial retreat mm',"""const w=CAD.smooth(state.p,.155,.49)*vc/240;
      const deltaR=.04*w;""")
    t=change(t,'vb.toFixed(2)','vb.toFixed(3)')
    t=change(t,"['VB(Δr=0.04)',", "['현재 폭 VB',")
    t=change(t,"['온도 표현','상대 경향 · 실측값 제외']", "['현재 깊이 KT',(.08*w).toFixed(3)+' mm'],['후퇴량 Δr',deltaR.toFixed(3)+' mm']")
    t=span(t,'      const tx = 112, ty = 92;','      // Right: Taylor',"""      const h=.04*CAD.smooth(state.p,.155,.49)*vc/240;
      const b=h/Math.tan(gR),K=240,x=40,y=127,w=K*b;
      let svg=S.badge(107,56,'마멸 전후 · 같은 축척','#b4cee7');
      svg+='<path d="M40 78 V127 L192 '+(127-152*Math.tan(gR))+'" fill="none" stroke="#a2c5d9" stroke-dasharray="4 3"/>';
      svg+='<path d="M40 80 V'+(y-K*h)+' h'+w+' L192 '+(127-152*Math.tan(gR))+'" fill="none" stroke="#facc15" stroke-width="3"/>';
      if(w>.3)svg+=S.dim(x,y+9,x+w,y+9,12,'VB','#4ade80');
      svg+=S.badge(105,188,'VB = Δr / tan γ','#cbd5e1');
      svg+=S.badge(105,216,'γ = '+gamma+'° · '+b.toFixed(3)+' mm','#5eead4');
""")
    t=change(t,'강 절삭용 초경 인서트 기준 대표 지수(n = 0.25, C = 320)를 사용했으며, 층 두께와 절삭유 제트 크기는 가시성을 위해 확대했습니다.','경사각 0°에서 단순화한 단면입니다. 같은 가상 작업시간에 Δr과 KT가 속도에 비례하는 비교 예시로, 240 m/min일 때 최종 0.04와 0.08 mm입니다. 소재 이송과 마멸 시간은 따로 압축했습니다. Taylor 수명은 n = 0.25, C = 320의 독립 예시입니다. 마멸량을 예측하거나 온도를 측정한 값이 아닙니다.')
    t=change(t,'공구 마멸(VB·KT)·절삭 온도장과 다층 피복 인서트','공구 마멸 폭·깊이와 다층 피복 인서트') if '공구 마멸(VB·KT)·절삭 온도장과 다층 피복 인서트' in t else t
    pre,t=segment(pre+t,'milling-up-down-axes')
    t=t.replace('rebuildOnParam: false','rebuildOnParam: true',1)
    t=change(t,'pos: [2.6, 2.2, 7.6], target: [0.0, -0.5, 0.0]', 'pos: [1.5, 2.1, 10.25], target: [0.0, .54, 0.0]')
    t=span(t,'    mount(ctx) {','    readout(state) {', '    mount(ctx){return window.atlasMill(ctx)},\n')
    t=change(t,"'공작물이 놓인 테이블이 좌측(-X)으로 이송되며 하단 이송나사가 구동합니다.'","'테이블 눈금은 두 방식 모두 왼쪽으로 갑니다. 아래 작은 금색 블록은 이송나사 한 산의 접촉 단면을 확대한 것입니다.'")
    t=change(t,'이송나사(리드스크루)','나사산 확대 단면')
    t=change(t,'테이블 아래에서 회전 운동을 직선 이송으로 변환','이송 나사의 한 산만 떼어 너트 안쪽에서 닿는 면을 표시합니다.')
    t=change(t,'테이블 이송 속도 및 백래시 유격(lash)은 원리 이해를 위해 3D 스케일에서 시각적으로 과장했습니다.','날끝의 경로를 소재 좌표에서 계산합니다. 절입 깊이는 장면 단위로 1 mm당 0.49이며 이송량과 칩의 말림은 확대했습니다. 유격 단면은 접촉하는 쪽을 비교합니다. 실제 동적 끌림량은 계산하지 않습니다.')
    t=change(t,"['유격에 의한 이동',isDown&&lash>0?'끌림 가능':'없음']", "['나사산 접촉',!lash?'양쪽':isDown?'오른쪽 · 끌림 가능':'왼쪽 · 구동'],['절입 깊이',ap.toFixed(2)+' mm']")
    t=change(t,"'상향 밀링(0→최대 · 나사 밀착)'","'상향 · 얇은 끝부터'")
    t=change(t,"'하향 밀링(최대→0)'","'하향 · 두꺼운 끝부터'")
    t=span(t,'      const cx = 110, cy = 110','      svg += S.badge(110, 212',"""      const cx=104,cy=106,R=49,Y=cy+R,H=R*.49*ap/1.72,alpha=Math.acos(1-H/R);
      const X=cx+R*Math.sin(alpha);
      svg+='<circle cx="104" cy="106" r="49" fill="#f59e0b20" stroke="#f59e0b" stroke-width="1.5"/>';
      svg+='<path d="M31 '+Y+' H104 A49 49 0 0 0 '+X+' '+(Y-H)+' H177 V192 H31 Z" fill="#334155" stroke="#94a3b8"/>';
      const curve=[],blank=[];
      for(let i=0;i<=50;i++){
        const angle=i*alpha/50,x=cx+R*Math.sin(angle),y=cy+R*Math.cos(angle);
        curve.push([x,y]);blank.unshift([x,Math.max(Y-H,cy+Math.sqrt(R*R-(x-cx+13)**2))]);
      }
      svg+=S.polygon(curve.concat(blank),isDown?'#fb7185':'#2dd4bf',isDown?'#fb7185':'#2dd4bf',1);
      svg+=S.arrow(132,178,65,178,'#38bdf8',2,'이송',[0,-5]);
      svg+=S.arcArrow(cx,cy,32,isDown?325:215,isDown?215:325,'#f59e0b','');
""")
    t=change(t,'들어올림력(바킹 주의)','위로 드는 힘')
    pre,t=segment(pre+t,'gear-hobbing-forming')
    t=t.replace("      const isForm = ctx.variantId", "      if(ctx.variantId==='hob')return window.atlasHob(ctx);\n      const isForm = ctx.variantId",1)
    t=change(t,'pos: [3.1, 4.6, -6.6], target: [0.0, -0.25, 0.0]', 'pos: [3.4, 3.69, 7.14], target: [.32, -.07, 0]')
    t=change(t,'호브가 소재 아래로 빠지며 치폭 전체의 창성이 끝납니다.','치폭의 아래 끝에서 한 바퀴 더 가공한 다음 호브가 옆으로 물러납니다.')
    t=change(t,'커터를 물린 뒤 소재를 360°/Z만큼 돌립니다.','커터가 빠진 뒤 소재를 360°/Z만큼 돌립니다.')
    assert t.count('3.3 / num(state.params.feedRate,1)')==2
    t=t.replace('3.3 / num(state.params.feedRate,1)','1.55 + 2.45 / num(state.params.feedRate,1)')
    t=change(t,"['가공 원리', '인볼류트 포락 창성']", "['현재 소재 회전수',((1.55+2.45/state.params.feedRate)*Math.min(1,state.p/.91)).toFixed(2)+'회']")
    t=change(t,'[[252,188],[390,76]]','[[252,188],[377.58,76],[390,76]]')
    t=change(t,'(188-112*state.p)', '(188-112*Math.min(state.p/.91,1))')
    t=change(t,'호브는 가공 거리와 재생 시간을 고정하고 회전당 이송량에 맞춰 총회전수를 조절합니다.','호브 절삭날이 지나간 부피를 격자로 근사합니다. 피치 반지름을 고정해 잇수에 따라 모듈이 바뀝니다. 접근 0.55회전과 마지막 한 회전을 제외한 치폭 이송 구간의 회전수가 설정 이송률에 반비례합니다. 소잇수의 언더컷 등 정밀한 치형 설계에는 쓰지 않습니다.')
    t=change(t,'모든 잇수 Z 인볼류트 창성 가능','날이 지나며 치면을 만듭니다')
    pre=change(pre,'const shift = CAD.smooth(u, 0.76, 1);','const shift = CAD.smooth(u, .8, .96);')
    caps=t[t.index('      const geoG ='):t.index('      // Column on right')].replace('CAD.ROLE_COLORS.machined','0xabc0d5')
    slot=source('form-slot').replace('      /*CAPS*/',caps)
    t=span(t,'      const isForm = ctx.variantId','    readout(state) {',slot)
    t=change(t,'소잇수의 언더컷 등 정밀한 치형 설계에는 쓰지 않습니다.','총형커터 탭은 20° 직선 옆날의 회전 포락면을 사용합니다. 원판의 줄무늬는 회전 표식입니다. 양쪽 모두 모형용 치형으로 정밀 설계에는 쓰지 않습니다.')
    return pre+t
