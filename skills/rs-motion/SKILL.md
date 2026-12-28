---
name: rs-motion
description: Use when creating animated videos with rs-motion (shorts 9:16, stories 16:9, chibi character stories in the Docker studio, tutorials, motion graphics) — the Remotion template system in ~/www/rs-motion (github romeci/rs-motion). Covers declarative scenes, the Historia scenic comp with in-scene objects at fixed metric, Edge TTS voices (Francisca/Antônio), Whisper-synced karaoke captions, themes and QA stills.
---

# rs-motion — vídeos animados profissionais (Remotion)

Repo: `~/www/rs-motion` · GitHub pessoal: `romeci/rs-motion` · Método: `docs/TEMPLATE.md` · Visão/roadmap: `README.md` (raiz).

## Quando usar
Qualquer pedido de vídeo animado, tutorial animado, motion graphics, história
animada ou short animado. **Não** improvisar scripts PIL/Manim ad-hoc p/ esses
vídeos — o rs-motion é a fonte única (PIL/Manim foram protótipos aposentados).

## Fluxo obrigatório
1. **Cenas declarativas** em `data/scenes.json` (ou `examples/<nome>/scenes.json`):
   `{visual, title, sub, say, ...extras}`. Visuais Short: `hook checklist morph-doc table cta`;
   Story: `title-card tableau(+env/figures) storm-door fireplace object-hero graveyard door-horror stat quote cta-wide`.
   Sem balões de chat e sem dots de progresso (removidos por design).
2. **Voz**: uma das duas registradas — `pt-BR-FranciscaNeural` (padrão) ou
   `pt-BR-AntonioNeural`, **a que o usuário escolher** no pedido (`--rate=+5%`).
   Nunca voz `say` do macOS como padrão (só fallback offline).
3. **Prep**: `.venv/bin/python tools/prep.py --scenes <arquivo> --name <short|story|parteN> --voice <voz>`
   Ênfases: `phrases: [{t, fx}]` com `whisper|tense|reveal` variam **só o ritmo**
   (rate) — nunca pitch/volume, senão parece outra voz no meio da narração.
   Cadência: gramática completa e variada — pontuação guia as pausas
   (vírgula/ponto/dois-pontos), reticências só em clímax (≤1/parte);
   **uma síntese TTS por cena** (fragmentar trava a prosódia). Sem flash
   branco quadrado, sem dots de progresso, sem balões de chat.
   → narração + karaokê alinhado por Whisper (tempos reais) + SFX. Legenda é
   **progressiva** (palavra aparece ao ser falada) — nunca pré-exibir o texto todo.
4. **QA com stills ANTES do render cheio**: meio de cada cena
   (`npx remotion still ... --frame=N`, 30fps). Conferir centro, respiros,
   alinhamento, legenda só com o já falado. Corrigir e re-stillar se precisar.
5. **Render**: `npm run render:short` / `render:story` (tema via `--props`).
   Entregar com GIF de prévia + MP4.

## Formato padrão
- **Todo vídeo nasce em Instagram Reels 1080×1920** (`reels`), salvo pedido contrário.
- Outros formatos (TikTok, YT Shorts, Stories, Feed 4:5/1:1, YouTube 16:9) são
  composições prontas com os mesmos dados/áudio — specs e safe zones em
  `docs/FORMATOS.md`. Adaptar = renderizar a composição da plataforma
  (pré-voo: `tools/check_layout.py --format <chave>`).

## Regras de qualidade (inegociáveis)
- Layout **centrado** (padding simétrico); safe areas do `src/theme.ts`.
- **Padrão verificável:** `tools/check_layout.py` roda no fim do prep e
  reprova estouro de palco/chat/dots/"continua"/heterófona sem dicionário.
  Visual novo entra na tabela de alturas junto do componente; o Shell
  escala via `FitHeight` — nunca corrigir tamanho na mão por cena.
- **Nunca sobrepor** elementos (visual sobre texto ou vice-versa); zoom só
  dentro da moldura. Sem dots/bolinhas de slide, sem balões de chat.
- Gramática/oratória corretas **sempre** (frases completas, pontuação guia
  as pausas). Conto fechado **nunca** termina com "continua no próximo episódio".
- Pronúncia pt-BR: heterófonas (preze, sede, molho…) entram em
  `data/pronunciacao.json` **antes** de ir ao ar — o prep aplica o respelling
  só no áudio; a legenda mantém o texto original.
- Assets: elenco FIXO em `src/data/personagens.json` (aparência rig+Peeps e
  voz edge/piper/kokoro por personagem) — cena usa `figures[].name`, `peep`
  ou `speaker`; fora do elenco o check reprova. Preferir bibliotecas livres
  (Open Peeps CC0, Lucide, Lottie, footage Wikimedia CC0 sem chave) e o rig
  `Character` (gestos/andar/expressões) a desenhar à mão — licenças, pipeline
  e comparativo de TTS (edge padrão; piper/kokoro locais) em `docs/ASSETS.md`.
- **Licença liberada (inegociável):** só CC0/domínio público/criação própria
  — o usuário publica como obra dele, sem crédito devido. Personagens
  profissionais são Rive AUTORADOS (`assets/rive-src/*/gen.py` → `scene.rml`
  → publish; cena `rive`); asset CC BY/sem licença verificada não entra
  (só como referência de estudo). Asset novo: licença anotada + altura
  registrada + still de QA.
- **Personagem novo = modelo local:** gerar com Z-Image-Turbo/mflux
  (Apache-2.0, ~17s/img no M5), fatiar com `tools/gen_character.py` e animar
  com `SlicedCharacter` — receita, limites (boca fixa, emenda no ombro) e
  demo (`GenDemo`) em `docs/ASSETS.md`. Rig de código fica p/ elenco já
  publicado; os prontos licenciados (CC BY) só servem de estudo.
- **Coerência de personagem:** sexo/idade/físico/personalidade andam juntos
  e condizem com a voz (voz feminina ⇒ personagem feminino, etc.); o
  registro declara `sexo`/`idade`/`barba` e o check reprova incoerência.
  Cabelo longo nunca sobre queixo/mandíbula (lê-se como barba). Conferir o
  rosto de cada personagem nos frames do verify antes de entregar.
- **Vídeo entregue = vídeo verificado:** `tools/verify_video.py --expect
  <WxH> --max-dur <teto>` (dimensões/fps/SAR anti-achatamento/duração +
  frames p/ olhar) antes de copiar/enviar; cópia de chat nunca com scale
  anamórfico.
- **Duração é teto, não meta:** nunca passar do tempo pedido (plataforma
  corta o excesso); mirar ~95% do limite com respiros naturais. Se não
  couber no ritmo natural, encurta o TEXTO — nunca acelerar fala nem
  espremer legenda só p/ caber no relógio.
- Flex/grid p/ layout — nunca posicionar objeto por coordenada solta.
- Springs físicos com stagger; código **determinístico** (sem `Math.random`).
- Ícones Lucide React; tipografia Montserrat; temas por tokens (`dark/light/bold`).
- QA visual em stills é obrigatório — não entregar sem olhar os frames.

## Histórias cênicas + Studio (chibi — fluxo atual p/ histórias com personagens)
- Composição `Historia` + falas em `src/data/<projeto>.json` via API do Studio
  (`POST /api/lines/new` → `/api/lines` → `/api/regen` → `/api/render` com
  `composicao: Historia`): NÃO usar `scenes.json`/Peeps p/ essas histórias.
- Cada fala: `speaker` do elenco, texto na oratória de `docs/ORATORIA.md`
  (1 ideia/frase, 8–15 palavras, sem fragmento vocativo solto, sem vírgula
  antes de "e" aditivo, números por extenso), `gesture` (wave só
  saudação/despedida; point = indicar; both = falar calmo), `fx`
  (whisper/tense/reveal/normal) e `cenario` coerente com a hora da história
  (`noite` em mistério noturno — `jardim` é cenário de DIA, com sol).
- **`objetos[]` obrigatório:** tudo que a fala menciona aparece desenhado
  (`porta lamparina vento roseira sombra bidu chave carta chapeu-voando
  chapeu-roseira chapeu-cabeca`). Objeto SEMPRE na métrica da régua do mundo
  (adulto 855u; tabela em `docs/ORATORIA.md` §8: chapéu Ø350 = 1× o rosto,
  porta 430×650, Bidu ~250, lamparina ~135, carta ~120, chave ~45) — mesmo
  objeto, mesmo tamanho em toda cena; voo termina no destino; chapéu vestido
  desenhado sobre o cabelo; Bidu-objeto é gato (orelhas pontudas); sombra
  sobre a roseira. Miniatura ou gigante sem motivo reprova no QA.
- Elenco chibi autoral (Beatriz, Ernesto, Clara, Lia criança 72%, Bidu gato):
  rigs articulados por partes (`assets/chibi/` → `public/rigs/`). Animação
  por deformação de foto/imagem gerada é PROIBIDA pelo usuário — só rig FK.
- Partes = vídeos separados, sem rótulo "Parte N" dentro do vídeo; parte
  termina com gancho falado do próximo, última só fecha. Vídeo único fecha
  a história, sem gancho de continuação.
- Excluir vídeo no Studio apaga em cascata vídeo+falas+voz+legendas
  (resolução por `public/render-manifest.json`); personagens nunca são
  apagados. Runtime: container Kiri `rsmotion` (`https://rsmotion.kiri.local`,
  API local `127.0.0.1:48731`) — dirigir pela API, nunca pelo navegador.

## Evoluir o sistema
- Visual novo: componente em `src/components/` + registro no `switch` +
  impactos em `tools/prep.py` (`IMPACTS`) + still de QA.
- Tema novo: objeto em `THEMES` (`src/theme.ts`) + still nos dois formatos.
- **Nunca esquecer os 3 passos de entrega:** (1) atualizar `README.md`
  (+ `docs/TEMPLATE.md` se o método mudar), (2) commit, (3) push — nesta
  ordem, em toda entrega. Nada fica só local.
- Commits no fork pessoal com autor `Romeci Santos <git@romeci.com.br>`.

## Mídia no chat (obrigatório — nunca esquecer)

- Toda entrega (vídeo, stills, áudio, arquivos) SEMPRE embutida inline na
  resposta ao usuário — nunca só citar caminho de disco.
- **Como embutir (testado):** chamar a ferramenta de leitura NO ARQUIVO
  na mesma resposta — markdown `![...](<caminho>)` sozinho NÃO renderiza
  vídeo nesta interface. Vídeo >~2 MB/Full HD: gerar cópia 540×960 crf26
  p/ o chat e ler a cópia (Full HD fica no disco). **Vídeo MP4 não embute
  na bolha da mensagem** (markdown = alt-text; leitura = descartada;
  GIF = miniatura). O que toca (provado): `tools.browser.tabs.open({path})`
  via execute — player no painel de arquivos do app, ao lado do chat,
  com som. Arquivo dentro do workspace da sessão. Checklist obrigatório
  antes de enviar: a mídia foi lida com a ferramenta nesta resposta?
