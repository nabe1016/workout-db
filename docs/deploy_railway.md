# Railway デプロイガイド

## 構成

| サービス | 種別 | 説明 |
|---|---|---|
| workout-db (Flask) | Web Service | Python Flask + psycopg2 |
| PostgreSQL | Database | Railway managed Postgres |
| workout-db-frontend | Web Service | Next.js App Router |

---

## Railway ダッシュボード設定値一覧

### Flask サービス（`workout-db`）

| 項目 | 設定値 |
|---|---|
| **Root Directory** | `/`（リポジトリ直下） |
| **Build Command** | `pip install -r requirements.txt` |
| **Start Command** | `python migrate.py && gunicorn app:app --bind 0.0.0.0:$PORT --workers 2 --timeout 60` |
| **Watch Paths** | （デフォルト: リポジトリ全体）明示的に指定するなら `/**` ただし `frontend/**` を除外したければ `/**.py /requirements.txt /schema.sql /api/**` |
| **Restart Policy** | `On Failure` / Max Retries: `3` |
| **Health Check Path** | `/` (200 が返れば OK) |

#### 必須環境変数

| 変数名 | 説明 | 備考 |
|---|---|---|
| `DATABASE_URL` | PostgreSQL 接続文字列 | Railway が自動注入 |
| `RAILWAY_ENVIRONMENT` | `production` | Railway が自動注入 |
| `API_TOKEN` | Next.js → Flask 認証トークン | 任意のランダム長文字列。Next.js 側と同じ値 |
| `SECRET_KEY` | Flask セッション署名キー | 任意のランダム長文字列 |

---

### Next.js サービス（`workout-db-frontend`）

| 項目 | 設定値 |
|---|---|
| **Root Directory** | `frontend` |
| **Build Command** | `npm ci && npm run build` |
| **Start Command** | `npm start` |
| **Watch Paths** | `/frontend/**`（先頭スラッシュ付き・リポジトリルート起点で評価） |
| **Node.js Version** | 20 以上推奨 |

> **Watch Paths の注意**: Root Directory を `frontend` に設定していても、Watch Paths はリポジトリルート `/` 起点で評価される。`frontend/**` ではなく `/frontend/**` と記述すること。

#### 必須環境変数

| 変数名 | 説明 | 備考 |
|---|---|---|
| `API_ORIGIN` | Flask サービスの Private Networking 内部 URL | `http://<service>.railway.internal:5000` |
| `API_TOKEN` | Flask 側と**同じ**値 | |
| `APP_PASSWORD` | ブラウザ向けログインパスワード | 未設定だと本番で認証拒否（fail-close） |
| `AUTH_SECRET` | セッション Cookie 署名キー | 32 文字以上のランダム文字列。未設定だと本番で認証拒否 |
| `NODE_ENV` | `production` | Railway が自動設定 |

> **注意**: `APP_PASSWORD` と `AUTH_SECRET` は**両方**設定すること。片方だけでは本番モードで認証拒否（意図的な fail-close）になる。

---

## 初回セットアップ手順

### 1. リポジトリ接続

Railway ダッシュボードで **New Project → Deploy from GitHub** を選び `nabe1016/workout-db` を選択する。

### 2. Flask サービス設定

上記「ダッシュボード設定値一覧」の Flask セクションを参照して Settings を設定する。

### 3. Next.js サービス設定

**New Service → GitHub Repo** で同じリポジトリを選択し、Root Directory を `frontend` に設定する。  
Watch Paths を `/frontend/**` に設定する（これで `frontend/` 以下の変更時のみ Next.js が再デプロイされる）。

### 4. PostgreSQL 接続

Railway の **PostgreSQL サービス → Variables** から `DATABASE_URL` をコピーし、Flask サービスの Variables に貼り付ける（通常は Railway が自動注入する）。

---

## デプロイ

### 自動デプロイ (推奨)

`main` ブランチへの push が Railway の自動デプロイをトリガーする。

```bash
git push origin main
```

Watch Paths の設定により:
- `frontend/` 以下が変更 → Next.js サービスのみ再デプロイ
- それ以外 (`.py`, `schema.sql` など) が変更 → Flask サービスのみ再デプロイ

### 手動再デプロイ

Railway ダッシュボード → サービス → **Deploy** → **Redeploy**

---

## ローカル開発

### Flask 起動

```bash
cd /path/to/workout-db
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
export DATABASE_URL="postgresql://user:pass@localhost:5432/workoutdb"
flask run
```

### Next.js 起動

```bash
cd frontend
cp .env.local.example .env.local
# .env.local を編集して API_ORIGIN / API_TOKEN / APP_PASSWORD / AUTH_SECRET を設定
# ローカル dev では APP_PASSWORD / AUTH_SECRET は空でも可 (認証スキップ)
npm install
npm run dev
```

---

## トラブルシューティング

### `401 Unauthorized` が返る

Flask 側の `API_TOKEN` と Next.js 側の `API_TOKEN` が一致しているか確認する。

### ログインが常に拒否される (本番)

`APP_PASSWORD` と `AUTH_SECRET` が**両方**設定されているか確認する。片方でも未設定なら意図的に 401 を返す（fail-close 設計）。

### Next.js が Flask に繋がらない (502/ECONNREFUSED)

1. `API_ORIGIN` が正しい Railway 内部 URL (`http://<service>.railway.internal:5000`) になっているか確認する。
2. Flask サービスが起動済みか Railway ダッシュボードのログで確認する。
3. IPv6 接続エラーが出る場合は「Gunicorn IPv6 対応」セクションを参照。

### ビルドエラー `Cannot find module`

```bash
cd frontend && npm ci
```

### DB 接続エラー

Railway の **PostgreSQL サービス → Variables → DATABASE_URL** をコピーして Flask サービスの同名変数に貼り付ける。

---

## railway.toml 廃止対応（期限: 2027-01-01）

Railway は `railway.toml` の Config File 読み込みを **2027-01-01 に停止**する予定。

現在の `railway.toml` の内容:

```toml
[build]
builder = "NIXPACKS"

[deploy]
startCommand = "python migrate.py && gunicorn app:app --bind 0.0.0.0:$PORT --workers 2 --timeout 60"
restartPolicyType = "ON_FAILURE"
restartPolicyMaxRetries = 3
```

### 移行手順（順序厳守）

**⚠️ 解除前にリポジトリから削除しないこと。削除してから解除するとビルドエラーになる。**

1. **ダッシュボードへ設定を転記する**（Flask サービス → Settings）
   - Start Command: `python migrate.py && gunicorn app:app --bind 0.0.0.0:$PORT --workers 2 --timeout 60`
   - Restart Policy: `On Failure` / Max Retries: `3`
   - Builder: `Nixpacks`（デフォルトのまま）

2. **Config File パスを解除する**
   - Flask サービス → Settings → **Source** → Config File Path を **空にする**（削除ではなくクリア）
   - Save → Redeploy で動作確認する

3. **動作確認後、リポジトリから `railway.toml` を削除する**
   ```bash
   git rm railway.toml
   git commit -m "chore: remove railway.toml (migrated to dashboard)"
   git push origin main
   ```

---

## Gunicorn の IPv6 対応

Flask の Start Command で `--bind 0.0.0.0:$PORT` は IPv4 のみリッスンする。  
Railway の Private Networking が IPv6 で解決する場合、Next.js → Flask 接続が失敗することがある。

接続エラーが出た場合は Start Command を以下に変更する:

```bash
python migrate.py && gunicorn app:app --bind "[::]:$PORT" --workers 2 --timeout 60
```

`[::]` は Linux デフォルト設定では IPv4/IPv6 デュアルスタックとして動作する。

> Railway デプロイ後、Flask ログの `Listening at:` を確認し、IPv6 接続エラーが出た場合のみ切り替えること。
