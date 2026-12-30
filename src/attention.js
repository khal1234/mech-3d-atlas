  // The study clock is independent of wall time. Never change p in the middle of a pause.
  let directing=false,held=0,focusApplied=false;
  function shotAt(a){
    if(!engine?.target||dualMode)return null;
    const v=a.variantId,P=a.params;
    if(activeSpec.shot)return activeSpec.shot(a);
    switch(activeSpec.id){
    case 'mold-draft-core':
      return [.085,.293,.525,1.59,.073,.33,.51,-.39,0,
        v==='bad'?'모형과 함께 뜯겨 나가는 모래':'인출 거리와 측면의 틈',
        v==='bad'?'오른쪽의 붉은 조각은 모래입니다. 돌출부가 위로 지나가려면 이 부분이 비어 있어야 합니다.':
        P.draft>0?'모형 벽이 아래로 갈수록 좁습니다. 이 순간의 틈은 지금까지 들어 올린 높이에 tan α를 곱한 값입니다.':'벽이 수직이면 들어 올려도 양쪽 여유가 없습니다. 오른쪽 돌출부가 걸리는 언더컷과 구분하세요.']
    case 'tool-wear-coating':
      return v==='wear'?[.49,.738,.995,2.52,0,0,.67,.88,0,'마멸 전과 후',
        '점선은 처음 날 모양입니다. 먼저 아래쪽의 평평한 폭 VB를 보세요. 이어서 왼쪽에 파인 깊이 KT가 표시됩니다.']:
        [.48,.712,.978,1.4,.32,.21,.35,-.21,0,'모재에서 바깥으로','먼저 붙인 내마멸층 위로 열을 막는 층이 덮입니다. 피복의 순서를 볼 수 있게 층 두께를 확대했습니다.'];
    case 'milling-up-down-axes':
      return [.23,.55,.92,2.42,.038,.088,.46,-.07,.58,'절삭날이 지나는 순간',
        v==='up'?'금색 날이 오른쪽으로 파고듭니다. 주황색은 아직 깎일 부분입니다. 이송은 반대인 왼쪽입니다.':'오른쪽에서 두꺼운 칩을 물고 왼쪽으로 깎습니다. 아래쪽 날과 테이블은 모두 왼쪽으로 움직입니다.']
    case 'gear-hobbing-forming':
      return v==='hob'?[.16,.55,.94,1.85,.165,.44,1.14,.12,.04,'한 줄 호브의 동기 회전',
        '호브 한 바퀴에 소재는 '+(360/P.teeth).toFixed(1)+'° 회전합니다. 홈을 보세요. 윗면에서 시작한 가공이 아래로 내려옵니다.']:
        [.26,3.28/6,.79,1.8,.35,.27,.1,.26,.45,'네 번째 홈 · 소재 고정','회전하는 원판 옆의 홈이 보입니다. 소재가 다시 돌기 전에 날이 아래 끝을 지나 빠져나갑니다.'];
    case 'fracture-modes-fatigue':
      if(v==='fatigue'){
        const dy=Math.pow(P.dk,3)*.000010;
        return [.36,.74,.96,1.75,-.08,.044,.08,-1.35+dy*.58,.62,
          '4,000회에서 정지','청록색은 반복하중으로 생긴 균열입니다. 금색 선과 눈금을 읽어 보세요. 다음 붉은 면은 별도 과하중으로 파단한 영역입니다.']
      }
      return [.16,.55,.90,1.65,P.modeIdx===3?-1.11:-.27,P.modeIdx===3?.46:.10,-.48,-.35,a.cutaway?0:.48,
        ['','I · 열림','II · 면내 전단','III · 면외 전단'][P.modeIdx],
        ['','표점이 위아래로 벌어집니다. 단면 절개를 전환하면 중앙에서 주황색 영역이 더 작아집니다.','왼쪽의 금색 표점 쌍이 서로 반대 방향으로 밀렸습니다. 오른쪽 끝은 여전히 이어져 있습니다.','시편의 끝에서 단차를 보세요. 위쪽 면은 앞으로, 아래쪽 면은 뒤로 밀렸습니다.'][P.modeIdx]]
    case 'shaft-fatigue-keyway':
      if(v==='fillet')return [.27,.65,.97,2.13,0,.04,-1.45,1.05,0,'단차의 필릿 반경',
        '위쪽은 축 어깨를 5배 확대한 윤곽입니다. 주황색 원호의 반경은 '+(35*P.rd).toFixed(2)+' mm입니다. r/d를 바꿔 원호와 피로 응력집중계수를 비교하세요.'];
      return [.35,.75,.985,1.46,-.45,.17,-.87,.28,.23,'3/4회전 · 중립면',
        '표면점 A가 정면에 왔습니다. 이 순간 굽힘응력은 0이고 비틀림 전단응력은 남아 있습니다.']
    case 'gear-3d-force-types':
      return [.36,.76,.99,v==='bevel'?1.24:1.22,-.46,.42,v==='bevel'?-.08:.32,.16,.44,'축 방향 분력',
        P.psi===0&&v==='helical'?'평기어입니다. 축과 나란한 빨간색 힘은 0입니다.':'빨간색 힘과 입력축은 서로 나란합니다. 점선은 접촉점에서 힘을 옮긴 거리로 힘의 크기와 무관합니다.']
    case 'clutch-brake-selfenergizing':
      return v==='discClutch'?[.16,.63,.99,1.5,.28,.26,0,.15,.64,'밀착 · 동기 회전','입력과 출력의 표식이 같은 속도로 돕니다. 청록색 호의 길이는 균일 마모 조건의 토크 용량에 비례합니다.']:
        [.10,.42,.83,1.72,.10,.16,.89,.04,.55,'슈가 드럼에 닿은 뒤',
        v==='energizing'&&P.mu*P.arm>=.5?'힘의 평형식에서 분모가 0 이하가 됩니다. 이 구간에서 화살표로 유한한 접촉력을 표시할 수 없습니다.':
        v==='energizing'?'마찰력은 위쪽입니다. 핀을 기준으로 슈를 더 누르는 쪽으로 작용합니다.':'마찰력은 아래쪽입니다. 핀을 기준으로 조작력이 만드는 회전에 저항합니다.']
    case 'extrusion-drawing':
      if(!a.cutaway)return [.25,.56,.92,1.25,.27,.23,v==='direct'?1.4:-1.4,-.36,0,
        '출구와 램의 이동 방향',v==='direct'?'오른쪽으로 나온 봉이 얼마나 길어졌는지 보세요. 절개하면 굵은 소재가 좁은 구멍으로 들어가는 과정도 보입니다.':'봉이 속이 빈 램의 안쪽을 따라 나옵니다. 절개를 켜서 다이의 움직임과 비교하세요.'];
      return [.13,.53,.92,1.91,.026,.13,v==='direct'?-.54:.09,-.49,0,
        v==='direct'?'고정된 다이':'움직이는 다이',v==='direct'?'굵은 소재의 금색 띠가 다이를 통과해 길어집니다. 모서리의 짙은 적색 영역은 정체 구역입니다.':'청록색 다이는 오른쪽으로, 압출된 봉은 왼쪽으로 움직입니다. 오른쪽 끝막이 가까이의 띠는 그대로입니다.']
    case 'seamless-ring-rolling':
      if(v==='ring')return [.18,.49,.79,1.69,-.32,.87,-.82,-.82,0,'두 롤 사이의 벽',
        '금색 구동 롤과 안쪽의 작은 맨드릴 사이를 보세요. 벽이 얇아지면서 같은 높이의 링이 바깥으로 커집니다.'];
      return v==='mannesmann'&&a.cutaway?[.12,.49,.88,1.93,.07,.1,0,-.36,0,
        '천공 플러그','금색 띠가 플러그를 지나며 가운데가 비고 바깥 벽으로 이어집니다. 출구에서 띠 간격이 커집니다.']:
        [.32,.664,.962,1.25,.57,.26,.81,-.12,0,'기울어진 두 롤','소재가 회전하면서 앞쪽으로 이동합니다. 내부에 놓인 플러그는 절개를 켜면 보입니다.'];
    case 'vessel-eccentric-combined':
      return v==='eccentric'?[.2,.69,.98,1.15,.07,.32,0,.20,0,'하중을 옮긴 거리와 왼쪽 끝의 응력',
        P.level*54*THREE.MathUtils.smoothstep(a.p,.11,.83)>30?
        '위의 금색 받침 중심이 민트색 범위 밖에 있습니다. 앞면의 검은 선에서 응력이 0이 되고 그 왼쪽은 인장입니다.':
        '위의 금색 받침 중심이 민트색 범위에 있습니다. 왼쪽 끝에서 압축이 약해져도 아직 인장이 생기지 않습니다.']:[.095,.34,.51,1.17,.4,.32,0,.27,0,'길이 방향으로 자른 두 벽','빨간 화살표 두 개는 아래쪽 반원통의 두 절단면에서 같은 방향으로 작용합니다. 닫은 뒤에는 끝판 쪽의 고리 단면을 보세요.'];
    case 'crystal-cells-miller':
      return v==='miller'?[.14,.68,.98,1.39,P.plane===1?1.18:.8,P.plane===2?.78:.47,0,-.06,0,'금색 원자의 중심을 지나는 면',
        ['','모서리 네 점과 면 중심 한 점이 보입니다. 모서리는 이웃 네 칸이 나누어 가집니다.',
        '두 축을 자르고 다른 한 축과 평행합니다. 마주 보는 두 변의 가운데에도 원자 중심이 있습니다.',
        '세 절편을 이은 삼각형의 각 변 한가운데에도 원자 중심이 있습니다. 이어서 주황 화살표가 그 변과 평행하게 자랍니다.'][P.plane]]:
        [.28,.635,.925,1.12,.08,.24,0,-.08,0,'처음 닿는 이웃의 위치','왼쪽에서 중앙과 꼭짓점을 잇는 선, 가운데에서 한 면의 대각선을 따라 이웃 사이의 틈이 닫히는 방향을 비교하세요.'];
    case 'dislocation-strengthening':{
      const pin=v==='orowan',open=P.tau*P.gap>=1-1e-8;
      return pin?[.19,.83-.14*P.tau-.048,.96,1.62,.07,1.12,0,-1.16,0,'석출물 사이의 전위선',
        open?'앞으로 나온 부분과 두 입자에 걸린 부분을 비교하세요. 이어서 입자를 돌아 나갈 때 남는 고리를 봅니다.':'이 간격과 전단응력에서는 입자에 걸린 선이 휘어도 다음 구역으로 빠져나가지 못합니다.']:
        [.13,.45,.81,1.31,.13,.43,0,-.31,0,'이웃 원자와 결합이 바뀌는 자리','주황 표시가 옮겨 갈 때 같은 원자가 결정 전체를 가로지르는지, 주변 원자들만 조금씩 이동하는지 구분하세요.']
    }
    case 'tensile-necking-composites':
      return v==='necking'?[.47,.85,.995,2.39,.34,.11,0,.31,0,'파단 직전의 최소 지름','양쪽 물림부에서 떨어진 가장 가는 지점에 주목하세요. 이 단면적이 처음보다 작아 진응력이 공칭응력보다 커집니다.']:
        [.23,.70,.96,1.27,.14,.08,0,.29,0,'같은 하중에서 달라지는 신장','섬유와 당기는 축 사이의 초기 각도를 바꿔 보세요. 축변형률은 26배로 확대했습니다. 선도 위의 점은 예상 강도입니다.']
    case 'sdof-phase-isolation':
      return [.37,.625,.94,1.17,.06,.11,0,-.05,0,'두 번째 입력 최댓값',v==='base'?
        '받침대가 가장 위에 있습니다. 질량 자체의 높이와 받침대에서 질량까지의 거리는 서로 다른 변위입니다.':
        '가진력이 최대인 순간입니다. 주파수비가 1이면 질량은 최대 변위가 아니라 평형 위치를 지납니다.']
    case 'tuned-absorber-whirling':
      return v==='whirl'?[.19,5/12,.85,1.39,.25,.69,0,-.10,0,'베어링 사이의 축 중심선','베어링 중심은 고정돼 있습니다. 축이 휘어 도는 궤도와 축 자체의 회전을 구분하세요.']:
        [.38,.625,.94,1.17,.11,.12,0,-.06,0,'같은 시각의 두 질량','두 질량을 잇는 스프링 길이가 변합니다. 주파수비가 1 근처일 때 주 질량과 보조 질량의 이동 폭을 비교하세요.']
    case 'yield-surfaces-vonmises':{
      const tr=Math.max(Math.abs(P.s1),Math.abs(P.s2),Math.abs(P.s1-P.s2));
      const peak=tr>=1?.10+.68/tr:.78;
      const x=1.45*P.s1/Math.max(1,tr),z=-1.45*P.s2/Math.max(1,tr);
      const vm=Math.hypot(P.s1-P.s2,P.s1,P.s2)/Math.SQRT2;
      const slice=v==='plane_slice'||a.cutaway;
      return [peak*.39,peak,.965,slice?1.155:1.107,slice?0:.42,slice?1.455:1.02,x*.47,.05,z*.47,
        tr<1?'두 경계 안의 목표점':Math.abs(vm-tr)<1e-7?'두 경계가 만나는 곳':'Tresca에 먼저 도달',
        tr<1?'빈 고리까지 하중을 키워도 두 항복 조건에 도달하지 않습니다.':Math.abs(vm-tr)<1e-7?'이 하중 비율에서는 두 기준의 최초 항복점이 같습니다.':'점이 금색 경계에 닿았습니다. 파란 타원까지는 여유가 있습니다. 경계 밖은 탄성을 가정한 시험 응력입니다.']
    }
    case 'fem-cst-q4-locking':
      return [.38,.76,.98,1.59,.13,.11,1.33,-.62,0,'자유단 처짐 비교',
        '고정된 왼쪽을 기준으로 오른쪽 끝을 봅니다. 파란 기준선과 변형된 격자 끝의 간격을 확인한 뒤 길이 분할 수를 바꿔 보세요.']
    case 'powder-press':
      return [.22,.62,.97,1.47,.12,.13,0,-.26,.12,'최종 압축 높이',
        v==='both'?'양쪽 펀치에서 가장 먼 가운데 층이 어둡습니다.':'아래쪽으로 갈수록 색이 어둡습니다. 위에서만 누르면 벽 마찰로 압력이 덜 전달됩니다.']
    default:return linkedMoment(a)
    }
  }
  function resetDirecting(){
    held=0;cancelWake();focusApplied=false;directing=!reducedMotion();
  }
  function freeCamera(){
    held=0;cancelWake();directing=false;focusApplied=false;
    engine.focusActive=false;
    $('btn-focus').setAttribute('aria-pressed','false');
  }
  let resumeTimer=0,deadline=0;
  const timeLeft=()=>deadline&&held>0?Math.max(0,(deadline-performance.now())/1000):held;
  function cancelWake(){
    clearTimeout(resumeTimer);resumeTimer=0;deadline=0;
  }
  function syncHold(){
    if(!playing||!held||!activeSpec){
      if(!playing&&held&&deadline)held=timeLeft();
      cancelWake();
      return;
    }
    if(resumeTimer)return;
    deadline=performance.now()+held*1000;
    function finish(){
      if(!playing||!held||!activeSpec){cancelWake();return}
      if(performance.now()<deadline){resumeTimer=setTimeout(finish,deadline-performance.now());return}
      // Start the first moving frame even when the GPU has not requested another redraw yet.
      cancelWake();held=0;
      if(scheduled)cancelAnimationFrame(scheduled);
      const now=performance.now();
      lastFrameTs=now-1000/60;tick(now);
    }
    resumeTimer=setTimeout(finish,held*1000);
  }
  function advanceStudy(dt){
    const a=stateFor(activeVariantIdx),s=directing&&shotAt(a);
    if(held>0&&s){syncHold();return true}
    cancelWake();
    held=0;
    const next=Math.min(1,progress+dt*rate/playSpan(activeSpec));
    if(s&&progress<s[1]&&next>=s[1]){progress=s[1];held=3.8}
    else progress=next;
  }
  function directView(a,stage){
    const s=shotAt(a),on=directing&&s;
    const btn=$('btn-focus');
    btn.hidden=!s;btn.setAttribute('aria-pressed',String(!!on));
    engine.focusActive=false;
    const hint=document.querySelector('.orb-hint');if(hint)hint.hidden=false;
    if(!on){held=0;if(focusApplied){engine.setCameraFromSpec(activeSpec);focusApplied=false}return}
    const [enter,peak,end,factor,yaw,pitch,x,y,z,title,note]=s;
    const ease=v=>{v=Math.min(1,Math.max(0,v));return v*v*(3-2*v)};
    const q=ease((a.p-enter)/Math.max(1e-4,.62*(peak-enter)))*ease((end-a.p)/Math.max(1e-4,.64*(end-peak)));
    if(!q){if(focusApplied)engine.setCameraFromSpec(activeSpec);focusApplied=false;return}
    engine.setCameraFromSpec(activeSpec);focusApplied=true;
    const dyaw=Math.atan2(Math.sin(yaw-engine.yaw),Math.cos(yaw-engine.yaw));
    engine.yaw+=q*dyaw;
    engine.pitch+=q*(pitch-engine.pitch);
    engine.dist*=Math.pow(factor,-q);
    // Orthographic height already contains dist. Scaling the span again would square the zoom.
    engine.target.lerp(new THREE.Vector3(x,y,z),q);
    engine.focusActive=q>.22;
    if(hint)hint.hidden=engine.focusActive;
    if(q>.5){stage.title=title;stage.desc=note;stage.target=[x,y,z]}
  }
  function bindFocus(){
    const btn=$('btn-focus');
    btn.onclick=()=>{
      const was=directing;
      freeCamera();engine.setCameraFromSpec(activeSpec);directing=!was;syncUIAndRender()
    };
    const cancel=()=>{if(engine&&activeSpec&&directing&&shotAt(stateFor(activeVariantIdx))){freeCamera();syncUIAndRender()}};
    $('gl-canvas').addEventListener('pointerdown',cancel,{capture:true});
    $('gl-canvas').addEventListener('wheel',cancel,{capture:true,passive:true});
    $('gl-canvas').addEventListener('keydown',e=>{if(e.key.startsWith('Arrow'))cancel()},{capture:true})
  }
