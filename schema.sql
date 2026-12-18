-- Workout Report Database Schema

CREATE TABLE IF NOT EXISTS exercises (
    id   SERIAL PRIMARY KEY,
    name TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS workout_sessions (
    id            SERIAL PRIMARY KEY,
    session_date  DATE    NOT NULL UNIQUE,
    day_of_week   TEXT,
    start_time    TIME,
    end_time      TIME,
    rep_count     INTEGER,
    total_exp     INTEGER,
    created_at    TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS session_exercises (
    id               SERIAL PRIMARY KEY,
    session_id       INTEGER NOT NULL REFERENCES workout_sessions(id) ON DELETE CASCADE,
    exercise_id      INTEGER NOT NULL REFERENCES exercises(id),
    sort_order       INTEGER,
    one_rep_max      REAL,
    weight_pct80     REAL,
    weight_setting   REAL,   -- 高負荷 / 設定
    weight_low_load  REAL,   -- 低負荷 (added later in spreadsheet)
    reps             INTEGER, -- rep count column
    ratio_pct        REAL,
    set1_completed   BOOLEAN,
    set2_completed   BOOLEAN,
    set3_completed   BOOLEAN,
    exp_earned       INTEGER,
    muscle_groups    TEXT,   -- comma-separated (added later in spreadsheet)
    UNIQUE (session_id, exercise_id)
);

CREATE INDEX IF NOT EXISTS idx_se_session ON session_exercises(session_id);
CREATE INDEX IF NOT EXISTS idx_se_exercise ON session_exercises(exercise_id);
CREATE INDEX IF NOT EXISTS idx_ws_date ON workout_sessions(session_date);

CREATE TABLE IF NOT EXISTS my_sets (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    description TEXT,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS my_set_exercises (
    id SERIAL PRIMARY KEY,
    my_set_id INTEGER NOT NULL REFERENCES my_sets(id) ON DELETE CASCADE,
    exercise_id INTEGER NOT NULL REFERENCES exercises(id),
    sort_order INTEGER,
    one_rep_max REAL,
    weight_setting REAL,
    weight_low_load REAL,
    reps INTEGER,
    muscle_groups TEXT,
    UNIQUE (my_set_id, exercise_id)
);

CREATE INDEX IF NOT EXISTS idx_mse_my_set ON my_set_exercises(my_set_id);

ALTER TABLE exercises ADD COLUMN IF NOT EXISTS body_part      TEXT;
ALTER TABLE exercises ADD COLUMN IF NOT EXISTS needs_bench    BOOLEAN DEFAULT FALSE;
ALTER TABLE exercises ADD COLUMN IF NOT EXISTS primary_muscle TEXT;
ALTER TABLE my_set_exercises ADD COLUMN IF NOT EXISTS reps_low     INTEGER;
ALTER TABLE my_set_exercises ADD COLUMN IF NOT EXISTS muscle_groups TEXT;
ALTER TABLE exercises ADD COLUMN IF NOT EXISTS one_rep_max    REAL;
ALTER TABLE exercises ADD COLUMN IF NOT EXISTS reps           INTEGER;
ALTER TABLE exercises ADD COLUMN IF NOT EXISTS weight_low_load REAL;
ALTER TABLE exercises ADD COLUMN IF NOT EXISTS reps_low       INTEGER;

-- Seed known exercise metadata (only when not yet set)
UPDATE exercises SET body_part='上肢', needs_bench=false, primary_muscle='広背筋'     WHERE name='シーテッドロー'           AND body_part IS NULL;
UPDATE exercises SET body_part='上肢', needs_bench=false, primary_muscle='広背筋'     WHERE name IN ('ラットアイソレータ', 'ラットプルダウン') AND body_part IS NULL;
UPDATE exercises SET body_part='下肢', needs_bench=false, primary_muscle='カーフ'     WHERE name='カーフ＆トゥレイズ'        AND body_part IS NULL;
UPDATE exercises SET body_part='下肢', needs_bench=false, primary_muscle='カーフ'     WHERE name='カーフ&トゥレイズ'         AND body_part IS NULL;
UPDATE exercises SET body_part='下肢', needs_bench=false, primary_muscle='大腿四頭筋' WHERE name='レッグプレス'              AND body_part IS NULL;
UPDATE exercises SET body_part='下肢', needs_bench=false, primary_muscle='大臀筋'     WHERE name='トータルヒップ'            AND body_part IS NULL;
UPDATE exercises SET body_part='体幹', needs_bench=false, primary_muscle='腹直筋'     WHERE name='インクライントーソ'        AND body_part IS NULL;
UPDATE exercises SET body_part='下肢', needs_bench=false, primary_muscle='大腿四頭筋' WHERE name='レッグエクステンション'    AND body_part IS NULL;
UPDATE exercises SET body_part='下肢', needs_bench=false, primary_muscle='ハムストリングス' WHERE name='シーテッドレッグカール' AND body_part IS NULL;
UPDATE exercises SET body_part='体幹', needs_bench=false, primary_muscle='脊柱起立筋' WHERE name='バックエクステンション'    AND body_part IS NULL;
UPDATE exercises SET body_part='体幹', needs_bench=false, primary_muscle='腹直筋'     WHERE name='アブアイソレーター'        AND body_part IS NULL;
UPDATE exercises SET body_part='上肢', needs_bench=false, primary_muscle='大胸筋'     WHERE name='チェストプレス'            AND body_part IS NULL;
UPDATE exercises SET body_part='上肢', needs_bench=false, primary_muscle='上腕三頭筋' WHERE name='アームエクステンション'    AND body_part IS NULL;
UPDATE exercises SET body_part='上肢', needs_bench=false, primary_muscle='上腕二頭筋' WHERE name='アームカール'              AND body_part IS NULL;
UPDATE exercises SET body_part='下肢', needs_bench=false, primary_muscle='大腿四頭筋' WHERE name='バーベルスクワット'        AND body_part IS NULL;
UPDATE exercises SET body_part='下肢', needs_bench=false, primary_muscle='大腿四頭筋' WHERE name='ブルガリアンスクワット'    AND body_part IS NULL;
UPDATE exercises SET body_part='上肢', needs_bench=true,  primary_muscle='上腕二頭筋' WHERE name='インクラインアームカール'  AND body_part IS NULL;
UPDATE exercises SET body_part='上肢', needs_bench=true,  primary_muscle='大胸筋'     WHERE name='インクラインダンベルプレス' AND body_part IS NULL;
UPDATE exercises SET body_part='上肢', needs_bench=true,  primary_muscle='大胸筋'     WHERE name='ベンチプレス'              AND body_part IS NULL;
UPDATE exercises SET body_part='上肢', needs_bench=true,  primary_muscle='三角筋'     WHERE name='ベンチダンベルサイドレイズ' AND body_part IS NULL;
UPDATE exercises SET body_part='下肢', needs_bench=false, primary_muscle='ハムストリングス' WHERE name='ランニング'          AND body_part IS NULL;
CREATE TABLE IF NOT EXISTS muscles (
    id         SERIAL PRIMARY KEY,
    name       TEXT NOT NULL UNIQUE,
    sort_order INTEGER DEFAULT 0
);

-- 上肢（胸）
INSERT INTO muscles (name, sort_order) VALUES ('大胸筋',           1)  ON CONFLICT DO NOTHING;
INSERT INTO muscles (name, sort_order) VALUES ('小胸筋',           2)  ON CONFLICT DO NOTHING;
INSERT INTO muscles (name, sort_order) VALUES ('前鋸筋',           3)  ON CONFLICT DO NOTHING;
-- 上肢（背中）
INSERT INTO muscles (name, sort_order) VALUES ('広背筋',           10) ON CONFLICT DO NOTHING;
INSERT INTO muscles (name, sort_order) VALUES ('僧帽筋',           11) ON CONFLICT DO NOTHING;
INSERT INTO muscles (name, sort_order) VALUES ('菱形筋',           12) ON CONFLICT DO NOTHING;
INSERT INTO muscles (name, sort_order) VALUES ('脊柱起立筋',       13) ON CONFLICT DO NOTHING;
INSERT INTO muscles (name, sort_order) VALUES ('多裂筋',           14) ON CONFLICT DO NOTHING;
-- 上肢（肩）
INSERT INTO muscles (name, sort_order) VALUES ('三角筋',           20) ON CONFLICT DO NOTHING;
INSERT INTO muscles (name, sort_order) VALUES ('三角筋前部',       21) ON CONFLICT DO NOTHING;
INSERT INTO muscles (name, sort_order) VALUES ('三角筋中部',       22) ON CONFLICT DO NOTHING;
INSERT INTO muscles (name, sort_order) VALUES ('三角筋後部',       23) ON CONFLICT DO NOTHING;
INSERT INTO muscles (name, sort_order) VALUES ('棘下筋',           24) ON CONFLICT DO NOTHING;
INSERT INTO muscles (name, sort_order) VALUES ('棘上筋',           25) ON CONFLICT DO NOTHING;
INSERT INTO muscles (name, sort_order) VALUES ('小円筋',           26) ON CONFLICT DO NOTHING;
-- 上肢（腕）
INSERT INTO muscles (name, sort_order) VALUES ('上腕二頭筋',       30) ON CONFLICT DO NOTHING;
INSERT INTO muscles (name, sort_order) VALUES ('上腕三頭筋',       31) ON CONFLICT DO NOTHING;
INSERT INTO muscles (name, sort_order) VALUES ('上腕筋',           32) ON CONFLICT DO NOTHING;
INSERT INTO muscles (name, sort_order) VALUES ('腕橈骨筋',         33) ON CONFLICT DO NOTHING;
INSERT INTO muscles (name, sort_order) VALUES ('前腕屈筋群',       34) ON CONFLICT DO NOTHING;
INSERT INTO muscles (name, sort_order) VALUES ('前腕伸筋群',       35) ON CONFLICT DO NOTHING;
-- 体幹
INSERT INTO muscles (name, sort_order) VALUES ('腹直筋',           40) ON CONFLICT DO NOTHING;
INSERT INTO muscles (name, sort_order) VALUES ('腹斜筋',           41) ON CONFLICT DO NOTHING;
INSERT INTO muscles (name, sort_order) VALUES ('外腹斜筋',         42) ON CONFLICT DO NOTHING;
INSERT INTO muscles (name, sort_order) VALUES ('内腹斜筋',         43) ON CONFLICT DO NOTHING;
INSERT INTO muscles (name, sort_order) VALUES ('腹横筋',           44) ON CONFLICT DO NOTHING;
INSERT INTO muscles (name, sort_order) VALUES ('腸腰筋',           45) ON CONFLICT DO NOTHING;
-- 下肢（臀部）
INSERT INTO muscles (name, sort_order) VALUES ('大臀筋',           50) ON CONFLICT DO NOTHING;
INSERT INTO muscles (name, sort_order) VALUES ('中臀筋',           51) ON CONFLICT DO NOTHING;
INSERT INTO muscles (name, sort_order) VALUES ('小臀筋',           52) ON CONFLICT DO NOTHING;
-- 下肢（大腿）
INSERT INTO muscles (name, sort_order) VALUES ('大腿四頭筋',       60) ON CONFLICT DO NOTHING;
INSERT INTO muscles (name, sort_order) VALUES ('大腿直筋',         61) ON CONFLICT DO NOTHING;
INSERT INTO muscles (name, sort_order) VALUES ('外側広筋',         62) ON CONFLICT DO NOTHING;
INSERT INTO muscles (name, sort_order) VALUES ('内側広筋',         63) ON CONFLICT DO NOTHING;
INSERT INTO muscles (name, sort_order) VALUES ('ハムストリングス', 64) ON CONFLICT DO NOTHING;
INSERT INTO muscles (name, sort_order) VALUES ('大腿二頭筋',       65) ON CONFLICT DO NOTHING;
INSERT INTO muscles (name, sort_order) VALUES ('半腱様筋',         66) ON CONFLICT DO NOTHING;
INSERT INTO muscles (name, sort_order) VALUES ('内転筋群',         67) ON CONFLICT DO NOTHING;
INSERT INTO muscles (name, sort_order) VALUES ('大内転筋',         68) ON CONFLICT DO NOTHING;
-- 下肢（下腿）
INSERT INTO muscles (name, sort_order) VALUES ('腓腹筋',           70) ON CONFLICT DO NOTHING;
INSERT INTO muscles (name, sort_order) VALUES ('ヒラメ筋',         71) ON CONFLICT DO NOTHING;
INSERT INTO muscles (name, sort_order) VALUES ('カーフ',           72) ON CONFLICT DO NOTHING;
INSERT INTO muscles (name, sort_order) VALUES ('前脛骨筋',         73) ON CONFLICT DO NOTHING;

CREATE TABLE IF NOT EXISTS today_plans (
    id         SERIAL PRIMARY KEY,
    plan_date  DATE NOT NULL,
    name       TEXT NOT NULL,
    my_set_id  INTEGER REFERENCES my_sets(id) ON DELETE SET NULL,
    session_id INTEGER REFERENCES workout_sessions(id) ON DELETE SET NULL,
    created_at TIMESTAMP DEFAULT NOW(),
    UNIQUE (plan_date)
);

ALTER TABLE session_exercises ADD COLUMN IF NOT EXISTS set4_completed  BOOLEAN;
ALTER TABLE session_exercises ADD COLUMN IF NOT EXISTS set5_completed  BOOLEAN;
ALTER TABLE session_exercises ADD COLUMN IF NOT EXISTS set6_completed  BOOLEAN;
ALTER TABLE session_exercises ADD COLUMN IF NOT EXISTS set7_completed  BOOLEAN;
ALTER TABLE session_exercises ADD COLUMN IF NOT EXISTS set8_completed  BOOLEAN;
ALTER TABLE session_exercises ADD COLUMN IF NOT EXISTS set9_completed  BOOLEAN;
ALTER TABLE session_exercises ADD COLUMN IF NOT EXISTS set10_completed BOOLEAN;
ALTER TABLE session_exercises ADD COLUMN IF NOT EXISTS set7_at TIMESTAMP;
ALTER TABLE session_exercises ADD COLUMN IF NOT EXISTS set8_at TIMESTAMP;
ALTER TABLE session_exercises ADD COLUMN IF NOT EXISTS set9_at TIMESTAMP;
ALTER TABLE session_exercises ADD COLUMN IF NOT EXISTS set10_at TIMESTAMP;
ALTER TABLE my_sets ADD COLUMN IF NOT EXISTS location TEXT DEFAULT 'gym';
ALTER TABLE workout_sessions ADD COLUMN IF NOT EXISTS finished_at TIMESTAMP;
ALTER TABLE workout_sessions ADD COLUMN IF NOT EXISTS post_notes TEXT;
ALTER TABLE session_exercises ADD COLUMN IF NOT EXISTS skipped       BOOLEAN DEFAULT FALSE;
ALTER TABLE session_exercises ADD COLUMN IF NOT EXISTS completed     BOOLEAN DEFAULT FALSE;
ALTER TABLE session_exercises ADD COLUMN IF NOT EXISTS load_mode     VARCHAR(4) DEFAULT 'high';
ALTER TABLE session_exercises ADD COLUMN IF NOT EXISTS low_load_pct  NUMERIC(5,1) DEFAULT 30;

CREATE TABLE IF NOT EXISTS weekly_schedule (
    day_of_week SMALLINT PRIMARY KEY,
    location    TEXT DEFAULT 'gym',
    my_set_id   INTEGER REFERENCES my_sets(id) ON DELETE SET NULL,
    notes       TEXT
);

CREATE TABLE IF NOT EXISTS body_weight_log (
    logged_date DATE PRIMARY KEY,
    weight_kg   REAL NOT NULL,
    notes       TEXT,
    created_at  TIMESTAMP DEFAULT NOW()
);

ALTER TABLE exercises         ADD COLUMN IF NOT EXISTS location     TEXT DEFAULT 'gym';
ALTER TABLE my_set_exercises  ADD COLUMN IF NOT EXISTS target_sets  INTEGER;

-- 自宅トレーニング種目を登録・更新
INSERT INTO exercises (name, body_part, needs_bench, primary_muscle, location)
VALUES ('アブローラー', '体幹', false, '腹直筋', 'home')
ON CONFLICT (name) DO UPDATE SET body_part='体幹', needs_bench=false, primary_muscle='腹直筋', location='home';

INSERT INTO exercises (name, body_part, needs_bench, primary_muscle, location)
VALUES ('プッシュアップバー', '上肢', false, '大胸筋', 'home')
ON CONFLICT (name) DO UPDATE SET body_part='上肢', needs_bench=false, primary_muscle='大胸筋', location='home';

INSERT INTO exercises (name, body_part, needs_bench, primary_muscle, location)
VALUES ('片脚カーフレイズ', '下肢', false, 'カーフ', 'home')
ON CONFLICT (name) DO UPDATE SET body_part='下肢', needs_bench=false, primary_muscle='カーフ', location='home';

INSERT INTO exercises (name, body_part, needs_bench, primary_muscle, location)
VALUES ('ベンチレッグレイズ', '体幹', false, '腹直筋', 'home')
ON CONFLICT (name) DO UPDATE SET body_part='体幹', needs_bench=false, primary_muscle='腹直筋', location='home';

-- ブルガリアンスクワットはジム・自宅どちらでも使用
UPDATE exercises SET location='both' WHERE name='ブルガリアンスクワット';

-- 筋ボリューム計算用カラム
ALTER TABLE exercises  ADD COLUMN IF NOT EXISTS bodyweight_ratio REAL;
ALTER TABLE exercises  ADD COLUMN IF NOT EXISTS is_time_based    BOOLEAN DEFAULT FALSE;
ALTER TABLE my_sets    ADD COLUMN IF NOT EXISTS purpose          TEXT;

-- 自重種目の実効負荷率をセット
UPDATE exercises SET bodyweight_ratio=0.65 WHERE name='プッシュアップバー';
UPDATE exercises SET bodyweight_ratio=0.40 WHERE name='アブローラー';
UPDATE exercises SET bodyweight_ratio=0.60 WHERE name='ブルガリアンスクワット';
UPDATE exercises SET bodyweight_ratio=0.65 WHERE name='片脚カーフレイズ';
UPDATE exercises SET bodyweight_ratio=0.20 WHERE name='トゥレイズ';
UPDATE exercises SET bodyweight_ratio=0.30 WHERE name='ベンチレッグレイズ';
UPDATE exercises SET bodyweight_ratio=0.20, is_time_based=TRUE WHERE name='プランク';

-- ベンチ台使用時の角度記録
ALTER TABLE session_exercises ADD COLUMN IF NOT EXISTS bench_angle SMALLINT;

-- ルーマニアンデッドリフトを登録
INSERT INTO exercises (name, body_part, needs_bench, primary_muscle, location)
VALUES ('ルーマニアンデッドリフト', '下肢', false, 'ハムストリングス', 'gym')
ON CONFLICT (name) DO UPDATE SET body_part='下肢', needs_bench=false, primary_muscle='ハムストリングス', location='gym';

-- マイセット種目: 低負荷割合
ALTER TABLE my_set_exercises ADD COLUMN IF NOT EXISTS low_load_pct NUMERIC(5,1) DEFAULT 30;

-- プログレッシブオーバーロード到達フラグ
ALTER TABLE exercises ADD COLUMN IF NOT EXISTS lvup_high BOOLEAN DEFAULT FALSE;
ALTER TABLE exercises ADD COLUMN IF NOT EXISTS lvup_low  BOOLEAN DEFAULT FALSE;

-- セッション種目: 高/低負荷別rep数
ALTER TABLE session_exercises ADD COLUMN IF NOT EXISTS reps_low INTEGER;

-- === Volleyball Performance v1.0 Schema Extensions ===

-- Exercise classification
ALTER TABLE exercises ADD COLUMN IF NOT EXISTS exercise_type    TEXT DEFAULT 'strength';
ALTER TABLE exercises ADD COLUMN IF NOT EXISTS measurement_type TEXT DEFAULT 'reps';

-- Per-exercise session tracking
ALTER TABLE session_exercises ADD COLUMN IF NOT EXISTS quality    SMALLINT;
ALTER TABLE session_exercises ADD COLUMN IF NOT EXISTS pain_flag  BOOLEAN DEFAULT FALSE;
ALTER TABLE session_exercises ADD COLUMN IF NOT EXISTS contacts   INTEGER;
ALTER TABLE session_exercises ADD COLUMN IF NOT EXISTS throws     INTEGER;

-- Session-level tracking
ALTER TABLE workout_sessions ADD COLUMN IF NOT EXISTS session_rpe         SMALLINT;
ALTER TABLE workout_sessions ADD COLUMN IF NOT EXISTS duration_min        INTEGER;
ALTER TABLE workout_sessions ADD COLUMN IF NOT EXISTS session_load        INTEGER;
ALTER TABLE workout_sessions ADD COLUMN IF NOT EXISTS session_type        TEXT;
ALTER TABLE workout_sessions ADD COLUMN IF NOT EXISTS program_id          TEXT;
ALTER TABLE workout_sessions ADD COLUMN IF NOT EXISTS strength_volume_kg  REAL;
ALTER TABLE workout_sessions ADD COLUMN IF NOT EXISTS plyometric_contacts INTEGER;
ALTER TABLE workout_sessions ADD COLUMN IF NOT EXISTS power_throws        INTEGER;
ALTER TABLE workout_sessions ADD COLUMN IF NOT EXISTS avg_quality         REAL;

-- My-set program grouping
ALTER TABLE my_sets ADD COLUMN IF NOT EXISTS program_name TEXT;
ALTER TABLE my_sets ADD COLUMN IF NOT EXISTS session_type TEXT;

-- Set exercise_type for existing exercises
UPDATE exercises SET exercise_type='core'         WHERE name IN ('バックエクステンション','アブアイソレーター','アブローラー','ベンチレッグレイズ','インクライントーソ');
UPDATE exercises SET exercise_type='conditioning' WHERE name IN ('ランニング');
UPDATE exercises SET exercise_type='accessory'    WHERE name IN ('ベンチダンベルサイドレイズ','インクラインアームカール');

-- New exercises for Volleyball Performance v1.0
INSERT INTO exercises (name, body_part, needs_bench, primary_muscle, location, exercise_type, measurement_type)
VALUES ('アプローチジャンプ', '下肢', false, '大腿四頭筋', 'both', 'plyometric', 'contacts')
ON CONFLICT (name) DO UPDATE SET exercise_type='plyometric', measurement_type='contacts', location='both';

INSERT INTO exercises (name, body_part, needs_bench, primary_muscle, location, exercise_type, measurement_type)
VALUES ('ポゴジャンプ', '下肢', false, 'カーフ', 'both', 'plyometric', 'contacts')
ON CONFLICT (name) DO UPDATE SET exercise_type='plyometric', measurement_type='contacts', location='both';

INSERT INTO exercises (name, body_part, needs_bench, primary_muscle, location, exercise_type, measurement_type)
VALUES ('スクワットジャンプ', '下肢', false, '大腿四頭筋', 'both', 'plyometric', 'contacts')
ON CONFLICT (name) DO UPDATE SET exercise_type='plyometric', measurement_type='contacts', location='both';

INSERT INTO exercises (name, body_part, needs_bench, primary_muscle, location, exercise_type, measurement_type)
VALUES ('パロフプレス', '体幹', false, '腹斜筋', 'gym', 'core', 'reps')
ON CONFLICT (name) DO UPDATE SET exercise_type='core', measurement_type='reps';

INSERT INTO exercises (name, body_part, needs_bench, primary_muscle, location, exercise_type, measurement_type)
VALUES ('ロテーショナルMBスロー', '上肢', false, '腹斜筋', 'gym', 'power', 'throws')
ON CONFLICT (name) DO UPDATE SET exercise_type='power', measurement_type='throws';

INSERT INTO exercises (name, body_part, needs_bench, primary_muscle, location, exercise_type, measurement_type)
VALUES ('オーバーヘッドMBスロー', '上肢', false, '三角筋前部', 'gym', 'power', 'throws')
ON CONFLICT (name) DO UPDATE SET exercise_type='power', measurement_type='throws';

INSERT INTO exercises (name, body_part, needs_bench, primary_muscle, location, exercise_type, measurement_type)
VALUES ('フェイスプル', '上肢', false, '三角筋後部', 'gym', 'accessory', 'reps')
ON CONFLICT (name) DO UPDATE SET exercise_type='accessory', measurement_type='reps';

INSERT INTO exercises (name, body_part, needs_bench, primary_muscle, location, exercise_type, measurement_type)
VALUES ('サイドプランクローテーション', '体幹', false, '腹斜筋', 'both', 'core', 'reps')
ON CONFLICT (name) DO UPDATE SET exercise_type='core', measurement_type='reps';

INSERT INTO exercises (name, body_part, needs_bench, primary_muscle, location, exercise_type, measurement_type)
VALUES ('スプリットスクワット', '下肢', false, '大臀筋', 'both', 'strength', 'reps')
ON CONFLICT (name) DO UPDATE SET exercise_type='strength', measurement_type='reps';

INSERT INTO exercises (name, body_part, needs_bench, primary_muscle, location, exercise_type, measurement_type, is_time_based)
VALUES ('ウォーククールダウン', '体幹', false, NULL, 'both', 'conditioning', 'seconds', true)
ON CONFLICT (name) DO UPDATE SET exercise_type='conditioning', measurement_type='seconds', is_time_based=true;

-- ペックフライ（大胸筋マシン種目）
INSERT INTO exercises (name, body_part, needs_bench, primary_muscle, location, exercise_type, measurement_type)
VALUES ('ペックフライ', '上肢', false, '大胸筋', 'gym', 'strength', 'reps')
ON CONFLICT (name) DO UPDATE SET body_part='上肢', needs_bench=false, primary_muscle='大胸筋', location='gym', exercise_type='strength', measurement_type='reps';

-- ラットアイソレータ → ラットプルダウン リネーム
UPDATE exercises SET name = 'ラットプルダウン' WHERE name = 'ラットアイソレータ';

-- 懸垂・懸垂(アシストマシン)
INSERT INTO exercises (name, body_part, needs_bench, primary_muscle, location, exercise_type, measurement_type)
VALUES ('懸垂', '上肢', false, '広背筋', 'gym', 'strength', 'reps')
ON CONFLICT (name) DO UPDATE SET body_part='上肢', needs_bench=false, primary_muscle='広背筋', location='gym', exercise_type='strength', measurement_type='reps';

INSERT INTO exercises (name, body_part, needs_bench, primary_muscle, location, exercise_type, measurement_type)
VALUES ('懸垂(アシストマシン)', '上肢', false, '広背筋', 'gym', 'strength', 'reps')
ON CONFLICT (name) DO UPDATE SET body_part='上肢', needs_bench=false, primary_muscle='広背筋', location='gym', exercise_type='strength', measurement_type='reps';

-- ハンマーカール
INSERT INTO exercises (name, body_part, needs_bench, primary_muscle, location, exercise_type, measurement_type)
VALUES ('ハンマーカール', '上肢', false, '上腕二頭筋', 'gym', 'strength', 'reps')
ON CONFLICT (name) DO UPDATE SET body_part='上肢', needs_bench=false, primary_muscle='上腕二頭筋', location='gym', exercise_type='strength', measurement_type='reps';

-- バイセップカール
INSERT INTO exercises (name, body_part, needs_bench, primary_muscle, location, exercise_type, measurement_type)
VALUES ('バイセップカール', '上肢', false, '上腕二頭筋', 'gym', 'strength', 'reps')
ON CONFLICT (name) DO UPDATE SET body_part='上肢', needs_bench=false, primary_muscle='上腕二頭筋', location='gym', exercise_type='strength', measurement_type='reps';

-- スクワットマシン（カーフ）
INSERT INTO exercises (name, body_part, needs_bench, primary_muscle, location, exercise_type, measurement_type)
VALUES ('スクワットマシン', '下肢', false, 'カーフ', 'gym', 'strength', 'reps')
ON CONFLICT (name) DO UPDATE SET body_part='下肢', needs_bench=false, primary_muscle='カーフ', location='gym', exercise_type='strength', measurement_type='reps';
