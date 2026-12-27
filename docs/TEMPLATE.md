# Método operacional — rs-motion

Guia rápido p/ produzir qualquer vídeo (short, história, tutorial) com o
template. O panorama geral está no `README.md` da raiz.

## Criar um vídeo novo
1. Copie um `examples/*/scenes.json` p/ onde for editar e troque os campos:
   - `visual`: tipo da cena (ver catálogo no README)
   - `title` / `sub`: textos curtos (quebram sozinhos; não medir nada)
   - `say`: a frase **falada** (mesma regra do karaokê — o texto da legenda
     vem daqui, realinhado pelo Whisper)
   - extras por visual: `env/figures[]` (tableau), `value/suffix/label` (stat),
     `text/author` (quote), `button` (cta-wide)
2. Voz: a que o usuário escolher — `pt-BR-FranciscaNeural` (padrão) ou
   `pt-BR-AntonioNeural`. Nunca voz `say` do macOS como padrão.
3. `python tools/prep.py --scenes <seu-scenes.json> --name <nome> --voice <voz>`
   - `--name short` (padrão) → `narration.wav`, `sfx.wav`, `timings.json`
   - `--name story` → `story-narration.wav`, `story-sfx.wav`, `timings-story.json`
   - Requer: `pip install edge-tts faster-whisper` (ambiente `.venv` do repo)
4. QA com stills no meio de cada cena (frame = inícioDaCena*30 + ~90):
   `npx remotion still src/index.ts <Composition> outputs/still.png --frame=N`
   Conferir: centro do canvas, respiros, legenda só com o que já foi falado.
5. Render: `npm run render:short` ou `npm run render:story`
   (tema via `--props='{"themeName":"light"}'`).

## Histórias em partes (ex.: `examples/misterio-farol/`)
Cada parte = um `scenes.json` próprio → `prep.py --scenes <arquivo> --name parteN`
→ registrar uma composição por parte em `Root.tsx` passando
`data: timings.scenes`, `narrationFile` e `sfxFile` via `defaultProps`
(ver `MisterioParte1/2/3`). Personagens em cena via `tableau`
(`env`: parlor/harbor/stairwell + `figures[]` com name/color/hair) —
sem balões de chat e sem dots de progresso (removidos por design).

- **Ênfases de voz:** troque `say` por `phrases: [{t, fx}]` (`whisper`/`tense`/`reveal`)
  p/ sussurros, tensão e revelações — **só ritmo** (rate), nunca pitch/volume
  (mudar timbre soa como outra voz). O karaokê continua sincronizado
  (alinhamento sobre o áudio final da cena).
- **Cadência de conto:** escreva frases curtas com pausas — `...` no texto
  vira **pausa real no áudio** (0,28s reticências · 0,42s entre frases); a legenda é montada **por frase**
  (blocos com respiro entre elas), nunca um bloco único de texto corrido.

## Regras visuais inegociáveis
- Tudo **centrado** (padding simétrico), larguras ≤700px no Short.
- Safe zones: topo ≥150px, direita ≥918px livre, base 380px livre (Short).
- Entradas com spring + stagger; **determinístico** (nada de `Math.random`).
- Legenda karaokê **progressiva** com tempos Whisper reais (nunca proporcional).

## Adicionar visual/tema/composição
Ver "Adicionar recursos" no README. Regra de ouro: **atualizar README +
este doc no mesmo commit** — o repositório é a fonte da verdade do método.
