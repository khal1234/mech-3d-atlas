from pathlib import Path
from lab_geometry import change
def adapt(s):
    start=s.index('        // Fan of 36 rays emitted')
    end=s.index('        return {\n          root, update,',start)
    s=s[:start]+Path('src/radiation.js').read_text('utf8')+s[end:]
    start=s.index("          {at:0,title:'복사 방출'")
    end=s.index("        ], label: '복사 형태계수",start)
    s=s[:start]+"""          {at:0,title:'중앙에서 출발',desc:'왼쪽 판 중앙에서 여러 방향으로 보냅니다. 선이 오른쪽 판에 닿는지 살펴보세요.'},
          {at:.36,title:'오른쪽 판의 경계',desc:'닿으면 주황색, 빗나가면 회색입니다. 한가운데에서 위로 비스듬히 가는 선을 기억하세요.'},
          {at:.50,title:'가장자리에서 다시 출발',desc:'방향과 판 간격은 그대로 두고 출발점만 위로 옮깁니다. 아까 도달한 선도 윗변을 지나칠 수 있습니다.'},
          {at:.86,title:'한 지점과 판 전체',desc:'그린 선은 경로의 예입니다. 형태계수는 판 전체에서 모든 방향으로 나간 에너지 중 반대편에 직접 도달하는 비율입니다.'}
"""+s[end:]
    s=change(s,"cu: [-d / 2, yMid + 0.95, 0.5]","cu: [-d / 2-.07, yMid + 0.95, 0.5]")
    s=change(s,"ss: [d / 2, yMid + 0.95, 0.5]","ss: [d / 2+.07, yMid + 0.95, 0.5]")
    s=change(s,"rays: [0, yMid + 0.25, 0]","rays: [0, yMid+(state.p>=.50?.8:0), 0]")
    s=change(s,"복사: 동일 크기 정사각 평행 대향판 해석해입니다.","복사는 크기가 같은 평행 정사각판의 해석해입니다. H는 마주 보는 면 사이 거리입니다. 선의 진행은 느리게 표현했고 표시한 선의 개수로 형태계수를 계산하지 않습니다.")
    return s
