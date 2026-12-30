"""Replay the slider crossing the two steel paths through the compiled UI."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import json,hashlib
html=Path('기계공학-3D-도감-통합판.html').resolve()
log=[]
errors=[]
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='msedge',headless=True,args=['--disable-audio-output','--mute-audio']+['--disable-background-networking','--enable-unsafe-swiftshader'])
 page=b.new_page(offline=True,viewport={'width':1280,'height':920},reduced_motion='reduce')
 page.on('pageerror',lambda e:errors.append(str(e)[:100]))
 page.goto(html.as_uri()+'#fe-c-ttt-martensite')
 run=page.evaluate
 run('window.db=__ATLAS_DEBUG__;true')
 run('db.setProgress(.83)')
 def check(v,lo=None,hi=None):
  z=run("()=>[db.getState(),db.getSides(),[...document.querySelectorAll('#param-list input')].map(e=>[e.id,+e.value])]")
  log.append(z)
  assert z[0]['activeVariantIdx']==v and z[0]['activeId']=='fe-c-ttt-martensite',z
  val=z[0]['params']['cool']
  assert (val<=.55 if v==0 else val>=.60) and (lo is None or abs(val-lo)<1e-6),z
  if hi is not None:assert z[0]['dualMode'] and abs(z[1][1]['params']['cool']-hi)<1e-6,z
 def enter(num):
  page.locator('#param-list input').nth(1).evaluate("""(el,v)=>{el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}))}""",num)
 check(0)
 enter(.8);check(1,.8)
 run('db.setVariant(0)');check(0)
 enter(.55);check(0,.55)
 enter(.60);check(1,.6)
 enter(.55);check(0,.55)
 run('db.setDual(true)');check(0,.55,.60)
 run('db.setDual(false)');check(0,.55)
 run('db.setVariant(1)');check(1,.6)
 # Actual user play, not a synthetic advance of the lesson clock.
 page.set_default_timeout(60000)
 page.set_viewport_size({'width':745,'height':685})
 page.goto(html.as_uri()+'#explore-25')
 page.wait_for_function("()=>db.getState().activeId==='explore-25'")
 assert not run('db.getState().directing')
 page.emulate_media(reduced_motion='no-preference')
 run("db.setProgress(.605)")
 if not run('db.getState().directing'):page.locator('#btn-focus').click()
 run("db.setProgress(.02)")
 before=run("db.getState().view")
 run("db.setProgress(.605)")
 # Observe the actual caption transition, including idle time with no redraw.
 # Sampling through the protocol queues behind the software renderer.
 run("""()=>{
   window.captureHold={frames:[],done:false};
   const record=()=>{
     const stamp=performance.now();
     const {progress,playing,view,held}=db.getState(),h=captureHold;
     if(h.done)return;
     if(held>0||h.frames.length){
       h.frames.push({stamp,observedAt:performance.now(),progress,playing,view,held,
         title:document.querySelector('#cap-stage').textContent,desc:document.querySelector('#cap-desc').textContent});
       if(held===0&&progress>.61){h.done=true;clearInterval(watch);observer.disconnect();return}
     }
   };
   const observer=new MutationObserver(record);
   observer.observe(document.querySelector('#cap-stage'),{childList:true,subtree:true,characterData:true});
   const watch=setInterval(record,90);
   document.querySelector('#btn-play').click();
 }""")
 page.wait_for_function('()=>captureHold.done')
 frames=run('captureHold.frames')
 entered,after=frames[0],frames[-1]
 mid=min(frames[:-1],key=lambda r:abs(r['held']-1.9))
 print('caption hold (first/middle/end)',[(x['stamp'],x['held'])for x in (entered,mid,after)],len(frames),flush=True)
 assert len(frames)>=3 and 3.55<=entered['held']<=3.8
 assert all(x['progress']==.61 and x['playing'] and x['title']==entered['title'] and x['view']==entered['view'] for x in frames[:-1])
 assert all(x['held']>=y['held']for x,y in zip(frames,frames[1:]))
 assert 3795<=after['stamp']-entered['stamp']+3800-1000*entered['held']<=4350,frames[-3:]
 assert entered['progress']==mid['progress']==.61 and mid['playing'] and entered['held']>mid['held'],(entered,mid)
 assert '공통 모선' in mid['title'] and '한꺼번에' in mid['desc']
 assert mid['view']==entered['view'] and mid['view'][-1]<before[-1]*.8
 assert abs((entered['held']-mid['held'])*1000-(mid['stamp']-entered['stamp']))<450,(entered,mid)
 assert not after['held'] and after['title']!=mid['title']
 run('db.setProgress(.94)')
 assert run('db.getState().view')==before
 run("db.setProgress(.61); document.querySelector('#gl-canvas').dispatchEvent(new WheelEvent('wheel',{deltaY:10}))")
 assert not run('db.getState().directing')
 run('db.setDual(true)')
 assert run("document.querySelector('#btn-focus').hidden")
 print('play and hold',entered,mid,after)
 assert not errors,errors
 b.close()
Path('atlas-proof/cooling.json').write_text(json.dumps({'sha256':hashlib.sha256(html.read_bytes()).hexdigest(),'states':log,'playback':[entered,mid,after],'frameTimes':[[x['stamp'],x['observedAt'],x['held']] for x in frames]},ensure_ascii=False),'utf8')
print('path',[(x[0]['activeVariantIdx'],x[0]['params']['cool'],x[0]['dualMode'])for x in log])
