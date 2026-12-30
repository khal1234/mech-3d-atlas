"""Share the physical chuck, grip, relief, rails and moving tool from the close-up."""
from pathlib import Path
def change(s,a,b):
    if s.count(a)!=1:raise ValueError(a)
    return s.replace(a,b)
def lathe():
    src=Path('src')
    s=(src/'lathe.js').read_text('utf8').split('    const steps=')[0]
    s=change(s,'window.demos.lathe=function(){','window.atlasThread=function(ctx){')
    s=change(s,'// One illustrative threading pass','// Multi-pass teaching model') if '// One illustrative threading pass' in s else s
    s=s.replace('/* One illustrative threading pass, X spindle, Y up. One scene unit = 10 mm. */','/* Multi-pass lathe. Pitch diameter 24 mm, 0.045 scene unit per mm. */')
    s=change(s,'pitch=.30,R=.56,depth=.15,tip=R-depth','pitch=ctx.params.pitch*.045,R=.54+.32476*pitch,depth=.6134*pitch')
    s=change(s,'nx=8*40','nx=Math.ceil(2.4/pitch)*24')
    # Guard every pass against removing the next groove before the tool reaches it.
    s=change(s,'function machine(xTool){','function machine(xTool,pass){')
    s=change(s,'if(lastFeed===xTool)return;','if(lastFeed===xTool+pass*4)return;')
    s=change(s,'lastFeed=xTool;','lastFeed=xTool+pass*4;')
    s=change(s,'const f=clamp(1+(xc-xTool)*na/pitch),r=R-d*f;',"""
        const widthLoss=depth-d,oldDepth=Math.max(0,depth*pass/passes-widthLoss);
        const goal=Math.max(0,depth*(pass+1)/passes-widthLoss);
        const removed=mix(oldDepth,goal,clamp(1+(xc-xTool)*na/pitch));
        const r=R-removed,f=clamp(removed/d);
        """)
    return s+(src/'lab-lathe-motion.js').read_text('utf8')
def adapt(s):
    s=change(s,"const isBoring = ctx.variantId === 'boring';","const isBoring = ctx.variantId === 'boring';\n      if(!isBoring)return window.atlasThread(ctx);")
    s=change(s,'오른쪽 단부(심압대 측)에서 왼쪽 척 방향으로 진행하는 단일 줄 오른나사 기준이며, 피치와 깊이는 3D 시인성을 위해 확대 표시했습니다.','한 줄 오른나사로 유효지름 24 mm를 가정했습니다. 패스마다 같은 위상으로 절입하고 척 앞의 도피홈에서 빠진 뒤 복귀합니다. 날끝의 둥근 부분은 생략했습니다.')
    s=change(s,'한 번에 전체 깊이(0.6134p)를 깎으면 과도한 절삭력과 채터로 나사산이 찢어지므로, 급속 후퇴·복귀를 반복해 2~6회 이상 나누어 절입합니다.','이 모형은 나사 깊이 0.6134p를 선택한 패스 수로 나눕니다. 한 번의 절삭이 끝날 때마다 먼저 공구를 반경 방향으로 빼고, 그 다음 시작점으로 돌아옵니다.')
    return s
