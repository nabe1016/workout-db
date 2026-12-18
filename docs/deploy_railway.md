# Railway デプロイガイド

## 構成

| サービス | 種別 | 説明 |
|---|---|---|
| workout-db (Flask) | Web Service | Python Flask + psycopg2 |
| PostgreSQL | Database | Railway managed Postgres |
| workout-db-frontend | Web Service | Next.js App Router |

---

## 初回セットアップ

### 1. リポジトリ接続

Railway ダッシュボードで **New Project → Deploy from GitHub** を選び `nabe1016/workout-db` を選択する。

### 2. Flask サービス設定

`workout-db` サービスの **Settings → Source** を確認する。

**Build Command**
```
pip install -r requirements.txt
```

**Start Command**
```
gunicorn app:app
```

**Root Directory**: `/` (リポジトリ直下)

### 3. 環境変数 (Flask サービス)

| 変数名 | 説明 | 例 |
|---|---|---|
| `DATABASE_URL` | Railway が自動注入 | `postgresql://...` |
| `API_TOKEN` | Next.js → Flask 認証トークン (任意の長いランダム文字列) | `change-me-secret` |
| `RAILWAY_ENVIRONMENT` | Railway が自動注入 (`production`) | — |
| `SECRET_KEY` | Flask セッション署名キー | `another-random-secret` |

### 4. Next.js サービス設定

`workout-db-frontend` サービスを作成し **Source** に同じリポジトリを接続する。

**Root Directory**: `frontend`

**Build Command** (Railway が自動検出するが念のため)
```
npm ci && npm run build
```

**Start Command**
```
npm start
```

### 5. 環境変数 (Next.js サービス)

| 変数名 | 説明 | 例 |
|---|---|---|
| `API_ORIGIN` | Flask サービスの**Private Networking**内部 URL | `http://flask.railway.internal:5000` |
| `API_TOKEN` | Flask 側と同じ値 | `change-me-secret` |
| `APP_PASSWORD` | ブラウザ向けログインパスワード | `my-app-password` |
| `AUTH_SECRET` | セッション Cookie 署名キー (ランダム長文字列) | `long-random-secret` |
| `NEXT_PUBLIC_APP_URL` | 自分の Next.js ドメイン (任意) | `https://workout.example.com` |
| `NODE_ENV` | Railway が自動設定 | `production` |

> **注意 1**: `API_TOKEN` は必ず Flask / Next.js 両サービスで同じ値を設定する。  
> **注意 2**: `APP_PASSWORD` / `AUTH_SECRET` を設定しないと認証がスキップされる (dev mode)。本番では必ず設定すること。  
> **注意 3**: `API_ORIGIN` には Private Networking の内部 URL (`http://<service>.railway.internal:<port>`) を使う。パブリック URL でも動くが Railway の Private Networking を有効化すると `http://` + 内部ホスト名になる。

---

## デプロイ

### 自動デプロイ (推奨)

`main` ブランチへの push が Railway の自動デプロイをトリガーする。

```bash
git push origin main
```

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

### Next.js が Flask に繋がらない

`API_ORIGIN` が正しい Railway 内部ドメイン (`*.railway.internal`) になっているか確認する。  
パブリック URL (`*.up.railway.app`) でも動くが、内部ドメインの方が低レイテンシ。

### ビルドエラー `Cannot find module`

```bash
cd frontend && npm ci
```

依存関係が最新か確認する。

### DB 接続エラー

Railway の **PostgreSQL サービス → Variables → DATABASE_URL** をコピーして Flask サービスの同名変数に貼り付ける。

---

## railway.toml 廃止対応（期限: 2027-01-01）

Railway は `railway.toml` の読み込みを **2027-01-01** に停止する予定。  
現在の `railway.toml` の設定内容：

```toml
[build]
builder = "NIXPACKS"

[deploy]
startCommand = "python migrate.py && gunicorn app:app --bind 0.0.0.0:$PORT --workers 2 --timeout 60"
restartPolicyType = "ON_FAILURE"
restartPolicyMaxRetries = 3
```

### 移行手順（ダッシュボード方式）

1. Railway ダッシュボード → Flask サービス → **Settings**
2. **Build** セクション:
   - Builder: `Nixpacks`（変更不要・デフォルト）
3. **Deploy** セクション:
   - Start Command: `python migrate.py && gunicorn app:app --bind 0.0.0.0:$PORT --workers 2 --timeout 60`
   - Restart Policy: `On Failure`
   - Max Restart Retries: `3`
4. 設定保存後 → **Redeploy** で動作確認

> railway.toml を削除するのは設定をダッシュボードへ移行完了後。移行前に削除すると設定が失われる。

### Gunicorn の IPv6 対応について

Procfile の `--bind 0.0.0.0:$PORT` は **IPv4 のみ**でリッスンする。  
Railway の Private Networking は内部的に **IPv6 も使用**する場合がある。

Next.js → Flask の接続先 (`API_ORIGIN`) に `http://<service>.railway.internal` を使う場合、IPv6 解決になることがある。その場合は Start Command を以下に変更する：

```bash
python migrate.py && gunicorn app:app --bind "[::]:$PORT" --workers 2 --timeout 60
```

`[::]` は IPv4/IPv6 デュアルスタック（Linux デフォルト設定では両方待ち受け）になるため、どちらでも接続できる。

> **推奨**: Railway デプロイ後に Flask サービスのログで `Listening at: http://...` を確認し、IPv6 接続エラーが出た場合は `[::]` バインドに切り替える。
