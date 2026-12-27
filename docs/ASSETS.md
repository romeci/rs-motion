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

## Rig de personagem (`src/components/Character.tsx`)

Personagem flat desenhado/animado **em código** (puro por frame, determinístico):

- braços com ombro + cotovelo (FK 2 segmentos); dedo apontando (`fingerR`)
- pernas com **joelho FK** + balanço de braços na caminhada (`walkPose`,
  envelope `walkAmp` p/ rampas de entrada/saída)
- cabeça inclinável, **olhar** (pupilas seguem `lookX/lookY`), **respiração**,
  blink, expressões (sobrancelha/boca/blush: happy/worried/surprised)
- boca falante por amplitude da voz (`talkPose`), adereços `torch`/`umbrella`
- biblioteca de poses: `wavePose`, `pointPose`, `hugPose`, `talkPose`, `walkPose`

Limite honesto: flat 2D frontal (sem virar em 3D nem dedos individuais) —
ilustração animada limpa, não atuação realista. Demo: composição
`CharacterDemo` (acenar · apontar · caminhar · abraçar).

## Fontes integradas / prontas

| Fonte | O que tem | Licença | Status no repo |
|---|---|---|---|
| **Open Peeps** (`@opeepsfun/open-peeps`, npm) | **Só pessoas** (bustos montáveis: corpo/cabeça/rosto/barba/acessório) | **CC0** | ✅ integrado: `PeepFigure`, `peep-hero`, parlor |
| **Lucide** (`lucide-react`) | Ícones/objetos profissionais | ISC (livre) | ✅ integrado (object-hero, badges) |
| **Lottie** (`@remotion/lottie`) | Animações prontas (JSON) em loop | por arquivo (ver lote) | ✅ integrado: cena `lottie` + `public/lottie/salto.json` (original do repo) |
| **Wikimedia Commons** | Vídeo/foto reais via API pública **sem chave/limite** | **por arquivo** (CC BY / CC BY-SA etc. — conferir e atribuir quando exigido) | ✅ `tools/fetch_footage.py --scrape` (padrão) |
| **Pexels / Pixabay** | Vídeo real via API grátis (limite ~200 req/h) | Pexels: livre s/ atribuição | ⚠️ scrape hoje responde **403** (anti-bot) nos dois; API com chave grátis funciona (`--source pexels` sem `--scrape`) |
| **Humaaans** (humaaans.com) | Pessoas mix-and-match p/ cenas | conferir termos antes de redistribuir | roadmap sob demanda |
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
| Personagens (rostos/bustos) | Open Peeps ✅ (via elenco) | Humaaans (corpos inteiros) |
| Personagens animados (gestos/andar/abraço) | Rig `Character` ✅ (via elenco) | Lottie/Rive prontos |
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
1. Conferir a licença na fonte e anotar no lote (nome da fonte + licença)
   antes de commitar. Footage/modelos baixados ficam fora do git
   (`assets/footage/`, `assets/voices/` no `.gitignore`).
2. Normalizar: SVG com `currentColor`/tokens quando possível.
3. Registrar a altura máxima do componente em `VISUAL_HEIGHTS`
   (`src/components/Template.tsx`) **e** em `tools/check_layout.py`.
4. Personagem recorrente entra em `src/data/personagens.json` **antes** de
   estrear; `peep`/`speaker` fora do elenco reprova no `check_layout`.
5. Still de QA do asset em cena antes de anunciar.
