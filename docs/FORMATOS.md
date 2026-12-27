# Formatos oficiais por plataforma (padrões do rs-motion)

**Regra padrão:** todo vídeo nasce em **Instagram Reels 9:16 (1080×1920)**,
salvo pedido contrário. Os demais formatos são composições prontas com o
mesmo conteúdo (mesmos dados/áudio) — adaptar = renderizar a composição
da plataforma, sem regravar nada.

## Tabela de formatos

| Chave | Plataforma | Canvas | Proporção | Safe (topo/dir/base) | Fonte oficial |
|---|---|---|---|---|---|
| `reels` ⭐ | Instagram Reels | 1080×1920 | 9:16 | 170 / 70 / 380 | help.instagram.com/1038071743007909 |
| `tiktok` | TikTok | 1080×1920 | 9:16 | 220 / 70 / 360 | support.tiktok.com/en/uploading-and-editing/uploading-to-tiktok/video-specs |
| `ytshorts` | YouTube Shorts | 1080×1920 | 9:16 | 160 / 70 / 320 | support.google.com/youtube/answer/12779649 |
| `storyig` | Instagram Stories | 1080×1920 | 9:16 tela cheia | 210 / 70 / 260 | help.instagram.com/1038071743007909 |
| `youtube` | YouTube | 1920×1080 | 16:9 | 80 / 110 / 120 | support.google.com/youtube/answer/1722171 |
| `feed45` | Feed Instagram | 1080×1350 | 4:5 | 60 / 70 / 70 | help.instagram.com/1631821640426723 |
| `square` | Feed quadrado | 1080×1080 | 1:1 | 60 / 70 / 60 | help.instagram.com/1631821640426723 |

⭐ = padrão de todo vídeo gerado (se o usuário não pedir outro).

## Como ler as safe zones
- **Topo:** abaixo da UI superior (abas/busca/barra de progresso).
- **Base:** acima da UI inferior (perfil, descrição, caixa de resposta).
- **Laterais:** simétricas (70px) p/ o conteúdo ficar **centrado** no canvas;
  as larguras máximas dos componentes mantêm a direita fora da coluna de
  botões (segue o padrão já validado nos verticais).

## Notas por plataforma
- **Reels/Stories/TikTok/Shorts (9:16):** mesmo canvas 1080×1920; o que muda
  é só a safe zone (Shell por formato). Áudio, dados e timings não mudam.
- **Feed 4:5:** a grade do perfil corta o centro 1:1 (1080×1080) — mantenha
  o essencial nessa faixa central; título/legenda já ficam fora dela aqui.
- **YouTube 16:9:** safe mínimas; o palco é largo — visuais do grupo `wide`.

## Comandos
```bash
# padrão (Instagram Reels):
npm run render:short
# outras plataformas (mesmo conteúdo, outro canvas/safe):
npx remotion render src/index.ts TikTok outputs/tiktok.mp4
npx remotion render src/index.ts YTShorts outputs/ytshorts.mp4
npx remotion render src/index.ts StoryIG outputs/story.mp4
npx remotion render src/index.ts Feed45 outputs/feed45.mp4
npx remotion render src/index.ts Square outputs/square.mp4
npx remotion render src/index.ts YouTube outputs/youtube.mp4   # StoryWide 16:9

# pré-voo de um formato específico (reprova se estourar o palco):
python3 tools/check_layout.py --format feed45 src/data/timings.json
```

## Adicionar um formato novo
1. Entrada em `FORMATS` (`src/theme.ts`) + espelho em `tools/check_layout.py`
   (largura/altura/pads) com a fonte oficial na tabela acima.
2. Composição em `Root.tsx` com `width/height` do formato e
   `defaultProps.format`.
3. Still de QA no novo formato (centrado, sem sobrepor) antes de anunciar.
