"""Grounded service assistant.

The browser emits a small vocabulary of service topics. Neither the local server
nor the model receives the guest's free text. The gateway sees only public facts
and fixed service labels, never a table, session, contact or social profile.
"""
import collections
import http.client
import json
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
    if not path or not path.is_file():
        return ""
    if path.is_symlink():
        raise ValueError("配置不可使用符号链接")
    config = {}
    for row in path.read_text(encoding="utf-8-sig").splitlines():
        name, sep, value = row.partition("=")
        if sep and name in ("SAIG_API_KEY","SAIG_BASE_URL","SAIG_MODEL"):
            config[name] = value.strip().strip("\"'")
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
    elif "included" in s:
        front("included")
    elif "hours" in s:
        front("hours")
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
    instructions = ("你是武汉一楼餐厅的资料检索员。已收到住客问题中的有序概念和酒店知识库候选，"
                    "从所给编号里选最相关的1至3条，顺序就是答复顺序。早餐时间优先hours，"
                    "是否含早优先included，寄存优先luggage。不要为单个问题返回无关延伸。"
                    "不同意图则分别覆盖。缺证据时返回空列表。只返回JSON数组，例如[\"hours\"]。")
    message = dict(language=lang, concepts=[TOPICS[k][0] for k in topics],
                   evidence={k:FACTS[k]["texts"][0] for k in choices})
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
