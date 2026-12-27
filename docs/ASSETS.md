# Assets — objetos, figuras, cenários e personagens (locais, sem saldo)

Estratégia do rs-motion p/ qualidade visual **sem** modelo gerador pago:
bibliotecas livres + rig/animação em código + footage + TTS local. Tudo roda
no MacBook Air M5 (16 GB) e renderiza **Full HD 1080p a 30 fps** (Reels/
TikTok/Shorts 1080×1920, YouTube 1920×1080 e demais formatos do
`docs/FORMATOS.md`) — o render é CPU/local do Remotion, sem serviço externo.

Ordem de preferência p/ qualquer elemento novo:

1. **Elenco/biblioteca existente** (licença conferida)
2. **Código** (rig/SVG do template, com tokens de cor)
3. **Footage real** (B-roll) quando o cenário pede realidade
4. _(último caso)_ IA local no hardware — ver "IA local opcional"

## Elenco fixo de personagens (coerência entre episódios)

Fonte única: **`src/data/personagens.json`** (consumido por
`src/personagens.ts`, pelo rig `Character`, pelos Peeps do `Tableau` e pelo
`tools/prep.py`). Cada personagem tem: aparência (pele/cabelo/estilo/roupa/
calça), preset Open Peeps (corpo/cabeça/rosto) e **voz nos 3 engines**
(edge/piper/kokoro). Elenco atual: marina, ernesto, almeida, morris, clara,
rafael, beatriz, tome, rui, marta.

Uso em cena:

- `tableau`: `figures: [{name: "Marina", color: "#2F7FB8"}, …]` — casa por
  nome/id e aplica aparência+preset do registro (color da cena é fallback).
- `peep-hero`: campo `peep: "marina"` (close do busto Open Peeps).
- Voz por personagem: campo `speaker: "ernesto"` na cena → o prep escolhe a
  voz dele no engine ativo (`--tts edge|piper|kokoro`).

Regras: personagem recorrente **entra no registro antes** de estrear (nunca
mude cor/voz de quem já publicou sem registrar); o `check_layout.py` reprova
`peep`/`speaker` fora do elenco e registro incompleto.

## Personagens profissionais em Rive (`@remotion/rive`) — só assets próprios/CC0

**Política de licença (inegociável):** só entra asset **CC0, domínio público
ou criado por nós** — o conteúdo é publicado como obra própria, sem crédito
devido e sem risco. Assets de terceiros usados apenas como **referência de
estudo** (proporções, rig, timing) em 2026-12-27 — mascotes Charmotion e o
"Turn & Talk" do Marketplace (CC BY) — foram testados e **removidos**; ver
`public/rive/LICENSES.md`.

O caminho de qualidade visual liberado é **autorar nossos próprios `.riv`**
com o Rive CLI (instalado via Homebrew; autorar/verificar funciona offline
sem login):

- Fonte versionada: `assets/rive-src/bibo/` (`gen.py` gera `scene.rml`:
  formas vetoriais em camadas + grupos-pivô de ombro/cotovelo/quadril +
  animações lineares `idle`/`wave`/`talk`/`happy` amostradas em senos).
  Atenção: no Rive o **primeiro filho desenha por cima** — o gerador inverte.
- **Construção coerente (obrigatória p/ qualquer personagem** — humano,
  animal ou criatura inventada, ex.: girafa voadora): massas conectadas
  (ombro contínuo com o tronco, asa nascendo da massa do peito com volume
  no ombro), pivôs dentro da massa (nunca membro-bola solto), roupa sobre
  o corpo (manga = trecho do braço, gola sobre o pescoço, barra sobre o
  quadril), cabelo/pelagem como massa única sobre o crânio, e **detalhe
  só com função** (bolso/barra/gola — nada de círculo decorativo sem
  significado). Se um elemento não se explica anatomicamente, está errado.
- QA visual sem `.riv`: `rive . --verify` (compila) e
  `rive . --screenshot=<png> --advance=<frames@60fps>` (frame headless).
- Publicar o `.riv` (requer login do USUÁRIO no navegador — nunca no chat):
  `rive login` uma vez; depois
  `cd assets/rive-src/bibo && rive . --publish=local` →
  `cp build/bibo.riv ../../../public/rive/bibo.riv`. Conferir o arquivo
  renderizado (marca d'água de plano grátis é risco conhecido — se houver,
  tratar com o dono da conta).
- Cena no vídeo: `{visual: "rive", asset: "bibo", animation: "wave"}` —
  o `RemotionRiveCanvas` oficial toca animações **lineares** por nome,
  sincronizado por frame. State machines interativas exigem driver próprio
  via `@rive-app/canvas-advanced` (futuro).
- Novo personagem = copiar `gen.py`, trocar proporções/cores/cabelo e as
  curvas de pose; elenco nomeado de histórias ganha campo `rive` quando
  cada um tiver seu `.riv` autorado.

Uso por tipo de conteúdo: mascotes/kids e heróis → Rive próprio; histórias
com elenco completo → rig de código (elenco) até autorarmos cada um em Rive.
Demo: composição `RiveDemo` (ativa após publicar o `bibo.riv`).

## Modelo local de imagem (Z-Image-Turbo via mflux) — arte de verdade

Caminho **recomendado p/ personagens novos** (qualidade de ilustração, 100%
local no M5, uso liberado): gerar o personagem com
[mflux](https://github.com/mflux-community/mflux) + Z-Image-Turbo
(**Apache-2.0**; imagens geradas = criação própria), recortar o fundo e
fatiar em peças animáveis:

```bash
.venv/bin/mflux-generate-z-image-turbo --prompt "<receita abaixo>" \
  --width 512 --height 768 --steps 9 --seed 42 --low-ram --output /tmp/nome.png
.venv/bin/python tools/gen_character.py --image /tmp/nome.png --name <nome>   # ou --whole p/ animal/objeto
```

- Receita de prompt (estilo consistente): `flat vector illustration for a
  children's cartoon, clean shapes, simple cel shading, pure solid white
  background, no text, full body front view, standing straight, arms
  slightly away from the body` + atributos de identidade do personagem
  (sexo/idade/físico declarados no prompt: "adult woman in her thirties
  with long dark brown hair and a cute smiling face…", "elderly man with
  gray hair and short gray beard…", "little girl of seven with two
  pigtails…"). Braços afastados do corpo = fatia limpa depois.
- **Style lock do elenco:** o sufixo de estilo é VERBATIM e único por
  produção (`assets/prompts/style-lock.txt`); mesmo traço/linguagem de rosto
  p/ todos — se um personagem destoar, regenerar só ele com o mesmo sufixo
  (conferir o elenco lado a lado antes de fatiar). Elenco cartoon travado:
  beatriz-cn/ernesto-cn/lia-cn/bidu-cn (composição `BiduCartoon`).
- Medido neste Mac: ~17s/imagem após o cache do modelo, pico 4,2 GB RAM
  (`--low-ram`). Se sair sem rosto/proporção errada, trocar seed/prompt e
  regenerar (barato) — conferir a imagem ANTES de fatiar.
- `gen_character.py`: chaveia o branco (feather), detecta pele (cabeça/
  antebraços via componentes conexos), guarda barba na fatia da cabeça e
  emite `base/armL/armR/head.png + meta.json` (pivôs) em `public/chars/<nome>/`.
  Animação em `src/components/SlicedCharacter.tsx` (gestos idle/wave/point/
  call/talk; cabeça bob pela amplitude da fala).
- **Estilos são parâmetro do prompt** (personagens ORIGINAIS em cada um —
  estilo não se copia IP): cartoon TV anos 2000 (`thick clean outlines, big
  head and small body`), anime japonês (`cel shading, large sparkling
  eyes`), quadrinhos americano (`bold ink outlines, halftone dot shading`).
  Demo narrada: composição `EstilosDemo` (tools/styles_audio.py) — entradas
  com mola, respiração/balanço contínuos, gesto por fala da narração e
  karaokê. Quadrinhos sai em modo inteiro (luvas/capa não fatiam bem).
- Fatias v2 (`gen_character.py`): braços em **dois segmentos** (ombro +
  cotovelo FK aninhado no `SlicedCharacter`) — wave/point/call com dobra
  natural; cachorro com cabeça e rabo articulados (`--dog`, rabo abana).
- Limites honestos: boca é a da imagem (falar = bob + legenda karaokê);
  giros de braço grandes mostram emenda no ombro (manter ≤~60°); poses
  laterais andar/costas não existem (só frontal). Demo: composição `GenDemo`.
- **Validação de corpo/proporção (dura, `trace_character.py`)**: fonte
  reprovada (exit 2) se: tocar a borda/cortar (sem pés), proporção da cabeça
  fora da faixa etária (adulto/idoso 0,31–0,42; criança 0,40–0,52), olhos sem
  par simétrico, sem boca (falante), sem pescoço, <2 braços/mãos, pernas não
  separadas ou <2 pés. **Altura/largura e segmentos** (mundo real, relativos
  à altura; cânone: virilha ≈½ altura, ponta dos dedos = meio da coxa,
  mão ≈ rosto, ombro ≈2 cabeças, quadril/ombro F≈1,03): altura/largura
  adulto 2,8–3,9 (criança 2,2–3,2), ombros/altura 0,20–0,34,
  quadril/altura 0,17–0,32, cabeça/ombros 0,35–0,80, dedos @0,50–0,70 da
  altura, sapato/altura 0,035–0,10, perna visível 0,22–0,52. Desvios de
  estilo cartoon (mão/rosto, dedos fundidos, nariz/orelha sob cabelo) =
  AVISO explícito no relatório, nunca aprovados em silêncio. Objetos de
  cena seguem escala real: porta 2,10 m, maçaneta ~1,00 m, cadeira assento
  0,45 m, mesa 0,75 m, janela peitoril ~1,10 m.
- **Rig traçado (BoneDry) — método provado no teste da Beatriz**
  (`BeatrizTest`, 2026-12-27): fonte gerada full-body → `trace_character.py`
  (validação dura acima) → SVG fatiado **nos joints** (clipping no cotovelo
  e na lateral do ombro, com overlap) → peças **rígidas de um osso só** por
  zona (rosto/cabelo = cabeça/torso; miolo do torso sem braço; braço
  superior/manga = `arm_upper`; antebraço/mão = `arm_fore`; tecido abaixo
  do cotovelo nunca gruda no antebraço). Peso geodésico multi-osso foi
  testado e **colapsa** as peças do braço — não usar. Animação: FK
  keyframed em ângulo de mundo (`ik2_deg` em `bonedry_story.py`; `ik_track`
  do BoneDry não reproduziu o repouso) + cabeça pelas falas. O export
  `.bd2d.json` traz posição de repouso + ângulo de mundo: o consumidor
  (`SkinnedFigure.tsx`) **compõe a cadeia FK** para achar a origem de cada
  joint (sem isso o antebraço gira no cotovelo errado e descola). Boca:
  `mouth_parts` no bones.json = só peças pequenas sobre a boca detectada
  (peça grande do rosto NÃO entra — senão o flap esmaga o rosto inteiro);
  flap = escala Y da malha pela amplitude RMS da fala. Olhos: **arco alto
  na franja é sobrancelha, não olho fechado** (olho fechado fica na linha
  dos olhos, ≥0,28 da altura do rosto); sobrancelha conta separado.
- **Animação por deformação de imagem é PROIBIDA** (malha texturizada /
  warp de foto): rejeitada expressamente pelo usuário. Personagem final
  = desenho vetorial autorado por peças com FK (`tools/chibi_beatriz.py`
  + `BeatrizTest.tsx`): formas Bézier por membro, boca redesenhada por
  estado (fechada/meio/aberta), juntas por sobreposição. Peças traceadas
  e o autorado geométrico v1/v2 também foram rejeitados (emendas/fios e
  visual de boneco) — refinar as formas até stills limpos antes do vídeo.
- **Entrega com mídia embutida no chat (sempre)**: vídeos, stills e
  arquivos vão embutidos inline na resposta ao usuário — nunca só o
  caminho no disco (regra registrada no AGENTS.md global e na skill).
  Procedimento testado: embutir = ler o arquivo com a ferramenta de
  leitura na mesma resposta; markdown sozinho não renderiza vídeo nesta
  interface; vídeo grande/Full HD ganha cópia 540×960 crf26 p/ o chat.
- Avaliado e **rejeitado**: pack CC0 modular do OpenGameArt (sprites de jogo
  brancos/genéricos em canvas 2048, frames laterais) — arte inferior ao
  gerado e sem leitura de identidade. Kenney 3D também fora (visual Blender).

## Rig de personagem (`src/components/Character.tsx`) — elenco nomeado

Personagem flat desenhado/animado **em código** (puro por frame, determinístico):

- braços com ombro + cotovelo (FK 2 segmentos); dedo apontando (`fingerR`)
- pernas com **joelho FK** + balanço de braços na caminhada (`walkPose`,
  envelope `walkAmp` p/ rampas de entrada/saída)
- cabeça inclinável, **olhar** (pupilas seguem `lookX/lookY`), **respiração**,
  blink, expressões (sobrancelha/boca/blush: happy/worried/surprised)
- boca falante por amplitude da voz (`talkPose`), adereços `torch`/`umbrella`
- biblioteca de poses: `wavePose`, `pointPose`, `hugPose`, `talkPose`, `walkPose`

Limite honesto: flat 2D frontal com formas primitivas — movimento certo,
arte simples (comparado ao Rive, parece montagem). Manter p/ o elenco fixo
de histórias (coerência de nomes/figurino/voz); preferir Rive quando o
asset couber na cena. Demo: composição `CharacterDemo`.

## Fontes integradas / prontas

| Fonte | O que tem | Licença | Status no repo |
|---|---|---|---|
| **Open Peeps** (`@opeepsfun/open-peeps`, npm) | **Só pessoas** (bustos montáveis: corpo/cabeça/rosto/barba/acessório) | **CC0** | ✅ integrado: `PeepFigure`, `peep-hero`, parlor |
| **Lucide** (`lucide-react`) | Ícones/objetos profissionais | ISC (livre) | ✅ integrado (object-hero, badges) |
| **Lottie** (`@remotion/lottie`) | Animações prontas (JSON) em loop | por arquivo (ver lote) | ✅ integrado: cena `lottie` + `public/lottie/salto.json` (original do repo) |
| **Wikimedia Commons** | Vídeo/foto reais via API pública **sem chave/limite** | **por arquivo** (CC BY / CC BY-SA etc. — conferir e atribuir quando exigido) | ✅ `tools/fetch_footage.py --scrape` (padrão) |
| **Pexels / Pixabay** | Vídeo real via API grátis (limite ~200 req/h) | Pexels: livre s/ atribuição | ⚠️ scrape hoje responde **403** (anti-bot) nos dois; API com chave grátis funciona (`--source pexels` sem `--scrape`) |
| **Rive** (`@remotion/rive`) | Personagens profissionais rigados autorados por nós | **próprio/CC0 apenas** (política do projeto) | ✅ integrado: cena `rive` + Bibo autoral (ver acima) |
| **Humaaans** (humaaans.com / GitHub Calinou) | Pessoas ilustradas mix-and-match (partes SVG: cabeça/corpo/roupas) | CC BY 4.0 | ❌ fora da política (exige crédito) — só referência de estudo |
| **unDraw** (undraw.co) | Ilustrações customizáveis por cor | licença do site; não redistribuir packs inalterados | roadmap sob demanda |
| **OpenMoji / Twemoji** | Objetos/emoji vetoriais | OpenMoji CC-BY-SA 4.0 · Twemoji CC-BY 4.0 (atribuição!) | opcional c/ atribuição |

Download de footage (sem chave, sem limite):

```bash
python tools/fetch_footage.py "ocean waves" --scrape --count 2   # Wikimedia (padrão)
python tools/fetch_footage.py "lighthouse"    --scrape --source pexels  # best-effort (403 comum)
PEXELS_API_KEY=xxxx python tools/fetch_footage.py "lighthouse storm"    # API oficial c/ chave grátis
```

Os arquivos vão p/ `assets/footage/` (gitignored) e entram via
`<OffthreadVideo>` como placa de fundo — visual ocupa o palco, legenda no
rodapé, **sem sobrepor** (regra do TEMPLATE).

Lottie: solte o JSON em `public/lottie/<nome>.json` (staging: `assets/lottie/`)
e use cena `{visual: "lottie", asset: "<nome>"}`. Loop contínuo é o uso
sincronizado; animações one-shot podem dessincronizar do relógio da cena.
Licença de cada JSON de terceiro anotada junto do arquivo.

## Quem cobre o quê (Open Peeps não basta sozinho)
| Camada | Fonte principal | Alternativas |
|---|---|---|
| Personagens (rostos/bustos) | Open Peeps ✅ (via elenco) · avatares Rive ✅ | Humaaans (corpos inteiros) |
| Personagens animados (gestos/andar/abraço) | **Rive autoral** ✅ (Bibo; recipe no gen.py p/ novos) p/ mascotes/kids; rig `Character` ✅ p/ elenco nomeado de histórias | Lottie próprio |
| Objetos/ícones | Lucide ✅ | OpenMoji/Twemoji, Lottie |
| Cenários/ambientes | SVG animado do `Tableau` ✅ (parlor/harbor/stairwell/garden/city-night) | unDraw, footage |
| Movimento pronto | Lottie ✅ | springs do Remotion |
| Realismo/cenário real | Wikimedia Commons ✅ sem chave (Pexels c/ chave grátis) | — |
| Voz (narração) | Edge TTS ✅ padrão aprovado · Piper/Kokoro locais ✅ | macOS `say` (fallback offline) |

Regra: biblioteca/elenco existente > código sob medida > footage > IA local.
Nenhuma fonte nova entra sem licença conferida + still de QA.

## Voz — engines comparados (medidos neste Mac)

Padrão continua o **Edge TTS** (vozes aprovadas Francisca/Antônio, grátis e
sem chave). Os engines locais entram como alternativa 100% offline via
`tools/prep.py --tts <edge|piper|kokoro>` (a cena pode trocar a voz por
`speaker` do elenco; o alinhamento karaokê Whisper é o mesmo p/ todos):

| Engine | Offline | Vozes pt-BR | Velocidade medida (M5) | Observação |
|---|---|---|---|---|
| **edge** (padrão) | não (serviço grátis MS) | FranciscaNeural (F), AntonioNeural (M) | rede | melhor prosódia; fx whisper/tense por frase |
| **piper** | ✅ 100% | `pt_BR-faber-medium` (M; as pt-BR do Piper são masculinas) | ~12× tempo real (CPU/ONNX) | voz baixa 1× do repo rhasspy p/ `assets/voices/piper/` (gitignored); femininas → usar kokoro |
| **kokoro** | ✅ 100% (MLX/GPU integrada do M5) | `pf_dora` (F), `pm_alex` (M) | ~0,3 s/frase após aquecer | requer `brew install espeak-ng` + `pip install kokoro-mlx`; modelo em cache local (~520 MB) |

## Como usar cada camada

- **Personagens:** elenco fixo acima; bustos Open Peeps no parlor/`peep-hero`,
  rig `Character` nos demais ambientes (blink/respiração/olhar sempre vivos;
  gestos via biblioteca de poses).
- **Objetos:** `object-hero` com ícone Lucide (`icon: "cat"`, `"mail"`…) ou
  desenho SVG próprio recolorível por tokens.
- **Cenários:** ambientes do `Tableau` — `parlor` (Peeps sentados, lareira/chuva),
  `harbor` (barco/gaivotas), `stairwell` (tocha/poeira), `garden` (cerca/árvore/
  nuvens/pássaros), `city-night` (prédios/chuva/guarda-chuva/lua) — sempre com
  movimento ambiente p/ não parecer slide parado. Demo: `AssetsDemo`.
- **Footage real:** ver comandos acima; conferir licença **por arquivo** no
  Commons (CC BY exige crédito — anotar no lote).
- **Lottie:** ver acima.

## IA local opcional (só se pedir)

No M5/16GB dá p/ gerar **imagens** locais grátis (Draw Things nativo ou
ComfyUI/MPS com modelos pequenos quantizados, ~30–60s/imagem) — útil p/
conceitos/placas únicas. **Vídeo** local (Wan/LTX) é pesado/lento nessa RAM
e inconsistente p/ produção: não é o caminho do template. Nada aqui depende
disso; é camada opcional e paga em tempo, não em dinheiro.

## Regras p/ assets novos
1. **Só CC0/domínio público/criação própria** (uso liberado, sem crédito
   devido) — CC BY e afins ficam FORA, mesmo permitidos com atribuição;
   referência de terceiros serve só p/ estudo, nunca embarcada. Anotar
   fonte+licença no lote antes de commitar. Footage/modelos baixados ficam
   fora do git (`assets/footage/`, `assets/voices/` no `.gitignore`).
2. Normalizar: SVG com `currentColor`/tokens quando possível.
3. Registrar a altura máxima do componente em `VISUAL_HEIGHTS`
   (`src/components/Template.tsx`) **e** em `tools/check_layout.py`.
4. Personagem recorrente entra em `src/data/personagens.json` **antes** de
   estrear; `peep`/`speaker` fora do elenco reprova no `check_layout`.
5. Still de QA do asset em cena antes de anunciar.
