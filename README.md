# Airship 2.5D Depth Studio

**평면 AI 이미지에서 분리한 RGBA 레이어와 뎁스 맵(Depth Map)을 Three.js / WebGL 3D 공간에 띄워, 10초짜리 2.5D 입체 돌리-인(Dolly-in) 영상으로 만드는 로컬 웹 스튜디오입니다.**

> 💡 **만든 배경 (2.5D 원리 역산)**
> Threads에서 화제가 된 나노바나나 3 레이어드 이미지의 깊이 연출을 보고 원리를 역산해, **특정 AI 모델(나노바나나 3)이 없어도** 어떤 툴에서 만든 투명 PNG 레이어든 로컬 브라우저에서 바로 2.5D 터널 영상으로 구현할 수 있도록 만들었습니다.

> ⚠️ **먼저 알아두세요 (1장 자동 분리 AI 아님)**
> 이 앱 자체에는 AI 이미지 모델이 내장되어 있지 않습니다. 평면 사진 1장을 넣으면 알아서 쪼개주는 도구가 아니라, **이미 분리된 투명 RGBA 레이어들(및 선택적 뎁스 맵)을 3D 공간에 띄워 카메라 워크·DOF·회전 연출을 입혀 10초 영상으로 렌더링해 주는 Three.js 2.5D 스튜디오**입니다.
>
> 📌 **기본 프리셋의 뎁스 맵에 대해**: `assets/` 안의 `bg_depth.png`·`subject_depth.png`는 AI 모델이 추정한 뎁스가 아니라, 웹 사용자도 똑같이 재현할 수 있도록 `scripts/prepare_assets.py`가 1점 투시 방사형 그라디언트(배경)와 외곽선 볼륨 블러(피사체)로 계산해 만든 근사 뎁스 맵입니다.

빌드 도구·백엔드·API 키 없이 **순수 정적 HTML / CSS / ES Module JS(Three.js r170 내장)** 로만 동작하므로 로컬에서 바로 열거나 GitHub Pages로 원클릭 배포할 수 있습니다.

---

## 🎬 예시 결과물 미리보기 (2.5D Preview Showcase)

두 가지 기본 프리셋(`#2 시계탑 아틀리에`, `#5 기억의 필름 아카이브`)의 실제 Three.js WebGL 10초 렌더링 결과물입니다.

| 🕰️ #2 시계탑 아틀리에 (Clockwork Atelier) | 🎞️ #5 기억의 필름 아카이브 (Memory Film Archive) |
| :---: | :---: |
| ![Clockwork Atelier Preview](docs/previews/clockwork_preview.gif) | ![Memory Film Archive Preview](docs/previews/film_archive_preview.gif) |
| [🎬 10초 HD(720p) 영상 보기 (`clockwork_demo.webm`)](docs/previews/clockwork_demo.webm) | [🎬 10초 HD(720p) 영상 보기 (`film_archive_demo.webm`)](docs/previews/film_archive_demo.webm) |

### 📐 파츠별 입력 RGBA 레이어 → 2.5D 씬 합성 비교

| 구분 | 🕰️ #2 시계탑 아틀리에 | 🎞️ #5 기억의 필름 아카이브 |
| :--- | :---: | :---: |
| **파츠별 생성 · RGBA 변환 4개 레이어 (입력)** | ![Clockwork Layers](docs/previews/layers_clockwork.png) | ![Film Archive Layers](docs/previews/layers_film_archive.png) |
| **00.0s 오프닝 컷 (출력)** | ![Clockwork Hero](docs/previews/clockwork_hero.png) | ![Film Archive Hero](docs/previews/film_archive_hero.png) |
| **06.5s 터널 심부 컷 (출력)** | ![Clockwork Tunnel](docs/previews/clockwork_tunnel.png) | ![Film Archive Tunnel](docs/previews/film_archive_tunnel.png) |

> 기본 프리셋 2종은 Antigravity 내장 이미지 생성기(내부 모델명 미노출, 나노바나나 3 전용 레이어 분리 미사용)로 배경·링·피사체·전경 4장을 **파츠별로 따로 생성**했습니다(링·피사체·전경은 초록 크로마키 배경). 이후 `scripts/prepare_assets.py`로 투명 RGBA PNG와 근사 뎁스 맵을 만들었습니다. 실제 생성 프롬프트 8종은 [`docs/prompts.md`](docs/prompts.md)에 있습니다. *(참고: 미리보기 `.webm` 영상은 1280×720 30fps로 캡처했고, 앱 상단의 녹화 버튼은 브라우저 지원 시 최대 60fps 1280×720으로 저장됩니다.)*

---

## 🔬 실제 제작 과정 상세 안내 (Step-by-Step Making-Of)

이 프로젝트의 기본 프리셋 2종은 **나노바나나 3의 원클릭 투명 레이어(Native Alpha) 분리 없이**, 아래 5단계 파이프라인을 거쳐 제작했습니다.

### Step 1 · 파츠별 그린스크린(`#00FF00`) 원본 생성
처음부터 3D 공간의 앞·중간·뒤 역할에 맞춰 **배경 1장 + 초록 크로마키(`#00FF00`) 파츠 3장**을 따로 생성했습니다. (구도 설계: 배경 정중앙 소실점 비우기 · 링 가운데 크게 비우기 · 전경은 모서리에만 배치)

| ① 1점 투시 배경 (`bg_tunnel_raw`) | ② 가운데가 뚫린 링 (`ring_films_raw`) |
| :---: | :---: |
| ![Step 1 Part BG](docs/process/step1_part_bg.jpg) | ![Step 1 Part Ring Green](docs/process/step1_part_ring_green.jpg) |
| **③ 중앙 피사체 (`subject_camera_raw`)** | **④ 모서리 전경 와이프 (`fg_filmstrip_raw`)** |
| ![Step 1 Part Hero Green](docs/process/step1_part_hero_green.jpg) | ![Step 1 Part FG Green](docs/process/step1_part_fg_green.jpg) |

두 프리셋의 전체 그린스크린 원본 4종 세트(`assets/raw/` 기준)는 아래와 같습니다.

| 🕰️ #2 시계탑 아틀리에 그린스크린 원본 4종 | 🎞️ #5 기억의 필름 아카이브 그린스크린 원본 4종 |
| :---: | :---: |
| ![Clockwork Raw Green Screen](docs/process/step1_raw_clockwork.jpg) | ![Film Archive Raw Green Screen](docs/process/step1_raw_film_archive.jpg) |

---

### Step 2 · 크로마키 배경 제거 & 초록 번짐(Despill) 처리
[`scripts/prepare_assets.py`](scripts/prepare_assets.py)(Pure Pillow)가 `#00FF00` 초록 배경의 녹색 초과값(`g - max(r, b)`)을 계산해 부드러운 Smoothstep 알파 채널을 뽑고, 경계선의 초록 반사광(Spill)을 억제(Despill)한 뒤 완전 투명 픽셀(`alpha = 0`)의 RGB를 `0`으로 초기화해 1280×720 투명 RGBA PNG를 생성합니다.

![Step 2 Chroma Key Before After](docs/process/step2_chromakey_before_after.jpg)

---

### Step 3 · 스크립트 근사 뎁스 맵 생성 (AI 뎁스 추정 미사용)
AI 뎁스 모델 없이도 입체 돌출감을 주기 위해, `scripts/prepare_assets.py`가 **배경용 방사형 터널 그라디언트(`bg_depth.png`, 1점 투시 소실점=어둡고 멀게, 외곽=밝고 가깝게)**와 **피사체용 다중 반경 알파 블러 볼륨(`subject_depth.png`, 중심부 볼록하게)**을 계산해 그레이스케일 뎁스 맵을 만듭니다.

![Step 3 Approximate Depth Maps](docs/process/step3_depth_maps.jpg)

---

### Step 4 · Three.js 2.5D Z축 배치 & 링 무한 연장 (Z-Stack)
`src/presets.js`와 `src/main.js`가 추출된 레이어들을 3D 공간의 Z축 위에 배치합니다. 링 레이어는 **Z축 뒤쪽으로 10~11겹 다중 복제(Z-Stack)**하고 홀·짝 반대 방향 회전, `zRenderOrder(z)` 투명 정렬, `uDepthMap` 버텍스 변위, 거리 기반 9-tap DOF 블러를 셰이더(`src/shaders.js`)로 처리합니다.

![Step 4 Z-Stack Architecture Diagram](docs/process/step4_z_stack_diagram.jpg)

---

### Step 5 · 10초 카메라 돌리 인 타임라인 & WebM 녹화
카메라가 `z = +9.0`에서 시작해 중앙 피사체(`z = +2.0`) 옆을 스쳐 지나간 뒤 링 터널(`z = -1.2 ~ -34.0`) 깊숙한 곳(`z = -25.0`)까지 10초 동안 부드럽게 관통하며, `MediaRecorder(canvas.captureStream(...))`로 브라우저에서 즉시 `.webm` 영상으로 저장합니다.

![Step 5 Timeline Progression](docs/process/step5_timeline_progression.jpg)

---

## ✨ 기본 포함 2.5D 프리셋 2종

1. **🕰️ `#2 시계탑 아틀리에 (Clockwork Atelier)`**
   - 스테인드글라스 시계탑 터널 배경 + Z축 교차 역회전(홀/짝 반대 방향) 황동 톱니바퀴 링 + 근사 볼륨 뎁스 맵이 입혀진 탐색 비행선 + 전경 도면 와이프 + 황금빛 먼지 파티클
2. **🎞️ `#5 기억의 필름 아카이브 (Memory Film Archive)`**
   - 따뜻한 종이 소용돌이 터널 배경 + 35mm 필름 스트립·폴라로이드·빈티지 티켓 나선 링 + 근사 볼륨 뎁스 맵이 입혀진 사진가 캐릭터 + 필름 그레인 & 빛샘(Light Leak) 셰이더

---

## 🚀 핵심 기능

- **Depth Displacement 셰이더 (`src/shaders.js`)**: 그레이스케일 뎁스 맵(`uDepthMap`)으로 메쉬 Z축 변위를 실시간 조절 (`0.0 ~ 3.0`)
- **Z-Stack 터널 링 무한 연장**: 원형 링 레이어를 Z축 뒤쪽으로 다중 복제(`4 ~ 14겹`)하고 교차 역회전/속도 조절 가능
- **거리 기반 피사계 심도(DOF) 블러**: 9-tap 프리멀티플라이 안전 블러로 카메라 앞 전경·먼 후경이 자연스럽게 흐려짐
- **듀얼 카메라 모드**:
  - **자동 돌리 인 (10s)**: `00.0s → 10.0s` 시네마틱 카메라 전진 + 동적 포커스 이동 + 타임라인 스크러버
  - **마우스 패럴랙스**: 마우스로 시점 틸트 & 휠로 Z축 직접 탐험
- **🧩 커스텀 레이어 업로더**: 어떤 툴에서 뽑았든 투명 RGBA PNG 여러 장과 선택적 뎁스 맵 PNG를 올려 즉시 2.5D 공간으로 렌더링
- **🔴 원클릭 10초 영상 녹화**: `1280×720 (16:9)` 캔버스를 녹화해 `.webm` 파일로 자동 다운로드

---

## 📖 사용법 — 내 스타일대로 3가지 트랙

### 트랙 1 · 웹에서 이미지 뽑는 분 (코드 · API 키 0% 필요)
Gemini 웹 / Google AI Studio / Google Flow / Midjourney / GPT 등 평소 쓰시는 **웹 이미지 생성기**만 있어도 바로 2.5D 영상을 만들 수 있습니다.

1. **16:9 레이어 3~4장 준비하기 (두 가지 방법 중 선택)**
   - **방법 A · 나노바나나 3 등 레이어 분리 지원 툴 사용자**: 이미지 1장을 만든 뒤 장면의 앞뒤 깊이를 기준으로 배경·링·피사체·전경 RGBA PNG 레이어로 분리해 다운로드합니다. (뎁스 맵은 선택 사항이며, 없어도 2.5D 배치만으로 동작하거나 `scripts/prepare_assets.py`로 근사 뎁스 맵을 만들 수 있습니다.)
   - **방법 B · 파츠별 생성 (Midjourney·GPT·일반 이미지 생성기 등)**: 아예 파츠별로 16:9 이미지를 따로 생성한 뒤 포토샵·무료 누끼 웹 툴로 배경을 투명 PNG로 지워서 준비합니다. 초록(`#00FF00`) 단색 배경으로 생성했다면 `scripts/prepare_assets.py`로 투명 PNG와 근사 뎁스 맵까지 한 번에 만들 수 있습니다. 프롬프트 예시는 [`docs/prompts.md`](docs/prompts.md)를 참고하세요.
     - `배경 터널`: 1점 투시로 깊숙이 들어가는 배경 1장
     - `링/아치 레이어`: 가운데가 크게 뚫린 원형 소용돌이/프레임 1장 (투명 PNG)
     - `중앙 피사체`: 카메라 앞에 떠 있을 주인공/오브젝트 1장 (투명 PNG)
     - *(선택)* `전경 소품`: 모서리를 스쳐 지나갈 종이/필름/나뭇잎 등 1장 (투명 PNG)
2. **스튜디오에 올리기**
   - 상단 **`🧩 커스텀 레이어 업로드`** 탭 클릭 → **`+ RGBA 레이어 PNG 추가`** 에 파일들을 드래그&드롭합니다.
   - *(선택)* 뎁스 맵 이미지가 있다면 **`+ 선택: 뎁스 맵 PNG`** 에 올립니다.
3. **Z 깊이 배치 & 영상 뽑기**
   - 각 레이어의 **Z 깊이 / 크기**를 맞추고, 링 레이어에 **`터널 반복`** 을 체크한 뒤 **`커스텀 2.5D 공간 렌더링하기`** 를 누릅니다.
   - 우측 상단 **`🔴 10초 영상 녹화`** 를 누르면 `0.0s → 10.0s` 영상이 바로 다운로드됩니다.

> 💡 **웹 이미지 생성 구도 팁**
> - 배경은 **정중앙 소실점(1점 투시)** 으로 비워두어야 카메라가 끝까지 들어가도 막히지 않습니다.
> - 링 레이어는 **중앙이 크게 비어 있는 원형 배치**일수록 카메라가 가운데를 뚫고 지나갈 때 깔끔합니다.
> - 중앙 피사체는 정면 또는 3/4 뷰가 뎁스 변위 시 가장 자연스럽습니다.

---

### 트랙 2 · 본인 API로 자동 생성 연결하기 (선택 / 개발자용)
- 이 저장소는 보안상 **API 키나 백엔드 서버가 전혀 없는 100% 정적 앱**입니다.
- 앱 안에서 버튼 한 번으로 이미지 생성·레이어 분리까지 자동화하고 싶다면, **각자 본인 이미지 생성 API 키 또는 간단한 프록시 백엔드**를 연결해 `src/main.js`의 업로더/프리셋 로더에 붙여서 확장해 주세요.
- ⚠️ **주의**: 공개 GitHub Pages로 배포할 경우 프론트엔드 코드에 개인 API 키를 하드코딩하지 마세요.

---

### 트랙 3 · AI 잘 쓰시는 분 (그냥 Antigravity 연결해서 시키기)
직접 누끼를 따거나 API를 붙이기 귀찮다면, 이 폴더를 **Antigravity**에 열어두고 말로 시키시는 게 제일 빠릅니다.

#### 복붙해서 바로 써먹는 Antigravity 프롬프트 예시
- **새 2.5D 테마 프리셋 통째로 추가하기**:
  > *"이 프로젝트 구조(`src/presets.js`, `assets/`) 그대로 '심해에 잠긴 빈티지 지하철 객실 & 발광 해파리' 프리셋 추가해 줘. 레이어 4장 생성해서 `scripts/prepare_assets.py`로 투명 PNG랑 근사 뎁스 맵 뽑고 상단 프리셋 버튼에 붙여 줘."*
- **카메라 모션 & 숏폼(9:16) 모드 추가하기**:
  > *"`src/main.js`의 자동 돌리 인 카메라에 초반 2초 정지 줌인과 마지막 3초 Z축 회전 효과를 넣고, 세로형 숏폼(9:16, 1080×1920) 토글도 추가해 줘."*
- **내가 웹에서 뽑아온 크로마키 이미지 자동 변환하기**:
  > *"`scripts/prepare_assets.py`로 내가 `assets/raw/my_scene/`에 넣어둔 초록 배경 이미지들을 1280×720 투명 RGBA PNG와 근사 뎁스 맵으로 변환하고 새 프리셋으로 등록해 줘."*

---

## 🛠️ 로컬 실행 & GitHub Pages 배포

### 1. 로컬에서 실행하기
ES Module 로드 정책상 `file://` 직접 열기 대신 간단한 정적 서버로 실행해야 합니다.

```bash
# Python 3 사용 시
python3 -m http.server 8765

# 또는 Node.js 사용 시
npx serve . -l 8765
```

브라우저에서 `http://localhost:8765` 로 접속하세요.

### 2. GitHub Pages로 온라인 데모 띄우기
1. 이 저장소를 GitHub(`Airship-25d-depth-studio`)에 푸시합니다.
2. GitHub 저장소의 **Settings → Pages → Build and deployment** 에서
   - Source: `Deploy from a branch`
   - Branch: `main` / `/ (root)` 선택 후 저장합니다.
3. 잠시 후 생성되는 GitHub Pages URL에서 누구나 별도 설치 없이 바로 체험할 수 있습니다.

---

## 📁 프로젝트 구조

```text
Airship-25d-depth-studio/
├── index.html                  # 메인 UI 레이아웃 (16:9 스테이지 + 컨트롤 패널)
├── style.css                   # 다크 시네마 스튜디오 스타일
├── src/
│   ├── main.js                 # Three.js 씬, 카메라 워크, 커스텀 업로더, 10초 녹화기
│   ├── presets.js              # #2 시계탑 아틀리에 / #5 기억의 필름 아카이브 프리셋 설정
│   └── shaders.js              # Vertex 뎁스 변위 + Fragment DOF/안개/필름 그레인 셰이더
├── vendor/
│   └── three.module.min.js     # Three.js r170 번들 (오프라인/로컬 실행용)
├── assets/
│   ├── clockwork/              # 시계탑 아틀리에 RGBA 레이어 & 근사 뎁스 맵
│   └── film_archive/           # 기억의 필름 아카이브 RGBA 레이어 & 근사 뎁스 맵
├── docs/
│   ├── prompts.md              # 기본 프리셋 파츠별 이미지 생성 프롬프트 8종
│   ├── previews/               # README 쇼케이스 스틸컷 · GIF · 10초 WebM 데모 영상
│   └── process/                # 그린스크린 원본 · 크로마키 전후 · 근사 뎁스 · Z축 구조도 · 타임라인 과정 이미지
├── scripts/
│   └── prepare_assets.py       # 크로마키 배경 제거·디스필 및 근사 뎁스 맵 생성 유틸 (Pure Pillow)
├── .gitignore
├── LICENSE
└── README.md
```

---

## 🔧 기술 스택

- **Three.js `r170`** (`WebGLRenderer`, 커스텀 GLSL `ShaderMaterial`)
- **Vanilla ES Modules** (프레임워크·번들러 없음)
- **MediaRecorder API** (`canvas.captureStream`)
- **Python 3 + Pillow** (`scripts/prepare_assets.py`)

## 📄 라이선스

- 이 저장소의 코드는 [MIT License](LICENSE)를 따릅니다.
- `vendor/three.module.min.js`는 Three.js(r170, © Three.js Authors, MIT License) 번들 파일입니다.
