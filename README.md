# Mechanical Engineering 3D Principle Atlas (`mech-3d-atlas`)

> **Live Demo:** https://mech-study-atlas.vercel.app/3d-atlas.html  
> **Companion 28-Subject Study Platform:** https://mech-study-atlas.vercel.app/  
> **Companion 28-Subject Source Mirror:** https://github.com/khal1234/mech-study-atlas

기계공학 **13개 과목 · 97개 장면 · 200개 인터랙티브 3D/2D 원리 모형**을 브라우저에서 직접 회전·단면 절개·조건 비교(Dual Mode)할 수 있는 순수 WebGL(Three.js) + 2D SVG 통합 도감의 **공개 클린룸 소스·검증 미러**입니다.

---

## 주요 특징

- **13개 과목 · 97장면 · 200모형:** 제조·가공(기계공작법), 기계요소·전동(기계요소설계), 고체·파괴·유한요소, 재료·미세구조, 운동·진동·로봇, 유동·열·항공 6대 영역 커버
- **2D 공정연출 + 3D 조건 비교 통합:** 고정 조건 확대 시연(따라보기) ↔ 파라미터 조절·양쪽 조건 동시 비교(Dual Mode) 전환
- **4대 물리·기구학 불변식 자동 검증:**
  1. `actuation_chain`: 움직이는 소재·공구·링크를 미는 실제 구동원 존재(부유 부품 차단)
  2. `reaction_force_loop`: 성형력·절삭력·가진력 반력이 프레임·베어링·베이스로 닫힘
  3. `clearance_and_through_flow`: 연속 통과 공정 전후방 유로 확보 및 복귀 간섭 차단
  4. 2D/3D 기하·수식 표기 무결성 및 `NaN`/`Infinity` 차단
- **클린룸 공개 기준:** 원서 래스터 이미지·교재풀이·출판사 브랜드 문자열 0건, 자체 순수 Three.js/SVG 코드와 공개 참고 링크만 수록

---

## 로컬 빌드 및 검증

사전 요구사항: Python 3.10+, Node.js 18+ (브라우저 E2E 검증 시 Playwright + Chromium/Edge)

```bash
# 1. 공정연출 플레이어 + 97장면 200모형 통합판 빌드 (내부 node --check 문법 검증 포함)
mkdir -p atlas-proof proof
python build.py
python integrate.py

# 2. 제어·성형·필름·복사·카메라·절삭·확장단원·공간·슬라이더 9종 오프라인 검증 스위트
python verify_controls.py
python verify_forming.py
python verify_film.py
python verify_radiation.py
python verify_camera.py
python verify_cutting.py
python verify_lessons.py
python verify_spatial3d.py
python sliders.py
```

생성된 `기계공학-3D-도감-통합판.html` 파일을 브라우저로 바로 열면 오프라인에서도 전 97장면을 조작할 수 있습니다.

---

## 디렉터리 구조

| 경로 | 역할 |
|---|---|
| `base/` | 3D WebGL 엔진(`cad3d.js`, `engine3d.js`, `diagram2d.js`, `ui.js`) 및 기본 장면 모듈 |
| `lessons/` | 확장 단원 36개 장면 모듈(`01.js`~`36.js`, `kit.js`) |
| `src/` | 공정연출 6종 플레이어(`film`, `extrude`, `wear`, `lathe`, `mill`, `hob`) 및 통합 UI 확장 |
| `checks/` & `verify_*.py` & `*.cjs` | 공간·기구학·카메라·파라미터·레이아웃 자동 검증 스위트 |
| `references/` | 장면 메타데이터·카메라 구도·공개 참고 링크 카탈로그 |
| `vendor/three/` | Three.js 번들 및 MIT 라이선스 전문 |

---

## 라이선스 및 고지

- 본 저장소의 자체 3D/2D 원리 모형 코드 및 빌드·검증 스크립트는 [CC BY-NC-SA 4.0](LICENSE)를 따릅니다(출처 표시·비상업적 무료 사용·수정·공유 허용, 유료화 및 상업적 이용 금지, 개작물 동일조건 유지).
- 내장된 Three.js(`vendor/three/`)는 The Three.js Authors의 MIT 라이선스([vendor/three/LICENSE](vendor/three/LICENSE))를 따릅니다.
- 교육용 원리 모형으로서 정성적 메커니즘 이해를 위해 치수·시간 척도를 단순화했으며, 실기계의 정밀 공차나 연속 유한요소 응력 해석을 대체하지 않습니다.
