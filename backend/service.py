"""Local rehearsal. Persist only the current ticket per demonstration table."""
import sqlite3
from contextlib import closing
from pathlib import Path

TEAMS = {"A08": "餐厅窗边组", "B03": "一楼大堂组"}
NEXT = {
    ("pending", "accept"): "accepted",
    ("pending", "escalate"): "redirect",
    ("pending", "cancel"): "cancelled",
    ("redirect", "accept"): "accepted",
    ("redirect", "cancel"): "cancelled",
    ("accepted", "arrive"): "arrived",
    ("accepted", "cancel"): "cancelled",
}
ACTIONS = {"ring"} | {action for _, action in NEXT}
OPEN = {"pending", "redirect", "accepted"}


DATABASE_NAME = "saig32.sqlite3"
APPLICATION_ID = int.from_bytes(b"SA32", "big")
SCHEMA_VERSION = 1
SCHEMA = Path(__file__).with_name("schema.sql")


def initialize(database):
    """Create only a fresh project database. Never reset an existing file."""
    database = Path(database)
    if database.is_symlink():
        raise ValueError("数据库不能指向其他文件。请为 32 号使用独立的数据目录。")
    fresh = not database.exists()
    with closing(sqlite3.connect(database)) as conn:
        if fresh:
            conn.executescript(SCHEMA.read_text(encoding="utf-8"))
        app_id = conn.execute("PRAGMA application_id").fetchone()[0]
        version = conn.execute("PRAGMA user_version").fetchone()[0]
        if (app_id, version) != (APPLICATION_ID, SCHEMA_VERSION):
            raise ValueError("数据库所属项目或版本不符。请用 --data-dir 指定新的独立目录。")
        conn.execute("SELECT desk, ticket, state, team, updated FROM calls LIMIT 0")


def desk_request(database, desk, change=None):
    """Return current state on conflict. A stale staff action cannot touch a new ticket."""
    if desk not in TEAMS:
        return 404, {"error": "unknown desk"}
    if change is not None and (
        type(change) is not dict or set(change) != {"action", "ticket"}
        or type(change["action"]) is not str or change["action"] not in ACTIONS
        or type(change["ticket"]) is not int or change["ticket"] < 0
    ):
        return 400, {"error": "invalid request"}

    with closing(sqlite3.connect(database)) as conn, conn:
        if change is not None:
            conn.execute("BEGIN IMMEDIATE")
        row = conn.execute("SELECT ticket, state, team FROM calls WHERE desk=?", (desk,)).fetchone()
        ticket, state, team = row or (0, "idle", "")
        current = dict(ticket=ticket, state=state, team=team)
        if change is None:
            return 200, current
        action = change["action"]
        if action == "ring" and state in OPEN:
            return 200, current
        if change["ticket"] != ticket:
            return 409, current
        if action == "ring":
            ticket = conn.execute("SELECT COALESCE(MAX(ticket),0)+1 FROM calls").fetchone()[0]
            state, team = "pending", TEAMS[desk]
        else:
            state = NEXT.get((state, action))
            if state is None:
                return 409, current
            if action == "escalate":
                team = "一楼机动组"
        conn.execute("""
            INSERT OR REPLACE INTO calls (desk, ticket, state, team)
            VALUES (?, ?, ?, ?)
        """, (desk, ticket, state, team))
        return 200, dict(ticket=ticket, state=state, team=team)
