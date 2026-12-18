"""Back up SQLite and verify ticketing or wallet migration on a disposable copy."""
import argparse
import os
from pathlib import Path
import sqlite3
import subprocess
import sys
import tempfile
from datetime import datetime
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--wallet', action='store_true', help='Verify wallet 0008 instead of ticketing 0007.')
parser.add_argument('--locations', action='store_true', help='Verify location preferences 0009.')
args = parser.parse_args()
target, previous, label = ('0008', '0007', 'wallet') if args.wallet else ('0007', '0006', 'ticketing')
if args.locations:
    target, previous, label = '0009', '0008', 'locations'
source = Path(os.environ.get('CINEMA_DB', ROOT / 'db.sqlite3')).resolve()
stamp = datetime.now(ZoneInfo('Asia/Tehran')).strftime('%Y%m%d-%H%M%S')
backup = ROOT / 'backups' / f'before-{label}-{target}-{stamp}.sqlite3'
backup.parent.mkdir(exist_ok=True)
trial = Path(tempfile.mkdtemp(prefix=f'ticketino-{label}-')) / 'trial.sqlite3'


def copy_database(origin, destination):
    with sqlite3.connect(origin) as src, sqlite3.connect(destination) as dest:
        src.backup(dest)


def snapshot(path, columns=None):
    with sqlite3.connect(path) as db:
        if columns is None:
            tables = [row[0] for row in db.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name != 'django_migrations'")]
            columns = {table: [r[1] for r in db.execute(f'PRAGMA table_info("{table}")')] for table in tables}
        rows = {table: set(db.execute('SELECT ' + ','.join('"' + c + '"' for c in cols) + f' FROM "{table}"')) for table, cols in columns.items()}
        return columns, rows


copy_database(source, backup)
copy_database(backup, trial)
columns, original = snapshot(backup)
env = {**os.environ, 'CINEMA_DB': str(trial)}
for stage in [target, previous, target]:
    subprocess.run([sys.executable, '-B', 'manage.py', 'migrate', 'api', stage, '--noinput'], cwd=ROOT, env=env, check=True, capture_output=True)
    _, after = snapshot(trial, columns)
    for table, rows in original.items():
        assert rows <= after[table], f'Historical values changed in {table}'
        if table.startswith('api_'):
            assert rows == after[table], f'Unexpected rows in {table}'
    with sqlite3.connect(trial) as db:
        assert db.execute('PRAGMA integrity_check').fetchone()[0] == 'ok'
print(f'Backup: {backup}')
print(f'Forward / rollback / forward: preserved original columns and rows in {len(columns)} tables.')
print(f'Trial copy retained: {trial}')
