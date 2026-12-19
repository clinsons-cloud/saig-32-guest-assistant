-- BANOV / 32. Public catalogues are read from files. Only operational data lives here.
BEGIN IMMEDIATE;
PRAGMA application_id = 0x53413332;
PRAGMA user_version = 3;

CREATE TABLE calls (
  ticket INTEGER PRIMARY KEY AUTOINCREMENT,
  desk TEXT NOT NULL UNIQUE CHECK(desk IN ('A08','B03')),
  state TEXT NOT NULL CHECK(state IN ('pending','seen','accepted','arrived','cancelled')),
  station TEXT NOT NULL CHECK(station IN ('window','inside','terrace','lobby','waiting')),
  reason TEXT NOT NULL CHECK(reason IN ('service','question','breakfast','transport','coffee')),
  opened INTEGER NOT NULL,
  changed INTEGER NOT NULL,
  handoff INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE shifts (
  station TEXT PRIMARY KEY CHECK(station IN ('window','inside','terrace','lobby')),
  owner TEXT NOT NULL UNIQUE,
  valid_until INTEGER NOT NULL,
  heartbeat INTEGER NOT NULL
);
CREATE TABLE visits (
  member TEXT PRIMARY KEY,
  desk TEXT NOT NULL CHECK(desk IN ('A08','B03')),
  valid_until INTEGER NOT NULL,
  heartbeat INTEGER NOT NULL,
  participates INTEGER NOT NULL DEFAULT 0 CHECK(participates IN (0,1)),
  language TEXT NOT NULL DEFAULT '',
  region TEXT NOT NULL DEFAULT '',
  party TEXT NOT NULL DEFAULT ''
);
CREATE TABLE outings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  host TEXT NOT NULL REFERENCES visits(member) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK(kind IN ('walk','coffee')),
  departure INTEGER NOT NULL,
  seats INTEGER NOT NULL CHECK(seats BETWEEN 1 AND 8),
  share TEXT NOT NULL,
  schedule TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'open' CHECK(state IN ('open','hidden','cancelled','started')),
  created INTEGER NOT NULL
);
CREATE TABLE applications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  outing INTEGER NOT NULL REFERENCES outings(id) ON DELETE CASCADE,
  guest TEXT NOT NULL REFERENCES visits(member) ON DELETE CASCADE,
  people INTEGER NOT NULL CHECK(people BETWEEN 1 AND 8),
  status TEXT NOT NULL CHECK(status IN ('pending','accepted','declined','withdrawn','closed')),
  changed INTEGER NOT NULL,
  UNIQUE(outing,guest)
);
CREATE INDEX by_host ON outings(host,state);
CREATE INDEX by_guest ON applications(guest,status);
CREATE TABLE engagements (
  day INTEGER NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('food','shop','experience','guide','partner','served')),
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(day,kind)
);
COMMIT;
