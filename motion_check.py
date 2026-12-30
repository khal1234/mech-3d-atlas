"""Offline triage for local videos. Frame changes flag review points, never certify physics."""
from pathlib import Path
import argparse, csv, json, hashlib, math
import cv2 as cv
import numpy as np

def sha(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream,'sha256').hexdigest()
def frame_features(a,b):
    # Estimate global pan, rotation and zoom from sparse tracks. A moving object
    # that fills the frame can dominate, so keep the raw score too.
    pts=cv.goodFeaturesToTrack(a,240,.012,6)
    mask=np.ones(a.shape,np.uint8)
    ref=a
    conf=0.
    if pts is not None and len(pts)>=12:
        q,status,_=cv.calcOpticalFlowPyrLK(a,b,pts,None,winSize=(19,19),maxLevel=3)
        ok=status.ravel()==1
        if ok.sum()>=12:
            m,inliers=cv.estimateAffinePartial2D(pts[ok],q[ok],method=cv.RANSAC,ransacReprojThreshold=2.5)
            if m is not None and inliers.sum()>=10 and inliers.mean()>.55 and .7<np.linalg.norm(m[0,:2])<1.4:
                shape=a.shape[::-1]
                candidate=cv.warpAffine(a,m,shape)
                valid=cv.warpAffine(mask,m,shape,flags=cv.INTER_NEAREST)
                if valid.mean()>.6:
                    conf=float(inliers.mean());mask=valid;ref=candidate
    raw=float(np.mean(cv.absdiff(a,b)>12))
    residual=float(np.mean(cv.absdiff(ref,b)[mask>0]>12))
    return raw,residual,conf
def analyse(path,opt):
    if not path.is_file():raise FileNotFoundError(path)
    output=opt.out/path.stem
    output.mkdir(exist_ok=True,parents=True)
    cap=cv.VideoCapture(str(path.resolve()))
    if not cap.isOpened():raise ValueError('영상을 읽을 수 없음')
    fps=cap.get(cv.CAP_PROP_FPS)
    if not math.isfinite(fps) or fps<=0:raise ValueError('FPS 확인 필요')
    step=max(1,round(fps/opt.hz))
    records=[];prev=None;first=None;freezes=[];n=0
    while cap.grab():
        t=n/fps;n+=1
        if t<opt.start:continue
        if t>opt.end:break
        if (n-1)%step:continue
        ok,frame=cap.retrieve()
        if not ok:raise ValueError(f'{t:.2f}초 디코딩 실패')
        if opt.roi:
            x,y,w,h=opt.roi
            if min(x,y)<0 or min(w,h)<8 or x+w>frame.shape[1] or y+h>frame.shape[0]:
                raise ValueError('ROI는 원본 화면 안에서 지정')
            frame=frame[y:y+h,x:x+w]
        scale=min(1.,540/frame.shape[1])
        b=cv.cvtColor(cv.resize(frame,None,fx=scale,fy=scale,interpolation=cv.INTER_AREA),cv.COLOR_BGR2GRAY)
        b=cv.GaussianBlur(b,(3,3),0)
        if prev is not None:
            raw,residual,conf=frame_features(prev,b)
            if raw<opt.threshold:
                if first is None:first=prev_time
            elif first is not None:
                if prev_time-first>=opt.hold:freezes.append([first,prev_time])
                first=None
            records.append([round(t,4),round(raw,6),round(residual,6),round(conf,4)])
        prev=b;prev_time=t
    if not records:raise ValueError('지정 구간의 표본이 2장 미만')
    if first is not None and prev_time-first>=opt.hold:freezes.append([first,prev_time])
    freezes=[[round(x,3) for x in pair] for pair in freezes]
    with (output/'motion.csv').open('w',encoding='utf-8-sig',newline='') as f:
        writer=csv.writer(f);writer.writerow(['seconds','changed_fraction','after_alignment','inlier_fraction'])
        writer.writerows(records)
    # Show context, a few maxima and each pause. Re-decode with bounded memory.
    targets=set(np.linspace(records[0][0],prev_time,8))
    for a,b in freezes:targets.update([max(opt.start,a-.25),(a+b)/2,min(prev_time,b+.25)])
    for row in sorted(records,key=lambda r:-r[2]):
        if len(targets)>=12:break
        if all(abs(row[0]-t)>.45 for t in targets):targets.add(row[0])
    times=sorted({max(0,round(t*fps)) for t in targets})
    tiles=[];files=[]
    for i,index in enumerate(times):
        cap.set(cv.CAP_PROP_POS_FRAMES,index)
        ok,frame=cap.read()
        if not ok:raise ValueError(f'탐색 실패 {index}')
        if opt.roi:frame=frame[y:y+h,x:x+w]
        th=round(frame.shape[0]*346/frame.shape[1])
        if th>500:
            th=500
            tw=round(frame.shape[1]*500/frame.shape[0])
            tile=np.full((th,346,3),245,np.uint8)
            tile[:,(346-tw)//2:(346-tw)//2+tw]=cv.resize(frame,(tw,th))
        else:tile=cv.resize(frame,(346,th),interpolation=cv.INTER_AREA)
        tile=cv.copyMakeBorder(tile,23,1,1,1,cv.BORDER_CONSTANT,value=(64,48,26))
        sec=index/fps
        mark='  LOW MOTION' if any(a<=sec<=b for a,b in freezes) else ''
        cv.putText(tile,f'{sec:07.2f} s'+mark,(8,17),cv.FONT_HERSHEY_SIMPLEX,.49,(240,255,255),1,cv.LINE_AA)
        tiles.append(tile)
        if len(tiles)==12 or i==len(times)-1:
            while len(tiles)%3:tiles.append(np.zeros_like(tile))
            board=np.vstack([np.hstack(tiles[j:j+3]) for j in range(0,len(tiles),3)])
            file=output/f'review-{len(files)+1:02}.png'
            file.write_bytes(cv.imencode('.png',board)[1].tobytes())
            files.append(file.name);tiles=[]
    cap.release()
    summary={'video':path.name,'sha256':sha(path),'fps':fps,'step_frames':step,'roi':opt.roi,
        'threshold':opt.threshold,'minimum_s':opt.hold,'samples':len(records)+1,'low_motion_s':freezes,
        'sheets':files,'limit':'표본 간 변화가 적은 후보. 정지 의도, 부품 관통, 접촉, 치수는 별도 검증 필요.'}
    (output/'summary.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2),encoding='utf8')
    print(path.name,len(records)+1,freezes,flush=True)
if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('videos',type=Path,nargs='+')
    ap.add_argument('--out',type=Path,default=Path('analysis'))
    ap.add_argument('--roi',type=int,nargs=4,metavar=('X','Y','W','H'))
    ap.add_argument('--hz',type=float,default=6)
    ap.add_argument('--start',type=float,default=0)
    ap.add_argument('--end',type=float,default=math.inf)
    ap.add_argument('--threshold',type=float,default=.001)
    ap.add_argument('--hold',type=float,default=.8)
    opts=ap.parse_args()
    if not (opts.hz>0 and 0<=opts.start<opts.end and opts.hold>0 and 0<opts.threshold<1):ap.error('구간·문턱값 확인 필요')
    if len({v.stem.lower() for v in opts.videos})!=len(opts.videos):ap.error('서로 다른 파일 이름 필요')
    for v in opts.videos:analyse(v,opts)
