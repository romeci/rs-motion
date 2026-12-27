# Oratória, fonética e escrita para narração em pt-BR (padrão rs-motion)

Regras obrigatórias para qualquer história, tutorial ou texto falado —
agente e pipeline (`dashboard/server.py` + `tools/prep.py`) aplicam isto.
Fontes estudadas em 2026-12-27:

- AudiAI — “Como escrever textos que soam naturais quando narrados por IA”:
  https://audiai.com.br/blog/como-escrever-textos-que-soam-naturais-quando-narrados-por-ia
- Deepnia — “Ritmo e pausas na narração com voz IA”:
  https://deepnia.com/pt/blog/ritmo-e-pausas-na-narracao-com-ia
- ManyMotion — “Roteiro de narração: método, estrutura e exemplos”:
  https://manymotion.com/pt/blog/how-to-write-a-voiceover-script
- SceneMixer — “Escreva ganchos e cliffhangers no seu roteiro de drama curto”:
  https://scenemixer.com/pt/guides/write-hooks-and-cliffhangers-into-your-script/

## 1. Estrutura (toda história)

1. **Gancho na 1ª frase** (< 10 palavras): comece no meio do conflito/pergunta,
   nunca com ambientação (“Bom dia”, apresentação longa).
2. **Problema → desenvolvimento → virada → fecho**: uma ideia por bloco;
   cada cena tem alguém querendo algo e algo atrapalhando.
3. **Partes são vídeos separados**: história longa = vários projetos/MP4s.
   Nunca “Parte 1/2/3” dentro de um vídeo só nem no texto das falas.
4. **Cliffhanger no fim de cada parte** (exceto a última): pergunta aberta,
   revelação parcial ou chegada — uma frase que instiga o próximo episódio.
   A última parte **só fecha**: sem gancho, sem “continua no próximo episódio”.

## 2. Escrita para o ouvido (fluxo natural)

1. **Uma ideia por frase**, 8–15 palavras em média; frases curtas respiram.
2. **Fluxo único por fala**: NÃO usar fragmentos soltos como frases
   (“Calma, Beatriz.” sozinho cria pausa artificial de fim de frase no TTS e
   soa falso — ninguém fala assim). Vocativo vai integrado à frase:
   “Calma, Beatriz, eu vou investigar cada pista.”
3. **Sem vírgula antes de “e” aditivo** no meio da frase (“…, e vou…” pausa
   errada); vírgula só antes de adversativa (mas/porém) ou lista real.
4. **Não quebrar grupo de sentido** só para furar pausa; corte depois da ideia
   completa. Acúmulo de vírgulas/travessões/reticências altera a entonação de
   forma imprevisível — reticências: no máximo 1 por história, só no clímax.
5. **Pontuação = direção**: vírgula = respiro curto; ponto = pausa maior;
   frase curta sozinha = peso. Se a pausa soou apressada, reduza densidade,
   não só a velocidade.
6. **Números por extenso** (“trinta e nove reais”, “primeiro lugar”), siglas
   separadas (“C E P”), nada de símbolos/listas/marcadores de tela no texto.
7. **Ler em voz alta e cortar**: orçamento de 2–2,5 palavras/segundo
   (~130–150 ppm); mire no limite inferior — 10% de respiro vale mais que
   10% de palavras. Uma síntese por fala/cena, nunca fragmentar o texto.
8. **Teste curto antes do todo** e escuta do arquivo final completo; mude uma
   variável por vez (texto, voz, velocidade) para saber o que resolveu.

## 3. Fonética e entonação

1. **Texto ortográfico correto na legenda**; a pronúncia é resolvida na síntese
   por `data/pronunciacao.json` (respelling aplicado em `tools/prep.py`,
   frases com prioridade sobre palavras). Palavra estranha/estrangeira fora
   do dicionário: escreva no cadastro de pronúncia **antes** de gerar.
2. **Entonação por fala (`fx`)**: `normal` (padrão), `whisper` (segredo,
   −6% volume), `tense` (clímax), `reveal` (revelação/fecho) — só ritmo/volume,
   nunca pitch (muda a voz). Lia (criança) mais rápida.
3. **Normalização só do áudio** (`dashboard/server.py`): remove vírgula antes
   de “e” aditivo e costura fragmento de vocativo inicial na frase seguinte —
   a legenda mantém o texto original do roteiro.

## 4. Checklist antes de renderizar

- [ ] Primeira fala = gancho (< 10 palavras, já no conflito)
- [ ] Cada fala: 1 ideia, fluxo único, sem fragmento solto nem “X, e …”
- [ ] Sem “Nome:” no texto, sem “Parte N” no vídeo, sem reticências extras
- [ ] Cenário e gesto coerentes com o texto; fx só onde há motivo
- [ ] Fins de parte (exceto última) = cliffhanger; última = só fecho
- [ ] Áudio regenerado DEPOIS do texto final; escutado no MP4 exportado
