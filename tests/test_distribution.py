"""Run against disposable copies, never the database used by the developer."""
from contextlib import closing
from pathlib import Path
import secrets
import shutil
import sqlite3
import tempfile
import unittest
from zipfile import ZipFile

from backend.service import APPLICATION_ID, DATABASE_NAME, SCHEMA_VERSION, desk_request, initialize
from build_review import build, check_source, DB_MEMBER, PROJECT, ROOT, SOURCES


class Distribution(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.work = Path(temp.name).resolve()

    def test_credential_values_do_not_pass(self):
        marker = "local-test-marker"
        for key in ("LOGIN_PASSWORD", "password", "SAIG_API_KEY", "client_secret", "登录密码"):
            for sample in (key + "=" + marker, '"' + key + '": "' + marker + '"'):
                with self.subTest(key=key), self.assertRaises(ValueError) as error:
                    check_source("web/app.js", sample.encode())
                self.assertNotIn(marker, str(error.exception))
        empty = (ROOT / ".env.example").read_bytes()
        check_source(".env.example", empty)
        with self.assertRaises(ValueError):
            check_source(".env.example", empty + b"# " + marker.encode())
        with self.assertRaises(ValueError):
            check_source(".env", b"")

    def test_zip_omits_development_files_and_builds_an_empty_database(self):
        source = self.work / "dev"
        for name in SOURCES:
            path = source / name
            path.parent.mkdir(exist_ok=True, parents=True)
            shutil.copyfile(ROOT / name, path)
        marker = secrets.token_hex(20).encode()
        for name in (".env", ".env.local", "passwords.json", "log.txt", ".git/config", "data/source.sqlite3-wal"):
            path = source / name
            path.parent.mkdir(exist_ok=True, parents=True)
            path.write_bytes(marker)
        live = source / DB_MEMBER
        initialize(live)
        desk_request(live, "A08", {"action": "ring", "ticket": 0})
        old = live.read_bytes()
        output = self.work / "review.zip"
        build(output, source)
        self.assertEqual(live.read_bytes(), old)
        with self.assertRaises(FileExistsError):
            build(output, source)

        with ZipFile(output) as archive:
            self.assertEqual(archive.getinfo(PROJECT + "/deploy.sh").external_attr >> 16, 0o100755)
            self.assertEqual(archive.namelist(), [PROJECT + "/" + n for n in (*SOURCES, DB_MEMBER)])
            for name in archive.namelist():
                self.assertFalse(marker in archive.read(name), name)
            archive.extractall(self.work / "copy1")
            archive.extractall(self.work / "copy2")
        first, second = [self.work / n / PROJECT / DB_MEMBER for n in ("copy1", "copy2")]
        for file in (first, second):
            with closing(sqlite3.connect(file)) as conn:
                self.assertEqual(conn.execute("PRAGMA application_id").fetchone()[0], APPLICATION_ID)
                self.assertEqual(conn.execute("PRAGMA user_version").fetchone()[0], SCHEMA_VERSION)
                self.assertEqual(conn.execute("PRAGMA integrity_check").fetchone()[0], "ok")
                self.assertEqual(conn.execute("SELECT count(*) FROM calls").fetchone()[0], 0)
        desk_request(first, "A08", {"action": "ring", "ticket": 0})
        initialize(first)
        self.assertEqual(desk_request(first, "A08")[1]["state"], "pending")
        self.assertEqual(desk_request(second, "A08")[1]["state"], "idle")

    def test_reject_other_project_or_unsupported_schema_without_writing(self):
        for idx, (app, version) in enumerate(((0, 1), (APPLICATION_ID, SCHEMA_VERSION + 1))):
            path = self.work / str(idx) / DATABASE_NAME
            path.parent.mkdir()
            with closing(sqlite3.connect(path)) as conn:
                conn.executescript(f"PRAGMA application_id={app}; PRAGMA user_version={version}; CREATE TABLE other (value TEXT);")
            old = path.read_bytes()
            with self.assertRaises(ValueError):
                initialize(path)
            self.assertEqual(path.read_bytes(), old)
