/* Atlas registry, hash router, synced timeline, dual 3D comparison & on-demand thumbnail observer */
(function () {
  'use strict';

  const PILLARS = [
    { id: '제조·가공', courses: ['기계공작법'], cover: 'gating-riser', desc: '금속을 붓고, 누르고, 깎으면 어디부터 모양이 바뀔까요?' },
    { id: '기계요소·전동', courses: ['기계요소설계'], cover: 'planetary-gear-train', desc: '나사·볼트·베어링·기어는 힘을 어떻게 나누고 잠글까요?' },
    { id: '고체·파괴·FEM', courses: ['고체역학', '피로파괴 및 소성역학', '유한요소해석'], cover: 'column-buckling-modes', desc: '하중과 지지 조건이 바뀌면 응력과 파단은 어디에 모일까요?' },
    { id: '재료·미세구조', courses: ['기계재료'], cover: 'fe-c-ttt-martensite', desc: '원자 배열과 냉각 속도가 금속의 성질을 어떻게 바꿀까요?' },
    { id: '운동·진동·로봇', courses: ['동역학', '진동공학', '로봇·메카트로닉스'], cover: 'gyroscope-coriolis-3d', desc: '회전·공진·다관절 기구에서 속도와 위상은 어떻게 변할까요?' },
    { id: '유동·열·항공', courses: ['유체역학', '열역학', '열전달', '항공역학'], cover: 'venturi-egl-cavitation', desc: '압력·온도·충격파는 유체와 열기관을 어떻게 움직일까요?' }
  ];
  const COURSE_ORDER = PILLARS.flatMap(p => p.courses);
  const COURSE_TO_PILLAR = {};
  PILLARS.forEach(p => p.courses.forEach(c => { COURSE_TO_PILLAR[c] = p.id; }));
  const COURSE_DESC = {
    '기계공작법': '주조·압연·단조·판재·분말·적층·절삭·비전통 가공 27장면',
    '기계요소설계': '나사·볼트·축·스프링·베어링·기어·유성기어·클러치·항복·동흡진기 12장면',
    '고체역학': '비틀림·굽힘·전단흐름·모어원·박벽 압력용기·좌굴 5장면',
    '피로파괴 및 소성역학': 'Tresca vs von Mises 항복곡면과 균열 3모드·피로 성장 2장면',
    '유한요소해석': 'CST 전단 잠김(Shear Locking)과 Q4 4절점 요소 수렴 1장면',
    '기계재료': '결정격자·전위 활주·인장 네킹·Fe–C 상변태와 급랭 4장면',
    '동역학': '순간회전중심(IC)과 자이로스코프 세차·코리올리 가속도 2장면',
    '진동공학': '1자유도 공진·위상 반전·절연과 2자유도 동흡진기(TMD) 2장면',
    '로봇·메카트로닉스': '다관절 D-H 정기구학·특이점과 스테퍼/볼스크루 이송 2장면',
    '유체역학': '벤투리 수두선·캐비테이션, 관내 경계층·박리와 초음속 노즐 3장면',
    '열역학': '이상 오토·브레이튼 사이클과 P-v/T-s 선도 연동 1장면',
    '열전달': '방열 핀 3D 온도 구배와 복사 형태계수 F₁₂ 1장면',
    '항공역학': '유한날개 익단 와류·실속과 수축-확산 초음속 노즐 2장면'
  };
  const FEATURED_IDS = ['gating-riser', 'die-casting', 'planetary-gear-train', 'bolt-preload-stiffness', 'column-buckling-modes', 'venturi-egl-cavitation'];
  const scenes = [], sceneMap = new Map();
  window.registerScene = function(spec){
    if(!spec?.id || sceneMap.has(spec.id)) throw Error('Invalid scene '+spec?.id);
    if (!spec.variants?.length || !(spec.stages?.length>1)) throw Error(spec.id);
    const course = (spec.courses || [])[0];
    if (COURSE_TO_PILLAR[course]) spec.pillar = COURSE_TO_PILLAR[course];
    scenes.push(spec); sceneMap.set(spec.id,spec);
  };
  window.ATLAS={scenes,sceneMap,PILLARS};

  const $ = id => document.getElementById(id);

  // Persistent shared state
  let engine = null;
  let activeSpec = null;

  let playing = true;
  let rate = 1;
  let progress = 0;
  let lastFrameTs = 0;
  let activeCourseFilter = '';
  let thumbObserver = null;
  const thumbQueue = [];
  let thumbTimer = 0;

  let filtered = null, catalogHash = '', catalogScroll = 0;
  let peerIdx=1, memories=[], scheduled=0, dualMode=false, activeVariantIdx=0, activeParams={}, cutaway=false;
  const hasCut=(i)=>!!(activeSpec.variants[i].hasCutaway ?? activeSpec.hasCutaway);
  const shared=(key)=>activeSpec.sharedParams?.includes(key);
  const playSpan=(spec)=>Math.max(((spec?.stages?.length)||4)*5.8,(spec?.period||10)*1.75);
  const valueOf=(v,s)=>typeof v==='function'?v(s):v;
  const writeText=(el,v)=>{if(el.textContent!==String(v))el.textContent=String(v)};
  function initEngine(){
    if(!engine) {
      try {
        engine=new window.Engine3D($('gl-canvas'),$('hud-svg'),part=>selectPart(part));
      } catch (error) {
        console.warn('3D 초기화 실패',error);
        document.body.classList.add('no-webgl');
        // The lesson, graphs, inputs, timeline and navigation work independently of WebGL.
        engine={unavailable:true,showLabels:false,thumbCache:new Map(),captureThumb:()=>null,
          mount(){},setSelectedPart(){},setCameraFromSpec(){},updateAndRender(){}};
      }
      engine.invalidate=requestFrame;
      new ResizeObserver(()=>{const lab=$('atlas-lab');if(activeSpec&&(!lab||!lab.hidden))requestFrame()}).observe($('viewport-wrap'));
    }
    return engine;
  }
  const example = v => v.initialExample ? '초기 조건 · ' : '';
  const compactLabel=v=>example(v)+(v.shortLabel||v.label.split('(')[0].trim()||v.label);
  const stagesFor=i=>activeSpec.variants[i].stages||activeSpec.stages;
  const reducedMotion=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  function stateFor(i){
    const v=activeSpec.variants[i];
    return {variantIndex:i,variantId:v.id,params:{...memories[i]},cutaway:cutaway&&hasCut(i),
      p:progress,t:progress*(activeSpec.period||10)};
  }
  function enterVariant(i){
    activeVariantIdx=i;
    activeParams=memories[i];
  }
  function choose(i,dual=false,userRestart=false){
    const vs=activeSpec.variants;
    if(!vs[i])return;
    if(activeSpec.resolveVariant){
      for(const k of activeSpec.sharedParams||[])memories[i][k]=activeParams[k];
    }
    enterVariant(i);
    dualMode=dual && vs.length>1;
    if(i===peerIdx || !vs[peerIdx])peerIdx=i===0?1:0;
    if(dualMode){
      for(const k of activeSpec.sharedParams||[])memories[peerIdx][k]=activeParams[k];
    }
    if(userRestart && !dual && !reducedMotion()){
      progress = 0;
      playing = true;
      lastFrameTs = 0;
    }else if(userRestart && reducedMotion()){
      playing=false; lastFrameTs=0;
    }
    refreshVariantButtons();rebuildParamsUI();remount();
  }
  function prepare(spec,startDual){
    memories=spec.variants.map(v=>Object.assign({},window.getDefaultParams(spec),v.presetParams||{}));
    peerIdx=1; enterVariant(0);
    cutaway=spec.defaultCutaway??!!spec.hasCutaway;
    dualMode=!!startDual&&spec.variants.length>=2;
    if(dualMode)for(const key of spec.sharedParams||[])memories[peerIdx][key]=activeParams[key];
  }

  function courseList() {
    const set = new Set();
    PILLARS.forEach(p => p.courses.forEach(c => set.add(c)));
    scenes.forEach(s => (s.courses || []).forEach(c => set.add(c)));
    return Array.from(set);
  }

  function renderStats() {
    const courses = courseList().length;
    $('top-stats').textContent = `${courses}과목 · ${scenes.length}장면`;
  }

  function renderHome() {
    const grid=$('pillar-grid'); grid.replaceChildren();
    for(const p of PILLARS){
      const spec=sceneMap.get(p.cover) || scenes.find(s=>s.pillar===p.id);
      if(!spec)continue;
      const targetHref = p.courses.length === 1
        ? '#course/' + encodeURIComponent(p.courses[0])
        : '#pillar/' + encodeURIComponent(p.id);
      const card=document.createElement('div');
      card.className='pillar-card';
      const chips = p.courses.map(c => {
        const cnt = scenes.filter(s => (s.courses || []).includes(c)).length;
        return `<a class="course-chip" href="#course/${encodeURIComponent(c)}">${c} (${cnt})</a>`;
      }).join('');
      card.innerHTML='<div class="home-text"><a class="home-title-link" href="'+targetHref+'"><h2>'+p.id+' <span>›</span></h2><p>'+p.desc+'</p></a><div class="home-courses">'+chips+'</div></div><a class="cover" href="'+targetHref+'"><img alt="'+p.id+' 3D 미리보기" hidden><span class="thumb-wait"></span></a>';
      grid.append(card); queueThumb(card.querySelector('img'),card.querySelector('.thumb-wait'),spec);
    }
    fillCards($('featured-cards'), FEATURED_IDS.map(id=>sceneMap.get(id)).filter(Boolean));
  }

  function queueThumb(imgEl, placeholderEl, spec) {
    if (engine && engine.thumbCache.has(spec.id)) {
      imgEl.src = engine.thumbCache.get(spec.id);
      imgEl.hidden = false;
      if (placeholderEl) placeholderEl.hidden = true;
      return;
    }
    thumbQueue.push({ imgEl, placeholderEl, spec });
    if (!thumbTimer) {
      thumbTimer = window.setTimeout(drainThumbQueue, 30);
    }
  }

  function drainThumbQueue() {
    thumbTimer = 0;
    if (!thumbQueue.length) return;
    const eng = initEngine();
    // Only capture when NOT competing with heavy drag, one model at a time
    let batch = 1;
    while (thumbQueue.length && batch > 0) {
      const job = thumbQueue.shift();
      if (!document.body.contains(job.imgEl)) continue;
      // Avoid overwriting live viewport canvas while user is viewing a scene
      if (!$('view-scene').hidden) {
        thumbQueue.unshift(job);
        break;
      }
      const url = eng.captureThumb(job.spec);
      if (eng.unavailable && job.placeholderEl) job.placeholderEl.textContent='2D 도해로 보기';
      if (url) {
        job.imgEl.src = url;
        job.imgEl.hidden = false;
        if (job.placeholderEl) job.placeholderEl.hidden = true;
      }
      batch--;
    }
    if (thumbQueue.length && $('view-scene').hidden) {
      thumbTimer = window.setTimeout(drainThumbQueue, 85);
    }
  }

  function ensureObserver() {
    if (thumbObserver) return thumbObserver;
    if (!('IntersectionObserver' in window)) return null;
    thumbObserver = new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (en.isIntersecting) {
          const el = en.target;
          thumbObserver.unobserve(el);
          const id = el.dataset.thumbId;
          const spec = sceneMap.get(id);
          if (spec) {
            queueThumb(el.querySelector('img'), el.querySelector('.thumb-wait'), spec);
          }
        }
      });
    }, { rootMargin: '160px' });
    return thumbObserver;
  }

  function fillCards(container, list) {
    container.innerHTML = '';
    const obs = ensureObserver();
    if (!list.length) {
      container.innerHTML = `<div class="side-card" style="grid-column:1/-1;text-align:center;color:var(--muted)">조건에 맞는 장면이 없습니다. 검색어를 줄이거나 필터를 초기화해 보세요.</div>`;
      return;
    }
    list.forEach(spec => {
      const a = document.createElement('a');
      a.className = 'card';
      a.href = '#' + spec.id;
      if (activeSpec && activeSpec.id === spec.id) a.setAttribute('aria-current', 'page');
      const hasCmp = spec.variants.length >= 2;
      a.innerHTML = `
        <div class="card-thumb" data-thumb-id="${spec.id}">
          <span class="thumb-wait">3D 렌더 준비 중</span>
          <img alt="${spec.title} 3D 미리보기" hidden>
          <span class="thumb-tag">${(spec.courses || [])[0] || spec.pillar}</span>
          ${hasCmp ? `<span class="thumb-cmp">⇄ 실시간 비교</span>` : ''}
        </div>
        <div class="card-body">
          <div class="card-meta"><span>${spec.pillar}</span><span class="unit">${window.SVG2D.fmtMathHtml(spec.unit || '')}</span></div>
          <div class="card-title">${window.SVG2D.fmtMathHtml(spec.title)}</div>
          <div class="card-q">${window.SVG2D.fmtMathHtml(spec.question)}</div>
        </div>`;
      container.appendChild(a);
      const thumbWrap = a.querySelector('.card-thumb');
      if (obs) obs.observe(thumbWrap);
      else queueThumb(thumbWrap.querySelector('img'), thumbWrap.querySelector('.thumb-wait'), spec);
    });
  }

  function populateFilters() {
    const fp = $('flt-pillar');
    fp.innerHTML = `<option value="">전체 영역 (${PILLARS.length})</option>` +
      PILLARS.map(p => `<option value="${p.id}">${p.id}</option>`).join('');
    const fc = $('flt-course');
    const cs = courseList();
    fc.innerHTML = `<option value="">전체 과목 (${cs.length})</option>` +
      cs.map(c => `<option value="${c}">${c}</option>`).join('');
  }

  function applyCatalogFilter() {
    const pv = $('flt-pillar').value;
    const cv = $('flt-course').value;
    const q = $('flt-search').value.trim().toLowerCase();
    const list = scenes.filter(s => {
      if (pv && s.pillar !== pv && !(s.courses || []).some(c => COURSE_TO_PILLAR[c] === pv)) return false;
      if (cv && !(s.courses || []).includes(cv)) return false;
      if (q) {
        const hay = [
          s.id, s.title, s.enTitle || '', s.pillar, s.unit || '',
          ...(s.courses || []), s.question,
          ...(s.variants || []).map(v => v.label),
          ...(s.parts || []).map(p => p.name)
        ].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    filtered=list;
    $('banner-start').disabled=!list.length;
    catalogHash=location.hash;
    const banner=$('course-banner');
    banner.hidden=!(cv || pv);
    if(cv){
      $('banner-title').textContent=cv;
      $('banner-desc').textContent=COURSE_DESC[cv]||'';
      $('banner-pillar').textContent=COURSE_TO_PILLAR[cv]||'과목별 도감';
    } else if(pv){
      const pi = PILLARS.find(x => x.id === pv);
      $('banner-title').textContent=pv;
      $('banner-desc').textContent=pi?.desc||'';
      $('banner-pillar').textContent='영역별 도감';
    }
    $('top-sub').textContent=cv||pv||'전체 도감';
    const snap={catalog:true,hash:catalogHash,pillar:pv,course:cv,q:$('flt-search').value,scroll:catalogScroll};
    history.replaceState(snap,'');
    $('flt-count').textContent=list.length+'개 장면';
    fillCards($('catalog-cards'),list);
    $('banner-start').onclick=()=>{if(list[0])location.hash='#'+list[0].id};
  }

  function showView(name) {
    $('view-home').hidden = name !== 'home';
    $('view-catalog').hidden = name !== 'catalog';
    $('view-scene').hidden = name !== 'scene';
    $('nav-prev').hidden = name !== 'scene';
    $('nav-next').hidden = name !== 'scene';
    window.scrollTo(0, 0);
  }

  function openHome() {
    activeSpec=null;filtered=null;catalogHash='';catalogScroll=0;
    playing = false;
    $('top-sub').textContent = '';
    document.title = '기계공학 3D 원리 도감';
    showView('home');
    renderHome();
    if (thumbQueue.length && !thumbTimer) thumbTimer = window.setTimeout(drainThumbQueue, 40);
  }

  function openCatalog(courseName, pillarName) {
    activeSpec=null;playing=false;
    const restore=history.state?.catalog && history.state.hash===location.hash ?history.state:null;
    const back=catalogHash===location.hash && filtered!==null;
    activeCourseFilter=courseName||'';
    const activePillarFilter=pillarName||'';
    if(!back){
      $('flt-pillar').value=restore?.pillar||activePillarFilter;
      $('flt-course').value=restore?.course||activeCourseFilter;
      $('flt-search').value=restore?.q||'';
      catalogScroll=restore?.scroll||0;
    }
    document.title=(activeCourseFilter||activePillarFilter||'전체 도감')+' · 기계공학 3D 원리 도감';
    showView('catalog');applyCatalogFilter();
    window.scrollTo(0,catalogScroll);
    if(thumbQueue.length&&!thumbTimer)thumbTimer=setTimeout(drainThumbQueue,40);
  }

  function openScene(spec, startDual) {
    const eng = initEngine();
    if(!$('view-catalog').hidden)catalogScroll=window.scrollY;
    if(activeSpec!==spec){eng.setSelectedPart(null);eng.showLabels=true;eng.useOrtho=false}
    $('part-toast').hidden=true;
    $('caption-b').hidden=true;
    setMarkup($('caption-b'),'');
    activeSpec=spec;
    prepare(spec,startDual);
    progress = 0;
    playing = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    lastFrameTs = 0;

    showView('scene');
    document.title = `${window.SVG2D.fmtPlainMath(spec.title)} · 기계공학 3D 원리 도감`;
    const primaryCourse = (spec.courses || [])[0] || spec.pillar;
    $('top-sub').textContent = primaryCourse;

    $('sc-crumb').innerHTML =
      `<a href="#">홈</a> <span>›</span> ` +
      `<a href="#course/${encodeURIComponent(primaryCourse)}">${primaryCourse}</a>` +
      (spec.unit ? ` <span>›</span> <span style="color:var(--muted)">${spec.unit}</span>` : '');
    setMarkup($('sc-title'), window.SVG2D.fmtMathHtml(spec.title));
    $('sc-en').textContent = spec.enTitle || '';
    setMarkup($('sc-question'), window.SVG2D.fmtMathHtml(spec.question));

    // Variants
    const vw = $('sc-variants');
    vw.innerHTML = '';
    spec.variants.forEach((v, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.innerHTML = '<span class="m-lbl">' + window.SVG2D.fmtMathHtml(example(v)+v.label) + '</span>';
      b.setAttribute('aria-pressed', String(i === activeVariantIdx));
      b.onclick=()=>{$('info-a-wrap').open=false;choose(i,dualMode,true)};
      vw.appendChild(b);
    });
    vw.hidden = spec.variants.length < 2;

    $('btn-compare').hidden=spec.variants.length<2;refreshVariantButtons();
    $('btn-cutaway').hidden = !spec.hasCutaway;
    $('btn-cutaway').setAttribute('aria-pressed', String(cutaway));
    $('btn-labels').setAttribute('aria-pressed', String(eng.showLabels));
    $('btn-proj').setAttribute('aria-pressed', String(eng.useOrtho));

    rebuildParamsUI();
    $('info-a-wrap').open = false;

    const context=filtered?.includes(spec);
    const list=context?filtered:scenes.filter(s=>s.courses[0]===primaryCourse);
    const idx=list.indexOf(spec);
    for(const [dir,other] of [['prev',list[idx-1]],['next',list[idx+1]]]){
      for(const loc of ['nav','bot']){
        const b=$(loc+'-'+dir);
        b.disabled=!other;
        b.onclick=other?()=>location.hash='#'+other.id:null;
        if(loc==='bot')b.textContent=other?(dir==='prev'?'‹ ':'')+window.SVG2D.fmtPlainMath(other.title)+(dir==='next'?' ›':''):(dir==='prev'?'첫 주제':'마지막 주제');
      }
    }
    $('bot-catalog').onclick=()=>{location.hash=context?catalogHash:'#course/'+encodeURIComponent(primaryCourse)};
    $('bot-catalog').textContent=context?'목록으로 돌아가기':primaryCourse+' 목차';
    eng.setCameraFromSpec(spec);remount();
  }

  function refreshLesson(){
    const steps=$('sc-steps');
    steps.replaceChildren();
    stagesFor(activeVariantIdx).forEach(st=>{
      const b=document.createElement('button');
      b.type='button';
      b.onclick=()=>{progress=st.at;lastFrameTs=0;syncUIAndRender()};
      steps.appendChild(b);
    });
    const v=activeSpec.variants[activeVariantIdx], peer=activeSpec.variants[peerIdx];
    const info={...activeSpec.info,...v.info}, other={...activeSpec.info,...peer.info};
    for(const [id,k] of Object.entries({mech:'mechanism',pit:'pitfall',q:'checkQ',a:'checkA',assump:'assumptions'})){
      const a=info[k]||'', b=other[k]||'';
      const combined=dualMode&&a!==b?'A · '+a+'\nB · '+b:a;
      setMarkup($('info-'+id), window.SVG2D.fmtMathHtml(combined));
    }
    const links=new Map([...(info.refs||[]),...(dualMode?other.refs||[]:[])]);
    $('info-refs').replaceChildren(...Array.from(links,([title,url])=>{
      const link=document.createElement('a');
      link.href=url;link.textContent=title+' ↗';link.target='_blank';link.rel='noopener noreferrer';
      return link;
    }));
  }
  function refreshVariantButtons(){
    $('btn-compare').setAttribute('aria-pressed',String(dualMode));
    $('btn-compare').textContent=dualMode?'비교 닫기':'나란히 비교';
    Array.from($('sc-variants').children).forEach((b,i)=>b.setAttribute('aria-pressed',String(i===activeVariantIdx)));
    const peer=$('peer');
    peer.hidden=!dualMode||activeSpec.variants.length<3;
    peer.replaceChildren();
    activeSpec.variants.forEach((v,i)=>{
      if(i!==activeVariantIdx)peer.add(new Option('B · '+window.SVG2D.fmtPlainMath(example(v)+v.label),String(i)));
    });
    peer.value=String(peerIdx);
    peer.onchange=()=>{peerIdx=+peer.value;choose(activeVariantIdx,true,true)};
    $('view-scene').classList.toggle('compare',dualMode);
  }
  function setParameter(i,key,val){
    const p=memories[i], previous=p[key];
    p[key]=val;
    if(dualMode&&shared(key))memories[peerIdx][key]=val;
    const resolved=dualMode?i:(activeSpec.resolveVariant?.(p,i)??i);
    if(resolved!==i){
      const saved={...p};
      p[key]=previous;
      Object.assign(memories[resolved],saved);enterVariant(resolved);refreshVariantButtons();
      // Keep the range element alive during a drag across a transition.
      document.querySelectorAll('#param-list input').forEach(el=>el.dataset.idx=String(resolved));
      remount();
    }else if(activeSpec.rebuildOnParam)remount();
    else syncUIAndRender();
  }
  function rebuildParamsUI(){
    const pl=$('param-list'); pl.replaceChildren();
    const defs=activeSpec.params||[];
    const add=(pd,i,pane)=>{
      const v=activeSpec.variants[i];
      if(v.hiddenParams?.includes(pd.key))return;
      const [lo,hi]=(dualMode&&v.compareLimits?.[pd.key])||v.paramLimits?.[pd.key]||[pd.min,pd.max];
      const unit=v.paramUnits?.[pd.key]??pd.unit;
      const val=Math.min(hi,Math.max(lo,memories[i][pd.key]));
      memories[i][pd.key]=val;
      const d=Math.min(6,Math.max(...[lo,hi,pd.step,val].map(n=>(String(Number(n.toFixed(6))).split('.')[1]||'').length)));
      const suffix=(pane==='B'?'b-':'')+pd.key;
      const row=document.createElement('div');
      row.className='param-row';row.dataset.pane=pane;
      const name=(pane?pane+' · ':'')+(v.paramLabels?.[pd.key]||pd.label);
      const label=document.createElement('label'),value=document.createElement('b'),inp=document.createElement('input');
      label.innerHTML='<span class="m-lbl">'+window.SVG2D.fmtMathHtml(name)+'</span>';label.htmlFor=inp.id='prng-'+suffix;
      value.id='pval-'+suffix;label.append(value);
      inp.type='range';inp.min=lo;inp.max=hi;
      const f=10**d, gcd=(x,y)=>y?gcd(y,x%y):x;
      inp.step=gcd(gcd(Math.round(pd.step*f),Math.round((val-lo)*f)),Math.round((hi-lo)*f))/f;
      inp.value=val;inp.dataset.idx=i;inp.dataset.key=pd.key;inp.dataset.scope=pane;
      const show=()=>{setMarkup(value,'<span class="m-lbl">'+window.SVG2D.fmtMathHtml(Number(inp.value).toFixed(d)+(unit&&unit!=='—'?' '+unit:''))+'</span>')};
      show();inp.oninput=()=>{show();setParameter(+inp.dataset.idx,pd.key,+inp.value)};
      row.append(label,inp);pl.append(row);
    };
    for(const d of defs){
      if(!dualMode||shared(d.key))add(d,activeVariantIdx,dualMode?'공통':'');
      else {add(d,activeVariantIdx,'A');add(d,peerIdx,'B')}
    }
    $('params-card').hidden=!pl.children.length;
  }
  function remount(){
    if(!activeSpec||!engine)return;
    const a=stateFor(activeVariantIdx),b=dualMode?stateFor(peerIdx):null;
    const v=activeSpec.variants;
    const canCut=hasCut(activeVariantIdx)||(dualMode&&hasCut(peerIdx));
    $('btn-cutaway').hidden=!canCut;
    $('btn-cutaway').setAttribute('aria-pressed',String(canCut&&cutaway));
    $('btn-cutaway').textContent='단면 절개'+(dualMode&&canCut&&hasCut(activeVariantIdx)!==hasCut(peerIdx)?(hasCut(activeVariantIdx)?' A':' B'):'');
    $('dual-labels').hidden=!dualMode;
    if(dualMode){
      const lblA='A · '+compactLabel(v[activeVariantIdx]);
      const lblB='B · '+compactLabel(v[peerIdx]);
      setMarkup($('dual-left-label'),window.SVG2D.fmtMathHtml(lblA));
      setMarkup($('dual-right-label'),window.SVG2D.fmtMathHtml(lblB));
      $('viewport-wrap').dataset.left=window.SVG2D.fmtPlainMath(lblA);
      $('viewport-wrap').dataset.right=window.SVG2D.fmtPlainMath(lblB);
    }
    $('param-list').classList.toggle('paired',dualMode);
    refreshLesson();
    const selected=engine.selectedPart;
    engine.setSelectedPart(null);
    engine.mount(activeSpec,a,b,dualMode);
    if(selected)engine.setSelectedPart(selected);
    syncUIAndRender();
  }

  function selectPart(partId) {
    if (!engine || !activeSpec) return;
    engine.setSelectedPart(partId);
    syncUIAndRender();
  }
  function displayParts(){
    const id=engine.selectedPart, parts=engine.availableParts||[];
    const pt=parts.find(p=>p.id===id);
    const toast=$('part-toast');
    toast.hidden=!pt;
    setMarkup(toast,pt?window.SVG2D.fmtMathHtml(pt.name+' · '+pt.role):'');
    const chips=$('parts-chips');
    setMarkup(chips,parts.map(p=>'<button type="button" data-part-id="'+esc(p.id)+'" aria-pressed="'+(id===p.id)+'"><span class="m-lbl">'+window.SVG2D.fmtMathHtml(p.name)+'</span></button>').join(''));
    chips.onclick=e=>{
      const b=e.target.closest('[data-part-id]');
      if(b)selectPart(b.dataset.partId===engine.selectedPart?null:b.dataset.partId);
    };
  }

  function stageIndexAt(stages, p) {
    let idx = 0;
    for (let i = 0; i < stages.length; i++) {
      if (p >= stages[i].at - 1e-6) idx = i;
    }
    return idx;
  }

  const esc=window.SVG2D.esc, fmtMath=window.SVG2D.fmtMathHtml, fmtSvg=window.SVG2D.fmtSvgMath;
  function setMarkup(node,html){
    if(node._content===html)return;
    node._content=html;node.innerHTML=html;
  }
  function diagram(state,id){
    const s=fmtSvg(activeSpec.render2D?.(state)||'');
    // IDs must be unique when both drawings use the same pattern names.
    const html=id==='diagram-b'?s.replace(/id="([^"]+)"/g,'id="right-$1"').replace(/url\(#/g,'url(#right-'):s;
    setMarkup($(id),html);
  }
  function stage(state){
    const dynamic=activeSpec.stageAt?.(state);
    const stages=stagesFor(state.variantIndex);
    const index=dynamic?.index??stageIndexAt(stages,state.p);
    const st=stages[index]||stages.at(-1);
    const rawTarget=dynamic?.target??st.target;
    const ro=activeSpec.readout?.(state)||'';
    const readouts=Array.isArray(ro)?ro:[[ '', String(ro) ]];
    return {index,total:stages.length,title:valueOf(dynamic?.title||st.title,state),desc:valueOf(dynamic?.desc||st.desc,state),target:typeof rawTarget==='function'?rawTarget(state):rawTarget,readouts};
  }
  function readout(state,tag){
    const ro=activeSpec.readout?.(state)||'';
    const entries=Array.isArray(ro)?ro:[['',ro]];
    return '<div class="row-readout">'+(tag?'<strong>'+tag+'</strong>':'')+
      entries.map(([k,v])=>'<span class="ro-item"><span class="k">'+fmtMath(k)+'</span><span class="v">'+fmtMath(v)+'</span></span>').join('')+'</div>';
  }
  function syncUIAndRender(){
    if(!activeSpec||!engine)return;
    const a=stateFor(activeVariantIdx), b=dualMode?stateFor(peerIdx):null;
    const s=stage(a),t=b?stage(b):null;
    $('seek-bar').value=Math.round(progress*1000);
    writeText($('btn-play'),playing?'❚❚':'▶');
    $('btn-play').setAttribute('aria-label',playing?'일시정지':progress===1?'처음부터 재생':'재생');
    writeText($('cap-step'),(s.index+1)+'/'+s.total);
    setMarkup($('cap-stage'),fmtMath(s.title));
    setMarkup($('cap-desc'),fmtMath(s.desc));
    const split=!!t&&(t.title!==s.title||t.desc!==s.desc);
    $('caption-b').hidden=!split;
    $('cap-stage').closest('.caption-pill').classList.toggle('a-only',split);
    if(split)setMarkup($('caption-b'),fmtMath('B · '+t.title+' · '+t.desc));
    else setMarkup($('caption-b'),'');
    const buttons=$('sc-steps').children;
    stagesFor(activeVariantIdx).forEach((st,i)=>{
      const title=i===s.index?s.title:valueOf(st.title,a);
      setMarkup(buttons[i],'<span class="m-lbl">'+fmtMath(title)+'</span>');
      buttons[i].setAttribute('aria-current',i===s.index?'step':'false');
    });
    setMarkup($('sc-readout'),readout(a,b?'A':'')+(b?readout(b,'B'):''));
    diagram(a,'diagram-2d');
    if(b)diagram(b,'diagram-b');
    $('diag-second').hidden=!b;
    writeText($('diagram-title'),(b?'A · ':'')+(activeSpec.liveDiagram?'현재 상태':'원리 도해'));
    engine.updateAndRender(a,b,s,t);
    displayParts();
    const legend=$('legend');
    const parts=engine.labelParts||[];
    legend.hidden=!parts.length||!engine.showLabels;
    if(!legend.hidden)setMarkup(legend,parts.map(p=>'<button data-part="'+esc(p.id)+'" aria-pressed="'+(engine.selectedPart===p.id)+'"><i>'+p.number+'</i><span class="m-lbl">'+fmtMath(p.name)+'</span></button>').join(''));
    if(playing)requestFrame();
  }
  function requestFrame(){
    if(!scheduled&&activeSpec)scheduled=requestAnimationFrame(tick);
  }
  function tick(ts){
    scheduled=0;
    if(!activeSpec||!engine)return;
    if(playing){
      if(lastFrameTs){
        const dt=Math.max(0,Math.min(.1,(ts-lastFrameTs)/1000));
        progress=Math.min(1,progress+dt*rate/playSpan(activeSpec));
        if(progress>=1){
          if($('loop').checked)progress=0;
          else playing=false;
        }
      }
      lastFrameTs=playing?ts:0;
    }
    syncUIAndRender();
  }

  function parseRoute() {
    const raw = (location.hash || '').replace(/^#/, '');
    if (!raw || raw === 'home') return openHome();
    if (raw === 'all') return openCatalog('');
    if (raw.startsWith('course/')) {
      let c = '';
      try { c = decodeURIComponent(raw.slice(7)); } catch (_) {}
      return openCatalog(c, '');
    }
    if (raw.startsWith('pillar/')) {
      let pv = '';
      try { pv = decodeURIComponent(raw.slice(7)); } catch (_) {}
      return openCatalog('', pv);
    }
    const parts = raw.split('/');
    const id = parts[0];
    const mode = parts[1] || '';
    if (id==='sheet-am-polymer') return openScene(sceneMap.get('binder-jetting'),mode==='compare');
    if (sceneMap.has(id)) return openScene(sceneMap.get(id), mode === 'compare');
    openHome();
  }

  function bindGlobal() {
    $('nav-home').onclick=$('btn-start-atlas').onclick=()=>{filtered=null;location.hash='#all'};
    $('btn-go-mfg').onclick=()=>location.hash='#course/'+encodeURIComponent('기계공작법');
    $('btn-go-me').onclick=()=>location.hash='#course/'+encodeURIComponent('기계요소설계');
    $('flt-pillar').onchange=()=>{catalogScroll=0;applyCatalogFilter()};
    $('flt-course').onchange=()=>{catalogScroll=0;applyCatalogFilter()};
    $('flt-search').oninput=()=>{catalogScroll=0;applyCatalogFilter()};
    $('legend').onclick=e=>{const b=e.target.closest('[data-part]');if(b)selectPart(b.dataset.part===engine.selectedPart?null:b.dataset.part)};
    $('diagram-jump').onclick=()=>$('diagram-title').scrollIntoView({block:'center'});
    $('back-model').onclick=()=>$('viewport-wrap').scrollIntoView({block:'center'});

    $('btn-play').onclick=()=>{if(progress===1)progress=0;playing=!playing;lastFrameTs=0;syncUIAndRender()};
    $('btn-replay').onclick = () => { progress = 0; playing = true; lastFrameTs = 0; syncUIAndRender(); };
    $('btn-rate').onclick = () => {
      const rates = [1, 0.75, 0.5, 1.5, 2];
      rate = rates[(rates.indexOf(rate) + 1) % rates.length];
      $('btn-rate').textContent = `${rate}×`;
    };
    $('seek-bar').oninput = e => {
      progress = Number(e.target.value) / 1000;
      playing=false;lastFrameTs=0;
      syncUIAndRender();
    };
    $('btn-compare').onclick=()=>choose(activeVariantIdx,!dualMode);
    $('btn-cutaway').onclick = () => {
      cutaway = !cutaway;
      $('btn-cutaway').setAttribute('aria-pressed', String(cutaway));
      remount();
    };
    $('btn-labels').onclick = () => {
      const eng = initEngine();
      eng.showLabels = !eng.showLabels;
      $('btn-labels').setAttribute('aria-pressed', String(eng.showLabels));
      syncUIAndRender();
    };
    $('btn-proj').onclick = () => {
      const eng = initEngine();
      eng.useOrtho = !eng.useOrtho;
      $('btn-proj').setAttribute('aria-pressed', String(eng.useOrtho));
      syncUIAndRender();
    };
    $('btn-reset').onclick = () => {
      if (engine && activeSpec) { engine.setCameraFromSpec(activeSpec); syncUIAndRender(); }
    };

    window.addEventListener('hashchange', parseRoute);
    window.addEventListener('resize', () => {
      if (activeSpec && engine) {
        engine.clearHudCaches?.();
        const lab = $('atlas-lab');
        if (!lab || !lab.hidden) syncUIAndRender();
      }
    });
  }

  // Test hook for automated verification
  window.__ATLAS_DEBUG__ = {
    getState: () => ({
      activeId: activeSpec ? activeSpec.id : null,
      progress, playing, dualMode, cutaway, activeVariantIdx,
      selectedPart: engine ? engine.selectedPart : null,
      params: Object.assign({}, activeParams)
    }),
    setProgress: p => { playing = false; progress = Math.max(0, Math.min(1, p)); syncUIAndRender(); },
    setDual: flag=>choose(activeVariantIdx,flag),
    setLabels: flag => { const eng = initEngine(); eng.showLabels = !!flag; $('btn-labels').setAttribute('aria-pressed', String(flag)); syncUIAndRender(); },
    setCutaway: flag => { cutaway = !!flag; $('btn-cutaway').setAttribute('aria-pressed', String(cutaway)); remount(); },
    setVariant: i=>choose(i),
    setParam: (k,v)=>{setParameter(activeVariantIdx,k,v);rebuildParamsUI()},
    getSides: ()=>[stateFor(activeVariantIdx),dualMode?stateFor(peerIdx):null],
    setCamera:(yaw,pitch,dist)=>{initEngine().setCameraAngles(yaw,pitch,dist);syncUIAndRender()},
    getCanvasBox: () => {
      const c = $('gl-canvas');
      return { w: c.width, h: c.height };
    }
  };

  window.addEventListener('DOMContentLoaded', () => {
    scenes.sort((a,b)=>COURSE_ORDER.indexOf(a.courses[0])-COURSE_ORDER.indexOf(b.courses[0])||((parseInt(a.unit)||0)-(parseInt(b.unit)||0)));
    populateFilters();
    renderStats();
    bindGlobal();
    parseRoute();

  });
})();
