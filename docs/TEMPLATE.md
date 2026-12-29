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
- **Gramática e oratória (obrigatório):** frases **completas e variadas**
  (longas descritivas + curtas de impacto, no máximo ~1/3), pontuação
  correta guiando as pausas (vírgula = respiro curto, ponto = pausa cheia,
  dois-pontos antes de declaração). Reticências só em clímax (≤1 por parte) —
  nunca em série: fragmento picotado cansa e soa robótico. Uma pergunta
  retórica por parte, no gancho. Síntese **única por cena** (fragmentar
  trava a prosódia); pausa de 0,25s só entre frases com FX distinto.
  Legenda quebra **por sintaxe** (nunca no meio de uma locução nem deixando
  palavra órfã sozinha na última linha).

## Pronúncia pt-BR (dicionário padrão)
- `data/pronunciacao.json` é aplicado **automaticamente** pelo prep antes de
  sintetizar (frases antes de palavras; acento guia a vogal: é=aberto, ê=fechado).
  A legenda mantém a ortografia original do roteiro.
- Heterófona nova (ex.: `preze` → `prése`, `sede`, `molho`, `afeto`) entra no
  dicionário **no mesmo commit** da cena que a usa — nunca confiar só na ortografia.

## Formatos (padrão: Instagram Reels)
- Todo vídeo nasce em **Reels 1080×1920** (`reels`), salvo pedido contrário.
- Outros formatos são **composições prontas** (`TikTok`, `YTShorts`, `StoryIG`,
  `Feed45`, `Square`, `YouTube`) com o mesmo `scenes.json`/áudio — adaptar é
  só renderizar a composição da plataforma. Specs e safe zones: `docs/FORMATOS.md`.
- Antes de renderizar formato ≠ padrão, rode o pré-voo:
  `python3 tools/check_layout.py --format <chave> src/data/<timings>.json`.

## Assets (objetos/personagens/cenários)
- Personagem recorrente é do **elenco fixo** (`src/data/personagens.json`):
  aparência (rig + Peeps), figurino e voz por engine numa entrada só.
  Cena referencia por `figures[].name`, `peep` ou `speaker`; fora do elenco
  o `check_layout` reprova. Nunca mude cor/voz de quem já publicou sem
  registrar.
- **Coerência de personagem (obrigatória):** sexo, idade (criança/jovem/
  adulto/idoso), físico (barba, cabelo, corpo) e personalidade (gestos,
  entonação) andam juntos — voz feminina exige personagem feminino, voz
  de idoso corpo/energia de idoso, criança proporção/voz de criança.
  O registro declara `sexo`/`idade`/`barba`; o `check_layout` reprova voz
  incoerente com o sexo e barba em mulher. Cabelo longo NUNCA desce sobre
  queixo/mandíbula (lê-se como barba — erro já cometido e corrigido).
  Antes de publicar, conferir o still do rosto de cada personagem.
- Preferir **biblioteca livre** (Open Peeps CC0 via elenco, Lucide p/
  objetos, Lottie, footage Wikimedia sem chave) a desenhar forma nova à
  mão. Gestos/expressões: rig `Character` (biblioteca de poses) antes de
  inventar desenho novo. Licenças e pipeline: `docs/ASSETS.md`.
- **Licença liberada sempre:** só CC0/domínio público/criação própria
  (personagens Rive autorados em `assets/rive-src/`). Asset CC BY ou sem
  licença verificada NÃO entra — referência externa é só p/ estudo.
- Voz: Edge TTS é o padrão aprovado; `--tts piper|kokoro` no prep gera a
  narração 100% local (mesmo alinhamento Whisper/karaokê), com voz por
  `speaker` do elenco.
- Asset novo entra com: licença anotada, altura registrada nos dois
  `VISUAL_HEIGHTS` e still de QA.
- **Entrega verificada (obrigatório):** todo MP4 entregue passa por
  `tools/verify_video.py --expect <WxH do formato>` (dimensões, fps ≥30,
  SAR 1:1 anti-achatamento) + inspeção visual dos frames extraídos ANTES
  de copiar/enviar. Cópia p/ chat = master direto ou scale proporcional —
  **nunca** `scale=` definindo W e H de proporções diferentes (achatou o
  Bibo em 720×360 uma vez; não repete).
- **Hardware antes de baixar:** validar o tamanho do modelo contra a RAM
  LIVRE (16 GB totais ≠ disponíveis; sistema + OpenCode consomem junto) —
  pesos quantizados + ativação precisam caber com folga, senão não baixa
  (ex.: Qwen-Image-Edit estourou 29 GB e foi descartado; Z-Image-Turbo q4
  usa pico de 4,2 GB). Modelo sem uso = apagar do cache ao fim do teste.
- **Duração é TETO, não meta:** o vídeo NUNCA passa do tempo pedido
  (plataforma corta o excesso — ex.: pedido de 30s ⇒ teto de 30s, mirando
  ~28–29s). Mais curto é ok; estourado, não. Se o conteúdo não couber no
  ritmo natural, encurta-se o TEXTO — nunca acelerar fala/espremer legenda
  só p/ caber. Conferir com `verify_video.py --max-dur <teto>` (o prep e o
  `dialogo.py` já nascem com teto: `--max`).

## Regras visuais inegociáveis
- **Nunca sobrepor elementos**: objeto/visual sobre texto (ou texto sobre
  objeto) é proibido — zoom só dentro da moldura do palco; palco com
  `overflow: hidden` + gap de 36px. Componente deve caber no palco **com a
  legenda mais longa possível** (altura total ≤ ~70% do palco); conferir nos stills.
- **Padrão verificável (não ajuste manual):** `tools/check_layout.py` roda no
  fim do `prep.py` e **reprova o build** se algum visual estourar o palco
  (escala <55%), usar chat/dots, ter "continua no próximo episódio" ou
  heterófona sem dicionário. Todo visual novo entra na tabela de alturas
  (`VISUAL_HEIGHTS` nos dois lugares) junto do componente; o Shell escala
  tudo via `FitHeight` pela altura disponível **daquela cena**.
- **Sem bolinhas de slide/dots** e **sem balões de chat** — nunca, salvo pedido explícito.
- **Conto fechado não termina com "continua no próximo episódio"** — final conclusivo,
  com gancho temático quando for série (sem numeração de episódio).
- Tudo **centrado** (padding simétrico), larguras ≤700px no Short.
- Safe zones: topo ≥150px, direita ≥918px livre, base 380px livre (Short).
- Entradas com spring + stagger; **determinístico** (nada de `Math.random`).
- Legenda karaokê **progressiva** com tempos Whisper reais (nunca proporcional).

## Adicionar visual/tema/composição
Ver "Adicionar recursos" no README. Regra de ouro — **os 3 passos de entrega
de toda mudança:** (1) atualizar README + este doc, (2) commit, (3) push.
Nada fica só local; o repositório é a fonte da verdade do método.

## Ritmo, timing manual e kinetic (absorvido do Cinetic)
- **Pace review** (Studio → painel “Ritmo e timing”): duração, pausa antes,
  palavras/s e silêncio total por fala; clique abre a fala no phrasing já
  tocando o áudio. Campo `referencia: {url, nota}` no projeto — só estudo de
  timing/movimento de referência, arte sempre original (licença CC0 mantida).
- **Phrasing manual:** arrastar as palavras na régua da fala salva override em
  `src/data/<stem>-phrasing.json` (`{"<idx>": [{t, startMs, endMs}]}`); o regen
  aplica o override sobre o alinhamento Whisper (`apply_phrasing`). Limpar o
  override volta ao automático. Hierarquia: manual > Whisper > SentenceBoundary.
- **Still de QA:** 1 frame do meio da fala, com/sem legenda (`hideCaptions` na
  composição `Historia`) — conferir paleta/desenho antes do render cheio.
- **Stems/pacote:** todo regen do Studio grava `<stem>-stem-falas.wav` (e
  `-stem-musica.wav` quando há música); “Baixar pacote editável” gera
  `outputs/<stem>-pacote.zip` (falas + phrasing + wav/stems + props + manifesto).
- **Kinetic type (Short):** `word-mask` (palavras ciclando como máscara de
  blobs em movimento), `type-path` (texto ao longo de arco, com ponto-guia),
  `letter-wave` (letras em onda com stagger). Texto-fonte: `text` → `sub` →
  `title`. Altura registrada em `VISUAL_HEIGHTS` (Template + check_layout) e
  impactos em `IMPACTS` (prep.py), como todo visual novo.
- **Spring por cena:** `spring: {stiffness, damping, mass}` no `scenes.json`
  vale p/ cabeçalho, legenda e visuais kinetic daquela cena.
