# rs-motion

Framework de **vídeos animados programáticos** (Remotion + React) para criar
shorts, histórias completas e tutoriais complexos — **dirigido por dados**:
você escreve as cenas (texto + visual), o sistema cuida de layout, animação,
voz, legenda karaokê sincronizada, SFX e render.

> Status: **v0.2** — Short (9:16) + Story (16:9) + **Studio em Docker** (`dashboard/`, porta 8787) com histórias cênicas chibi (`Historia`), elenco autoral, objetos em cena com métrica proporcional e agente por projeto.
> Este README é um documento vivo: toda feature nova atualiza este arquivo
> no mesmo commit (regra da skill `rs-motion`).

## Por que ele existe

Vídeos animados feitos com script solto (coordenadas manuais) nascem
desalinhados, descentrados e fora de sincronia. O rs-motion resolve na
arquitetura: **flexbox/grid** p/ layout, **springs físicos** p/ movimento,
**tempos reais do áudio** (Whisper) p/ legenda, e **tokens** p/ consistência
visual entre todos os vídeos.

## Formatos

| Formato | Canvas | Composição | Uso |
|---|---|---|---|
| **Reels ⭐ padrão** | 1080×1920 (9:16) | `ShortTutorial` | **todo vídeo nasce aqui** (Instagram Reels) |
| TikTok | 1080×1920 (9:16) | `TikTok` | mesmo conteúdo, safe do TikTok |
| YT Shorts | 1080×1920 (9:16) | `YTShorts` | mesmo conteúdo, safe do Shorts |
| Stories IG | 1080×1920 (9:16) | `StoryIG` | tela cheia, safe de Story |
| YouTube | 1920×1080 (16:9) | `StoryWide` / `YouTube` | histórias e apresentações |
| Feed 4:5 | 1080×1350 | `Feed45` | feed (grade corta o centro 1:1) |
| Quadrado | 1080×1080 (1:1) | `Square` | feed |

Specs oficiais, safe zones e fontes: **`docs/FORMATOS.md`**. Adaptar um vídeo
p/ outra plataforma = renderizar a composição dela (mesmos dados/áudio).

## Docker (dashboard completo)

`Dockerfile` único: Node 22 + Remotion (Chromium incluso) + Python 3.11 com
TTS/Whisper + ffmpeg. O dashboard roda em `/` (porta interna **8787**,
`GET /health`).

```bash
docker build -t rsmotion-studio .
docker compose up -d        # http://127.0.0.1:48731
```

- **Volumes persistentes**: `outputs/` (vídeos), `public/` (vozes, músicas,
  rigs e `dashboard-config.json` do provedor), `src/data/` (projetos de falas).
- **Env**: `TZ`, `PORT`, `HOST`, `RSMOTION_CONFIG`, e do provedor do agente
  `PROVIDER_URL`, `PROVIDER_TOKEN`, `PROVIDER_MODEL` (opcionais — sem env,
  configure pela tela; o token salvo fica no volume `public/`).
- **Easypanel (futuro)**: source `github romeci/rs-motion` + build
  `dockerfile` (raiz), porta interna 8787 atrás do domínio do template
  (host só com hífen), volumes `rsmotion_outputs`→`/app/outputs`,
  `rsmotion_public`→`/app/public`, `rsmotion_falas`→`/app/src/data`.

## Início rápido

Pré-requisitos: **Node 18+**, **Python 3.12**, **ffmpeg**.

```bash
git clone git@romeic.com.br:romeci/rs-motion.git
cd rs-motion
npm install
npx remotion browser ensure        # baixa o Chrome headless (1x)

python3.12 -m venv .venv
.venv/bin/pip install edge-tts faster-whisper

# 1) adapte data/scenes.json (ou examples/*/scenes.json) ao seu tema
# 2) gere voz + karaokê + SFX:
.venv/bin/python tools/prep.py --voice pt-BR-FranciscaNeural
#    histórias: .venv/bin/python tools/prep.py --scenes examples/story-futuro/scenes.json --name story

# 3) QA visual (frames intermediários de cada cena):
npx remotion still src/index.ts ShortTutorial outputs/still.png --frame=270

# 4) render:
npm run render:short               # ou render:story
# ou preview interativo: npm run studio
```

## Criar qualquer vídeo (método)

**1 cena = 1 objeto declarativo** em `scenes.json`:

```json
{
  "visual": "checklist",
  "title": "1  RESUMIR E-MAILS",
  "sub": "prioridades em segundos",
  "say": "Um: resumir e-mails longos e já sair com a lista de prioridades."
}
```

- `say` → voz (Edge TTS) + **Whisper alinha palavra a palavra**;
  as palavras são realinhadas ao texto exato do roteiro (difflib).
- A legenda **aparece palavra por palavra** conforme a fala (pop elástico),
  nunca vem pronta destacando depois.
- `title`/`sub` quebram sozinhos (flexbox) — texto longo não estoura.

### Vozes registradas (escolha por vídeo)
- `pt-BR-FranciscaNeural` (feminina, padrão sem escolha)
- `pt-BR-AntonioNeural` (masculina)
- Ambas `--rate=+5%`. **Nunca** usar voz robótica de sistema (`say`) como padrão.

### Catálogo de visuais

Short (9:16): `hook` · `checklist` · `morph-doc` · `table` · `cta` ·
`word-mask` · `type-path` · `letter-wave` (kinetic type — absorvido do Cinetic; texto-fonte em `text`, fallback `sub`/`title`)
Story (16:9): `title-card` (cenário animado) · `tableau` (ambientes parlor/harbor/stairwell com personagens em cena) ·
`storm-door` · `fireplace` · `object-hero` · `graveyard` · `door-horror` · `window-bird` · `yarn-chase` · `stat` (+`value/suffix/label`) ·
`quote` (+`text/author`) · `cta-wide` (+`button`)

### Temas (`src/theme.ts`)
Tokens de cor/superfície/acentos: **`dark`** (padrão), **`light`**, **`bold`**.
Novo segmento = novo tema + novo `scenes.json` — nunca um layout novo.

## Arquitetura

```
data/scenes.json ──► tools/prep.py ──► public/*narration.wav, *sfx.wav
                     (Edge TTS + Whisper + synth) ─► src/data/timings*.json
                                                            │
src/theme.ts (tokens) ─► src/components/Template.tsx (Short: Shell+visuais+karokê)
src/components/StoryWide.tsx (Story: shell/veruais 16:9) ─┴─► Remotion render ─► MP4
```

- **Layout:** coluna flex centrada, padding lateral **simétrico** (70px) —
  tudo no eixo central do canvas; larguras máximas mantêm fora das zonas
  dos botões/UI do Instagram (base 380px livre).
- **Movimento:** `spring()` físico com stagger; **determinístico** (sem `Math.random`).
- **Sem sobreposição:** visual nunca cobre texto nem o contrário (zoom só
  dentro da moldura do palco); **sem bolinhas de slide/dots** e **sem balões
  de chat** — salvo pedido explícito do usuário.
- **Padrões verificáveis:** `tools/check_layout.py` roda no fim do prep e
  reprova estouro de palco (escala <55%), chat/dots, “continua no próximo
  episódio” e heterófona sem dicionário. O Shell escala cada visual pela
  altura disponível da cena (`FitHeight`) — nada é ajustado à mão por vídeo.
- **Assets locais sem saldo:** elenco fixo de personagens
  (`src/data/personagens.json`: aparência + Peeps CC0 + voz por engine),
  rig em código (gestos/andar/abraço/blink/olhar), Lucide, cenários SVG
  animados (parlor/harbor/stairwell/garden/city-night), Lottie, footage da
  Wikimedia (sem chave/limite) e TTS local opcional (Piper/Kokoro, além do
  Edge padrão) — tudo no M5, render Full HD 30 fps. Personagens
  profissionais em Rive são **autorações próprias** (`assets/rive-src/`).
  **Licença liberada em tudo:** só CC0/domínio público/criação própria —
  asset CC BY não entra. Detalhe e comparativos em **`docs/ASSETS.md`**.
- **Gramática/oratória sempre:** frases completas e variadas, pontuação
  guiando as pausas, legenda quebrada por sintaxe. Conto fechado **nunca**
  termina com “continua no próximo episódio”.
- **Áudio:** narração + música (loop, ducking) + SFX sintetizados por tipo de cena.
- **Ritmo e timing (painel “Ritmo e timing” do Studio, absorvido do Cinetic):**
  *pace review* por fala (duração, pausa antes, palavras/s, total de silêncio),
  campo `referencia` {url, nota} no projeto (estudo de timing/movimento — arte
  sempre original), **phrasing manual** (arrastar palavras sobre waveform/régua
  da fala; salva override em `src/data/<stem>-phrasing.json` que vence o
  alinhamento automático no regen), still de 1 frame com/sem legenda
  (`hideCaptions`), **stems** `-stem-falas.wav`/`-stem-musica.wav` gerados no
  regen e **pacote editável** `.zip` (falas + phrasing + wav/stems + props).
- **Spring por cena:** `scenes.json` aceita `spring: {stiffness, damping, mass}`
  (cabeçalho, legenda e visuais kinetic usam a config da cena; demais visuais
  mantêm seus defaults).
- **Histórias cênicas + Studio:** falas em `src/data/<projeto>.json` (`speaker`, texto na oratória de `docs/ORATORIA.md`, `gesture`, `fx`, `cenario`, `objetos[]`) viram áudio por personagem + karaokê e a composição `Historia` (cenário/hora por fala, falante entra em quadro, câmera suave) — editável na timeline do Studio, com agente por projeto e exclusão em cascata (vídeo + falas + voz + legendas via `public/render-manifest.json`; personagens nunca são apagados). Elenco chibi autoral articulado por partes: Beatriz, Ernesto, Clara, Lia (criança, 72%) e o gato Bidu, com proporções fixas na mesma baseline.
- **Objetos em cena com métrica (obrigatório):** tudo que a fala menciona aparece desenhado (`objetos[]`: `chapeu-voando`, `chapeu-roseira`, `chapeu-cabeca`, `roseira`, `porta`, `vento`, `bidu`, `sombra`, `lamparina`, `carta`, `chave`) no tamanho proporcional fixo da régua do mundo (adulto = 855u; tabela completa em `docs/ORATORIA.md` §8) — mesmo objeto, mesmo tamanho em toda cena, voo terminando no destino (o chapéu pousa na roseira e termina vestido na cabeça, desenhado sobre o cabelo).
- **Ênfases de voz:** qualquer cena pode trocar `say` por
  `phrases: [{t, fx}]` — `whisper`/`tense`/`reveal` variam **só o ritmo**
  por frase no Edge TTS (pitch/volume intocados: a voz nunca "troca de corpo").
- **Pronúncia pt-BR:** `data/pronunciacao.json` corrige heterófonas antes da
  síntese (ex.: “que se **prése**”, “**sêde**” de sede) — só no áudio; a legenda
  mantém a grafia original. Palavra nova ambígua entra no dicionário junto da cena.

## Estrutura do repositório

```
├─ data/scenes.json            roteiro padrão do Short
├─ examples/
│  ├─ short-ia/scenes.json     exemplo tutorial (9:16)
│  ├─ story-futuro/scenes.json exemplo história (16:9)
│  ├─ misterio-farol/          mistério em 3 partes (exemplo anterior)
│  ├─ misterio-pata/           A Pata do Macaco — conto em 3 partes c/ visuais de cena
│  └─ gato-herdeiro/           história única e divertida sobre um gato (~72s)
├─ dashboard/                  Studio web (server.py + index.html): API, timeline, agente, Docker
├─ docs/TEMPLATE.md            método operacional completo
├─ skills/rs-motion/SKILL.md   skill do agente (cópia versionada)
├─ src/
│  ├─ theme.ts                 tokens de tema + formatos + safe areas
│  ├─ components/Template.tsx  Short: Shell, karaokê, 5 visuais
│  ├─ components/StoryWide.tsx Story: shell + 5 visuais 16:9
│  ├─ components/Historia.tsx histórias cênicas chibi (cenário/hora por fala, objetos em cena)
│  ├─ Root.tsx                 registro das composições
│  └─ data/timings*.json       tempos reais (gerados pelo prep)
├─ tools/prep.py               voz + Whisper/karaokê + SFX + música
└─ public/                     áudios gerados (regeneráveis via prep)
```

## Adicionar recursos (fluxo obrigatório)

1. Novo visual: componente em `src/components/` (recebe `theme`; largura ≤100%) →
   registrar no `switch` da composição → impactos SFX em `tools/prep.py` (`IMPACTS`).
2. Novo tema: objeto em `THEMES` (`src/theme.ts`) + still de QA.
3. Nova composição/formato: registrar em `Root.tsx` + `FORMATS`.
4. **Entrega em 3 passos, sempre:** atualizar este README (+ `docs/TEMPLATE.md`
   se o método mudar) → commit → push. Nada fica só no disco local.
5. QA: stills no meio de cada cena (alinhamento, respiros, legenda) antes do render cheio.

## Roadmap

- [ ] Composição Square (1:1) reusando os visuais do Short
- [x] Personagens ricamente animados (SVG rigged por partes, boca sincronizada) — elenco chibi autoral
- [ ] Visuais: `chart-line`, `code-block`, `terminal`, `timeline`, `comparison`, `map-pin`
- [ ] Exportação de legendas `.srt` sidecar
- [ ] Render em lote via API/CLI (`rs-motion render scenes.json --voice antonio --theme light`)
- [ ] Galeria de exemplos por segmento (finanças, saúde, educação, tech)

## Licença

MIT — veja [LICENSE](LICENSE). Autoria: Romeci Santos (`romeci`).
