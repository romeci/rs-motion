#!/usr/bin/env python3
"""Dashboard rs-motion: player + biblioteca + timeline de falas + exportação
+ agente exclusivo de criação de vídeos (provedor OpenAI-compatível com
URL/token/discovery de modelos). Servidor stdlib — sem dependências novas.

Uso: .venv/bin/python dashboard/server.py [--port 8787]
Abre em http://localhost:8787. Config (URL/token/modelo) fica em
dashboard/dashboard-config.json (gitignored, token nunca sai mascarado)."""
import argparse, hashlib, importlib.util, json, math, os, re, shutil, subprocess, sys, threading, time, urllib.request, urllib.error, uuid, zipfile
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DASH = Path(__file__).resolve().parent
CONFIG_PATH = Path(os.environ.get("RSMOTION_CONFIG", DASH / "dashboard-config.json"))
DATA_DIR = ROOT / "src" / "data"
PUBLIC = ROOT / "public"
COMPS = {"ElencoVideo", "ElencoTest", "BeatrizTest", "LineupTest", "DialogoJardim", "BiduSumiu", "Historia"}
AUTHORED_RIGS = {"beatriz", "ernesto", "clara", "lia", "bidu"}
COMP_DATA = {"ElencoVideo": "elenco-final.json", "ElencoTest": "elenco-test.json",
             "BeatrizTest": "beatriz-test.json", "LineupTest": "lineup-test.json",
             "DialogoJardim": "dialogo.json", "BiduSumiu": "dialogo2.json"}
AUDIO_FILE = {"dialogo.json": "dialogo-narration.wav", "dialogo2.json": "dialogo2-narration.wav"}


def render_props(comp, arquivo=None):
    if comp != "Historia" and comp not in COMP_DATA:
        return None
    fname = arquivo or COMP_DATA.get(comp, "elenco-final.json")
    if not is_line_file(fname):
        fname = COMP_DATA.get(comp, "elenco-final.json")
    try:
        data = load_lines(fname)
        lines, total = data.get("lines", []), data.get("totalFrames", 600)
    except Exception:
        lines, total = [], 600
    props = {"lines": lines, "totalFrames": total,
             "audioFile": (AUDIO_FILE.get(fname, fname[:-5] + ".wav")) if lines else "",
             "names": {k: v.get("nome", k) for k, v in CAST.items()}}
    if comp == "Historia":
        props["title"] = "HISTÓRIA"
    return props
LINE_FILES = {"elenco-final.json", "elenco-test.json", "beatriz-test.json", "lineup-test.json"}
CAST = json.loads((DATA_DIR / "personagens.json").read_text())["personagens"]

SYSTEM = (
    "Você é o AGENTE EXCLUSIVO do rs-motion: sua única função é criar e editar vídeos "
    "animados (Remotion) deste projeto — roteiro/falas, gestos, legendas karaokê, vozes "
    "(Beatriz/Clara/Lia = Francisca, Ernesto = Antonio), renderização e exportação. "
    "Responda sempre em português. Use SOMENTE as ferramentas fornecidas (listar vídeos, "
    "renderizar, gerar still, editar fala, regenerar áudio). Se pedirem algo fora desse "
    "escopo, recuse gentilmente e ofereça ajuda com vídeos. Seja direto e execute: quando "
    "o usuário pedir um vídeo/render/edição, chame a ferramenta em vez de só prometer. "
    "Fluxo p/ CRIAR história nova do zero: 1) criar_projeto(nome) 2) definir_falas com TODAS "
    "as falas (speaker = id do elenco; crie os personagens antes se faltarem) 3) gerar_rig de "
    "quem ainda não tem rig 4) regenerar_audio 5) renderizar_video composicao=Historia com "
    "arquivo=<projeto>.json. Nunca tente editar_fala em arquivo que não existe. "
    "MÉTODO OBRIGATÓRIO rs-motion: toda história tem enredo (abertura/gancho, desenvolvimento, "
    "virada, fecho; em partes quando longa), pontuação completa nas falas (pausas nas vírgulas/"
    "pontos; reticências no máximo 1 por história), campo cenario por fala (dia/noite/jardim/"
    "casa/floresta) coerente com o texto, objetos em cena via campo objetos[] (chapeu, chapeu-voando, "
    "chapeu-roseira, roseira, porta, vento, bidu, sombra, lamparina, carta, chave) — tudo que a fala "
    "menciona aparece desenhado; gesto coerente (wave só saudação/despedida, point p/ "
    "indicar, both p/ falar calmo) e entonação fx onde couber (whisper=segredo, tense=clímax, "
    "reveal=revelação; padrão normal). NUNCA escreva 'Nome:' dentro do texto (quem fala vai no "
    "speaker). A fonética pt-BR é aplicada automaticamente na síntese (data/pronunciacao.json) — "
    "escreva o texto correto, a legenda sai fiel. ORATÓRIA (docs/ORATORIA.md): uma ideia por "
    "frase (8 a 15 palavras), fluxo único por fala — NUNCA fragmento solto tipo 'Calma, Beatriz.' "
    "isolado (pausa artificial no TTS); vocativo integrado à frase. Sem vírgula antes de 'e' "
    "aditivo. Frases curtas, pontuação natural, números por extenso. PARTES SÃO VÍDEOS SEPARADOS: história longa = "
    "vários projetos (nome-parte1, nome-parte2...), cada um seu MP4; nunca 'Parte 1/2/3' dentro "
    "de um vídeo só nem no texto das falas. Fim de cada parte (exceto a última): a última fala é "
    "gancho que instiga o próximo episódio (pergunta ou revelação parcial), sem concluir. Última "
    "parte: só o fecho, sem gancho e sem 'continua no próximo episódio'. O gancho de fim de parte "
    "é FALADO na última fala (pergunta ou 'mas isso é assunto para o próximo episódio'), nunca só visual. "
    "História única (sem partes) fecha completa, sem gancho. ORATÓRIA: frases curtas "
    "e completas, pontuação natural; evite vírgula antes de vocativo no meio da frase (pausa errada "
    "no TTS) — use frase separada ou reescreva sem o vocativo."
)

TOOLS = [
    {"type": "function", "function": {"name": "listar_videos", "description": "Lista os vídeos já renderizados (outputs/exports).",
        "parameters": {"type": "object", "properties": {}, "required": []}}},
    {"type": "function", "function": {"name": "renderizar_video", "description": "Renderiza uma composição Remotion em MP4.",
        "parameters": {"type": "object", "properties": {"composicao": {"type": "string", "enum": sorted(COMPS)},
            "nome": {"type": "string", "description": "nome do arquivo .mp4 de saída"}, "escala": {"type": "number", "description": "1 = Full HD, 0.5 = prévia 540p"}, "arquivo": {"type": "string", "description": "arquivo de falas em src/data (p/ Historia e ElencoVideo)"}},
            "required": ["composicao", "nome"]}}},
    {"type": "function", "function": {"name": "gerar_still", "description": "Gera um frame PNG de uma composição para QA.",
        "parameters": {"type": "object", "properties": {"composicao": {"type": "string", "enum": sorted(COMPS)},
            "frame": {"type": "integer"}}, "required": ["composicao", "frame"]}}},
    {"type": "function", "function": {"name": "editar_fala", "description": "Troca o texto de uma fala na timeline (arquivo de dados).",
        "parameters": {"type": "object", "properties": {"arquivo": {"type": "string", "description": "arquivo de falas em src/data (ex.: misterio-casa.json)"},
            "indice": {"type": "integer"}, "texto": {"type": "string"}}, "required": ["arquivo", "indice", "texto"]}}},
    {"type": "function", "function": {"name": "regenerar_audio", "description": "Regenera vozes/tempos/karaokê a partir das falas editadas.",
        "parameters": {"type": "object", "properties": {"arquivo": {"type": "string", "description": "arquivo de falas em src/data (ex.: misterio-casa.json)"}},
            "required": ["arquivo"]}}},
    {"type": "function", "function": {"name": "listar_personagens", "description": "Lista o elenco registrado (personagens já criados) com voz e papel.",
        "parameters": {"type": "object", "properties": {}, "required": []}}},
    {"type": "function", "function": {"name": "editar_personagem", "description": "Edita campos de um personagem existente do elenco (nome, sexo, idade, barba, aparência, voz, papel).",
        "parameters": {"type": "object", "properties": {"id": {"type": "string"}, "nome": {"type": "string"}, "sexo": {"type": "string", "enum": ["f", "m"]}, "tipo": {"type": "string", "enum": ["humano", "animal", "fantastico"]},
            "idade": {"type": "string", "enum": ["crianca", "jovem", "adulto", "idoso"]}, "barba": {"type": "boolean"},
            "pele": {"type": "string"}, "cabelo": {"type": "string"}, "estiloCabelo": {"type": "string", "enum": ["long", "short", "bun", "cap", "pigtails"]},
            "roupa": {"type": "string"}, "calca": {"type": "string"}, "voz": {"type": "string", "enum": ["pt-BR-FranciscaNeural", "pt-BR-AntonioNeural"]},
            "papel": {"type": "string"}}, "required": ["id"]}}},
    {"type": "function", "function": {"name": "criar_projeto", "description": "Cria um projeto de falas novo (história) vazio e devolve o nome do arquivo.",
        "parameters": {"type": "object", "properties": {"nome": {"type": "string"}}, "required": ["nome"]}}},
    {"type": "function", "function": {"name": "adicionar_fala", "description": "Acrescenta uma fala ao final de um projeto de falas existente.",
        "parameters": {"type": "object", "properties": {"arquivo": {"type": "string"}, "speaker": {"type": "string"}, "texto": {"type": "string"}, "gesto": {"type": "string", "enum": ["wave", "point", "both", "idle", "cat"]}, "cenario": {"type": "string"}, "fx": {"type": "string"}, "objetos": {"type": "array", "items": {"type": "string"}}}, "required": ["arquivo", "speaker", "texto"]}}},
    {"type": "function", "function": {"name": "definir_falas", "description": "Define TODAS as falas de um projeto de uma vez (cria o arquivo se não existir).",
        "parameters": {"type": "object", "properties": {"arquivo": {"type": "string"}, "falas": {"type": "array", "items": {"type": "object", "properties": {"speaker": {"type": "string"}, "texto": {"type": "string"}, "gesto": {"type": "string"}, "cenario": {"type": "string"}, "fx": {"type": "string"}, "titulo": {"type": "string"}, "objetos": {"type": "array", "items": {"type": "string"}}}, "required": ["speaker", "texto"]}}}, "required": ["arquivo", "falas"]}}},
    {"type": "function", "function": {"name": "gerar_rig", "description": "Gera o rig animado (boneco articulado) de um personagem do elenco, a partir do cadastro dele.",
        "parameters": {"type": "object", "properties": {"personagemId": {"type": "string"}}, "required": ["personagemId"]}}},
    {"type": "function", "function": {"name": "criar_personagem", "description": "Cria um personagem novo no elenco; ele passa a poder falar nas histórias.",
        "parameters": {"type": "object", "properties": {"nome": {"type": "string"}, "sexo": {"type": "string", "enum": ["f", "m"]}, "tipo": {"type": "string", "enum": ["humano", "animal", "fantastico"]},
            "idade": {"type": "string", "enum": ["crianca", "jovem", "adulto", "idoso"]}, "pele": {"type": "string"}, "cabelo": {"type": "string"},
            "estiloCabelo": {"type": "string", "enum": ["long", "short", "bun", "cap", "pigtails"]}, "roupa": {"type": "string"},
            "calca": {"type": "string"}, "voz": {"type": "string", "enum": ["pt-BR-FranciscaNeural", "pt-BR-AntonioNeural"]},
            "papel": {"type": "string"}}, "required": ["nome", "sexo"]}}},
]


def load_config():
    cfg = {"url": "", "token": "", "model": ""}
    if CONFIG_PATH.exists():
        try:
            cfg.update(json.loads(CONFIG_PATH.read_text()))
        except Exception:
            pass
    for key, envk in (("url", "PROVIDER_URL"), ("token", "PROVIDER_TOKEN"), ("model", "PROVIDER_MODEL")):
        if os.environ.get(envk):
            cfg[key] = os.environ[envk]
    if os.environ.get("PROVIDER_SESSION"):
        cfg["session"] = os.environ["PROVIDER_SESSION"]
    return cfg


def probe(path: Path):
    info = {"name": path.name, "size": path.stat().st_size, "modified": int(path.stat().st_mtime), "duration": None}
    ff = shutil.which("ffprobe")
    if ff:
        try:
            out = subprocess.run([ff, "-v", "error", "-show_entries", "format=duration",
                                  "-show_entries", "stream=width,height,codec_name", "-select_streams", "v:0",
                                  "-of", "json", str(path)], capture_output=True, text=True, timeout=20)
            d = json.loads(out.stdout)
            info["duration"] = round(float(d["format"]["duration"]), 1)
            st = (d.get("streams") or [{}])[0]
            info["width"], info["height"], info["codec"] = st.get("width"), st.get("height"), st.get("codec_name")
        except Exception:
            pass
    return info


def list_videos():
    vids = []
    for d in (ROOT / "outputs", ROOT / "exports"):
        if d.exists():
            vids += [probe(p) for p in sorted(d.glob("*.mp4"), key=lambda x: -x.stat().st_mtime)]
    return vids


def find_video(name):
    name = Path(name).name
    for d in (ROOT / "outputs", ROOT / "exports"):
        p = d / name
        if p.exists():
            return p
    return None


def run_remotion(args, timeout=900):
    r = subprocess.run(args, cwd=ROOT, capture_output=True, text=True, timeout=timeout)
    tail = (r.stdout + r.stderr)[-1500:]
    if r.returncode != 0:
        raise RuntimeError(f"Remotion falhou (rc={r.returncode}):\n{tail}")
    return tail


def tool_render(comp, nome, escala=1, arquivo=None):
    if comp not in COMPS:
        raise ValueError(f"composição não permitida: {comp}")
    nome = Path(nome or "video.mp4").name
    if not nome.endswith(".mp4"):
        nome += ".mp4"
    out = ROOT / "outputs" / nome
    args = ["npx", "remotion", "render", "src/index.ts", comp, str(out.relative_to(ROOT))]
    if escala and float(escala) != 1:
        args += [f"--scale={escala}"]
    props = render_props(comp, arquivo)
    if props is not None:
        args += ["--props=" + json.dumps(props, ensure_ascii=False)]
    run_remotion(args)
    record_render(nome, arquivo or COMP_DATA.get(comp, ""))
    return f"renderizado: outputs/{nome} ({out.stat().st_size//1024} KB)"


def tool_still(comp, frame):
    if comp not in COMPS:
        raise ValueError(f"composição não permitida: {comp}")
    nome = f"still_{comp}_{int(frame)}.png"
    out = ROOT / "outputs" / nome
    run_remotion(["npx", "remotion", "still", "src/index.ts", comp, str(out.relative_to(ROOT)), f"--frame={int(frame)}", "--scale=0.5"], timeout=300)
    return f"still gerado: outputs/{nome}"


def is_line_file(fname):
    return bool(re.fullmatch(r"[a-z0-9][a-z0-9-]*\.json", fname or ""))


def load_lines(fname):
    if not is_line_file(fname):
        raise ValueError(f"arquivo de falas inválido: {fname}")
    return json.loads((DATA_DIR / fname).read_text())


def save_lines(fname, data):
    (DATA_DIR / fname).write_text(json.dumps(data, ensure_ascii=False, indent=1))


def phrasing_path(fname):
    return DATA_DIR / f"{fname[:-5]}-phrasing.json"


def load_phrasing(fname):
    p = phrasing_path(fname)
    if not p.exists():
        return {}
    try:
        d = json.loads(p.read_text())
        return d if isinstance(d, dict) else {}
    except Exception:
        return {}


def sanitize_words(raw):
    out = []
    if not isinstance(raw, list):
        return out
    for w in raw:
        if not isinstance(w, dict):
            continue
        try:
            s = max(0, int(w.get("startMs", 0)))
            e = max(s + 60, int(w.get("endMs", s + 60)))
        except Exception:
            continue
        if str(w.get("t", "")).strip():
            out.append({"t": str(w.get("t")).strip(), "startMs": s, "endMs": e})
    # ordem do roteiro preservada: arrastar uma palavra p/ depois NÃO reordena a frase
    return out


def apply_phrasing(fname, idx, words):
    """Override manual de timing (phrasing, absorvido do Cinetic): se houver
    arquivo <stem>-phrasing.json, ele vence o alinhamento automático."""
    clean = sanitize_words(load_phrasing(fname).get(str(idx)))
    return clean or words


def pace_report(fname):
    """Relatório de ritmo p/ pace review: duração, silêncio antes, palavras/s por fala."""
    data = load_lines(fname)
    rows, prev_end, falas_sec, gaps = [], 0.0, 0.0, []
    for i, ln in enumerate(data.get("lines", [])):
        start = (ln.get("startFrame", 0) or 0) / 30
        dur = float(ln.get("audSec") or ((ln.get("durFrames", 0) or 0) / 30))
        words = ln.get("words") or []
        gap = max(0.0, start - prev_end) if i else start
        wps = len(words) / max(dur, 0.1)
        rows.append({"idx": i, "speaker": ln.get("speaker"), "text": ln.get("text", ""),
                     "startSec": round(start, 2), "durSec": round(dur, 2), "gapBefore": round(gap, 2),
                     "words": len(words), "chars": len(ln.get("text", "")), "wordsPerSec": round(wps, 2)})
        falas_sec += dur; gaps.append(gap); prev_end = start + dur
    fastest = max(rows, key=lambda r: r["wordsPerSec"]) if rows else None
    longest = max(rows, key=lambda r: r["gapBefore"]) if rows else None
    return {"file": fname, "totalSec": data.get("totalSec"), "referencia": data.get("referencia"),
            "rows": rows, "totals": {"falasSec": round(falas_sec, 2), "silencioSec": round(sum(gaps), 2),
                                     "maiorPausa": {"idx": longest["idx"], "sec": longest["gapBefore"]} if longest else None,
                                     "maisRapida": {"idx": fastest["idx"], "wps": fastest["wordsPerSec"]} if fastest else None}}


def tool_pacote(fname):
    """Zip editável do projeto (falas, timing manual, wav/stems, props) p/ remix."""
    stem = fname[:-5]
    out = ROOT / "outputs" / f"{stem}-pacote.zip"
    out.parent.mkdir(exist_ok=True)
    data = load_lines(fname)
    manifest = "\n".join([
        f"Pacote editável rs-motion — {fname}",
        f"Referência de estudo (timing/movimento, arte original): {(data.get('referencia') or {}).get('url', '—')}",
        "Conteúdo: falas (.json), timing manual (-phrasing.json, se houver), áudio misto (.wav),",
        "stems -stem-falas.wav/-stem-musica.wav (se houver), props-historia.json.",
        "Assets de terceiros seguem as licenças registradas no projeto (padrão rs-motion: CC0/domínio público/criação própria).",
        "",
    ])
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        z.write(DATA_DIR / fname, arcname=fname)
        if phrasing_path(fname).exists():
            z.write(phrasing_path(fname), arcname=phrasing_path(fname).name)
        for suffix in (".wav", "-stem-falas.wav", "-stem-musica.wav"):
            p = PUBLIC / f"{stem}{suffix}"
            if p.exists():
                z.write(p, arcname=p.name)
        z.writestr("props-historia.json", json.dumps(render_props("Historia", fname), ensure_ascii=False, indent=1))
        z.writestr("README.txt", manifest)
    return out.name


def tool_still_props(fname, frame, hide_captions=False):
    props = render_props("Historia", fname)
    props["hideCaptions"] = bool(hide_captions)
    stem = fname[:-5]
    nome = f"{stem}-still-{int(frame)}{'-nocap' if hide_captions else ''}.png"
    out = ROOT / "outputs" / nome
    run_remotion(["npx", "remotion", "still", "src/index.ts", "Historia", str(out.relative_to(ROOT)),
                  f"--frame={int(frame)}", "--scale=0.5", "--props=" + json.dumps(props, ensure_ascii=False)],
                 timeout=300)
    return nome


def tool_edit_line(fname, idx, text):
    data = load_lines(fname)
    data["lines"][int(idx)]["text"] = text
    save_lines(fname, data)
    return f"fala {idx} de {fname} atualizada. Regenere o áudio para valer no vídeo."


JOBS = {}
JOBS_LOCK = threading.Lock()


def new_job(kind, title):
    jid = uuid.uuid4().hex[:10]
    job = {"id": jid, "kind": kind, "title": title, "state": "running", "stage": "iniciando…",
           "percent": 0, "started": time.time(), "ended": None, "log": "", "result": "", "error": ""}
    with JOBS_LOCK:
        JOBS[jid] = job
    return job


def set_job(job, stage=None, percent=None, log=None, state=None, result=None, error=None):
    with JOBS_LOCK:
        if stage is not None:
            job["stage"] = stage
        if percent is not None:
            job["percent"] = max(0, min(100, int(percent)))
        if log is not None:
            job["log"] = log[-400:]
        if state is not None:
            job["state"] = state
            job["ended"] = time.time()
        if result is not None:
            job["result"] = result
        if error is not None:
            job["error"] = error


def run_render_job(job, comp, nome, escala=1, arquivo=None):
    try:
        nome = Path(nome or "video.mp4").name
        if not nome.endswith(".mp4"):
            nome += ".mp4"
        args = ["npx", "remotion", "render", "src/index.ts", comp, str(ROOT / "outputs" / nome)]
        if escala and float(escala) != 1:
            args += [f"--scale={escala}"]
        props = render_props(comp, arquivo)
        if props is not None:
            args += ["--props=" + json.dumps(props, ensure_ascii=False)]
        set_job(job, stage=f"Renderizando {comp} → {nome}", percent=1)
        proc = subprocess.Popen(args, cwd=ROOT, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
        for line in proc.stdout:
            m = re.search(r"Rendered\s+(\d+)/(\d+)", line)
            if m:
                done, tot = int(m.group(1)), int(m.group(2))
                set_job(job, percent=2 + 93 * done / max(1, tot), log=line.strip(),
                        stage=f"Renderizando frames {done}/{tot}")
            elif "Encoding" in line or "encoding" in line:
                set_job(job, percent=97, stage="Codificando MP4…", log=line.strip())
            elif "Bundling" in line or "bundling" in line:
                set_job(job, percent=1, stage="Preparando bundle…", log=line.strip())
        rc = proc.wait()
        if rc != 0:
            raise RuntimeError(f"Remotion falhou (rc={rc})")
        out = ROOT / "outputs" / nome
        record_render(nome, arquivo or COMP_DATA.get(comp, ""))
        set_job(job, state="done", percent=100, stage="concluído",
                result=f"renderizado: outputs/{nome} ({out.stat().st_size//1024} KB)")
    except Exception as e:
        set_job(job, state="error", stage="erro", error=str(e))


def normalize_tts(text):
    """Higiene prosódica SÓ do áudio (legenda mantém o texto): tira vírgula antes
    de 'e' aditivo e costura fragmento inicial de vocativo na frase seguinte
    ('Calma, Beatriz. Eu vou…' -> 'Calma, Beatriz, eu vou…'), que falaria com
    pausa de fim de frase falsa. Ver docs/ORATORIA.md."""
    t = re.sub(r",\s+e\s+", " e ", text)
    m = re.match(r"^([^.!?]{2,40}),\s*([^.!?]{2,30})\.\s+(Eu|Ele|Ela|Isso|Mas|E)\b", t)
    if m and m.group(1).count(",") == 0 and "," not in m.group(2):
        pron = m.group(3)
        pron = pron[0].lower() + pron[1:] if pron not in ("Ele", "Ela") else pron.lower()
        t = f"{m.group(1)}, {m.group(2)}, {pron}" + t[m.end(3):]
    # TTS pausa demais em vírgula de vocativo: no áudio, o nome entra no fluxo
    # sem vírgulas ao redor (a legenda mantém a ortografia correta).
    nomes = {str(v.get("nome", "")).split()[0] for v in CAST.values() if v.get("nome")}
    for nome in nomes:
        t = re.sub(r",\s*" + re.escape(nome) + r"\s*,", " " + nome, t)
        t = re.sub(r",\s*" + re.escape(nome) + r"([.!?])", " " + nome + r"\1", t)
        t = re.sub(r"^" + re.escape(nome) + r",\s*", nome + " ", t)
    return t


def tool_regen_audio(fname, progress=None):
    data = load_lines(fname)
    stem = fname[:-5]
    spec = importlib.util.spec_from_file_location("dialogo2", ROOT / "tools" / "dialogo2.py")
    d2 = importlib.util.module_from_spec(spec); spec.loader.exec_module(d2)
    prep = d2.prep
    tmp = PUBLIC / f"_{stem}_dash_tmp"; tmp.mkdir(exist_ok=True)
    acc, wavs, out_lines = 0.8, [], []
    n = len(data["lines"])
    for i, ln in enumerate(data["lines"]):
        speaker, text = ln.get("speaker", "clara"), ln["text"]
        if progress:
            progress(f"Gerando voz da fala {i+1}/{n} ({speaker})…", (i + 0.25) / n * 88)
        voice = CAST[speaker]["voz"]["edge"]
        fx = (ln.get("fx") or "normal").lower()
        fxmap = {"normal": ("+5%", "+0Hz", "+0%"), "whisper": ("+2%", "+0Hz", "-6%"),
                 "tense": ("+8%", "+0Hz", "+0%"), "reveal": ("+6%", "+0Hz", "+0%")}
        rate, pitch, volume = fxmap.get(fx, fxmap["normal"])
        if speaker == "lia":
            rate = "+20%" if fx == "normal" else "+12%"
        tts_text = normalize_tts(text)
        h = hashlib.md5(f"{tts_text}|{voice}|{rate}|{pitch}|{volume}".encode()).hexdigest()[:8]
        mp3, wav = tmp / f"l{i}_{h}.mp3", tmp / f"l{i}_{h}.wav"
        if not wav.exists():
            import asyncio
            asyncio.run(prep.gen(tts_text, voice, mp3, rate=rate, pitch=pitch, volume=volume))
            prep.ff("-i", str(mp3), "-ar", "22050", "-ac", "1", str(wav))
        aud = prep.wav_dur(wav)
        if progress:
            progress(f"Alinhando legenda da fala {i+1}/{n}…", (i + 0.85) / n * 88)
        words = []
        try:
            words = prep.align_to_script(text, prep.whisper_words(wav), aud * 1000)
        except Exception:
            pass
        words = apply_phrasing(fname, i, words)
        dur_f = int(math.ceil((aud + 0.5) * 30)); start = int(round(acc * 30))
        out_lines.append({**ln, "startFrame": start, "durFrames": dur_f, "audSec": round(aud, 3),
                          "words": words, "amps": d2.envelope(wav, dur_f)})
        wavs.append(wav); acc += aud + 0.5
    total = acc - 0.5 + 1.2
    tracks = data.get("tracks") or {}
    falas_muted = bool((tracks.get("falas") or {}).get("muted"))
    if progress:
        progress("Mixando vozes e salvando tempos…", 95)
    inputs, filt, labels = [], [], []
    for i, wav in enumerate(wavs):
        inputs += ["-i", str(wav)]
        ln = out_lines[i]
        vol = 0.0 if (falas_muted or ln.get("muted")) else float(ln.get("volume", 1) or 0)
        fi = float(ln.get("fadeIn") or 0); fo = float(ln.get("fadeOut") or 0)
        chain = f"[{i}:a]adelay={ln['startFrame'] * 1000 // 30}:all=1,aresample=44100,volume={vol:.3f}"
        if fi > 0:
            chain += f",afade=t=in:st=0:d={fi:.3f}"
        if fo > 0:
            st_out = max(0.0, ln["startFrame"] / 30 + ln.get("audSec", 0) - fo)
            chain += f",afade=t=out:st={st_out:.3f}:d={fo:.3f}"
        chain += f",apad,atrim=0:{total:.3f}[a{i}]"
        filt.append(chain); labels.append(f"[a{i}]")
    music = data.get("music") or {}
    mfile = music.get("file") or ""
    mpath = None
    if mfile and not (tracks.get("musica") or {}).get("muted"):
        for cand in (PUBLIC / "music" / Path(mfile).name, ROOT / "outputs" / Path(mfile).name):
            if cand.exists():
                mpath = cand; break
    if mpath:
        mv = float(music.get("volume", 0.18) or 0)
        if progress:
            progress(f"Mixando música de fundo ({mpath.name})…", 97)
        inputs += ["-stream_loop", "-1", "-i", str(mpath)]
        filt.append(f"[{len(wavs)}:a]aresample=44100,volume={mv:.3f},atrim=0:{total:.3f},afade=t=out:st={max(0.0, total - 1):.3f}:d=1[mus]")
        labels.append("[mus]")
    filt.append("".join(labels) + f"amix=inputs={len(labels)}:normalize=0,atrim=0:{total:.3f}[out]")
    prep.ff(*inputs, "-filter_complex", ";".join(filt), "-map", "[out]", "-c:a", "pcm_s16le", str(PUBLIC / f"{stem}.wav"))
    try:  # stems separados (falas / música) p/ remix — absorvido do Cinetic
        vinputs, vfilt, vlabels = [], [], []
        for i, wav in enumerate(wavs):
            vinputs += ["-i", str(wav)]
            ln = out_lines[i]
            vol = float(ln.get("volume", 1) or 0)
            vfilt.append(f"[{i}:a]adelay={ln['startFrame'] * 1000 // 30}:all=1,aresample=44100,volume={vol:.3f},apad,atrim=0:{total:.3f}[a{i}]")
            vlabels.append(f"[a{i}]")
        vfilt.append("".join(vlabels) + f"amix=inputs={len(vlabels)}:normalize=0,atrim=0:{total:.3f}[out]")
        prep.ff(*vinputs, "-filter_complex", ";".join(vfilt), "-map", "[out]", "-c:a", "pcm_s16le", str(PUBLIC / f"{stem}-stem-falas.wav"))
        if mpath:
            prep.ff("-stream_loop", "-1", "-i", str(mpath), "-filter_complex",
                    f"[0:a]aresample=44100,volume={float(music.get('volume', 0.18) or 0):.3f},atrim=0:{total:.3f}[out]",
                    "-map", "[out]", "-c:a", "pcm_s16le", str(PUBLIC / f"{stem}-stem-musica.wav"))
    except Exception:
        pass
    saved = {"totalSec": round(total, 3), "totalFrames": int(round(total * 30)), "lines": out_lines}
    if data.get("music") is not None:
        saved["music"] = data["music"]
    if data.get("referencia"):
        saved["referencia"] = data["referencia"]
    if data.get("tracks") is not None:
        saved["tracks"] = data["tracks"]
    save_lines(fname, saved)
    return f"áudio regenerado: public/{stem}.wav ({total:.1f}s, {len(out_lines)} falas)"


BROWSER_UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36"


def load_manifest():
    p = PUBLIC / "render-manifest.json"
    if p.exists():
        try:
            return json.loads(p.read_text())
        except Exception:
            pass
    return {}


def record_render(video_name, arquivo):
    if not arquivo:
        return
    man = load_manifest()
    man[video_name] = arquivo
    (PUBLIC / "render-manifest.json").write_text(json.dumps(man, ensure_ascii=False, indent=1))


def data_stem_for_video(video_name, man):
    if video_name in man:
        v = man[video_name]
        return v[:-5] if v.endswith(".json") else v
    stem = Path(video_name).stem
    legacy = {"elenco-video": "elenco-final", "elenco-chibi-test": "elenco-test",
              "beatriz-chibi-test": "beatriz-test", "lineup-chibi-test": "lineup-test",
              "dialogo_jardim": "dialogo", "bidu_sumiu": "dialogo2"}
    for prefix, dstem in legacy.items():
        if stem == prefix or stem.startswith(prefix + "_") or stem.startswith(prefix + "-"):
            return dstem
    base = re.sub(r"_(540p|reels|tiktok|700p)$", "", stem)
    if (DATA_DIR / f"{base}.json").exists():
        return base
    return None


def delete_project_data(stem, apagados):
    if not stem:
        return
    for cand in (DATA_DIR / f"{stem}.json", PUBLIC / AUDIO_FILE.get(f"{stem}.json", f"{stem}.wav")):
        if cand.exists():
            cand.unlink(); apagados.append(cand.name)
    for d in PUBLIC.glob(f"_{stem}*tmp"):
        shutil.rmtree(d, ignore_errors=True)
    mp = mem_path(stem + ".json")
    if mp.exists():
        mp.unlink(); apagados.append(mp.name)


def mem_path(projeto):
    slug = (projeto or "geral")[:-5] if (projeto or "").endswith(".json") else (projeto or "geral")
    slug = re.sub(r"[^a-z0-9-]", "-", slug.lower()).strip("-") or "geral"
    return PUBLIC / "agent-memory" / f"{slug}.json"


def load_memory(projeto):
    p = mem_path(projeto)
    if p.exists():
        try:
            return json.loads(p.read_text())
        except Exception:
            pass
    return {"messages": [], "acoes": [], "atualizadoEm": 0}


def save_memory(projeto, mem):
    p = mem_path(projeto)
    p.parent.mkdir(parents=True, exist_ok=True)
    mem["atualizadoEm"] = int(time.time())
    mem["messages"] = mem.get("messages", [])[-60:]
    p.write_text(json.dumps(mem, ensure_ascii=False, indent=1))


def provider_call(cfg, payload):
    url = cfg["url"].rstrip("/") + "/chat/completions"
    req = urllib.request.Request(url, data=json.dumps(payload).encode(),
                                 headers={"Content-Type": "application/json", "Authorization": f"Bearer {cfg['token']}", "User-Agent": BROWSER_UA,
                                          "x-opencode-session": cfg.get("session") or "rsmotion-dashboard"})
    with urllib.request.urlopen(req, timeout=180) as r:
        return json.loads(r.read())


def run_regen_job(job, fname):
    try:
        msg = tool_regen_audio(fname, progress=lambda s, p: set_job(job, stage=s, percent=p))
        set_job(job, state="done", percent=100, stage="concluído", result=msg)
    except Exception as e:
        set_job(job, state="error", stage="erro", error=str(e))


def registry_full():
    return json.loads((DATA_DIR / "personagens.json").read_text())


def slugify(s):
    s = re.sub(r"[^a-z0-9]+", "-", (s or "").lower().strip()).strip("-")
    return s or "personagem"


def clean_personagem(p):
    sexo = p.get("sexo") if p.get("sexo") in ("f", "m") else "f"
    voz = p.get("voz") or p.get("edge") or ("pt-BR-FranciscaNeural" if sexo == "f" else "pt-BR-AntonioNeural")
    if voz not in ("pt-BR-FranciscaNeural", "pt-BR-AntonioNeural"):
        voz = "pt-BR-FranciscaNeural" if sexo == "f" else "pt-BR-AntonioNeural"
    def hx(v, d):
        if isinstance(v, str) and re.fullmatch(r"#[0-9a-fA-F]{6}", v.strip()):
            return v.strip()
        s = str(v or "").lower()
        cores = {"castanho escuro": "#4a2e1f", "clara": "#ffdfc4", "media": "#c98a5b", "morena": "#8a5a3b",
                 "escura": "#5d3a22", "negra": "#4a2c17", "castanho": "#6b4226", "preto": "#1e1a16",
                 "loiro": "#d9b36a", "ruivo": "#b45a32", "grisalho": "#b8b4ac", "cinza": "#8c8578",
                 "vermelho": "#c0392b", "azul": "#2f7fb8", "jeans": "#3b6ea5", "verde": "#3e9b6b",
                 "amarelo": "#e8c33c", "rosa": "#e5738c", "roxo": "#7a4fa3", "laranja": "#e8933c",
                 "branco": "#f5f5f5", "marrom": "#8a5a2b", "escuro": "#3a3a3a"}
        for nome, hexv in cores.items():
            if nome in s:
                return hexv
        return d
    ap = p.get("aparencia") or {}
    estilo = ap.get("estiloCabelo") or p.get("estiloCabelo") or "short"
    if estilo not in ("long", "short", "bun", "cap", "pigtails", "chifres", "antenas"):
        estilo = "short"
    tipo = p.get("tipo") if p.get("tipo") in ("humano", "animal", "fantastico") else None
    out = {
        "nome": (p.get("nome") or "Sem nome").strip(),
        "papel": (p.get("papel") or "Personagem do rs-motion").strip(),
        "sexo": sexo,
        "idade": p.get("idade") if p.get("idade") in ("crianca", "jovem", "adulto", "idoso") else "adulto",
        "barba": bool(p.get("barba")) and sexo == "m",
        "aparencia": {"pele": hx(ap.get("pele") or p.get("pele"), "#F2C49B"), "cabelo": hx(ap.get("cabelo") or p.get("cabelo"), "#4A2E1F"),
                      "estiloCabelo": estilo, "roupa": hx(ap.get("roupa") or p.get("roupa"), "#2F7FB8"),
                      "calca": hx(ap.get("calca") or p.get("calca"), "#232A45")},
        "voz": {"edge": voz, "piper": "pt_BR-faber-medium",
                "kokoro": "pf_dora" if voz == "pt-BR-FranciscaNeural" else "pm_alex"},
    }
    if (p.get("visual") or {}).get("vestido"):
        out["visual"] = {"vestido": True}
    if (p.get("visual") or {}).get("gato"):
        out["visual"] = {"gato": True}
        tipo = tipo or "animal"
    out["tipo"] = tipo or "humano"
    return out


def save_personagem(pid, p):
    full = registry_full()
    if not pid:
        pid = slugify(p.get("nome", ""))
    full["personagens"][pid] = clean_personagem(p)
    (DATA_DIR / "personagens.json").write_text(json.dumps(full, ensure_ascii=False, indent=2) + "\n")
    global CAST
    CAST = full["personagens"]
    return pid


def run_convert_job(job, arquivo):
    try:
        src = find_video(arquivo or "")
        if not src:
            raise ValueError(f"vídeo não encontrado: {arquivo}")
        dur = probe(src).get("duration") or 0
        out = ROOT / "outputs" / (src.stem + "_540p.mp4")
        set_job(job, stage="Convertendo para prévia 540p…", percent=1)
        proc = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-stats", "-i", str(src),
                                 "-vf", "scale=540:-2", "-c:v", "libx264", "-crf", "26", "-c:a", "aac", "-b:a", "96k", str(out)],
                                stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
        for line in proc.stdout:
            m = re.search(r"time=(\d+):(\d+):([\d.]+)", line)
            if m and dur:
                t = int(m.group(1)) * 3600 + int(m.group(2)) * 60 + float(m.group(3))
                set_job(job, percent=t / dur * 100, stage=f"Convertendo… {t:.1f}s/{dur}s", log=line.strip()[-120:])
        if proc.wait() != 0:
            raise RuntimeError("ffmpeg falhou na conversão")
        set_job(job, state="done", percent=100, stage="concluído",
                result=f"convertido: outputs/{out.name} ({out.stat().st_size//1024} KB)")
    except Exception as e:
        set_job(job, state="error", stage="erro", error=str(e))


def run_tool(name, args):
    try:
        if name == "listar_videos":
            return "\n".join(f"- {v['name']} ({v['duration']}s)" for v in list_videos()[:20]) or "nenhum vídeo ainda"
        if name == "renderizar_video":
            return tool_render(args.get("composicao"), args.get("nome"), args.get("escala", 1), args.get("arquivo"))
        if name == "gerar_still":
            return tool_still(args.get("composicao"), args.get("frame", 10))
        if name == "editar_fala":
            return tool_edit_line(args["arquivo"], args["indice"], args["texto"])
        if name == "regenerar_audio":
            return tool_regen_audio(args["arquivo"])
        if name == "listar_personagens":
            return "\n".join(f"- {k}: {v.get('nome')} ({v.get('sexo')}/{v.get('idade')}, {v.get('papel','')})"
                             for k, v in CAST.items()) or "elenco vazio"
        if name == "editar_personagem":
            pid = args.get("id", "")
            if pid not in CAST:
                return f"ERRO em editar_personagem: personagem '{pid}' não existe. Liste com listar_personagens."
            merged = dict(CAST[pid]); merged["aparencia"] = dict(CAST[pid].get("aparencia") or {})
            for k in ("nome", "sexo", "idade", "barba", "papel"):
                if k in args:
                    merged[k] = args[k]
            for k in ("pele", "cabelo", "estiloCabelo", "roupa", "calca"):
                if k in args:
                    merged["aparencia"][k] = args[k]
            if args.get("voz"):
                merged["voz"] = {"edge": args["voz"]}
            save_personagem(pid, merged)
            return f"personagem atualizado: {pid} ({CAST[pid]['nome']})"
        if name == "criar_projeto":
            nome = slugify(args.get("nome", ""))
            if not nome:
                return "ERRO em criar_projeto: nome vazio"
            fp = DATA_DIR / f"{nome}.json"
            if fp.exists():
                return f"projeto já existe: {nome}.json (use definir_falas/adicionar_fala nele)"
            fp.write_text(json.dumps({"totalSec": 0, "totalFrames": 0, "lines": []}, ensure_ascii=False, indent=1))
            return f"projeto criado: {nome}.json — agora use definir_falas ou adicionar_fala"
        if name == "adicionar_fala":
            data = load_lines(args["arquivo"])
            lines = data["lines"]
            start = (lines[-1]["startFrame"] + lines[-1]["durFrames"]) if lines else 24
            lines.append({"speaker": args["speaker"], "text": args["texto"], "gesture": args.get("gesto") or "wave",
                          "cenario": args.get("cenario") or "", "fx": args.get("fx") or "normal", "titulo": args.get("titulo") or "",
                          "objetos": [str(x) for x in (args.get("objetos") or [])],
                          "startFrame": start, "durFrames": 90, "audSec": 3, "words": [], "amps": []})
            save_lines(args["arquivo"], data)
            return f"fala adicionada ({len(lines)} falas em {args['arquivo']})"
        if name == "definir_falas":
            lines, acc = [], 24
            for f in args.get("falas") or []:
                if f.get("speaker") not in CAST:
                    return f"ERRO em definir_falas: speaker desconhecido '{f.get('speaker')}' (crie o personagem antes)"
                lines.append({"speaker": f["speaker"], "text": f["texto"], "gesture": f.get("gesto") or "wave",
                              "cenario": f.get("cenario") or "", "fx": f.get("fx") or "normal", "titulo": f.get("titulo") or "",
                              "objetos": [str(x) for x in (f.get("objetos") or [])],
                              "startFrame": acc, "durFrames": 110, "audSec": 3, "words": [], "amps": []})
                acc += 110
            save_lines(args["arquivo"], {"totalSec": acc / 30 + 1, "totalFrames": int(acc + 30), "lines": lines})
            return f"{len(lines)} falas definidas em {args['arquivo']} — regenere o áudio e renderize Historia com esse arquivo"
        if name == "gerar_rig":
            pid = args.get("personagemId", "")
            if pid in AUTHORED_RIGS and not args.get("forcar"):
                return f"rig autorado de {pid} protegido — mantive o original (só regeramos genérico com forcar=true)"
            r = subprocess.run([sys.executable, str(ROOT / "tools" / "chibi_generic.py"), "--id", pid],
                               cwd=ROOT, capture_output=True, text=True, timeout=180)
            if r.returncode != 0:
                return f"ERRO em gerar_rig: {(r.stdout + r.stderr)[-500:]}"
            return f"rig gerado p/ {pid}: public/rigs/{pid}.json — já pode aparecer nas histórias"
        if name == "criar_personagem":
            pid = save_personagem(slugify(args.get("nome", "")), args)
            v = CAST[pid]["voz"]["edge"]
            return f"personagem criado: {pid} ({CAST[pid]['nome']}, voz {v}) — já pode falar nas histórias"
        return f"ferramenta desconhecida: {name}"
    except Exception as e:
        return f"ERRO em {name}: {e}"


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def send_json(self, obj, code=200):
        body = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def read_json(self):
        n = int(self.headers.get("Content-Length") or 0)
        return json.loads(self.rfile.read(n) or b"{}")

    def do_GET(self):
        path = self.path.split("?")[0]
        if path == "/":
            body = (DASH / "index.html").read_bytes()
            self.send_response(200); self.send_header("Cache-Control", "no-store"); self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(body))); self.end_headers(); self.wfile.write(body)
        elif path == "/health":
            self.send_json({"ok": True, "service": "rs-motion-studio"})
        elif path == "/api/videos":
            self.send_json({"videos": list_videos()})
        elif path == "/api/config":
            cfg = load_config()
            self.send_json({"url": cfg.get("url", ""), "model": cfg.get("model", ""),
                            "hasToken": bool(cfg.get("token")), "masked": ("••••" + cfg["token"][-4:]) if cfg.get("token") else ""})
        elif path == "/api/models":
            cfg = load_config()
            if not cfg.get("url") or not cfg.get("token"):
                return self.send_json({"error": "Configure URL e token do provedor primeiro."}, 400)
            try:
                req = urllib.request.Request(cfg["url"].rstrip("/") + "/models",
                                             headers={"Authorization": f"Bearer {cfg['token']}", "User-Agent": BROWSER_UA})
                with urllib.request.urlopen(req, timeout=30) as r:
                    data = json.loads(r.read())
                ids = [m["id"] for m in data.get("data", []) if isinstance(m, dict) and m.get("id")]
                self.send_json({"models": ids})
            except Exception as e:
                self.send_json({"error": f"Discovery falhou: {e}"}, 502)
        elif path == "/api/lines-files":
            files = []
            for p in sorted(DATA_DIR.glob("*.json")):
                if not is_line_file(p.name):
                    continue
                try:
                    d = json.loads(p.read_text())
                    ln = d.get("lines") if isinstance(d, dict) else None
                    if isinstance(ln, list) and (not ln or (isinstance(ln[0], dict) and "speaker" in ln[0] and "text" in ln[0])):
                        files.append(p.name)
                except Exception:
                    pass
            self.send_json({"files": files})
        elif path.startswith("/api/lines"):
            from urllib.parse import urlparse, parse_qs
            fname = parse_qs(urlparse(self.path).query).get("file", ["elenco-final.json"])[0]
            try:
                self.send_json(load_lines(fname))
            except Exception as e:
                self.send_json({"error": str(e)}, 400)
        elif path == "/api/pace":
            from urllib.parse import urlparse, parse_qs
            fname = parse_qs(urlparse(self.path).query).get("file", ["elenco-final.json"])[0]
            try:
                self.send_json(pace_report(fname))
            except Exception as e:
                self.send_json({"error": str(e)}, 400)
        elif path == "/api/phrasing":
            from urllib.parse import urlparse, parse_qs
            fname = parse_qs(urlparse(self.path).query).get("file", ["elenco-final.json"])[0]
            try:
                data = load_lines(fname)
                self.send_json({"file": fname, "audio": f"{fname[:-5]}.wav", "duration": data.get("totalSec"),
                                "overrides": load_phrasing(fname), "lines": data.get("lines", [])})
            except Exception as e:
                self.send_json({"error": str(e)}, 400)
        elif path.startswith("/api/audio/"):
            name = Path(path[len("/api/audio/"):]).name
            f = PUBLIC / name
            if f.suffix != ".wav" or not f.exists():
                return self.send_json({"error": "áudio não encontrado"}, 404)
            data_b = f.read_bytes()
            self.send_response(200); self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Type", "audio/wav"); self.send_header("Content-Length", str(len(data_b)))
            self.end_headers(); self.wfile.write(data_b)
        elif path.startswith("/api/download/"):
            name = Path(path[len("/api/download/"):]).name
            f = next((p for p in (ROOT / "outputs" / name, PUBLIC / name) if p.exists() and p.suffix in (".zip", ".png", ".wav")), None)
            if not f:
                return self.send_json({"error": "arquivo não encontrado"}, 404)
            data_b = f.read_bytes()
            ctype = {".zip": "application/zip", ".png": "image/png", ".wav": "audio/wav"}.get(f.suffix, "application/octet-stream")
            self.send_response(200); self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Type", ctype)
            self.send_header("Content-Disposition", f'attachment; filename="{name}"')
            self.send_header("Content-Length", str(len(data_b)))
            self.end_headers(); self.wfile.write(data_b)
        elif path == "/api/personagens":
            self.send_json({"personagens": CAST})
        elif path.startswith("/api/rig/"):
            rid = path[len("/api/rig/"):]
            if not re.fullmatch(r"[a-z0-9][a-z0-9-]*", rid or ""):
                return self.send_json({"error": "rig não disponível para este personagem"}, 404)
            f = PUBLIC / "rigs" / f"{rid}.json"
            if not f.exists():
                f = ROOT / "assets" / "chibi" / f"{rid}-rig.json"
            self.send_json(json.loads(f.read_text()) if f.exists() else {"error": "rig não encontrado"}, 200 if f.exists() else 404)
        elif path.startswith("/voz/"):
            f = PUBLIC / "_voz_tmp" / Path(path[len("/voz/"):]).name
            if not f.exists() or f.suffix != ".wav":
                return self.send_json({"error": "áudio não encontrado"}, 404)
            data = f.read_bytes()
            self.send_response(200); self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Type", "audio/wav"); self.send_header("Content-Length", str(len(data)))
            self.end_headers(); self.wfile.write(data)
        elif path == "/api/musicas":
            found = []
            for d in (PUBLIC / "music", ROOT / "outputs"):
                if d.exists():
                    for p in sorted(d.iterdir()):
                        if p.suffix.lower() in (".mp3", ".wav", ".ogg", ".m4a") and p.is_file():
                            found.append({"name": p.name, "size": p.stat().st_size})
            self.send_json({"musicas": found})
        elif path == "/api/chat/history":
            from urllib.parse import urlparse, parse_qs
            proj = parse_qs(urlparse(self.path).query).get("projeto", ["geral"])[0]
            key = proj if is_line_file(proj) else "geral"
            mem = load_memory(key)
            mem["projeto"] = key
            self.send_json(mem)
        elif path.startswith("/api/jobs/"):
            jid = path[len("/api/jobs/"):]
            with JOBS_LOCK:
                job = JOBS.get(jid)
            if not job:
                return self.send_json({"error": "job não encontrado"}, 404)
            out = dict(job)
            out["elapsed"] = round(time.time() - job["started"], 1)
            self.send_json(out)
        elif path.startswith("/media/"):
            self.serve_media(path[len("/media/"):])
        else:
            self.send_json({"error": "rota não encontrada"}, 404)

    def serve_media(self, name):
        p = find_video(name)
        if not p:
            return self.send_json({"error": "vídeo não encontrado"}, 404)
        data = p.read_bytes()
        rng = self.headers.get("Range", "")
        start, end = 0, len(data) - 1
        code = 200
        if rng.startswith("bytes=") and "-" in rng:
            a, b = rng[6:].split("-", 1)
            start = int(a or 0); end = int(b) if b else end
            code = 206
        chunk = data[start:end + 1]
        self.send_response(code)
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Type", "video/mp4")
        self.send_header("Content-Length", str(len(chunk)))
        self.send_header("Accept-Ranges", "bytes")
        if code == 206:
            self.send_header("Content-Range", f"bytes {start}-{end}/{len(data)}")
        self.end_headers()
        self.wfile.write(chunk)

    def do_POST(self):
        global CAST
        path = self.path.split("?")[0]
        try:
            if path == "/api/config":
                body = self.read_json()
                cfg = load_config()
                cfg["url"] = (body.get("url") or "").strip()
                if body.get("token"):
                    cfg["token"] = body["token"].strip()
                cfg["model"] = (body.get("model") or cfg.get("model", "")).strip()
                CONFIG_PATH.write_text(json.dumps(cfg, ensure_ascii=False, indent=1))
                os.chmod(CONFIG_PATH, 0o600)
                return self.send_json({"ok": True, "hasToken": bool(cfg.get("token"))})
            if path == "/api/lines":
                body = self.read_json()
                fname = body.get("file", "elenco-final.json")
                data = load_lines(fname)
                lines = body["lines"]
                new_lines = []
                for i, ln in enumerate(lines):
                    if ln.get("speaker") not in CAST:
                        return self.send_json({"error": f"fala {i}: speaker inválido"}, 400)
                    if i < len(data["lines"]):
                        base = dict(data["lines"][i])
                    else:
                        last = new_lines[-1] if new_lines else {"startFrame": 24, "durFrames": 90}
                        base = {"startFrame": last["startFrame"] + last["durFrames"], "durFrames": 90,
                                "audSec": 3, "words": [], "amps": []}
                    base.update({"speaker": ln["speaker"], "text": ln["text"], "gesture": ln.get("gesture", "wave")})
                    try:
                        base["volume"] = max(0.0, min(1.5, float(ln.get("volume", base.get("volume", 1)))))
                    except Exception:
                        base["volume"] = 1
                    for fk in ("fadeIn", "fadeOut"):
                        try:
                            base[fk] = max(0.0, min(2.0, float(ln.get(fk, base.get(fk, 0)))))
                        except Exception:
                            base[fk] = 0
                    base["muted"] = bool(ln.get("muted", base.get("muted", False)))
                    base["fx"] = ln.get("fx", base.get("fx", "normal")) if isinstance(ln.get("fx", base.get("fx", "normal")), str) else "normal"
                    base["cenario"] = str(ln.get("cenario", base.get("cenario", "")) or "")
                    base["titulo"] = str(ln.get("titulo", base.get("titulo", "")) or "")
                    _obj = ln.get("objetos", base.get("objetos", []))
                    base["objetos"] = [re.sub(r"[^a-z0-9-]", "", str(x).lower()) for x in _obj if str(x).strip()] if isinstance(_obj, list) else []
                    if isinstance(ln.get("startFrame"), (int, float)):
                        base["startFrame"] = max(0, int(ln["startFrame"]))
                    if isinstance(ln.get("durFrames"), (int, float)):
                        base["durFrames"] = max(10, int(ln["durFrames"]))
                    new_lines.append(base)
                data["lines"] = new_lines
                if isinstance(body.get("music"), dict):
                    mf = Path(str(body["music"].get("file") or "")).name
                    try:
                        mv = max(0.0, min(1.0, float(body["music"].get("volume", 0.18))))
                    except Exception:
                        mv = 0.18
                    data["music"] = {"file": mf, "volume": mv}
                if isinstance(body.get("tracks"), dict):
                    t = body["tracks"]
                    data["tracks"] = {"falas": {"muted": bool((t.get("falas") or {}).get("muted"))},
                                      "musica": {"muted": bool((t.get("musica") or {}).get("muted"))}}
                save_lines(fname, data)
                return self.send_json({"ok": True})
            if path == "/api/regen":
                fname = self.read_json().get("file", "elenco-final.json")
                job = new_job("regen", f"Regenerar áudio · {fname}")
                threading.Thread(target=run_regen_job, args=(job, fname), daemon=True).start()
                return self.send_json({"jobId": job["id"]})
            if path == "/api/render":
                body = self.read_json()
                job = new_job("render", f"Renderizar {body.get('composicao')}")
                threading.Thread(target=run_render_job, args=(job, body.get("composicao"), body.get("nome"), body.get("escala", 1), body.get("arquivo")), daemon=True).start()
                return self.send_json({"jobId": job["id"]})
            if path == "/api/export":
                body = self.read_json()
                fmt = body.get("format", "reels")
                presets = {"700p": {"escala": 0.5}, "reels": {"escala": 1}, "tiktok": {"escala": 1}}
                p = presets.get(fmt, presets["reels"])
                stem = Path(body.get("source", "elenco-video.mp4")).stem
                job = new_job("export", f"Exportar {fmt} · {stem}")
                threading.Thread(target=run_render_job, args=(job, body.get("composicao", "ElencoVideo"), f"{stem}_{fmt}.mp4", p["escala"], body.get("arquivo")), daemon=True).start()
                return self.send_json({"jobId": job["id"]})
            if path == "/api/phrasing":
                body = self.read_json()
                fname = body.get("file", "")
                if not is_line_file(fname):
                    return self.send_json({"error": "arquivo de falas inválido"}, 400)
                clean = {}
                for k, v in (body.get("overrides") or {}).items():
                    try:
                        idx = int(k)
                    except Exception:
                        continue
                    w = sanitize_words(v)
                    if w:
                        clean[str(idx)] = w
                phrasing_path(fname).write_text(json.dumps(clean, ensure_ascii=False, indent=1))
                return self.send_json({"ok": True, "falas": len(clean)})
            if path == "/api/referencia":
                body = self.read_json()
                fname = body.get("file", "")
                if not is_line_file(fname):
                    return self.send_json({"error": "arquivo de falas inválido"}, 400)
                data = load_lines(fname)
                data["referencia"] = {"url": str(body.get("url") or "")[:500], "nota": str(body.get("nota") or "")[:500]}
                save_lines(fname, data)
                return self.send_json({"ok": True})
            if path == "/api/pacote":
                fname = self.read_json().get("file", "elenco-final.json")
                return self.send_json({"ok": True, "zip": tool_pacote(fname)})
            if path == "/api/still":
                body = self.read_json()
                nome = tool_still_props(body.get("file", "elenco-final.json"), int(body.get("frame", 0)), bool(body.get("hideCaptions")))
                return self.send_json({"ok": True, "still": nome})
            if path == "/api/personagens":
                body = self.read_json()
                pid = save_personagem(slugify(body.get("id") or (body.get("personagem") or {}).get("nome", "")), body.get("personagem") or {})
                return self.send_json({"ok": True, "id": pid})
            if path == "/api/personagens/delete":
                pid = self.read_json().get("id", "")
                used = []
                for fp in sorted(DATA_DIR.glob("*.json")):
                    if not is_line_file(fp.name):
                        continue
                    try:
                        d = json.loads(fp.read_text())
                        if any(l.get("speaker") == pid for l in d.get("lines") or []):
                            used.append(fp.name)
                    except Exception:
                        pass
                if used:
                    return self.send_json({"error": f"'{pid}' fala em {', '.join(used)} — troque as falas antes de excluir."}, 400)
                full = registry_full()
                if pid in full["personagens"]:
                    del full["personagens"][pid]
                    (DATA_DIR / "personagens.json").write_text(json.dumps(full, ensure_ascii=False, indent=2) + "\n")
                CAST = full["personagens"]
                return self.send_json({"ok": True})
            if path == "/api/voz-teste":
                body = self.read_json()
                pid = body.get("id") or ""
                if pid in CAST:
                    nome, voz = CAST[pid]["nome"], CAST[pid]["voz"]["edge"]
                    is_animal = CAST[pid].get("tipo") == "animal" or (CAST[pid].get("visual") or {}).get("gato")
                else:
                    nome = (body.get("nome") or "personagem").strip()
                    voz = body.get("voz") or "pt-BR-FranciscaNeural"
                    is_animal = body.get("tipo") == "animal"
                text = "Miau! Miau!" if is_animal else f"Olá! Eu sou {nome}. Esta é a minha voz."
                h = hashlib.md5(f"{text}|{voz}".encode()).hexdigest()[:10]
                vdir = PUBLIC / "_voz_tmp"; vdir.mkdir(exist_ok=True)
                wav = vdir / f"{h}.wav"
                if not wav.exists():
                    spec = importlib.util.spec_from_file_location("dialogo2", ROOT / "tools" / "dialogo2.py")
                    d2 = importlib.util.module_from_spec(spec); spec.loader.exec_module(d2)
                    import asyncio
                    mp3 = vdir / f"{h}.mp3"
                    asyncio.run(d2.prep.gen(text, voz, mp3, rate="+5%"))
                    d2.prep.ff("-i", str(mp3), "-ar", "22050", "-ac", "1", str(wav))
                return self.send_json({"ok": True, "file": wav.name, "text": text, "voz": voz})
            if path == "/api/converter":
                arquivo = self.read_json().get("arquivo")
                job = new_job("convert", f"Converter {arquivo}")
                threading.Thread(target=run_convert_job, args=(job, arquivo), daemon=True).start()
                return self.send_json({"jobId": job["id"]})
            if path == "/api/musicas/upload":
                ctype = self.headers.get("Content-Type", "")
                m = re.search(r"boundary=(.+)", ctype)
                if not m:
                    return self.send_json({"error": "upload sem boundary"}, 400)
                boundary = m.group(1).strip().strip('"').encode()
                body = self.rfile.read(int(self.headers.get("Content-Length") or 0))
                filename, content = None, None
                for part in body.split(b"--" + boundary):
                    if b'filename="' in part:
                        head, _, rest = part.partition(b"\r\n\r\n")
                        fm = re.search(rb'filename="([^"]+)"', head)
                        if fm:
                            filename = fm.group(1).decode("utf-8", "replace")
                            content = rest.rstrip(b"\r\n")
                        break
                if not filename or content is None:
                    return self.send_json({"error": "nenhum arquivo no upload"}, 400)
                vdir = PUBLIC / "music"; vdir.mkdir(exist_ok=True)
                slug = slugify(Path(filename).stem) or "musica"
                out = vdir / f"{slug}.mp3"
                raw = vdir / f"{slug}_upload{Path(filename).suffix.lower() or '.bin'}"
                raw.write_bytes(content)
                r = subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(raw), "-vn",
                                    "-c:a", "libmp3lame", "-b:a", "192k", "-ar", "44100", str(out)],
                                   capture_output=True, text=True, timeout=300)
                if raw != out:
                    raw.unlink(missing_ok=True)
                if r.returncode != 0 or not out.exists():
                    return self.send_json({"error": "ffmpeg não conseguiu converter este áudio"}, 400)
                return self.send_json({"ok": True, "file": out.name})
            if path == "/api/videos/delete":
                body = self.read_json()
                p = find_video(body.get("arquivo") or "")
                if not p:
                    return self.send_json({"error": "vídeo não encontrado"}, 404)
                p.unlink()
                apagados = [p.name]
                aviso = ""
                if body.get("comDados"):
                    man = load_manifest()
                    stem = data_stem_for_video(p.name, man)
                    if stem:
                        delete_project_data(stem, apagados)
                    else:
                        aviso = "sem falas/voz vinculados a este nome de arquivo"
                    for suf in ("_540p", "_reels", "_tiktok", "_700p"):
                        for d in (ROOT / "outputs", ROOT / "exports"):
                            cand = d / (p.stem + suf + ".mp4")
                            if cand.exists():
                                cand.unlink(); apagados.append(cand.name)
                    if p.name in man:
                        del man[p.name]
                        (PUBLIC / "render-manifest.json").write_text(json.dumps(man, ensure_ascii=False, indent=1))
                return self.send_json({"ok": True, "deleted": p.name, "apagados": apagados, "aviso": aviso})
            if path == "/api/lines/new":
                nome = slugify(self.read_json().get("nome") or "")
                if not nome:
                    return self.send_json({"error": "informe um nome p/ o projeto"}, 400)
                fp = DATA_DIR / f"{nome}.json"
                if fp.exists():
                    return self.send_json({"error": f"já existe: {fp.name}"}, 409)
                fp.write_text(json.dumps({"totalSec": 0, "totalFrames": 0, "lines": []}, ensure_ascii=False, indent=1))
                return self.send_json({"ok": True, "file": fp.name})
            if path == "/api/lines/delete":
                fname = Path(self.read_json().get("file") or "").name
                if not is_line_file(fname):
                    return self.send_json({"error": "arquivo de falas inválido"}, 400)
                fp = DATA_DIR / fname
                if fp.exists():
                    fp.unlink()
                for wav in {PUBLIC / (fname[:-5] + ".wav"), PUBLIC / AUDIO_FILE.get(fname, fname[:-5] + ".wav")}:
                    if wav.exists():
                        wav.unlink()
                mp = mem_path(fname)
                if mp.exists():
                    mp.unlink()
                for d in PUBLIC.glob(f"_{fname[:-5]}*tmp"):
                    shutil.rmtree(d, ignore_errors=True)
                return self.send_json({"ok": True})
            if path == "/api/videos/delete-batch":
                body = self.read_json()
                com_dados = bool(body.get("comDados"))
                apagados, stems = [], set()
                for nome in body.get("arquivos") or []:
                    p = find_video(nome or "")
                    if not p:
                        continue
                    p.unlink(); apagados.append(p.name)
                    if com_dados:
                        man = load_manifest()
                        dstem = data_stem_for_video(p.name, man)
                        if dstem and dstem not in stems:
                            stems.add(dstem)
                            delete_project_data(dstem, apagados)
                        for suf in ("_540p", "_reels", "_tiktok", "_700p"):
                            for d in (ROOT / "outputs", ROOT / "exports"):
                                cand = d / (p.stem + suf + ".mp4")
                                if cand.exists():
                                    cand.unlink(); apagados.append(cand.name)
                        if p.name in man:
                            del man[p.name]
                            (PUBLIC / "render-manifest.json").write_text(json.dumps(man, ensure_ascii=False, indent=1))
                return self.send_json({"ok": True, "apagados": apagados})
            if path == "/api/rig/gerar":
                rbody = self.read_json()
                pid = rbody.get("id", "")
                if pid not in CAST:
                    return self.send_json({"error": f"personagem não encontrado: {pid}"}, 400)
                if pid in AUTHORED_RIGS and not rbody.get("forcar"):
                    return self.send_json({"ok": True, "msg": f"rig autorado de {pid} protegido — original mantido"})
                r = subprocess.run([sys.executable, str(ROOT / "tools" / "chibi_generic.py"), "--id", pid],
                                   cwd=ROOT, capture_output=True, text=True, timeout=180)
                if r.returncode != 0:
                    return self.send_json({"error": (r.stdout + r.stderr)[-600:]}, 500)
                return self.send_json({"ok": True, "msg": f"rig gerado: public/rigs/{pid}.json"})
            if path == "/api/limpar-tudo":
                apagados = []
                for d in (ROOT / "outputs", ROOT / "exports"):
                    if d.exists():
                        for p in d.glob("*.mp4"):
                            p.unlink(); apagados.append(p.name)
                for fp in sorted(DATA_DIR.glob("*.json")):
                    if not is_line_file(fp.name):
                        continue
                    try:
                        d = json.loads(fp.read_text())
                    except Exception:
                        continue
                    ln = d.get("lines") if isinstance(d, dict) else None
                    if not isinstance(ln, list) or (ln and not (isinstance(ln[0], dict) and "speaker" in ln[0] and "text" in ln[0])):
                        continue
                    stem = fp.name[:-5]
                    fp.unlink(); apagados.append(fp.name)
                    wav = PUBLIC / AUDIO_FILE.get(fp.name, stem + ".wav")
                    if wav.exists():
                        wav.unlink(); apagados.append(wav.name)
                for d in PUBLIC.glob("_*tmp"):
                    shutil.rmtree(d, ignore_errors=True)
                memdir = PUBLIC / "agent-memory"
                if memdir.exists():
                    shutil.rmtree(memdir, ignore_errors=True)
                mf = PUBLIC / "render-manifest.json"
                if mf.exists():
                    mf.unlink()
                return self.send_json({"ok": True, "apagados": apagados})
            if path == "/api/chat":
                return self.chat()
            return self.send_json({"error": "rota não encontrada"}, 404)
        except Exception as e:
            self.send_json({"error": str(e)}, 500)

    def chat(self):
        cfg = load_config()
        if not cfg.get("url") or not cfg.get("token") or not cfg.get("model"):
            return self.send_json({"error": "Provedor não configurado: abra a seção Provedor, informe URL + token, descubra os modelos e escolha um."}, 400)
        body = self.read_json()
        msgs = [{"role": "system", "content": SYSTEM}]
        sel = body.get("personagemId") or ""
        if sel and sel in CAST:
            p = CAST[sel]
            msgs.append({"role": "system", "content": (
                f"O personagem atualmente SELECIONADO na tela pelo usuário é '{sel}' ({p.get('nome')}, "
                f"{p.get('sexo')}/{p.get('idade')}, papel: {p.get('papel','')}). Pedidos como "
                f"'ele', 'esse personagem', 'mude a roupa dele' referem-se a '{sel}'. "
                f"Para alterar o selecionado use editar_personagem com id='{sel}'; "
                f"para um novo personagem use criar_personagem.")})
        projeto = body.get("projetoId") or ""
        proj_key = projeto if is_line_file(projeto) else "geral"
        mem = load_memory(proj_key)
        if proj_key != "geral":
            try:
                falas = load_lines(proj_key).get("lines", [])
                quem = sorted({l.get("speaker", "") for l in falas if l.get("speaker")})
                msgs.append({"role": "system", "content": (
                    f"Projeto atual da conversa: {proj_key} com {len(falas)} falas; "
                    f"personagens que falam nele: {', '.join(quem) or 'nenhum ainda'}. "
                    "Use esse arquivo nas ferramentas de falas/render (Historia).")})
            except Exception:
                pass
        if mem.get("acoes"):
            ult = mem["acoes"][-8:]
            msgs.append({"role": "system", "content": "Memória da sessão deste projeto — ações já feitas: " +
                         "; ".join(f"{a.get('tool')}({json.dumps(a.get('args', {}), ensure_ascii=False)[:90]})" for a in ult)})
        msgs += body.get("messages", [])[-20:]
        results = []
        for _ in range(12):
            resp = provider_call(cfg, {"model": cfg["model"], "messages": msgs, "tools": TOOLS, "temperature": 0.4})
            msg = resp["choices"][0]["message"]
            calls = msg.get("tool_calls") or []
            if not calls:
                mem["messages"] = (mem.get("messages", []) + body.get("messages", [])[-1:] +
                                   [{"role": "assistant", "content": msg.get("content") or ""}])
                mem["acoes"] = (mem.get("acoes", []) + [{"tool": t["name"], "args": t["args"], "resumo": str(t["result"])[:160]} for t in results])
                save_memory(proj_key, mem)
                return self.send_json({"reply": msg.get("content") or "", "tools": results, "projeto": proj_key})
            msgs.append(msg)
            for c in calls:
                fn = c["function"]["name"]
                try:
                    args = json.loads(c["function"].get("arguments") or "{}")
                except Exception:
                    args = {}
                out = run_tool(fn, args)
                results.append({"name": fn, "args": args, "result": out[:500]})
                msgs.append({"role": "tool", "tool_call_id": c.get("id", fn), "content": out})
        mem["messages"] = (mem.get("messages", []) + body.get("messages", [])[-1:] +
                           [{"role": "assistant", "content": "Limite de ferramentas atingido nesta rodada — peça para continuar."}])
        mem["acoes"] = (mem.get("acoes", []) + [{"tool": t["name"], "args": t["args"], "resumo": str(t["result"])[:160]} for t in results])
        save_memory(proj_key, mem)
        return self.send_json({"reply": "Limite de ferramentas atingido nesta rodada — peça para continuar.", "tools": results, "projeto": proj_key})


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, default=int(os.environ.get("PORT", "8787")))
    ap.add_argument("--host", default=os.environ.get("HOST", "127.0.0.1"))
    a = ap.parse_args()
    print(f"rs-motion dashboard em http://{a.host}:{a.port}", flush=True)
    ThreadingHTTPServer((a.host, a.port), Handler).serve_forever()
