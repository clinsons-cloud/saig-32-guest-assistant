"""Local rehearsal. Persist only the current ticket per demonstration table."""
import sqlite3
from contextlib import closing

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


def initialize(database):
    with closing(sqlite3.connect(database)) as conn, conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS calls (
                desk TEXT PRIMARY KEY CHECK(desk IN ('A08','B03')),
                ticket INTEGER NOT NULL,
                state TEXT NOT NULL,
                team TEXT NOT NULL,
                updated TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            )
        """)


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
