(function(){
  const meta={
    film:['필름 성형','팽창비는 예시입니다. D는 고화된 관의 지름입니다.','P1rGZfVhMEg','실사',23,65],
    lathe:['나사 가공','한 번의 절삭을 나타냅니다. 간격은 모형 치수입니다.','nb-7MRCRXIY','실사',1165],
    mill:['밀링 비교','한 날의 경로를 확대했습니다. 하향에서는 새 소재로 시작합니다.','GH3i7YXpaV0','실사',173,402],
    hob:['기어 호빙','한 줄 호브와 이 16개를 사용한 근사 모형입니다.','kWurSpeVwu4','실사',462],
    wear:['공구 마멸','절삭 시간을 압축하고 마멸을 크게 그린 단면 모형입니다.','xm5ISjt7ONI','사진 강의',457,562],
    extrude:['직접 압출','다이는 미리 채워져 있고 소재의 부피는 일정합니다.','Bc7o_sEdX8U','단면 해설',44,62]
  };
  const T=window.THREE, $=id=>document.getElementById(id);
  const renderer=new T.WebGLRenderer({canvas:$('view'),alpha:true,antialias:true,preserveDrawingBuffer:true});
  renderer.setPixelRatio(Math.min(2,devicePixelRatio));
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(27,1,.035,140);
  scene.add(new T.HemisphereLight(0xffffff,0xbad0e4,2.0));
  function light(color,intensity,x,y,z){
    const l=new T.DirectionalLight(color,intensity);l.position.set(x,y,z);scene.add(l);
  }
  light(0xfff6ec,2.32,4,8,5);light(0xe6f8ff,1.16,-4,5,-4);
  const V=a=>new T.Vector3(...a),cache=new Map();
  const two=n=>('0'+n).slice(-2),clock=n=>two(Math.floor(n/60))+':'+two(Math.floor(n%60));
  let width,height,name,demo,home,t=0,running=false,wide=false,previous=performance.now(),last,side=0;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  function button(parent,label,fn){
    const b=document.createElement('button');b.textContent=label;b.onclick=fn;$(parent).append(b);return b;
  }
  const press=(node,on)=>{if(node.getAttribute('aria-pressed')!==String(on))node.setAttribute('aria-pressed',on)};
  const put=(id,label)=>{if($(id).textContent!==label)$(id).textContent=label};
  for(const [id,[label]] of Object.entries(meta)){
    const b=button('nav',label,()=>select(id,!reduce));b.dataset.name=id;
  }
  function select(id,play=false){
    if(!Object.hasOwn(meta,id))id='film';
    if(demo)scene.remove(demo.root);
    name=id;
    if(!cache.has(id))cache.set(id,demos[id]());
    demo=cache.get(id);scene.add(demo.root);home=demo.update(0);
    side=0;
    for(const b of $('nav').children)press(b,b.dataset.name===id);
    $('steps').replaceChildren();
    demo.steps.forEach(({at,label},i)=>{
      const b=button('steps',label,()=>{side=0;seek(at,running)});
      const n=document.createElement('b');n.textContent=two(i+1);b.prepend(n);
    });
    const [title,note,video,type,...times]=meta[id];
    put('note',note);$('ref').replaceChildren(document.createTextNode(type));
    for(const seconds of times){
      const link=document.createElement('a');
      link.href='https://www.youtube.com/watch?v='+video+'&t='+seconds+'s';
      link.textContent=clock(seconds)+' ↗';link.target='_blank';link.rel='noreferrer noopener';
      link.title=title+' · '+type+' 영상 열기';$('ref').append(link);
    }
    seek(0,play);
  }
  function pin(v){
    const p=V(v.anchor).project(camera),x=width*(p.x+1)/2,y=height*(1-p.y)/2;
    $('pin').hidden=Math.abs(p.x)>.98||Math.abs(p.y)>.975||p.z>1||p.z< -1;
    if($('pin').hidden)return;
    put('tag',v.tag);
    const w=$('tag').offsetWidth,h=$('tag').offsetHeight;
    side=v.phase%2===0?1:-1;
    if(name==='wear'||name==='hob'||name==='lathe')side=-1;
    if(name==='film'||name==='extrude')side=1;
    if(x>width*.70||x<width*.30)side=x>width*.5?-1:1;
    if(name==='wear'&&v.phase>=2)side=-1;
    const gap=Math.min(width*.135,123),dy=y<height*.26?1:-1;
    const tx=Math.max(6,Math.min(width-6-w,x+side*gap-(side<0?w:0)));
    const ty=Math.max(6,Math.min(height-6-h,y+dy*Math.min(62,height*.142)-h/2));
    const dx=tx+(side<0?w-3:3)-x,dh=ty+h/2-y;
    for(const id of ['dot','wire'])Object.assign($(id).style,{left:x+'px',top:y+'px'});
    Object.assign($('tag').style,{left:tx+'px',top:ty+'px'});
    Object.assign($('wire').style,{width:Math.hypot(dx,dh)+'px',transform:'rotate('+Math.atan2(dh,dx)+'rad)'});
  }
  function draw(){
    const v=demo.update(t),cam=wide?home:v;
    const target=V(cam.target),dir=V(cam.pos).sub(target).normalize();
    const scale=Math.max(1,1.32/camera.aspect)*(wide&&name==='extrude'?1.48:1);
    if(wide&&name==='extrude')target.x=.15;
    camera.position.copy(target).addScaledVector(dir,.5*cam.span*scale/Math.tan(camera.fov*Math.PI/360));
    camera.lookAt(target);renderer.render(scene,camera);pin(v);
    put('phase',meta[name][0]+'  ·  '+(v.phase+1)+' / 4');put('title',v.title);put('desc',v.text);put('value',v.value);
    put('status',t>=1?'재생 끝':v.hold?'멈춰서 보기':running?'재생 중':'일시 정지');
    $('status').classList.toggle('hold',!!v.hold);
    put('play',running?'일시 정지':t>=1?'다시 재생':'재생');
    $('seek').value=Math.round(t*1000);put('clock',clock(t*demo.duration)+' / '+clock(demo.duration));
    [...$('steps').children].forEach((b,i)=>press(b,i===v.phase));
    last=v;
  }
  function size(){
    width=$('stage').clientWidth;height=$('stage').clientHeight;
    if(width<=0||height<=0)return;
    renderer.setSize(width,height,false);
    camera.aspect=width/height;camera.updateProjectionMatrix();if(demo)draw();
  }
  function seek(at,play=false){
    t=Math.max(0,Math.min(1,at));running=!!play&&t<1;previous=performance.now();draw();
  }
  function mode(fixed){wide=fixed;press($('wide'),wide);press($('follow'),!wide);draw()}
  $('wide').onclick=()=>mode(true);$('follow').onclick=()=>mode(false);
  $('play').onclick=()=>seek(t===1?0:t,!running);$('reset').onclick=()=>seek(0,running);
  $('seek').oninput=e=>{side=0;seek(+e.target.value/1000)};
  document.addEventListener('keydown',e=>{
    if(e.code==='Space'&&!e.target.closest('button,input,select,a')){e.preventDefault();$('play').click()}
  });
  function loop(now){
    if(running&&!document.hidden){
      t=Math.min(1,t+Math.min(180,Math.max(0,now-previous))*0.68*Number($('speed').value)/(demo.duration*1000));
      if(t>=1)running=false;draw();
    }
    previous=now;requestAnimationFrame(loop);
  }
  size();select(location.hash.slice(1),!reduce);new ResizeObserver(size).observe($('stage'));
  addEventListener('hashchange',()=>select(location.hash.slice(1),!reduce));
  window.review={select,seek,info:()=>({t,running,name,duration:demo.duration,...last})};
  requestAnimationFrame(loop);
})();
