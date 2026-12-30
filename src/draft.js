    stages: [
      {at:0,title:'하형 조형',desc:s=>s.variantIndex?'금색 모형 오른쪽 아래의 돌출부 위에도 모래가 있습니다.':'민트색 모형의 양쪽 턱이 나중에 중자를 받칠 자리를 만듭니다.'},
      {at:.12,title:'모형 인출',desc:s=>s.variantIndex?'돌출부가 위쪽 모래에 걸립니다. 강제로 당기면 붉게 표시한 모래 조각이 함께 뜯겨 나옵니다.':s.params.draft>0?'모형을 들어 올릴수록 양쪽 벽과 모형 사이가 벌어집니다.':'수직벽을 따라 미끄러져 틈이 생기지 않습니다. 벽 손상 위험이 커집니다.'},
      {at:.48,title:'빈 형상 검사',desc:s=>s.variantIndex?'오른쪽 벽이 뜯어졌습니다. 중자 양 끝을 얹을 턱도 없습니다.':'모형을 완전히 뺀 뒤 양쪽의 낮은 받침 자리를 찾습니다.'},
      {at:.56,title:'중자 안착',desc:s=>s.variantIndex?'양 끝이 짧은 중자를 놓으면 받칠 곳이 없어 바닥으로 떨어집니다.':'주황색 사각 중자의 양쪽 끝을 하형의 턱에 얹습니다. 가운데에는 빈 공간이 남습니다.'},
      {at:.8,title:'형 조립 판정',desc:s=>s.variantIndex?'이 상태에서는 중앙에 구멍을 만들 수 없습니다. 조립을 중지하고 하형을 다시 만들어야 합니다.':'상형의 홈을 중자 끝에 맞추어 닫습니다. 조립을 마친 다음에 용탕을 넣습니다.'}
    ],
    parts:[
      {id:'cope',name:'상형',role:'중자 위쪽의 홈을 맞춘 뒤 닫습니다.'},
      {id:'drag',name:'하형',role:'모래벽과 양쪽의 받침 자리를 관찰합니다.'},
      {id:'pattern',name:'모형',role:'하형을 만든 뒤 위로 뽑아냅니다.'},
      {id:'core',name:'사각 중자',role:'모형을 뺀 자리에 얹고 양 끝을 지지합니다.'}
    ],
    mount(ctx){
      const root=new T.Group(),baseTop=FLOOR_Y+.24,y0=baseTop+1.58;
      root.add(makeBase(6.8,3.6,.24,FLOOR_Y));
      const good=!ctx.variantIndex,al=good?ctx.params.draft:0;
      const w=1.22,b=w-1.15*Math.tan(al*Math.PI/180),bCope=w-0.80*Math.tan(al*Math.PI/180),E=2.48,D=1.58;
      // Section through a square core. Both prints have the same depth as the removable pattern.
      const drag=new T.Group(),pat=new T.Group(),core=new T.Group(),cope=new T.Group();
      root.add(drag,pat,core,cope);
      for(const g of [drag,pat,core,cope])g.position.y=y0;
      const lower=good?
        [[-1.97,0],[-1.97,-.16],[-w,-.16],[-b,-1.31],[b,-1.31],[w,-.16],[1.97,-.16],[1.97,0]]:
        [[-w,0],[-w,-1.31],[w,-1.31],[w,-.9],[w+.32,-.9],[w+.32,0]];
      const upper=[[-1.97,0],[-1.97,.16],[-w,.16],[-bCope,.96],[bCope,.96],[w,.16],[1.97,.16],[1.97,0]];
      function shape(g,name,pts,c){
        const m=CAD.extrude(pts,.84,c,{bevel:0,partId:name});
        g.add(m);return m;
      }
      shape(drag,'drag',[[-E,0],...lower,[E,0],[E,-D],[-E,-D]],'sand');
      shape(pat,'pattern',good?lower:[[-w,0],[-w,-1.31],[w,-1.31],[w,-.9],[w+.32,-.9],[w+.32,-.67],[w,-.67],[w,0]],good?'machined':'tool');
      if(!good){
        const broken=CAD.box(.32,.67,.84,'danger',{partId:'drag',edges:true});
        broken.position.set(w+.16,-.335,0);pat.add(broken);
      }
      shape(cope,'cope',[[-E,0],...upper,[E,0],[E,1.3],[-E,1.3]],'sand');
      const fronts=[];
      for(const [g,h,y,tag] of [[drag,D,-D/2,'drag'],[cope,1.3,.65,'cope']]){
        for(const z of [-.85,.85]){
          const o=CAD.box(E*2,h,.86,'sand',{partId:tag,edges:true});
          o.position.set(0,y,z);g.add(o);if(z>0)fronts.push(o);
        }
      }
      const body=CAD.box(good?3.92:2.12,.32,.82,'copper',{partId:'core'});
      core.add(body);
      // Grounded overhead molding gantry & telescoping draw/hoist rods (framed inside viewport!)
      const gantryTop=y0+3.28;
      for(const sx of [-3.05,3.05]){
        const gCol=CAD.box(.24,gantryTop-baseTop,.28,'dark',{edges:false});
        gCol.position.set(sx,(baseTop+gantryTop)*.5,-.22);
        root.add(gCol);
      }
      const gBridge=CAD.box(6.34,.22,.34,'dark',{edges:false});
      gBridge.position.set(0,gantryTop+.11,-.22);
      root.add(gBridge);
      const trolley=CAD.box(3.55,.14,.28,'die',{edges:false});
      trolley.position.set(0,gantryTop-.07,-.22);
      const winchDrum=CAD.cyl(.09,.09,1.10,'brass',{axis:'x',radialSegs:16,edges:false});
      winchDrum.position.set(0,gantryTop+.02,-.06);
      root.add(trolley,winchDrum);
      const makeHoistPair=xs=>xs.map(hx=>{
        const rod=CAD.cyl(.048,.048,1,'steelLight',{radialSegs:14,edges:false});
        rod.position.set(hx,gantryTop-.5,-.22);
        root.add(rod);
        return rod;
      });
      const patRods=makeHoistPair(good?[-1.55,1.55]:[-.75,.75]);
      const coreRods=makeHoistPair([-.85,.85]);
      const copeRods=makeHoistPair([-1.65,1.65]);
      const fitRods=(rods,vis,yBot)=>{
        for(const r of rods){
          r.visible=vis;
          if(!vis)continue;
          const h=Math.max(.06,gantryTop-.14-yBot);
          r.scale.y=h;
          r.position.y=yBot+h*.5;
        }
      };
      return {root,update(s){
        const p=s.p;
        pat.position.y=y0+1.49*smooth(p,.12,.395)+1.35*smooth(p,.395,.5);
        pat.visible=p<.5;
        core.visible=p>=.56;
        const fall=good?0:Math.min(1,Math.max(0,(p-.71)/.09))**2;
        core.position.y=y0+2.35*(1-smooth(p,.56,.71))-1.15*fall;
        cope.visible=good&&p>=.80;
        cope.position.y=y0+1.65*(1-smooth(p,.8,.985));
        fronts.forEach(m=>m.visible=!s.cutaway);
        fitRods(patRods,pat.visible,pat.position.y+.002);
        fitRods(coreRods,p>=.56&&p<.71,core.position.y+.162);
        fitRods(copeRods,cope.visible,cope.position.y+1.302);
      },anchors(){
        const a={drag:[-2.1,y0-.69,.44]};
        if(pat.visible)a.pattern=[0,pat.position.y-.69,.44];
        if(core.visible)a.core=[good?1.57:.46,core.position.y,.43];
        if(cope.visible)a.cope=[-2.08,cope.position.y+.69,.44];
        return a;
      }};
    },
    readout(s){
      const good=!s.variantIndex,d=good?s.params.draft:0,h=80*Math.min(1,1.49*smooth(s.p,.12,.395)/1.15);
      return [['구배각 α',d.toFixed(1)+'°'],['테이퍼부 인출량',s.p>=.50?'인출 완료 (80.0 mm)':h.toFixed(1)+' mm'],
        [h>=80?'위아래 한쪽 폭 차이':'한쪽 벽과의 틈',(h*Math.tan(d*Math.PI/180)).toFixed(2)+' mm'],
        ['중자 받침',!good?'없음':s.p<.71?'양쪽 턱':'양 끝 안착']];
    },
    annotations(s){
      const p=s.p??s.progress??0, good=!(s.variantIndex??(s.variantId==='bad'?1:0));
      const d=good?(s.params?.draft??3):0, y0=-.38;
      const out=[{kind:'datum',baseFrom:[-2.45,y0,.52],baseTo:[2.45,y0,.52],label:'분할면 PL',color:'#2dd4bf'}];
      if(p<.50){
        const py=y0+1.49*smooth(p,.12,.395);
        out.push({kind:'vector',from:[0,Math.min(py-.25,y0+.05),.52],to:[0,Math.min(py+.35,y0+.95),.52],label:good?'구배 '+d.toFixed(1)+'° 인출':'언더컷 간섭',color:good?'#2dd4bf':'#ef4444'});
      }else{
        const cw=good?1.96:1.06;
        out.push({kind:'dim',from:[-cw,y0-.18,.52],to:[cw,y0-.18,.52],offset:-24,label:good?'중자 양단 지지':'받침 누락',color:good?'#38bdf8':'#ef4444'});
      }
      return out;
    },
    render2D(s){
      const good=!s.variantIndex,p=s.p,d=good?s.params.draft:0,q=good?60*Math.tan(d*Math.PI/180):0;
      const y=148-78*smooth(p,.12,.395)-240*smooth(p,.395,.50);
      const edge=good?[[107,148],[107,156],[146,156],[146+q,216],[274-q,216],[274,156],[313,156],[313,148]]:
        [[146,148],[146,216],[274,216],[274,195],[291,195],[291,148]];
      let a=SVG.polygon([[80,148],...edge,[340,148],[340,226],[80,226]],'#815e3e','#dbb27c',1.5);
      if(y>18){
        const contour=good?edge:[...edge.slice(0,-1),[291,183],[274,183],[274,148]];
        a+=SVG.polygon(contour.map(([x,v])=>[x,v+y-148]),good?'#0f766e':'#92400e',good?'#5eead4':'#f59e0b',1.7);
        if(!good)a+=SVG.polygon([[274,y],[291,y],[291,y+35],[274,y+35]],'#c42825','#ffb3a6',1.4);
      }
      if(p>=.56){
        const cy=148-188*(1-smooth(p,.56,.71))+(good?0:60*Math.min(1,Math.max(0,(p-.71)/.09))**2);
        const r=good?102:55;
        if(cy>50)a+=SVG.polygon([[210-r,cy-8],[210+r,cy-8],[210+r,cy+8],[210-r,cy+8]],'#f1812b','#ffce97',1.3);
      }
      if(good&&p>=.8){
        const qCope=42*Math.tan(d*Math.PI/180);
        const h=148-208*(1-smooth(p,.8,.985));
        if(h>48)a+=SVG.polygon([[80,h],[107,h],[107,h-8],[146,h-8],[146+qCope,h-50],[274-qCope,h-50],[274,h-8],[313,h-8],[313,h],[340,h],[340,h-68],[80,h-68]],'#815e3e','#dbb27c',1.5);
      }
      a+='<path d="M48 148 H372" stroke="#5eead4" stroke-dasharray="5 5"/>';
      a+=SVG.badge(210,246,p<.5?(good?'인출량 × tan α = 한쪽 틈':'붉은 모래 조각이 돌출부에 걸립니다.'):good?'양쪽 턱이 중자 끝을 지지합니다.':'양 끝을 받칠 자리가 없습니다.','#d8e5ed','middle');
      return SVG.wrap(a,'모형 인출과 중자 안착',good?'수평선은 분할면':'언더컷과 지지 부족');
    },
