"""Run schema migrations. Safe to re-run (idempotent)."""
import os
import psycopg2

DATABASE_URL = os.environ.get("DATABASE_URL", "dbname=workout_report")
if DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = DATABASE_URL.replace("postgres://", "postgresql://", 1)

conn = psycopg2.connect(DATABASE_URL)
conn.autocommit = True
cur = conn.cursor()

with open("schema.sql") as f:
    sql = f.read()

# Execute statement by statement, skipping ALTER TABLE failures gracefully
import re
statements = [s.strip() for s in sql.split(";") if s.strip()]
for stmt in statements:
    try:
        cur.execute(stmt)
        print(f"OK: {stmt[:60].replace(chr(10),' ')}...")
    except Exception as e:
        print(f"SKIP ({e.__class__.__name__}): {stmt[:60].replace(chr(10),' ')}...")

# Seed weekly_schedule rows if empty
cur.execute("SELECT COUNT(*) FROM weekly_schedule")
if cur.fetchone()[0] == 0:
    for dow in range(7):
        cur.execute(
            "INSERT INTO weekly_schedule (day_of_week) VALUES (%s) ON CONFLICT DO NOTHING",
            (dow,)
        )
    print("Seeded weekly_schedule (7 rows)")

import sys, os
sys.path.insert(0, os.path.dirname(__file__))
import db as appdb

# Run db.py column migrations (IF NOT EXISTS — idempotent)
appdb.ensure_schema()
print("ensure_schema() complete")

appdb.seed_volleyball_program()
print("Seeded Volleyball Performance v1.0 my-sets")

# Fix exercises with missing body_part (causes category_exp vs total_exp discrepancy)
# Upper body patterns
cur.execute("""
    UPDATE exercises
    SET body_part = '上肢'
    WHERE body_part IS NULL
      AND (
        name ILIKE '%トライセプス%' OR name ILIKE '%二頭%' OR name ILIKE '%三頭%'
        OR name ILIKE '%カール%' OR name ILIKE '%サイドレイズ%'
        OR name ILIKE '%フライ%' OR name ILIKE '%プレス%'
        OR name ILIKE '%プルダウン%' OR name ILIKE '%ロウ%'
        OR name ILIKE '%チェスト%' OR name ILIKE '%ショルダー%'
        OR name ILIKE '%アーム%' OR name ILIKE '%エクステンション%'
        OR name ILIKE '%バイセップ%' OR name ILIKE '%トライセップ%'
        OR name ILIKE '%ケーブルサイド%' OR name ILIKE '%ケーブルトライ%'
        OR name ILIKE '%ハンマー%' OR name ILIKE '%リバース%'
      )
""")
upper_fixed = cur.rowcount
# Lower body patterns
cur.execute("""
    UPDATE exercises
    SET body_part = '下肢'
    WHERE body_part IS NULL
      AND (
        name ILIKE '%スクワット%' OR name ILIKE '%レッグ%'
        OR name ILIKE '%カーフ%' OR name ILIKE '%デッドリフト%'
        OR name ILIKE '%ランジ%' OR name ILIKE '%ヒップ%'
        OR name ILIKE '%グルート%' OR name ILIKE '%ハムスト%'
        OR name ILIKE '%大腿%'
      )
""")
lower_fixed = cur.rowcount
# Core patterns
cur.execute("""
    UPDATE exercises
    SET body_part = '体幹'
    WHERE body_part IS NULL
      AND (
        name ILIKE '%クランチ%' OR name ILIKE '%プランク%'
        OR name ILIKE '%腹筋%' OR name ILIKE '%コア%'
        OR name ILIKE '%ロールアウト%' OR name ILIKE '%ツイスト%'
      )
""")
core_fixed = cur.rowcount
print(f"Fixed body_part: 上肢={upper_fixed}, 下肢={lower_fixed}, 体幹={core_fixed}")

# Seed cardio exercises
cur.execute("""
    INSERT INTO exercises (name, body_part, cardio_subtype, needs_bench, location)
    VALUES
        ('ランニングマシン', '有酸素', 'treadmill', false, 'gym'),
        ('バイクエクササイズ',  '有酸素', 'bike',      false, 'gym')
    ON CONFLICT (name) DO UPDATE SET
        body_part      = EXCLUDED.body_part,
        cardio_subtype = EXCLUDED.cardio_subtype
""")
print(f"Seeded cardio exercises (upsert)")

# Update existing exercises that are cardio by name but not yet classified
cur.execute("""
    UPDATE exercises
    SET body_part = '有酸素', cardio_subtype = 'treadmill'
    WHERE cardio_subtype IS NULL
      AND (
        name ILIKE '%ランニング%'
        OR name ILIKE '%トレッドミル%'
        OR name ILIKE '%ジョギング%'
      )
""")
treadmill_fixed = cur.rowcount
cur.execute("""
    UPDATE exercises
    SET body_part = '有酸素', cardio_subtype = 'bike'
    WHERE cardio_subtype IS NULL
      AND (
        name ILIKE '%バイク%'
        OR name ILIKE '%サイクル%'
        OR name ILIKE '%エアロバイク%'
      )
""")
bike_fixed = cur.rowcount
print(f"Fixed cardio exercises: treadmill={treadmill_fixed}, bike={bike_fixed}")

cur.close()
conn.close()
print("Migration complete.")
