"""Build a clean local-review ZIP from named sources and a freshly created SQLite file."""
import argparse
from contextlib import closing
import hashlib
from pathlib import Path
import re
import sqlite3
import tempfile
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

from backend.service import DATABASE_NAME, SCHEMA, TABLES, initialize


ROOT = Path(__file__).resolve().parent
PROJECT = "saig-32-guest-assistant"
DB_MEMBER = "data/" + DATABASE_NAME
SOURCES = (
    ".env.example",
    ".gitignore",
    "README.md",
    "deploy.sh",
    "DEPLOY.md",
    "backend/concierge.py",
    "backend/schema.sql",
    "backend/service.py",
    "backend/social.py",
    "backend/vendor/qrcodegen.py",
    "build_review.py",
    "knowledge/hotel.md",
    "knowledge/topics.json",
    "serve.py",
    "tests/questions.json",
    "tests/test_concierge.py",
    "tests/test_distribution.py",
    "tests/test_http.py",
    "tests/test_service.py",
    "web/app.js",
    "web/chat.js",
    "web/content.js",
    "web/favicon.svg",
    "web/host.html",
    "web/illustrations.js",
    "web/index.html",
    "web/map.js",
    "web/ops.css",
    "web/ops.js",
    "web/staff.html",
    "web/streets.json",
    "web/styles.css",
    "web/travel.js",
)

# Additional checks for code accidentally containing credentials. Never log the match.
PATTERNS = (
    r"(?i)(?:\b[a-z0-9_]*(?:password|passwd|pwd|api[_-]?key|client[_-]?secret|access[_-]?token|auth[_-]?token)|密码|口令)['\"]?[ \t]*[:=][ \t]*(?:\"[^\"\r\n]+\"|'[^'\r\n]+'|[^\s'\"#;,}\]]+)",
    r"(?i)://[^/\s:@]+:[^/\s@]+@",
    r"(?i)-----BEGIN [A-Z ]*PRIVATE KEY-----",
    r"(?i)\bbearer\s+[a-z0-9_./+~-]{12,}",
    r"(?:sk-[A-Za-z0-9_-]{16,}|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|AKIA[A-Z0-9]{16}|AIza[A-Za-z0-9_-]{30,})",
)


def check_source(name, data):
    if name not in SOURCES:
        raise ValueError(f"未批准的文件 {name}")
    text = data.decode("utf-8")
    if "\0" in text or any(re.search(rule, text) for rule in PATTERNS):
        raise ValueError(f"疑似凭据或二进制内容，停止打包。文件 {name}")
    if name == ".env.example":
        lines = [line.strip() for line in text.splitlines() if line.strip()]
        if lines != ["# 32 号本地演练无需填写任何配置。保留空值，仅作配置示例。", "SAIG_API_KEY="]:
            raise ValueError("配置样例必须是原始空白模板")


def collect_sources(root):
    result = {}
    for name in SOURCES:
        path = root / name
        if not path.is_file() or path.resolve() != path:
            raise ValueError(f"缺少原始文件或发现符号链接。文件 {name}")
        content = path.read_bytes()
        check_source(name, content)
        result[name] = content
    return result


def fresh_database():
    # Never copy, delete rows from, or open the running application database.
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp) / DATABASE_NAME
        initialize(path)
        with closing(sqlite3.connect(path)) as conn:
            objects = conn.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").fetchall()
            if (sorted(objects) != sorted((name,) for name in TABLES)
                    or any(conn.execute("SELECT count(*) FROM " + table).fetchone()[0] for table in TABLES)
                    or conn.execute("PRAGMA integrity_check").fetchone()[0] != "ok"
                    or conn.execute("PRAGMA freelist_count").fetchone()[0]):
                raise ValueError("新建数据库未通过空库检查")
        return path.read_bytes()


def build(output, root=ROOT):
    files = collect_sources(root.resolve())
    if files["backend/schema.sql"] != SCHEMA.read_bytes():
        raise ValueError("建表脚本与打包程序版本不一致")
    files[DB_MEMBER] = fresh_database()
    with ZipFile(output, "x", compression=ZIP_DEFLATED) as archive:
        for name, content in files.items():
            info = ZipInfo(PROJECT + "/" + name)
            info.create_system = 3
            info.external_attr = (0o100755 if name == "deploy.sh" else 0o100644) << 16
            archive.writestr(info, content, compress_type=ZIP_DEFLATED)
    with ZipFile(output) as archive:
        if archive.namelist() != [PROJECT + "/" + n for n in files]:
            raise ValueError("请勿分发。文件清单与压缩包不一致")
        for name, content in files.items():
            if archive.read(PROJECT + "/" + name) != content:
                raise ValueError(f"请勿分发。压缩包与原文件不一致，文件 {name}")
    return hashlib.sha256(output.read_bytes()).hexdigest()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, help="新的 ZIP 路径，已有文件不会被覆盖")
    args = parser.parse_args()
    if args.output.suffix.lower() != ".zip":
        parser.error("输出文件须以 .zip 结尾")
    print(build(args.output), args.output.name)
