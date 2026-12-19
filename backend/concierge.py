"""Grounded service assistant.

The browser emits a small vocabulary of service topics. Neither the local server
nor the model receives the guest's free text. The gateway sees only public facts
and fixed service labels, never a table, session, contact or social profile.
"""
import collections
import http.client
import json
import os
from pathlib import Path
import re
import threading
import time
import urllib.error
import urllib.request

from .service import require, fields

ROOT = Path(__file__).resolve().parents[1]
GATEWAY = "https://llm.markyin.com/v1"
MODEL = "qwen3.8-flash"
LANGS = ["zh","en","de","ko","yue"]


def read_book():
    book = (ROOT/"knowledge"/"hotel.md").read_text(encoding="utf-8")
    topics = json.loads((ROOT/"knowledge"/"topics.json").read_text(encoding="utf-8"))
    sources, facts = {}, {}
    for line in book.splitlines():
        if line.startswith("- `"):
            tag, raw = line[3:].split("` ",1)
            match = re.fullmatch(r"\[(.+)\]\((https://[^ ]+)\)",raw)
            sources[tag] = list(match.groups()) if match else [raw,""]
        elif line.startswith("| ") and not line.startswith(("| 编号", "| ---")):
            key, group, source, *items = line.strip("| ").split(" | ")
            if len(items)!=5 or key in facts or key not in topics or source not in sources:
                raise ValueError("invalid hotel catalogue")
            texts = [item.split(" · ",1) for item in items]
            if any(len(row)!=2 or not all(row) for row in texts):
                raise ValueError("invalid translation")
            facts[key] = dict(group=group,source=source,texts=texts)
    return dict(sources=sources,facts=facts,topics=topics)


BOOK = read_book()
FACTS = BOOK["facts"]
TOPICS = BOOK["topics"]


def read_key(path):
    if path is None:  # --offline unconditionally skips environment and file.
        return ""
    if path.is_symlink():
        raise ValueError("配置不可使用符号链接")
    names = ("SAIG_API_KEY","SAIG_BASE_URL","SAIG_MODEL")
    if path.is_file():
        config = {}
        for row in path.read_text(encoding="utf-8-sig").splitlines():
            name, sep, value = row.partition("=")
            if sep and name in names:
                config[name] = value.strip().strip("\"'")
    else:
        # On the service host, systemd loads a root-only EnvironmentFile.
        config = {name:os.environ[name] for name in names if name in os.environ}
    if config.get("SAIG_BASE_URL", GATEWAY).rstrip("/") != GATEWAY or config.get("SAIG_MODEL", MODEL) != MODEL:
        raise ValueError("请核对赛事网关及模型配置")
    key = config.get("SAIG_API_KEY","")
    if key and not re.fullmatch(r"[!-~]{8,512}",key):
        raise ValueError("请核对赛事配置格式")
    return key


def proposed(topics):
    """Offline shortlist, with explicit handling for ambiguous or unsupported services."""
    s=set(topics)
    if "unknown" in s or not s:
        return []
    choices = [k for k in topics if k in FACTS]
    def front(key):
        if key in choices:
            choices.remove(key)
        choices.insert(0,key)
    def drop(*keys):
        choices[:]=[k for k in choices if k not in keys]
    if "coffee" in s or "sugar" in s:
        if "coffee" not in choices:
            front("coffee")
    if "breakfast" not in s:
        drop("included","hours")
    else:
        # Times and price are modifiers, not independent questions about a menu.
        if "included" in s or "hours" in s:
            drop("breakfast")
        if "hours" in s:
            front("hours")
        if "included" in s:
            front("included")
    if "breakfast" in s or "diet" in s or "table" in s or "coffee" in s:
        drop("restaurant")
    if "noodles" in s:
        drop("breakfast","hours","walk")
    if "opening" in s or "brick" in s:
        drop("walk")
    if "luggage" in s:
        front("luggage")
        drop("arrival","departure")
    if "garden" in s:
        drop("coffee")
    if "museum" in s or "river" in s:
        drop("walk")
    if "airport" in s or "station" in s:
        drop("metro","walk")
    if "metro" in s:
        drop("walk")
    if "ride" in s or "mealshare" in s:
        front("travel")
    if "front" in s:
        drop("help")
    if "help" in s:
        front("help")
    return list(dict.fromkeys(choices))[:6]


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def select_ids(key, lang, topics, choices):
    instructions = ("判断酒店资料的相关性。输入是归一化的核心需求和按相关性排列的候选资料，"
                    "只输出能帮助住客的资料编号 JSON 数组，至多三条。先选直接回答，再选不同的独立需求。"
                    "包含收费规则、现场核实方式或位置指引的条目也有用。只有完全无关才返回空数组。"
                    "不回答自由文本。示例：[\"hours\"]。")
    # Do not send weaker, excluded matches as if they were separate user requests.
    message = dict(language=lang, needs=[FACTS[k]["texts"][0][0] for k in choices],
                   context=[TOPICS[k][0] for k in topics if k in ("sugar","ride","mealshare")],
                   evidence={k:FACTS[k]["texts"][0][1] for k in choices})
    payload = dict(model=MODEL, messages=[{"role":"system","content":instructions},
               {"role":"user","content":json.dumps(message,ensure_ascii=False)}],
               temperature=0, enable_thinking=False, reasoning_effort="none", max_tokens=100)
    req = urllib.request.Request(GATEWAY+"/chat/completions",json.dumps(payload).encode(),
                                 {"Authorization":"Bearer "+key,"Content-Type":"application/json"})
    with urllib.request.build_opener(NoRedirect()).open(req,timeout=7) as res:
        raw = json.loads(res.read(65536))["choices"][0]["message"]["content"].strip()
    raw = re.sub(r"^\x60{3}(?:json)?\s*|\s*\x60{3}$","",raw)
    ids=json.loads(raw)
    if not isinstance(ids,list) or len(ids)>3 or any(type(k) is not str or k not in choices for k in ids):
        raise ValueError("unsupported selection")
    return list(dict.fromkeys(ids))


class Concierge:
    def __init__(self, path, log):
        self.key = read_key(path)
        self.log = log
        self.gate = threading.BoundedSemaphore(4)
        self.history = collections.deque(maxlen=80)
        self.lock = threading.Lock()
        self.stats = collections.Counter()

    def ask(self, data):
        fields(data,lang=str,topics=list)
        lang, topics = data["lang"],data["topics"]
        require(lang in LANGS and len(topics)<=12 and all(type(k) is str and k in TOPICS for k in topics))
        require(len(set(topics))==len(topics))
        options = proposed(topics)
        ids = options[:3]
        mode = "local" if ids else "handoff"
        if self.key and options:
            now=time.monotonic()
            with self.lock:
                while self.history and self.history[0]<now-60:
                    self.history.popleft()
                admitted = len(self.history)<self.history.maxlen and self.gate.acquire(False)
                if admitted:
                    self.history.append(now)
            if admitted:
                try:
                    ids = select_ids(self.key,lang,topics,options)
                    mode = "model" if ids else "handoff"
                except (ValueError, KeyError, IndexError, TypeError, AttributeError,
                        OSError, http.client.HTTPException, urllib.error.URLError):
                    mode = "fallback"
                finally:
                    self.gate.release()
            else:
                mode="fallback"
        with self.lock:
            self.stats[mode] += 1
        # Only selected catalogue IDs are logged, never prompts or API output.
        self.log("knowledge",mode,lang,",".join(ids) or "-")
        return dict(source=mode, ids=ids)

    def report(self):
        with self.lock:
            return {"enabled":bool(self.key),"model":MODEL if self.key else "", "counts":dict(self.stats),
                    "articles":len(FACTS)}
