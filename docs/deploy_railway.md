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
| `API_ORIGIN` | Flask サービスの内部 URL | `https://workout-db.railway.internal` |
| `API_TOKEN` | Flask 側と同じ値 | `change-me-secret` |
| `NEXT_PUBLIC_APP_URL` | 自分の Next.js ドメイン (任意) | `https://workout.example.com` |
| `NODE_ENV` | Railway が自動設定 | `production` |

> **注意**: `API_TOKEN` は必ず Flask / Next.js 両サービスで同じ値を設定する。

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
# .env.local を編集して API_ORIGIN / API_TOKEN を設定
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
