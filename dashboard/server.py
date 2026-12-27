#!/usr/bin/env python3
"""Dashboard rs-motion: player + biblioteca + timeline de falas + exportação
+ agente exclusivo de criação de vídeos (provedor OpenAI-compatível com
URL/token/discovery de modelos). Servidor stdlib — sem dependências novas.

Uso: .venv/bin/python dashboard/server.py [--port 8787]
Abre em http://localhost:8787. Config (URL/token/modelo) fica em
dashboard/dashboard-config.json (gitignored, token nunca sai mascarado)."""
import argparse, hashlib, importlib.util, json, math, os, re, shutil, subprocess, sys, urllib.request, urllib.error
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DASH = Path(__file__).resolve().parent
CONFIG_PATH = DASH / "dashboard-config.json"
DATA_DIR = ROOT / "src" / "data"
PUBLIC = ROOT / "public"
COMPS = {"ElencoVideo", "ElencoTest", "BeatrizTest", "LineupTest", "DialogoJardim", "BiduSumiu"}
LINE_FILES = {"elenco-final.json", "elenco-test.json", "beatriz-test.json", "lineup-test.json"}
CAST = json.loads((DATA_DIR / "personagens.json").read_text())["personagens"]

SYSTEM = (
    "Você é o AGENTE EXCLUSIVO do rs-motion: sua única função é criar e editar vídeos "
    "animados (Remotion) deste projeto — roteiro/falas, gestos, legendas karaokê, vozes "
    "(Beatriz/Clara/Lia = Francisca, Ernesto = Antonio), renderização e exportação. "
    "Responda sempre em português. Use SOMENTE as ferramentas fornecidas (listar vídeos, "
    "renderizar, gerar still, editar fala, regenerar áudio). Se pedirem algo fora desse "
    "escopo, recuse gentilmente e ofereça ajuda com vídeos. Seja direto e execute: quando "
    "o usuário pedir um vídeo/render/edição, chame a ferramenta em vez de só prometer."
)

TOOLS = [
    {"type": "function", "function": {"name": "listar_videos", "description": "Lista os vídeos já renderizados (outputs/exports).",
        "parameters": {"type": "object", "properties": {}, "required": []}}},
    {"type": "function", "function": {"name": "renderizar_video", "description": "Renderiza uma composição Remotion em MP4.",
        "parameters": {"type": "object", "properties": {"composicao": {"type": "string", "enum": sorted(COMPS)},
            "nome": {"type": "string", "description": "nome do arquivo .mp4 de saída"}, "escala": {"type": "number", "description": "1 = Full HD, 0.5 = prévia 540p"}},
            "required": ["composicao", "nome"]}}},
    {"type": "function", "function": {"name": "gerar_still", "description": "Gera um frame PNG de uma composição para QA.",
        "parameters": {"type": "object", "properties": {"composicao": {"type": "string", "enum": sorted(COMPS)},
            "frame": {"type": "integer"}}, "required": ["composicao", "frame"]}}},
    {"type": "function", "function": {"name": "editar_fala", "description": "Troca o texto de uma fala na timeline (arquivo de dados).",
        "parameters": {"type": "object", "properties": {"arquivo": {"type": "string", "enum": sorted(LINE_FILES)},
            "indice": {"type": "integer"}, "texto": {"type": "string"}}, "required": ["arquivo", "indice", "texto"]}}},
    {"type": "function", "function": {"name": "regenerar_audio", "description": "Regenera vozes/tempos/karaokê a partir das falas editadas.",
        "parameters": {"type": "object", "properties": {"arquivo": {"type": "string", "enum": sorted(LINE_FILES)}},
            "required": ["arquivo"]}}},
]


def load_config():
    if CONFIG_PATH.exists():
        try:
            return json.loads(CONFIG_PATH.read_text())
        except Exception:
            pass
    return {"url": "", "token": "", "model": ""}


def probe(path: Path):
    info = {"name": path.name, "size": path.stat().st_size, "modified": int(path.stat().st_mtime), "duration": None}
    ff = shutil.which("ffprobe")
    if ff:
        try:
            out = subprocess.run([ff, "-v", "error", "-show_entries", "format=duration", "-of", "json", str(path)],
                                 capture_output=True, text=True, timeout=20)
            info["duration"] = round(float(json.loads(out.stdout)["format"]["duration"]), 1)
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


def tool_render(comp, nome, escala=1):
    if comp not in COMPS:
        raise ValueError(f"composição não permitida: {comp}")
    nome = Path(nome or "video.mp4").name
    if not nome.endswith(".mp4"):
        nome += ".mp4"
    out = ROOT / "outputs" / nome
    args = ["npx", "remotion", "render", "src/index.ts", comp, str(out.relative_to(ROOT))]
    if escala and float(escala) != 1:
        args += [f"--scale={escala}"]
    run_remotion(args)
    return f"renderizado: outputs/{nome} ({out.stat().st_size//1024} KB)"


def tool_still(comp, frame):
    if comp not in COMPS:
        raise ValueError(f"composição não permitida: {comp}")
    nome = f"still_{comp}_{int(frame)}.png"
    out = ROOT / "outputs" / nome
    run_remotion(["npx", "remotion", "still", "src/index.ts", comp, str(out.relative_to(ROOT)), f"--frame={int(frame)}", "--scale=0.5"], timeout=300)
    return f"still gerado: outputs/{nome}"


def load_lines(fname):
    if fname not in LINE_FILES:
        raise ValueError(f"arquivo de falas não permitido: {fname}")
    return json.loads((DATA_DIR / fname).read_text())


def save_lines(fname, data):
    (DATA_DIR / fname).write_text(json.dumps(data, ensure_ascii=False, indent=1))


def tool_edit_line(fname, idx, text):
    data = load_lines(fname)
    data["lines"][int(idx)]["text"] = text
    save_lines(fname, data)
    return f"fala {idx} de {fname} atualizada. Regenere o áudio para valer no vídeo."


def tool_regen_audio(fname):
    data = load_lines(fname)
    stem = fname[:-5]
    spec = importlib.util.spec_from_file_location("dialogo2", ROOT / "tools" / "dialogo2.py")
    d2 = importlib.util.module_from_spec(spec); spec.loader.exec_module(d2)
    prep = d2.prep
    tmp = PUBLIC / f"_{stem}_dash_tmp"; tmp.mkdir(exist_ok=True)
    acc, wavs, out_lines = 0.8, [], []
    for i, ln in enumerate(data["lines"]):
        speaker, text = ln.get("speaker", "clara"), ln["text"]
        voice = CAST[speaker]["voz"]["edge"]
        rate = 38 if speaker == "lia" else 12
        h = hashlib.md5(f"{text}|{voice}|{rate}".encode()).hexdigest()[:8]
        mp3, wav = tmp / f"l{i}_{h}.mp3", tmp / f"l{i}_{h}.wav"
        if not wav.exists():
            import asyncio
            asyncio.run(prep.gen(text, voice, mp3, rate=f"+{rate}%"))
            prep.ff("-i", str(mp3), "-ar", "22050", "-ac", "1", str(wav))
        aud = prep.wav_dur(wav)
        words = []
        try:
            words = prep.align_to_script(text, prep.whisper_words(wav), aud * 1000)
        except Exception:
            pass
        dur_f = int(math.ceil((aud + 0.5) * 30)); start = int(round(acc * 30))
        out_lines.append({**ln, "startFrame": start, "durFrames": dur_f, "audSec": round(aud, 3),
                          "words": words, "amps": d2.envelope(wav, dur_f)})
        wavs.append(wav); acc += aud + 0.5
    total = acc - 0.5 + 1.2
    inputs, filt = [], []
    for i, wav in enumerate(wavs):
        inputs += ["-i", str(wav)]
        filt.append(f"[{i}:a]adelay={out_lines[i]['startFrame'] * 1000 // 30}:all=1,aresample=44100,apad,atrim=0:{total:.3f}[a{i}]")
    filt.append("".join(f"[a{i}]" for i in range(len(wavs))) + f"amix=inputs={len(wavs)}:normalize=0,atrim=0:{total:.3f}[out]")
    prep.ff(*inputs, "-filter_complex", ";".join(filt), "-map", "[out]", "-c:a", "pcm_s16le", str(PUBLIC / f"{stem}.wav"))
    save_lines(fname, {"totalSec": round(total, 3), "totalFrames": int(round(total * 30)), "lines": out_lines})
    return f"áudio regenerado: public/{stem}.wav ({total:.1f}s, {len(out_lines)} falas)"


def provider_call(cfg, payload):
    url = cfg["url"].rstrip("/") + "/chat/completions"
    req = urllib.request.Request(url, data=json.dumps(payload).encode(),
                                 headers={"Content-Type": "application/json", "Authorization": f"Bearer {cfg['token']}"})
    with urllib.request.urlopen(req, timeout=180) as r:
        return json.loads(r.read())


def run_tool(name, args):
    try:
        if name == "listar_videos":
            return "\n".join(f"- {v['name']} ({v['duration']}s)" for v in list_videos()[:20]) or "nenhum vídeo ainda"
        if name == "renderizar_video":
            return tool_render(args.get("composicao"), args.get("nome"), args.get("escala", 1))
        if name == "gerar_still":
            return tool_still(args.get("composicao"), args.get("frame", 10))
        if name == "editar_fala":
            return tool_edit_line(args["arquivo"], args["indice"], args["texto"])
        if name == "regenerar_audio":
            return tool_regen_audio(args["arquivo"])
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
            self.send_response(200); self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(body))); self.end_headers(); self.wfile.write(body)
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
                                             headers={"Authorization": f"Bearer {cfg['token']}"})
                with urllib.request.urlopen(req, timeout=30) as r:
                    data = json.loads(r.read())
                ids = [m["id"] for m in data.get("data", []) if isinstance(m, dict) and m.get("id")]
                self.send_json({"models": ids})
            except Exception as e:
                self.send_json({"error": f"Discovery falhou: {e}"}, 502)
        elif path.startswith("/api/lines"):
            from urllib.parse import urlparse, parse_qs
            fname = parse_qs(urlparse(self.path).query).get("file", ["elenco-final.json"])[0]
            try:
                self.send_json(load_lines(fname))
            except Exception as e:
                self.send_json({"error": str(e)}, 400)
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
        self.send_header("Content-Type", "video/mp4")
        self.send_header("Content-Length", str(len(chunk)))
        self.send_header("Accept-Ranges", "bytes")
        if code == 206:
            self.send_header("Content-Range", f"bytes {start}-{end}/{len(data)}")
        self.end_headers()
        self.wfile.write(chunk)

    def do_POST(self):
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
                    new_lines.append(base)
                data["lines"] = new_lines
                save_lines(fname, data)
                return self.send_json({"ok": True})
            if path == "/api/regen":
                return self.send_json({"ok": True, "msg": tool_regen_audio(self.read_json().get("file", "elenco-final.json"))})
            if path == "/api/render":
                body = self.read_json()
                msg = tool_render(body.get("composicao"), body.get("nome"), body.get("escala", 1))
                return self.send_json({"ok": True, "msg": msg})
            if path == "/api/export":
                body = self.read_json()
                fmt = body.get("format", "reels")
                presets = {"700p": {"escala": 0.5}, "reels": {"escala": 1}, "tiktok": {"escala": 1}}
                p = presets.get(fmt, presets["reels"])
                stem = Path(body.get("source", "elenco-video.mp4")).stem
                msg = tool_render(body.get("composicao", "ElencoVideo"), f"{stem}_{fmt}.mp4", p["escala"])
                return self.send_json({"ok": True, "msg": msg})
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
        msgs = [{"role": "system", "content": SYSTEM}] + body.get("messages", [])[-20:]
        results = []
        for _ in range(5):
            resp = provider_call(cfg, {"model": cfg["model"], "messages": msgs, "tools": TOOLS, "temperature": 0.4})
            msg = resp["choices"][0]["message"]
            calls = msg.get("tool_calls") or []
            if not calls:
                return self.send_json({"reply": msg.get("content") or "", "tools": results})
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
        return self.send_json({"reply": "Limite de ferramentas atingido nesta rodada — peça para continuar.", "tools": results})


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, default=8787)
    a = ap.parse_args()
    print(f"rs-motion dashboard em http://localhost:{a.port}")
    ThreadingHTTPServer(("127.0.0.1", a.port), Handler).serve_forever()
