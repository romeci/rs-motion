# rs-motion Studio — imagem completa (dashboard + agente + Remotion + TTS/Whisper)
# Uso futuro no Easypanel: source github romeci/rs-motion, build dockerfile (este arquivo),
# porta interna 8787, domínio no template, volumes abaixo e env PROVIDER_*.
FROM node:22-bookworm-slim

ENV TZ=America/Sao_Paulo PYTHONUNBUFFERED=1 NODE_ENV=production \
    PORT=8787 HOST=0.0.0.0 \
    RSMOTION_CONFIG=/app/public/dashboard-config.json REMOTION_CONCURRENCY=2 \
    HF_HOME=/app/.cache/huggingface XDG_CACHE_HOME=/app/.cache

RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 python3-pip ffmpeg ca-certificates curl tini fonts-liberation \
    libnss3 libatk1.0-0 libatk-bridge2.0-0 libcups2 libdrm2 libxkbcommon0 \
    libxcomposite1 libxdamage1 libxfixes3 libxrandr2 libgbm1 libasound2 \
    libpango-1.0-0 libcairo2 \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci && npx remotion browser ensure
COPY requirements.txt ./
RUN pip install --no-cache-dir --break-system-packages -r requirements.txt
COPY . .
RUN mkdir -p outputs exports public/music public/rigs public/_voz_tmp \
 && python3 -c "from faster_whisper import WhisperModel; WhisperModel('base', device='cpu', compute_type='int8')"

# Persistência: vídeos renderizados, vozes/projetos e configuração do provedor
VOLUME ["/app/outputs", "/app/public", "/app/src/data"]
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD curl -fs http://127.0.0.1:8787/health || exit 1
ENTRYPOINT ["tini", "--"]
CMD ["python3", "dashboard/server.py"]
