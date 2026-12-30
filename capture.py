"""Offline rendering and input checks on the self-contained player."""
import argparse, base64, io, json, hashlib, subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image
BASE=Path(__file__).resolve().parent
PROOF=BASE/'proof'
HTML=BASE/'공정연출.html'
SAMPLES={'film':[.03,.22,.42,.62,.81,.98],'lathe':[0,.3,.47,.6,.75,1],
         'mill':[0,.11,.32,.50,.61,.82],'hob':[0,.21,.47,.68,.83,1],
         'wear':[.03,.14,.37,.55,.71,.89],'extrude':[.04,.23,.49,.65,.81,1]}
def contact(tiles,cols,w,output):
    h=max(round(i.height*w/i.width) for i in tiles)
    sheet=Image.new('RGB',((w+3)*cols-3,(h+3)*((len(tiles)+cols-1)//cols)-3),'#7890a4')
    for k,tile in enumerate(tiles):
        sheet.paste(tile.resize((w,round(tile.height*w/tile.width)),Image.Resampling.LANCZOS),((k%cols)*(w+3),(k//cols)*(h+3)))
    sheet.save(output)
def movie(page,key):
    page.set_viewport_size({'width':1180,'height':760})
    page.evaluate("id=>review.select(id)",key)
    duration=page.evaluate('review.info().duration')
    fps=24
    out=PROOF/(key+'.mp4')
    # Use fully rendered views including the explanatory text. No external media.
    cmd=['ffmpeg','-loglevel','error','-y','-f','image2pipe','-framerate',str(fps),'-vcodec','mjpeg','-i','-','-vcodec','libx264','-crf','17','-pix_fmt','yuv420p','-movflags','+faststart',str(out)]
    with subprocess.Popen(cmd,stdin=subprocess.PIPE) as enc:
        for k in range(duration*fps):
            page.evaluate("""t=>{
                review.seek(t);
                if(!review.info().hold && t<1)document.getElementById("status").textContent="재생 중";
                document.getElementById("play").textContent="일시 정지";
            }""",k/(duration*fps-1))
            enc.stdin.write(page.screenshot(type='jpeg',quality=93))
        enc.stdin.close()
        if enc.wait():raise RuntimeError('ffmpeg')
    print(out,flush=True)
def snap(page,key,t,log):
    info=page.evaluate("""t=>{review.seek(t);const v=review.info();
        const pin=document.getElementById('pin'), r=document.getElementById('stage').getBoundingClientRect();
        return {t:v.t,phase:v.phase,hold:v.hold,anchor:!pin.hidden,span:v.span,tag:v.tag,overflow:document.documentElement.scrollWidth>innerWidth,
         bad:[...document.querySelectorAll('button,h2,p,aside,#tag')].filter(n=>n.scrollWidth>n.clientWidth+2).map(n=>n.innerText)}}""",t)
    assert not info['overflow'] and not info['bad'],info
    if not info['anchor']:print('offscreen',key,t,flush=True)
    log.append(info)
    return Image.open(io.BytesIO(page.screenshot(full_page=True))).convert('RGB')
def run(page,keys):
    log={}
    for key in keys:
        page.evaluate('id=>review.select(id)',key)
        log[key]=[]
        tiles=[snap(page,key,t,log[key]) for t in SAMPLES[key]]
        contact(tiles,2,670,PROOF/(key+'.png'))
        print(key,flush=True)
    if len(keys)!=6:return
    for w in (768,390):
        page.set_viewport_size({'width':w,'height':844})
        group=[]
        for key,ts in SAMPLES.items():
            page.locator('[data-name="'+key+'"]').click()
            assert page.evaluate('review.info().name')==key
            i=4 if key=='wear' else 3 if key=='lathe' else 2
            group.append(snap(page,key,ts[i],log[key]))
        contact(group,3,390 if w==390 else 435,PROOF/('w'+str(w)+'.png'))
    page.set_viewport_size({'width':1366,'height':850})
    page.click('#wide');page.click('#steps button:nth-child(3)')
    assert page.evaluate('review.info().phase===2 && document.querySelector("#wide").ariaPressed==="true"')
    page.click('#follow');page.click('#reset');page.select_option('#speed','1.5')
    page.click('#play');page.wait_for_function('review.info().t > .012')
    page.click('#play')
    assert page.evaluate('!review.info().running')
    page.locator('#seek').press('End')
    assert page.evaluate('review.info().t===1')
    page.click('#play');page.wait_for_function('review.info().t<.2')
    page.click('#play')
    (PROOF/'samples.json').write_text(json.dumps({'sha':hashlib.sha256(HTML.read_bytes()).hexdigest(),'shots':log},ensure_ascii=False,indent=2),encoding='utf8')
if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('--movie',nargs='+',choices=SAMPLES)
    ap.add_argument('--only',nargs='+')
    args=ap.parse_args()
    PROOF.mkdir(exist_ok=True)
    with sync_playwright() as p:
        b=p.chromium.launch(channel='msedge',headless=True,args=['--disable-audio-output','--mute-audio']+['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-background-networking'])
        pg=b.new_page(offline=True,viewport={'width':1366,'height':850},reduced_motion='reduce')
        errors=[]
        pg.on('pageerror',lambda exc:errors.append(str(exc)))
        pg.goto(HTML.as_uri())
        if errors:raise RuntimeError(errors)
        if args.movie:
            for key in args.movie:movie(pg,key)
        else:run(pg,args.only or list(SAMPLES))
        b.close()
        if errors:raise RuntimeError(errors)
    print('OK')
