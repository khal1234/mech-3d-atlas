"""Offline cross-edition tests. No network and no writes to the previous edition."""
import json,io,hashlib,sys
from pathlib import Path
from capture import contact,Image,sync_playwright
from collections import defaultdict
R=Path('references')
def read(f):return f.read_text('utf8')
H=Path('기계공학-3D-도감-통합판.html').resolve()
out=Path('atlas-proof')
out.mkdir(exist_ok=True)
X=json.loads(read(R/'catalog.json'))['items']
lookup={l.split('|')[0]:l.split('|')[2] for l in read(R/'source-01.txt').splitlines()}
first={}
for line in read(R/'expansion-sources.txt').splitlines():
 sec,title,note,url=line.split('|');first.setdefault(sec,url)
for n,line in enumerate(read(R/'expansion.txt').splitlines(),1):
 if n==29:continue
 k=f'x{n}';X[k]={'id':f'explore-{n:02}','variants':[0,1,2] if n==12 else [0,1]};lookup[k]=first[line.split('|')[1]]
assert len(X)==97 and sum(len(z['variants']) for z in X.values())==200
demos={'11':'extrude','16':'film','20':'wear','21':'lathe','23':'mill','24':'hob'}
stops={'11':.47,'16':.67,'20':.72,'21':.57,'23':.27,'24':.45}
vid=defaultdict(list)
for f in sorted(R.glob('[0-9]*.txt')):
 for row in read(f).splitlines():
  ids,kind,v,t,memo=row.split('|')
  if kind=='보':continue
  for n in ids.split(','):vid[n].extend('https://www.youtube.com/watch?v='+v+'&t='+s+'s' for s in t.split(','))
short='--smoke' in sys.argv
import time
from PIL import ImageDraw
start=time.monotonic()
focus_frames=[];focus_records=[]
def capture_focus(k,i):
 state=ev("""()=>{const s=db.getState();
   const cap=q('#cap-stage'),note=q('#cap-desc');
   return {shot:s.shot,view:s.view,title:cap.textContent,note:note.textContent,
    width:note.clientWidth,overflow:note.clientHeight+2<note.scrollHeight&&getComputedStyle(note).overflow==='hidden'}
 }""")
 shot=state['shot']
 assert shot and state['title']==shot[-2] and state['note']==shot[-1] and not state['overflow'],(k,i,state)
 assert 0<=shot[0]<shot[1]<shot[2]<=1 and shot[3]>1,(k,i,state)
 tile=snap(pg.locator('#gl-canvas'))
 tile.thumbnail((436,240))
 img=Image.new('RGB',(436,240),'#e9eef4')
 img.paste(tile,((436-tile.width)//2,(240-tile.height)//2))
 ctx=ImageDraw.Draw(img)
 ctx.rectangle((0,0,47,15),fill='#122c43')
 ctx.text((6,1),k+' / '+str(i+1),fill='white')
 focus_frames.append(img);focus_records.append([k,i,state])
 if len(focus_frames)==10:
  if not short:contact(focus_frames,2,436,out/('focus-%02d.png'%(len(focus_records)//10)))
  focus_frames.clear()
errors=[]
stats=[]
def snap(loc):return Image.open(io.BytesIO(loc.screenshot(timeout=45000))).convert('RGB')
with sync_playwright() as pw:
 digest=hashlib.sha256(H.read_bytes()).hexdigest()
 def new_session(w,scale=.8):
  assert hashlib.sha256(H.read_bytes()).hexdigest()==digest
  b=pw.chromium.launch(channel='msedge',headless=True,args=['--disable-audio-output','--mute-audio']+['--enable-unsafe-swiftshader','--disable-background-networking','--disable-extensions','--disable-component-update','--renderer-process-limit=1','--num-raster-threads=1','--disable-gpu-shader-disk-cache'])
  pg=b.new_page(offline=True,device_scale_factor=scale,viewport={'width':w,'height':940},reduced_motion='reduce')
  pg.set_default_timeout(60000)
  pg.on('pageerror',lambda e:errors.append(str(e)[:180]))
  pg.goto(H.as_uri()+'#'+X['1']['id'])
  ev=pg.evaluate
  assert not errors,errors
  print('ready',round(time.monotonic()-start),pg.evaluate("!!window.__ATLAS_DEBUG__"),flush=True)
  ev("""()=>{window.db=__ATLAS_DEBUG__;window.q=s=>document.querySelector(s);
  window.go=id=>{history.replaceState(null,'','#'+id);window.dispatchEvent(new Event('hashchange'))};
  window.problems=()=>{const r=[...document.querySelectorAll('#hud-svg g[data-label] circle')].map(c=>c.getBoundingClientRect()).filter(r=>r.width);
  const uiTxt=[...document.querySelectorAll('#sc-title,#sc-question,#stage-caption,#sc-readout,#parts-chips,#legend,#param-list,#info-mech,#info-pit,#info-q,#info-a,#info-assump,#diagram-2d,#hud-svg')].map(e=>e.textContent||'').join(' ');
  return {overflow:document.documentElement.scrollWidth>innerWidth+1,
  bad:[...document.querySelectorAll('#diagram-2d svg,#diagram-b svg')].some(m=>/NaN|Infinity|undefined/.test(m.outerHTML)),
  rawSub:/(?<![A-Za-z0-9_])([A-Za-zα-ωΑ-ΩΔστρμθηφψωλκϵε]{1,3})_([A-Za-zα-ωΑ-Ω0-9∞+-]+)/.test(uiTxt),
  collide:r.some((a,i)=>r.slice(i+1).some(z=>Math.hypot(z.x-a.x,z.y-a.y)<21))}}}""")
  return b,pg,ev
 b=None
 def visit(k):
  x=X[k]
  state=ev("""id=>{go(id);const active=db.getState().activeId;
    return [active,ATLAS.sceneMap.get(active).variants.length,
       [...document.querySelectorAll('#video-list a')].map(z=>z.getAttribute('href')),
       q('#observations').hidden,q('#investigate').hidden,q('#mode-row').hidden]}""",x['id'])
  assert state==[x['id'],len(x['variants']),vid[k],not vid[k],not vid[k],k not in demos],(k,state)
  assert not errors,errors
 def guided(k,w):
  pg.wait_for_function("()=>!!document.querySelector('#guided-stage iframe')?.contentWindow?.review")
  f=pg.locator('#guided-stage iframe').element_handle().content_frame()
  assert f.evaluate('review.info().name')==demos[k]
  f.evaluate('t=>review.seek(t)',stops[k])
  z=f.evaluate("""()=>[innerWidth,document.documentElement.scrollWidth,innerHeight,document.documentElement.scrollHeight,review.info().tag]""")
  if z[0]+1<z[1] or z[2]+1<z[3]:errors.append((k,w,z))
  if short:print(w,k,z,flush=True)
  assert not ev('db.getState().playing')
  im=snap(pg.locator('#guided-stage'))
  pg.locator('#lab-mode').click()
  assert ev("!q('#guided-stage iframe')&&!q('#atlas-lab').hidden")
  assert ev("q('#gl-canvas').width>200")
  return im
 def capture_notes(w):
  visit('16');pg.locator('#investigate summary').click()
  im=snap(pg.locator('#observations'))
  assert im.width>=300 and im.height>=100 and not ev('problems().overflow'),im.size
  assert not errors and digest==hashlib.sha256(H.read_bytes()).hexdigest()
  im.save(out/f'notes-{w}.png')
  print('notes',w,im.size,digest)
 if '--mobile-notes' in sys.argv:
  b,pg,ev=new_session(390,1)
  capture_notes(390)
  b.close()
  sys.exit(0)
 for w in [1280,768,390]:
  count=0
  guided_tiles=[];tiles=[];names=[]
  for k,x in X.items():
   if short and k not in ('16','20','21','8','x1','x20','x25','x35'):continue
   if count%(10 if w==1280 else 18)==0:
    if b:b.close()
    b,pg,ev=new_session(w)
   count+=1
   visit(k)
   if k in demos:guided_tiles.append(guided(k,w))
   if w==1280:
    for i,v in enumerate(x['variants']):
     states=ev("""i=>{
       db.setVariant(i);
       const {shot}=db.getState();if(!shot)throw Error('missing camera plan');
       if(!db.getState().directing)q('#btn-focus').click();
       return [0,.25,.56,.87,1,shot[1]].map(t=>{
          db.setProgress(t);
          return [t,problems(),db.getState().view]
       })
     }""",i)
     assert states[0][2]==states[4][2],(k,i,'view did not return')
     for idx,(t,check,view) in enumerate(states):
      if any(check.values()):errors.append([w,k,i,t,check])
      if idx<5:stats.append([w,k,i,t,check])
      else:capture_focus(k,i)
    if short:print('tested',k,round(time.monotonic()-start),flush=True)
    if k=='59':
     ev('()=>{db.setVariant(1);db.setParam("lw",.9)}')
     series=[]
     for t in (.12,.45,.62,.95):
      ev('t=>db.setProgress(t)',t)
      series.append(snap(pg.locator('#gl-canvas')))
     if not short:contact(series,2,612,out/'params-59.png')
    if k in ('16','21'):
     pairs=[dict(air=.30,bur=1.5),dict(air=1,bur=3.5)] if k=='16' else [dict(pitch=1.5,passes=1),dict(pitch=4,passes=4)]
     samples=[]
     for pair in pairs:
      ev('args=>{db.setVariant(0);for(const [key,val] of Object.entries(args))db.setParam(key,val)}',pair)
      for t in ([.19,.54,.932] if k=='16' else [.46,.78,.92]):
       if k=='21': t=1+(t-1)/pair['passes']
       ev('t=>db.setProgress(t)',t)
       samples.append(snap(pg.locator('#gl-canvas')))
       check=ev('problems()')
       if any(check.values()):errors.append([k,pair,t,check])
     if not short:contact(samples,3,468,out/('params-'+k+'.png'))
     visit(k)
     if ev("!q('#guided-stage').hidden"):pg.locator('#lab-mode').click()
    # Compare at the point at which the paths separate.
    compare_at={'1':.73,'6':.37,'20':.37,'29':.81,'31':.75,'x1':.596,'x4':.85,'x5':.275,'x8':.915,'x11':.423,'x13':.536,'x28':.37}
    ev('p=>{db.setVariant(0);db.setDual(true);db.setProgress(p)}',compare_at.get(k,.59))
    assert ev('db.getState().dualMode')
    check=ev('problems()')
    if any(check.values()):errors.append([k,'compare',check])
    tiles.append(snap(pg.locator('#gl-canvas')))
    names.append(k)
    if len(tiles)==6 or k in ('61','x37'):
     if not short:contact(tiles,min(2,len(tiles)),630,out/('models-'+names[0].zfill(2)+'.png'))
     print(names,len(stats),errors[:2],flush=True)
     names=[];tiles=[]
   else:
    for j in range(len(x['variants'])):
     check=ev('j=>{db.setVariant(j);db.setProgress(.58);return problems()}',j)
     stats.append([w,k,j,.58,check])
     if any(check.values()):errors.append(stats[-1])
   if k in demos:
    pg.locator('#watch-mode').click()
    pg.wait_for_function("()=>!!q('#guided-stage iframe')?.contentWindow?.review")
  if not short:contact(guided_tiles,2 if w!=390 else 3,640 if w!=390 else 365,out/f'guides-{w}.png')
  if not short:
   if not pg.locator('#guided-stage').is_visible() and ev("db.getState().activeId==='plastics-blownfilm-blowmold'"):pg.locator('#watch-mode').click()
   if w==390:
    b.close()
    b,pg,ev=new_session(w,1)
   capture_notes(w)
   ev("go('turning-threading-boring/compare')")
   assert ev("db.getState().dualMode && !q('#guided-stage iframe')")
 b.close()
 if not short:
  assert len(focus_records)==200 and not focus_frames
  assert len(stats)==200*7 and hashlib.sha256(H.read_bytes()).hexdigest()==digest
  (out/'checks.json').write_text(json.dumps(dict(sha256=hashlib.sha256(H.read_bytes()).hexdigest(),stats=stats,focus=focus_records,errors=errors),ensure_ascii=False),'utf8')
 print('checks',len(stats),'errors',len(errors),errors[:9])
 if errors:sys.exit(1)
