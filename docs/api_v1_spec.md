# /api/v1/ — REST JSON API Specification

Base URL: `/api/v1`  
Content-Type: `application/json`  
Errors: `{"error": {"code": "<snake_case>", "message": "<human readable>"}}`

---

## Read Endpoints

### GET /api/v1/home
Dashboard summary for the main screen.

**Response**
```json
{
  "stats": {
    "week_count": 3,
    "total_sessions": 142,
    "total_exp": 1024000,
    "streak_weeks": 12,
    "recent_sessions": [...]
  },
  "today": {
    "date": "2026-12-17",
    "status": "rest | planned | in_progress | completed",
    "session_id": 99 | null,
    "plan": {...} | null,
    "schedule": {...} | null
  },
  "latest_weight": {"logged_date": "2026-12-16", "weight_kg": 72.5} | null,
  "exp_trend": [{"session_date": "...", "day_of_week": "水", "total_exp": 1200}],
  "weight_trend": [{"logged_date": "...", "weight_kg": 72.5}],
  "personal_records": [{"exercise_name": "...", "best_1rm": 100, ...}]
}
```

---

### GET /api/v1/sessions
List all sessions, newest first.

**Response**
```json
{
  "sessions": [
    {"id": 1, "session_date": "2026-12-15", "day_of_week": "月",
     "total_exp": 2400, "exercise_count": 5}
  ]
}
```

---

### GET /api/v1/sessions/:id
Session detail with all exercises and prev-session comparison data.

**Response**
```json
{
  "session": {"id": 1, "session_date": "...", "total_exp": 2400, ...},
  "exercises": [
    {
      "id": 10, "exercise_id": 3, "exercise_name": "バーベルスクワット",
      "body_part": "下肢", "weight_setting": 80.0, "reps": 8,
      "set1_completed": true, "set2_completed": true, "set3_completed": false,
      "exp_earned": 1280, "load_mode": "high", "bar_weight": 11,
      "prev_weight": 75.0, "prev_reps": 8, "prev_sets": 3, ...
    }
  ],
  "category_exp": {"上肢": 800, "下肢": 1600, "体幹": 0},
  "body_weight": 72.5
}
```

---

### GET /api/v1/exercises
All exercises with master data + latest session log fallback.

**Response**
```json
{
  "exercises": [
    {"id": 1, "name": "バーベルスクワット", "body_part": "下肢",
     "one_rep_max": 100, "high_load_weight": 80, "has_log_data": true}
  ]
}
```

---

### GET /api/v1/exercises/:id
Exercise quick-data: master + recent 3 sessions.

**Response**
```json
{
  "exercise": {"id": 1, "name": "...", "one_rep_max": 100, ...},
  "recent_sessions": [{"session_date": "...", "weight": 80, "sets_done": 3}]
}
```

---

### GET /api/v1/exercises/:id/progress
Full exercise history for progress chart.

**Response**
```json
{
  "exercise": {"id": 1, "name": "..."},
  "history": [{"session_date": "...", "one_rep_max": 100, "exp_earned": 640}]
}
```

---

### GET /api/v1/routines
List all routines (= my_sets).

**Response**
```json
{
  "routines": [
    {"id": 1, "name": "DAY A", "location": "gym", "exercise_count": 7}
  ]
}
```

---

### GET /api/v1/routines/:id
Routine detail with exercise list.

**Response**
```json
{
  "routine": {"id": 1, "name": "DAY A", "location": "gym", ...},
  "exercises": [{"id": 5, "exercise_id": 3, "exercise_name": "...", ...}]
}
```

---

### GET /api/v1/schedule
Weekly schedule (7 rows, one per day of week 0–6).

**Response**
```json
{
  "schedule": [
    {"day_of_week": 0, "location": "gym", "my_set_id": 2, "my_set_name": "DAY A"}
  ]
}
```

---

### GET /api/v1/muscles
Muscle groups master list.

**Response**
```json
{"muscles": [{"id": 1, "name": "大胸筋", "sort_order": 10}]}
```

---

### GET /api/v1/body-metrics
Latest body weight + 30-day trend.

**Response**
```json
{
  "latest": {"logged_date": "2026-12-16", "weight_kg": 72.5},
  "trend": [{"logged_date": "...", "weight_kg": 72.0}]
}
```

---

## Write Endpoints

### POST /api/v1/body-metrics
Record today's body weight.

**Body** `{"weight_kg": 72.5, "notes": ""}`  
**Response** `{"weight_kg": 72.5, "logged_date": "2026-12-17"}`

---

### POST /api/v1/session-exercises/:id/toggle-set
Toggle one set on/off for a session exercise.

**Body** `{"set_num": 1}`  (1–10)  
**Response**
```json
{
  "set_num": 1, "completed": true,
  "exp_earned": 640, "session_total_exp": 2400,
  "category_exp": {"上肢": 800, "下肢": 1600, "体幹": 0},
  "lvup_high": false, "lvup_low": false
}
```

---

### PATCH /api/v1/session-exercises/:id
Unified quick-edit endpoint. Send only the fields you want to change.

**Supported fields**

| Field | Type | Effect |
|---|---|---|
| `one_rep_max` | float | Update 1RM, recalculate weights |
| `reps` | int | Update target reps for current load_mode |
| `load_mode` | "high"\|"low" | Switch load mode |
| `low_load_pct` | float | Update low-load percentage |
| `bench_angle` | int\|null | Set bench angle |
| `assist_weight` | float\|null | Assisted pull-up machine weight |
| `bar_weight` | float\|null | Bar weight for barbell exercises |
| `quality` | int 1–5 | Set execution quality |
| `pain_flag` | bool | Flag pain |
| `contacts` | int | Plyometric ground contacts |
| `throws` | int | Power throw count |
| `stop_reason` | str | Stop reason note |
| `at_home` | bool | Mark as at-home exercise |
| `set_num` + `reps_actual` | int + int\|null | Save actual reps for a set |
| `weight_to_orm` | float | Back-calculate 1RM from working weight |
| `pct` | float | Percentage for weight_to_orm (default 80) |
| `action: "skip"` | — | Toggle skip flag |
| `action: "complete"` | — | Toggle completed flag |

**Response**: varies by operation. Quick-edit returns updated weights + exp.
```json
{
  "one_rep_max": 100, "weight_setting": 80, "weight_low_load": 50,
  "reps": 8, "load_mode": "high", "exp_earned": 640, "session_total_exp": 2400
}
```
