# Assets — objetos, figuras, cenários e personagens (sem GPU, sem pagar IA)

Estratégia do rs-motion p/ qualidade visual **sem** modelo gerador pago e sem
GPU dedicada: bibliotecas vetoriais livres + footage gratuito + rig em código.
Ordem de preferência p/ qualquer elemento novo:

1. **Biblioteca livre existente** (licença conferida abaixo)
2. **Código** (formas/SVG do template, com tokens de cor)
3. **Footage real** (B-roll) quando o cenário pede realidade
4. _(último caso)_ IA local no hardware — ver "IA local opcional"

## Fontes integradas / prontas

| Fonte | O que tem | Licença | Status no repo |
|---|---|---|---|
| **Open Peeps** (`@opeepsfun/open-peeps`, npm) | **Só pessoas** (bustos montáveis: corpo/cabeça/rosto/barba/acessório) | **CC0** (domínio público) | ✅ integrado: `PeepFigure` + parlor do `Tableau` |
| **Lucide** (`lucide-react`) | Ícones/objetos profissionais | ISC (livre) | ✅ integrado (object-hero, badges) |
| **Humaaans** (humaaans.com) | Pessoas mix-and-match p/ cenas | conferir termos no site antes de redistribuir | roadmap: pacote de poses p/ `tableau` |
| **unDraw** (undraw.co) | Ilustrações de cenas/objetos customizáveis por cor | licença permissiva do site; não redistribuir packs inalterados | roadmap: baixar SVGs p/ `assets/svg/scenarios/` |
| **OpenMoji / Twemoji** | Objetos/emoji vetoriais consistentes | OpenMoji CC-BY-SA 4.0 · Twemoji CC-BY 4.0 (atribuição!) | opcional, com atribuição no rodapé do projeto |
| **LottieFiles (grátis)** | Animações prontas (JSON) de objetos/cenas | **Lottie Simple License**: comercial, sem atribuição | roadmap: `@remotion/lottie` + `assets/lottie/*.json` |
| **Pexels / Pixabay** | Vídeo/foto reais (cenários) via API grátis | Pexels: livre, sem atribuição obrigatória | ✅ `tools/fetch_footage.py` pronto (requer chave grátis do usuário) |

## Quem cobre o quê (Open Peeps não basta sozinho)
| Camada | Fonte principal | Alternativas |
|---|---|---|
| Personagens (rostos/bustos) | Open Peeps ✅ | Humaaans (corpos inteiros), unDraw (figuras em cena) |
| Objetos/ícones | Lucide ✅ (embutido) | OpenMoji/Twemoji, Lottie objetos |
| Cenários/ambientes | SVG do template (`Tableau`: parlor/harbor/stairwell) ✅ | unDraw (ilustração única), footage real |
| Movimento pronto | Lottie (roadmap, `assets/lottie/`) | springs do Remotion (template) |
| Realismo/cenário real | Pexels/Pixabay via `fetch_footage.py` (requer chave grátis) | — |

Regra: biblioteca existente > SVG sob medida no template > footage > IA local.
Nenhuma fonte nova entra sem licença conferida + still de QA.

## Como usar cada camada

- **Personagens:** `PeepFigure` (preset por nome) ou `peep-hero` em cena;
  no `tableau` parlor os sentados já são Open Peeps. Animação = spring de
  entrada + balanço/rotação leve do conjunto (rig por figura inteira).
- **Objetos:** `object-hero` com ícone Lucide (`icon: "cat"`, `"mail"`…) ou
  desenho SVG próprio das cenas (pata, envelope) recolorível por tokens.
- **Cenários:** ambientes do `Tableau` (parlor/harbor/stairwell) e fundos
  (`NightBackdrop`, `LighthouseBackdrop`) — sempre com movimento ambiente
  (chuva, fogo, neblina, feixe) p/ não parecer slide parado.
- **Footage real:** com a chave, `fetch_footage.py "lighthouse storm"` baixa
  MP4s p/ `assets/footage/`; usar via `<OffthreadVideo>` como placa de fundo
  com o texto por cima **sem sobrepor** (o visual ocupa o palco, a legenda
  fica no rodapé — regra do TEMPLATE).
- **Lottie (roadmap):** soltar o JSON em `assets/lottie/`, cena `lottie`
  com `@remotion/lottie` (`Player`, loop/springs locais do próprio arquivo).

## IA local opcional (só se pedir)

No M5/16GB dá p/ gerar **imagens** locais grátis (Draw Things nativo ou
ComfyUI/MPS com modelos pequenos quantizados, ~30–60s/imagem) — útil p/
conceitos/placas únicas. **Vídeo** local (Wan/LTX) é pesado/lento nessa RAM
e inconsistente p/ produção: não é o caminho do template. Nada aqui depende
disso; é camada opcional e paga em tempo, não em dinheiro.

## Regras p/ assets novos
1. Conferir a licença na fonte e anotar em `assets/README`-style do lote
   (nome da fonte + licença) antes de commitar.
2. Normalizar: SVG com `currentColor`/tokens quando possível; renomear
   `assets/svg/<categoria>/<nome>.svg`.
3. Registrar a altura máxima do componente em `VISUAL_HEIGHTS`
   (`src/components/Template.tsx`) **e** em `tools/check_layout.py`.
4. Still de QA do asset em cena antes de anunciar.
