# 기본 프리셋 이미지 생성 프롬프트

기본 프리셋 2종의 레이어 4장은 Antigravity 내장 이미지 생성기(내부 모델명 미노출, 나노바나나 3 전용 레이어 분리 미사용)로 파츠별로 따로 생성했습니다. 배경 터널은 일반 배경으로, 링·피사체·전경은 초록 크로마키(#00FF00) 배경으로 생성한 뒤 `scripts/prepare_assets.py`로 투명 RGBA PNG와 근사 뎁스 맵을 만들었습니다.

새 프리셋을 만들 때 아래 구조를 그대로 가져가 주제만 바꿔 쓰면 됩니다.

- 배경: 정중앙 소실점(1점 투시), 가운데를 막는 물체 없음
- 링: 바깥 테두리에만 배치, 가운데는 크게 비움
- 피사체: 3/4 뷰, 초록색 옷·반사·그림자 없음
- 전경: 모서리와 대각선 가장자리에만 배치, 가운데는 크게 비움

## #2 시계탑 아틀리에 (`clockwork`)

![Clockwork Raw Green-Screen Layers](process/step1_raw_clockwork.jpg)

### `bg_tunnel_raw`

```text
16:9 stylized 3D miniature diorama / Pixar-craft illustration, symmetrical 1-point perspective interior of a giant steampunk clocktower tunnel, concentric warm brass and aged bronze mechanical arches receding into a glowing golden-amber stained-glass clock window at dead center, warm volumetric god rays, atmospheric dust, rich tactile brass and aged walnut wood texture, NO people, NO central object blocking the glowing vanishing point, cinematic warm lighting.
```

### `ring_gears_raw`

```text
16:9 stylized 3D craft render of a circular ring/wreath of interlocking ornate brass and copper clockwork gears, pocket-watch cogs, and delicate mechanical dials arranged ONLY around the outer perimeter ring of the frame, leaving a LARGE completely empty circular hole in the center and clean outer margins, isolated on a 100% flat uniform bright chroma-key green (#00FF00) background, even studio lighting, sharp edges, zero green reflections, zero drop shadows onto the green background.
```

### `subject_airship_raw`

```text
16:9 stylized 3D clay/miniature craft illustration of a charming steampunk miniature brass-and-ivory explorer's airship with a tiny goggled aviator waving from the gondola, warm glowing brass lantern, spinning copper propeller, hanging compasses, positioned dynamically slightly left of center in three-quarter view, completely isolated on a 100% flat uniform bright chroma-key green (#00FF00) background, crisp clean silhouette, no green spill, no shadows on the background, no green clothing.
```

### `fg_blueprints_raw`

```text
16:9 stylized 3D craft render of floating warm parchment architectural blueprints, a golden brass drafting compass, and a few small brass cogs arranged ONLY near the outer corners and a sweeping diagonal edge on the upper-right and lower-left, leaving a HUGE completely empty center, isolated on a 100% flat uniform bright chroma-key green (#00FF00) background, sharp clean edges, zero green reflections, zero drop shadows.
```

## #5 기억의 필름 아카이브 (`film_archive`)

![Film Archive Raw Green-Screen Layers](process/step1_raw_film_archive.jpg)

### `bg_tunnel_raw`

```text
16:9 dreamy warm editorial collage and stylized 3D illustration, symmetrical 1-point perspective swirling vortex tunnel made of soft cream paper curves, warm amber-sepia cinema light leaks, golden film bokeh, and soft darkroom haze receding into a bright luminous vanishing point at dead center, nostalgic warm palette, NO person in center, NO text.
```

### `ring_films_raw`

```text
16:9 stylized editorial 3D collage of a circular spiral pinwheel ring made of curling black 35mm cinema film strips with white sprocket holes, warm vintage Polaroid instant photo frames showing tiny coastal sunset, streetlamp, coffee cup, and train window memories, and cream vintage cinema tickets arranged ONLY in a circular ring around a LARGE completely empty circular opening in the center, isolated on a 100% flat uniform bright chroma-key green (#00FF00) background, crisp edges, even studio lighting, zero green spill, zero drop shadows.
```

### `subject_camera_raw`

```text
16:9 stylized 3D vinyl/clay character illustration in charming modern editorial 3D style of a short-haired young photographer wearing a cream knit sweater and warm camel trench coat floating mid-air slightly left of center, holding a classic silver-and-black vintage 35mm film camera up toward the viewer with a subtle nostalgic smile and an unspooling black film ribbon trailing behind, completely isolated on a 100% flat uniform bright chroma-key green (#00FF00) background, crisp silhouette, no green spill, no ground shadow, no green clothing.
```

### `fg_filmstrip_raw`

```text
16:9 stylized 3D editorial render of a dramatic sweeping 35mm black film strip ribbon curling across the upper-right and lower-left outer corners plus two tilted vintage Polaroid frames and a cream cinema ticket near the borders, leaving a HUGE completely empty center, isolated on a 100% flat uniform bright chroma-key green (#00FF00) background, sharp clean edges, zero green spill, zero drop shadows.
```
