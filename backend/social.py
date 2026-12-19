"""Restaurant-only voluntary meetups. Guest inputs are fixed choices and times."""
import json
from .service import (Invalid, PRESENCE_TIMEOUT, require, fields, visitor, midnight,
                      online, route_calls, public_call, guest_call, tally, NEARBY, ZONES)

PLACES = ("banov", "li", "river", "clock", "ping", "museum", "station", "bank", "lake", "tower", "han")
LANGUAGES = ("zh", "en", "de", "ko", "yue")
REGIONS = ("", "KR", "DE", "AT", "CH", "HK", "NL", "CN", "GB", "US", "JP", "FR", "AU", "CA", "AS", "EU", "NA", "OTHER")
PARTIES = ("solo", "family", "friends", "couple", "students")
SHARE = ("walk", "guide", "taxi", "meal", "coffee", "kids", "familyGuide")


def expire(db, now):
    # A short heartbeat is required for discovery. Agreements remain private for today.
    db.execute("UPDATE visits SET participates=0 WHERE participates=1 AND (heartbeat<=? OR valid_until<=?)",
               (now-PRESENCE_TIMEOUT, now))
    db.execute("UPDATE outings SET state='started' WHERE state='open' AND departure<=?", (now,))
    db.execute("""UPDATE outings SET state='hidden' WHERE state='open' AND host IN
                  (SELECT member FROM visits WHERE participates=0)""")
    db.execute("""UPDATE applications SET status='closed',changed=? WHERE status='pending'
                  AND (outing IN (SELECT id FROM outings WHERE state!='open')
                    OR guest IN (SELECT member FROM visits WHERE participates=0))""", (now,))
    db.execute("DELETE FROM outings WHERE departure<?", (midnight(now),))
    db.execute("""DELETE FROM visits WHERE valid_until<=? AND member NOT IN (SELECT host FROM outings)
                  AND member NOT IN (SELECT guest FROM applications WHERE status='accepted')""", (now,))
    db.execute("DELETE FROM shifts WHERE valid_until<=?", (now,))
    db.execute("DELETE FROM calls WHERE opened<?", (now-24*3600,))


def profile(row):
    return {key: row[key] for key in ("language", "region", "party")}


def publish(db, member, data, now):
    fields(data, action=str, kind=str, seats=int, share=str, stops=list,
           **({"day": int} if "day" in data else {}))
    day = data.get("day", 0)
    require(day in (0, 1))
    kind, stops = data["kind"], data["stops"]
    require(kind in ("walk", "coffee") and 1 <= data["seats"] <= 8 and data["share"] in SHARE)
    if kind == "coffee":
        require(data["share"] == "coffee" and len(stops) == 1)
    else:
        require(data["share"] != "coffee" and 2 <= len(stops) <= 5)
    last, seen = -1, set()
    for stop in stops:
        fields(stop, place=str, minute=int)
        require(stop["place"] in PLACES and stop["place"] not in seen)
        if kind == "coffee":
            require(stop["place"] == "banov")
        require(last < stop["minute"] < 1440 and stop["minute"] >= 0, "schedule")
        seen.add(stop["place"])
        last = stop["minute"]
    profile_row = visitor(db, member, now)
    if data["share"] in ("kids", "familyGuide"):
        require(profile_row["party"] == "family" and data['seats'] >= 2, 'family_only')
    if data['share'] == 'kids':
        require(any(x != 'banov' for x in seen))
    if data["share"] == "familyGuide":
        require("museum" in seen)
    departure = midnight(now) + day*86400 + 60*stops[0]["minute"]
    require(departure > now, "schedule")
    count = db.execute("SELECT count(*) FROM outings WHERE host=? AND state='open'", (member,)).fetchone()[0]
    require(count < 4, "limit", 409)
    plan = json.dumps(stops, sort_keys=True, separators=(",", ":"))
    require(not db.execute("SELECT 1 FROM outings WHERE host=? AND kind=? AND state='open' AND schedule=?",
                           (member, kind, plan)).fetchone(), "duplicate", 409)
    db.execute("""INSERT INTO outings(host,kind,departure,seats,share,schedule,created)
                  VALUES (?,?,?,?,?,?,?)""", (member, kind, departure, data["seats"], data["share"], plan, now))


def available(db, outing):
    used = db.execute("SELECT COALESCE(sum(people),0) FROM applications WHERE outing=? AND status='accepted'",
                      (outing["id"],)).fetchone()[0]
    return outing["seats"] - used


def modify(db, member, data, now, active):
    action = data["action"]
    if action in ("publish", "apply", "accept", "decline"):
        require(active, "opt_in", 403)
    if action == "publish":
        publish(db, member, data, now)
        return
    require(action in ("apply", "accept", "decline", "withdraw", "close"))
    if action == "apply":
        fields(data, action=str, id=int, people=int)
    elif action in ("accept", "decline"):
        fields(data, action=str, id=int, application=int)
    else:
        fields(data, action=str, id=int)
    require(0 < data["id"] < 2**53)
    item = db.execute("SELECT * FROM outings WHERE id=?", (data["id"],)).fetchone()
    require(item and item["departure"] > now and item["state"] != "cancelled", "closed", 409)
    host = item["host"] == member
    if action == "close":
        require(host, "forbidden", 403)
        db.execute("UPDATE outings SET state='cancelled' WHERE id=?", (item["id"],))
        db.execute("UPDATE applications SET status='closed', changed=? WHERE outing=? AND status IN ('pending','accepted')",
                   (now, item["id"]))
    elif action == "withdraw":
        res = db.execute("""UPDATE applications SET status='withdrawn',changed=?
                          WHERE outing=? AND guest=? AND status IN ('pending','accepted')""",
                         (now, item["id"], member))
        require(res.rowcount, "updated", 409)
    elif action == "apply":
        require(not host and item["state"] == "open", "closed", 409)
        guest = visitor(db, member, now)
        host_row = visitor(db, item["host"], now)
        if item["share"] in ("kids", "familyGuide"):
            require(guest["party"] == "family" and data["people"] >= 2, "family_only", 409)
        if item["share"] in ("guide", "familyGuide"):
            require(guest["language"] == host_row["language"], "language", 409)
        require(1 <= data["people"] <= available(db, item), "full", 409)
        res = db.execute("""INSERT INTO applications(outing,guest,people,status,changed)
                           VALUES (?,?,?,'pending',?) ON CONFLICT(outing,guest) DO UPDATE SET
                           people=excluded.people,status='pending',changed=excluded.changed
                           WHERE applications.status IN ('withdrawn','closed')""",
                         (item["id"], member, data["people"], now))
        require(res.rowcount, "duplicate", 409)
    else:
        require(host, "forbidden", 403)
        require(item["state"] == "open" and 0 < data["application"] < 2**53, "closed", 409)
        app = db.execute("""SELECT * FROM applications WHERE id=? AND outing=? AND status='pending'""",
                         (data["application"], item["id"])).fetchone()
        require(app, "updated", 409)
        if action == "accept":
            require(app["people"] <= available(db, item), "full", 409)
        status = "accepted" if action == "accept" else "declined"
        db.execute("UPDATE applications SET status=?,changed=? WHERE id=?", (status, now, app["id"]))
        if status == "accepted":
            left = available(db, item)
            db.execute("""UPDATE applications SET status='closed',changed=? WHERE outing=?
                         AND people>? AND status='pending'""", (now, item["id"], left))


def visible(db, member, active):
    rows = db.execute("""SELECT o.*,v.language,v.region,v.party,a.status,a.people FROM outings o
        JOIN visits v ON o.host=v.member
        LEFT JOIN applications a ON a.outing=o.id AND a.guest=?
        WHERE (o.state='open' AND ?) OR o.host=? OR a.status='accepted'
           OR (? AND a.status IN ('declined','closed') AND o.state='open')
        ORDER BY o.departure, o.id""", (member, int(active), member, int(active))).fetchall()
    result = []
    for row in rows:
        own = row["host"] == member
        if own and row["state"] == "cancelled":
            continue
        requests = []
        if own:
            apps = db.execute("""SELECT a.id,a.people,a.status,v.language,v.region,v.party
                             FROM applications a JOIN visits v ON v.member=a.guest
                             WHERE a.outing=? AND a.status IN ('pending','accepted') ORDER BY a.id""",
                             (row["id"],)).fetchall()
            requests = [dict(id=x["id"], people=x["people"], status=x["status"], profile=profile(x)) for x in apps]
            if row["state"] == "hidden" and not requests:
                continue
        together = any(a["status"] == "accepted" for a in requests) or row["status"] == "accepted"
        # No member ID or table is sent. The short meeting number is shown only after acceptance.
        result.append(dict(id=row["id"], kind=row["kind"], share=row["share"], departure=row["departure"], stops=json.loads(row["schedule"]),
                           left=available(db, row), seats=row["seats"], profile=profile(row), own=own,
                           status=row["status"] or "", people=row["people"] or 0, state=row["state"],
                           meet=(str((row["id"]*937 + row["created"]) % 10000).zfill(4) if together else ""),
                           requests=requests))
    return result


def interact(db, member, data, now):
    require(type(data) is dict and type(data.get("action")) is str)
    action = data["action"]
    expire(db, now)
    visit = visitor(db, member, now, allow_late=action in ("beat", "close", "withdraw", "leave"))
    valid = visit["valid_until"] > now
    if valid and now - visit["heartbeat"] > 8:
        db.execute("UPDATE visits SET heartbeat=? WHERE member=?", (now, member))
    route_calls(db, now)
    if action == "beat":
        fields(data, action=str)
    elif action in ("ring", "cancel"):
        guest_call(db, visit["desk"], data, now)
    elif action == "interest":
        fields(data, action=str, kind=str)
        require(data["kind"] in ("food", "shop", "experience", "guide", "partner"))
        tally(db, now, data["kind"])
    elif action == "join":
        fields(data, action=str, language=str, region=str, party=str, consent=bool)
        require(data["consent"] and data["language"] in LANGUAGES
                and data["region"] in REGIONS and data["party"] in PARTIES)
        require(not visit["participates"], "updated", 409)
        db.execute("""UPDATE visits SET language=?,region=?,party=?,participates=1,heartbeat=? WHERE member=?""",
                   (data["language"], data["region"], data["party"], now, member))
    elif action == "leave":
        fields(data, action=str)
        db.execute("UPDATE visits SET participates=0 WHERE member=?", (member,))
        expire(db, now)
    else:
        modify(db, member, data, now, visit["participates"])
    me = visitor(db, member, now, allow_late=True)
    active = bool(me["participates"])
    active_posts = online(db, now)
    team = [s for s in NEARBY[ZONES[me["desk"]]] if s in active_posts] if valid else []
    return dict(desk=me["desk"] if valid else "", online=len(team), team=team, now=now,
                expires=me["valid_until"], call=public_call(db, me["desk"]) if valid else None,
                profile=profile(me) if active else None, routes=visible(db, member, active))

def outcome(db, now):
    """Only aggregates. A handoff or an agreement is not a sale."""
    from .service import posts
    counts = dict(db.execute("SELECT kind,count FROM engagements WHERE day=?", (midnight(now),))) if len(posts(db))==4 else {}
    counts["plans"] = db.execute("SELECT COUNT(*) FROM outings WHERE created>=? AND state='open'", (midnight(now),)).fetchone()[0]
    counts["agreements"] = db.execute("SELECT COUNT(*) FROM applications WHERE status='accepted' AND changed>=?", (midnight(now),)).fetchone()[0]
    counts["guides"] = db.execute("""SELECT COUNT(DISTINCT o.id) FROM outings o JOIN applications a ON o.id=a.outing
       WHERE o.share IN ('guide','familyGuide') AND a.status='accepted' AND a.changed>=?""", (midnight(now),)).fetchone()[0]
    return counts
