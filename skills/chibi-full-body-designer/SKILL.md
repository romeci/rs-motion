---
name: chibi-full-body-designer
description: Guia técnico para personagens chibi/cartoon de corpo inteiro no rs-motion (SVG fatiado + rig BoneDry). Use sempre que criar ou validar um personagem cartoon/chibi full-body.
---

# Criação de Personagens Chibi (Corpo Inteiro)

Nunca comece pela roupa ou pelos detalhes finais. Proporção matemática e
ordem de camadas primeiro; o validador (`tools/trace_character.py --age chibi`)
reprova fonte fora das faixas abaixo.

## 1. Proporção e grade de altura (2 a 2,5 cabeças)
Unidade `H` = altura da cabeça (topo do cabelo → queixo):
* **Cabeça:** `1.0 * H` (mais larga nas bochechas que no topo da testa).
* **Pescoço:** `0.05–0.1 * H` ou oculto pela gola.
* **Tronco (ombro→quadril):** `0.6–0.7 * H` (pêra/gota; ombros mais finos que a cabeça).
* **Pernas (quadril→sola):** `0.6–0.75 * H` → total **2,2–2,5 H**.
  headFrac medido (topo do cabelo → base da pele do pescoço / altura total):
  chibi aceito `0.40–0.60` (inclui pescoço; PPG extremo ~0,55).
* **Braços:** curtos; ponta da mão até o meio da coxa/linha do quadril
  (validador chibi: dedos @0,55–0,85 da altura total).
* **Sapatos:** grandes e arredondados (chunky; extensão/altura até ~0,17 no chibi).

## 2. Anatomia simplificada (cartoon/chibi)
* **Mãos:** mitten (luva) ou polegar separado; sem ossos/unhas/dedos individuais.
* **Pés:** maiores e arredondados na base (peso visual/estabilidade).
* **Articulações:** cotovelo/joelho sem ângulos agudos — curvas contínuas.
* **Rosto:** linha dos olhos na metade inferior da cabeça; cada olho
  ~25–30% da largura da cabeça (chibi aceito até 34%); catchlight branco;
  nariz opcional mínimo; boca pequena mas **visível** em quem fala.
  Arco alto na franja = sobrancelha, NÃO olho fechado.
  Olho fechado (arco) fica na linha dos olhos (≥0,28 da altura do rosto).

## 3. Ordem de camadas (SVG fatiado p/ rig)
1. Esqueleto-guia e silhueta: cabeça, tronco, pélvis + linhas de ação;
   centro de gravidade entre os pés.
2. Cores chapadas por peça (pele/cabelo/roupa/sapatos), sem contornos internos.
3. Lineart: contorno externo mais grosso que o interno; cores de linha
   escuras tingidas (não preto puro) quando possível.
4. Cel shading: 1 nível de sombra dura (queixo, franja, axilas, dobras).
Peças separadas por joint com overlap (ombro, cotovelo, punho, quadril,
joelho, tornozelo) — ver `docs/ASSETS.md` (§ rig traçado).

## 4. Checklist
* Silhueta preta reconhecível (pose, cabelo, acessório).
* Linha de ação: cabeça inclinada ou um membro afastado (nada rígido reto).
* Equilíbrio: centro da cabeça entre os pés (ou na direção do movimento).
* Validação dura automática antes de fatiar: corpo inteiro sem corte,
  cabeça na faixa, par de olhos, boca, pescoço, 2 braços com mãos,
  pernas separadas, 2 pés; altura/largura e segmentos na faixa chibi.
