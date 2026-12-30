    mount(ctx){return window.formingMotion.extrusion(ctx)},
    readout(s){
      const R=s.params.ratio, dx=7.8*smooth(s.p,0,1),L=18.6-dx;
      const wall=s.variantIndex?0:3.2*s.params.mu*L/18.6;
      return [['램 이동',dx.toFixed(2)+' mm'],['다이 밖 길이',(R*dx).toFixed(2)+' mm'],
        ['제품 지름',(14/Math.sqrt(R)).toFixed(2)+' mm'],
        ['벽 마찰 기여 · 예시',(100*wall/(Math.log(R)+wall)).toFixed(1)+'%']];
    },
    annotations(s){
      const p=s.p??s.progress??0, direct=!(s.variantIndex??(s.variantId==='indirect'?1:0));
      const R=s.params?.ratio??4, dx=.78*smooth(p,0,1), mid=-.49, dieX=direct?-.84:(-.57+dx);
      const r0=.70, r1=r0/Math.sqrt(R);
      const out=[
        {kind:'vector',from:[direct?(-3.35+dx):(dieX-1.35),mid+.55,0.48],to:[direct?(-2.45+dx):(dieX-.35),mid+.55,0.48],label:direct?'직접 램 추진':'중공 램 전진',color:'#f59e0b'},
        {kind:'dim',from:[dieX+(direct?.55:-.55),mid-r1,.38],to:[dieX+(direct?.55:-.55),mid+r1,.38],offset:28,label:'압출비 '+R.toFixed(1)+'배',color:'#38bdf8'}
      ];
      if(direct&&p>.35)out.push({kind:'pin',at:[dieX+.20,mid-.60,.12],label:'사역대 DMZ',color:'#ef4444'});
      else out.push({kind:'datum',baseFrom:[dieX,mid-.98,.25],baseTo:[dieX,mid+.98,.25],label:'다이 출구 기준',color:'#2dd4bf'});
      return out;
    },
    render2D(s){
      const R=s.params.ratio, u=smooth(s.p,0,1), mu=s.variantIndex?.2:s.params.mu;
      const x=f=>52+326*f;
      const y=(f,direct)=>183-115*(Math.log(R)+(direct?3.2*mu*(1-.78*f/1.86):0))/2.8;
      let a=SVG.axes({x:52,y:58,w:326,h:125,xLabel:'램 이동 (mm)',yLabel:'상대 하중',
        xTicks:[[0,'0'],[.5,'3.9'],[1,'7.8']],yTicks:[[0,'0'],[.5,'1.4'],[1,'2.8']]});
      for(const direct of [true,false]){
        const col=direct?'#ff9760':'#39d9c8',on=direct===!s.variantIndex;
        a+=SVG.polyline([[x(0),y(0,direct)],[x(1),y(1,direct)]],col,on?3:1.5,on?'':'4 3');
        if(on)a+='<circle cx="'+x(u)+'" cy="'+y(u,direct)+'" r="4.3" fill="'+col+'" stroke="#fff"/>';
      }
      a+=SVG.badge(137,37,'직접 μ = '+mu.toFixed(2)+(s.variantIndex?' 고정':''),'#ff9760');
      a+=SVG.badge(308,37,'간접 · 벽 미끄럼 없음','#39d9c8');
      a+=SVG.badge(218,244,'ε = ln R = '+Math.log(R).toFixed(2)+'　·　다이 기준 길이 = R × 램 이동','#bbd3e9');
      return SVG.wrap(a,'정상 압출 구간의 하중 예시',s.variantIndex?'간접 압출':'직접 압출');
    },
