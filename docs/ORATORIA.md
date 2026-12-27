# Oratória, fonética e escrita para narração em pt-BR (padrão rs-motion)

Estudo consolidado em 2026-12-27 — vale para **qualquer** história, tutorial
ou texto falado do projeto. Agente e pipeline (`dashboard/server.py`,
`tools/prep.py`) aplicam estas regras.

Fontes:
- Vocativo: Mundo Educação (UOL) — https://mundoeducacao.uol.com.br/gramatica/o-uso-virgula-no-vocativo.htm
- Vírgula antes do “e”: Manual de Comunicação do Senado —
  https://www12.senado.leg.br/manualdecomunicacao/estilos/virgula-antes-da-conjuncao-e
  e Dicio — https://www.dicio.com.br/virgula-antes-do-e-quando-usar/
- Texto natural p/ TTS: AudiAI —
  https://audiai.com.br/blog/como-escrever-textos-que-soam-naturais-quando-narrados-por-ia
- Ritmo/pausas: Deepnia —
  https://deepnia.com/pt/blog/ritmo-e-pausas-na-narracao-com-ia
- Roteiro p/ o ouvido (método/estrutura): ManyMotion —
  https://manymotion.com/pt/blog/how-to-write-a-voiceover-script
- Ganchos/cliffhangers: SceneMixer —
  https://scenemixer.com/pt/guides/write-hooks-and-cliffhangers-into-your-script/

## 1. Vocativo — a vírgula é ortografia; o fluxo é prosódia

Regra gramatical (Mundo Educação/TJSC): o vocativo é termo isolado, separado
por vírgula **nas três posições** — início (vírgula depois), meio (entre
vírgulas), fim (vírgula antes). Sem ela, a frase fica errada na escrita:
“Calma, Beatriz, eu vou investigar…” ✓ · “Obrigada, pessoal!” ✓ (escrita).

O erro que o ouvido percebe não é a vírgula — é **fragmentar o vocativo como
frase sozinha**: “Calma, Beatriz.” + ponto final cria unidade entonacional
própria, com pausa de fim de frase e queda melódica — soa como ordem picotada,
ninguém fala assim. Correto para fala natural: **um só fluxo por fala**,
vocativo integrado à oração (“Calma, Beatriz, eu vou investigar cada pista.”),
com a pausa curta de vírgula — que é exatamente a pausa que a gramática manda
marcar. Regra prática:

- Vocativo abre a fala → integra na mesma frase (separar só para chamar
  atenção de verdade, com exclamação: “Beatriz! Olha isso.”).
- “Obrigada, pessoal!” isolado soa como duas frases no TTS; preferir
  reescrever sem vocativo separado (“Muito obrigada a todos!”).

## 2. Vírgula antes do “e”

Regra (Senado/Dicio): **normalmente não se usa** — “e” aditivo liga termos de
mesma função sem pausa. Vírgula antes do “e” só quando:

1. há ideia intercalada antes do “e” (“Resgatei um gato, que estava faminto,
   e levei para casa.”);
2. repetição enfática do “e” (literário);
3. **sujeitos diferentes + ambiguidade** sem a vírgula (Senado: os dois
   requisitos juntos; sem ambiguidade, é facultativa).

Na fala, causa o mesmo problema do vocativo: “Eu sou o Ernesto**,** e vou…”
marca pausa e quebra o grupo de sentido. Escrita: sem vírgula (mesmo sujeito
aditivo). Antes de “mas/porém” a vírgula adversativa é a normal.

## 3. Construção da frase falada (uma ideia por frase)

- **Uma ideia por frase**, 8–15 palavras em média; frase longa e cheia de
  subordinadas cansa e faz a voz “correr” (AudiAI/ManyMotion).
- Ordem direta SVO, verbos de ação no lugar de substantivos abstratos,
  palavras do dia a dia, falar com “você” quando é a audiência.
- Não quebrar grupo de sentido por fumaça de pausa: corte depois da ideia
  completa (Deepnia). Se a sintaxe exige esforço, **reescreva** — desacelerar
  a voz inteira não corrige sintaxe ruim.
- Ritmo-alvo ≈ 130–150 palavras/min (2–2,5/s); mire no limite inferior e
  deixe ~10% de respiro. Ler em voz alta cronometrando e cortar.
- Números, datas e siglas **por extenso, como se fala** (“primeiro lugar”,
  “dois mil e vinte e seis”, “C E P”); nada de símbolos/listas/marcadores de
  tela no texto falado — transforme em frase (“Primeiro… Em seguida… Por fim…”).
- Última frase = a memorável (chamada, pergunta ou fecho curto) — é a que fica.

## 4. Prosódia e pausas (o que o TTS faz com a pontuação)

- Vírgula ≈ respiro curto (~0,5s entre ideias); ponto = pausa maior;
  reticências = suspense (moderar: acúmulo de vírgulas/travessões/reticências
  muda a entonação de forma imprevisível).
- Fragmento solto (“Calma, Beatriz.”, “Obrigada, pessoal!” como unidades
  separadas) vira unidade entonacional própria no TTS = pausa/publicidade
  falsa. Fluxo único por fala evita isso.
- Comece pela pontuação natural; marcação explícita de pausa só onde importa
  (aqui resolvemos no texto: reescrever, não forçar velocidade).
- Teste curto comparável antes do todo; mude **uma** variável por vez e ouça
  o arquivo final completo (Deepnia/AudiAI).

## 5. Fonética pt-BR aplicada à síntese

- Vogais tônicas × átonas mudam o som (é/ê, ó/ô abertos/fechados) — é onde o
  TTS erra: heterófonas (“sede”, “gosto”, “cor”, “olho”) dependem do sentido.
  Solução do projeto: `data/pronunciacao.json` (respelling só no áudio;
  legenda mantém a ortografia), frases com prioridade sobre palavras;
  palavra nova problemática entra no dicionário **antes** de gerar.
- Redução vocálica átona final e nasalização fazem parte da fala natural —
  por isso se escreve para o ouvido, não para a página.
- Entonação ≠ pitch: aqui variamos só ritmo/volume (`fx`: normal/whisper/
  tense/reveal — nunca mexer no pitch, senão troca a voz).

## 6. Estrutura narrativa e cliffhanger (SceneMixer/ManyMotion)

- **Abertura no conflito**: primeira frase já levanta pergunta (< 10 palavras);
  ambientação vem depois, se vier.
- Cada cena: alguém quer algo, algo atrapalha. Pensamento interno vira fala/ação.
- **Partes são vídeos separados** (um arquivo por parte). Cada parte (exceto
  a última) termina **um compasso antes da resposta**: pergunta aberta,
  revelação parcial, chegada iminente — variando o tipo de gancho.
  A última parte só fecha, sem gancho e sem “continua no próximo episódio”.
- Nada de “Parte 1/2/3” dentro do vídeo nem no texto das falas (a série se
  entende pela ordem dos arquivos na biblioteca).

## 7. Auditoria — mistério atual (parte 1, falas reescritas)

| Fala | Veredito pelas regras acima |
|---|---|
| “Ernesto, o Bidu sumiu ontem à noite e a porta do jardim estava aberta!” | ✓ vocativo integrado, fluxo único, sem vírgula antes do “e” |
| “A porta do jardim estava aberta. Eu não sei quem abriu.” | △ duas frases curtas ok, mas perde fluxo; melhor fundir: “…aberta e eu não sei quem abriu.” |
| “Calma, Beatriz, eu vou investigar cada pista com atenção.” | ✓ sem fragmento; vocativo entre vírgulas na mesma unidade |
| “Mas quem abriu aquela porta ontem à noite?” (gancho) | ✓ pergunta final de parte, tensão |
| “Eu sou a Clara e vi a porta balançar ao vento, mas não vi ninguém sair.” | ✓ vírgula adversativa antes de “mas” |
| “Eu sou a Lia e vi uma sombra pequena perto da roseira antes do galo cantar.” (whisper) | ✓ |
| “Muito obrigada a todos! O Bidu apareceu são e salvo.” (fecho) | ✓ sem vocativo com pausa falsa; fecha sem gancho |

Correção pendente de aplicação: fundir as duas frases da fala 2 da parte 1
(efeito no texto da legenda e no áudio — regenerar só essa parte).

## 8. Proporção de objetos (métrica obrigatória)

Base: adulto = 855 unidades do mundo ≈ 1,6 m. Todo objeto nasce dessa
régua — miniatura ou gigante sem motivo quebra a cena:

| Objeto | Tamanho real | No mundo |
|---|---|---|
| Chapéu de sol | aba Ø ~35 cm | Ø 350 (1,0× o rosto chibi ~340; aba um pouco além das bochechas) |
| Porta de jardim | ~115 cm alt. × 90 larg. | 650 × 430 |
| Roseira | arbusto ~1,2 m larg. | ~470 × 380 |
| Bidu sentado | ~45 cm alt. | ~250 |
| Lamparina | ~25 cm | ~135 |
| Carta/envelope | 23 × 16 cm | ~120 × 85 |
| Chave | ~8 cm | ~45 |

Regras: (a) o mesmo objeto tem o **mesmo tamanho em todas as cenas**
(perspectiva só no voo/chegada); (b) trajetória termina **no** objeto
destino (chapéu pousa no topo da roseira, não perto); (c) objeto “na mão/
na cabeça” ancora na posição real do corpo em quadro.
