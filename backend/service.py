"""Table sessions and staff calls. No room numbers, names, messages or ID fields."""
from contextlib import closing, contextmanager
import hashlib
from pathlib import Path
import re
import secrets
import sqlite3
import threading
import time

DATABASE_NAME = "saig32-restaurant.sqlite3"
APPLICATION_ID = int.from_bytes(b"SA32", "big")
SCHEMA_VERSION = 3
SCHEMA = Path(__file__).with_name("schema.sql")
LEGACY_TABLES = ("calls", "shifts", "visits", "outings", "applications")
TABLES = LEGACY_TABLES + ("engagements",)
ZONES = {"A08": "window", "B03": "inside"}
STATIONS = ("window", "inside", "terrace", "lobby")
# Ordered by proximity, not GPS. Never dispatch to an offline post.
NEARBY = {"window": ("window", "terrace", "inside", "lobby"),
          "inside": ("inside", "lobby", "window", "terrace")}


def posts(db):
    return STATIONS if db.execute("PRAGMA user_version").fetchone()[0] == 3 else STATIONS[:2]


def tally(db, now, kind):
    if len(posts(db)) == 4:
        db.execute("DELETE FROM engagements WHERE day<?", (midnight(now)-7*86400,))
        db.execute("""INSERT INTO engagements(day,kind,count) VALUES(?,?,1)
                      ON CONFLICT(day,kind) DO UPDATE SET count=count+1""", (midnight(now), kind))

OPEN = {"pending", "seen", "accepted"}
REASONS = {"service", "question", "breakfast", "transport", "coffee"}
QR_LIFETIME = 300
SESSION_LIFETIME = 90 * 60
STAFF_TIMEOUT = 15
ESCALATE_AFTER = 30
PRESENCE_TIMEOUT = 100


class Invalid(Exception):
    def __init__(self, message="bad_request", code=400):
        super().__init__(message)
        self.code = code


def require(condition, message="bad_request", code=400):
    if not condition:
        raise Invalid(message, code)


def fields(data, **rules):
    require(type(data) is dict and set(data) == set(rules))
    require(all(type(data[k]) is kind for k, kind in rules.items()))


def initialize(database):
    path = Path(database)
    if path.is_symlink() or (path.exists() and not path.is_file()):
        raise ValueError("需要本单的独立数据库文件")
    fresh = not path.exists()
    with closing(sqlite3.connect(path)) as db:
        if fresh:
            db.executescript(SCHEMA.read_text(encoding="utf-8"))
        if (db.execute("PRAGMA application_id").fetchone()[0] != APPLICATION_ID
                or db.execute("PRAGMA user_version").fetchone()[0] not in (2, SCHEMA_VERSION)):
            raise ValueError("数据库项目或结构版本不符，请通过 --data-dir 选用新的独立目录")
        for table in TABLES if len(posts(db)) == 4 else LEGACY_TABLES:
            db.execute("SELECT * FROM " + table + " LIMIT 0")


@contextmanager
def transaction(database):
    with closing(sqlite3.connect(database, timeout=4)) as db, db:
        db.row_factory = sqlite3.Row
        db.execute("PRAGMA foreign_keys=ON")
        db.execute("BEGIN IMMEDIATE")
        yield db


def identity(token):
    require(type(token) is str and re.fullmatch(r"[A-Za-z0-9_-]{32}", token), "expired", 401)
    return hashlib.sha256(token.encode("ascii")).hexdigest()


def midnight(timestamp):
    # Wuhan time (UTC+8), independent of the visitor's phone time zone.
    return (timestamp + 28800) // 86400 * 86400 - 28800


class Passes:
    """Opaque QR links. Table codes support multiple scans. Staff codes pair one device."""
    def __init__(self):
        self.lock = threading.Lock()
        self.codes = {}

    def issue(self, target, now):
        with self.lock:
            item = self.codes.get(target)
            if not item or now >= item[1]:
                item = (secrets.token_urlsafe(18), now + QR_LIFETIME)
                self.codes[target] = item
            return item

    def redeem(self, code, staff, now):
        require(type(code) is str and re.fullmatch(r"[a-zA-Z0-9_-]{24}", code), "invalid_qr", 401)
        with self.lock:
            for target, item in list(self.codes.items()):
                if bool(staff) != (target in STATIONS):
                    continue
                if secrets.compare_digest(item[0], code) and now < item[1]:
                    if staff:
                        del self.codes[target]
                    return target
        raise Invalid("invalid_qr", 401)


def enter(db, passes, data, now):
    fields(data, code=str, staff=bool)
    target = passes.redeem(data["code"], data["staff"], now)
    token = secrets.token_urlsafe(24)
    member = identity(token)
    if data["staff"]:
        require(target in posts(db))
        db.execute("INSERT OR REPLACE INTO shifts VALUES (?,?,?,?)",
                   (target, member, now + 8 * 3600, 0))
    else:
        db.execute("INSERT INTO visits(member,desk,valid_until,heartbeat) VALUES(?,?,?,?)",
                   (member, target, now + SESSION_LIFETIME, now))
    return {"access": token, "target": target}


def visitor(db, member, now, allow_late=False):
    row = db.execute("SELECT * FROM visits WHERE member=?", (member,)).fetchone()
    require(row and (allow_late or row["valid_until"] > now), "expired", 401)
    return row


def online(db, now):
    return {r[0] for r in db.execute(
        "SELECT station FROM shifts WHERE heartbeat>? AND valid_until>?", (now-STAFF_TIMEOUT, now))}


def route_calls(db, now):
    active = online(db, now)
    rows = db.execute("SELECT * FROM calls WHERE state IN ('pending','seen','accepted')").fetchall()
    for call in rows:
        station, preferred = call["station"], ZONES[call["desk"]]
        alternatives = [s for s in NEARBY[preferred] if s != station and s in active]
        if station not in active:
            # Give staff a moment to reconnect before reassigning an accepted ticket.
            if call["state"] == "accepted" and now - call["changed"] < ESCALATE_AFTER:
                continue
            target = alternatives[0] if alternatives else "waiting"
        elif (station == preferred and call["state"] != "accepted"
              and now - call["changed"] >= ESCALATE_AFTER and alternatives):
            target = alternatives[0]
        else:
            continue
        if target != station:
            db.execute("""UPDATE calls SET station=?,state='pending',changed=?,handoff=?
                          WHERE ticket=?""", (target, now, int(target != preferred), call["ticket"]))


def public_call(db, desk):
    row = db.execute("SELECT ticket,state,station,reason,opened,changed,handoff FROM calls WHERE desk=?",
                     (desk,)).fetchone()
    return dict(row) if row else {"ticket": 0, "state": "idle", "station": "waiting"}


def guest_call(db, desk, data, now):
    fields(data, action=str, ticket=int, reason=str)
    require(data["reason"] in REASONS)
    current = public_call(db, desk)
    if data["action"] == "ring" and current["state"] in OPEN:
        return current
    require(current["ticket"] == data["ticket"], "updated", 409)
    if data["action"] == "ring":
        preferred = ZONES[desk]
        active = online(db, now)
        station = next((s for s in NEARBY[preferred] if s in active), "waiting")
        db.execute("""INSERT OR REPLACE INTO calls(desk,state,station,reason,opened,changed,handoff)
                      VALUES(?,'pending',?,?,?,?,?)""",
                   (desk, station, data["reason"], now, now, int(station not in (preferred, "waiting"))))
    elif data["action"] == "cancel":
        require(current["state"] in OPEN, "updated", 409)
        db.execute("UPDATE calls SET state='cancelled',changed=? WHERE desk=?", (now, desk))
    else:
        raise Invalid()
    return public_call(db, desk)


def nearby(db, receipts, token, data, now):
    """Service-only requests. A static seat label never creates a guest visit.

    Transactions serialize access to the receipt for each table. Only its owner
    can follow or cancel that ticket through this endpoint. A restart drops the
    receipts, not staff tickets. No table history, names or social data here.
    """
    fields(data, action=str, desk=str, ticket=int)
    action, desk, ticket = data["action"], data["desk"], data["ticket"]
    require(action in ("team", "ring", "cancel") and ticket >= 0)
    require(desk in ZONES or (not desk and action == "team"))
    active = online(db, now)
    order = NEARBY[ZONES[desk]] if desk else STATIONS
    team = [post for post in order if post in active]
    result = dict(team=team, now=now, call=None)
    if not desk or (action == "team" and not token):
        return result
    owner = identity(token)
    # Keep the same dispatch, escalation and receipt states as a paired table.
    if desk in receipts or action != "team":
        route_calls(db, now)
    current = public_call(db, desk)
    mine = receipts.get(desk) == (current["ticket"], owner)
    if action == "team":
        if mine:
            result["call"] = current
        return result
    if action == "ring":
        if current["state"] in OPEN:
            require(mine, "alreadyCalled", 409)
            result["call"] = current
            return result
        require(team, "noStaff", 409)
        # Reject a replay of the previous request once it has been completed.
        require(ticket == (current["ticket"] if mine else 0), "updated", 409)
    else:
        require(mine and current["ticket"] == ticket, "updated", 409)
    change = dict(action=action, ticket=current["ticket"], reason="service")
    result["call"] = guest_call(db, desk, change, now)
    receipts[desk] = (result["call"]["ticket"], owner)
    return result


def staff(db, member, data, now):
    fields(data, action=str, ticket=int)
    action, ticket = data["action"], data["ticket"]
    require(action in ("start", "beat", "stop", "received", "accept", "arrive", "transfer"))
    row = db.execute("SELECT * FROM shifts WHERE owner=? AND valid_until>?", (member, now)).fetchone()
    require(row, "expired", 401)
    seat = row["station"]
    if action == "stop":
        db.execute("UPDATE shifts SET heartbeat=0 WHERE station=?", (seat,))
        route_calls(db, now)
        return {"station": seat, "active": False, "online": len(online(db, now)), "tickets": []}
    require(action == "start" or row["heartbeat"] > 0, "offline", 409)
    db.execute("UPDATE shifts SET heartbeat=? WHERE station=?", (now, seat))
    route_calls(db, now)
    if action not in ("start", "beat"):
        call = db.execute("SELECT * FROM calls WHERE ticket=? AND station=?", (ticket, seat)).fetchone()
        require(call, "updated", 409)
        before = call["state"]
        if action == "transfer":
            others = [s for s in NEARBY[ZONES[call["desk"]]] if s != seat and s in online(db, now)]
            require(before in ("pending","seen") and others, "no_colleague", 409)
            db.execute("""UPDATE calls SET station=?,state='pending',handoff=1,changed=? WHERE ticket=?""",
                       (others[0], now, ticket))
        elif action == "received":
            if before == "pending":
                db.execute("UPDATE calls SET state='seen' WHERE ticket=?", (ticket,))
        else:
            state = {("pending","accept"): "accepted", ("seen","accept"): "accepted",
                     ("accepted","arrive"): "arrived"}.get((before, action))
            require(state, "updated", 409)
            if state == "arrived":
                tally(db, now, "served")
            db.execute("UPDATE calls SET state=?,changed=? WHERE ticket=?", (state, now, ticket))
    calls = db.execute("""SELECT * FROM calls WHERE station=? AND
             (state IN ('pending','seen','accepted') OR changed>=?) ORDER BY ticket DESC""", (seat, now-180))
    return {"station": seat, "active": True, "online": len(online(db, now)),
            "tickets": [dict(x) for x in calls]}


def desk_request(database, desk, change=None):
    """In-process fixture for distribution checks. Uses the same public table labels as the printed signs."""
    require(desk in ZONES)
    with transaction(database) as db:
        if not change:
            return 200, public_call(db, desk)
        return 200, guest_call(db, desk, dict(change, reason="service"), int(time.time()))
