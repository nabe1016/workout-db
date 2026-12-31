"""Flask Blueprint: /api/v1/ — JSON API layer for Next.js frontend migration."""

import datetime
import hmac as _hmac
import os
import functools
from flask import Blueprint, jsonify, request
import db

bp = Blueprint("api_v1", __name__, url_prefix="/api/v1")

@bp.before_request
def _check_api_token():
    token = os.environ.get("API_TOKEN")
    if not token:
        # Fail-closed in production: API_TOKEN must be set
        if os.environ.get("RAILWAY_ENVIRONMENT") == "production":
            return jsonify({"error": {"code": "misconfigured", "message": "API_TOKEN is required in production"}}), 500
        return  # dev mode — no auth
    auth = request.headers.get("Authorization", "")
    expected = f"Bearer {token}"
    # Constant-time comparison to prevent timing attacks
    if not _hmac.compare_digest(auth.encode(), expected.encode()):
        return jsonify({"error": {"code": "unauthorized", "message": "Invalid or missing API token"}}), 401

_JST = datetime.timezone(datetime.timedelta(hours=9))


def _today() -> datetime.date:
    return datetime.datetime.now(_JST).date()


def _now_jst_str() -> str:
    return datetime.datetime.now(_JST).strftime("%H:%M")


def _serialize(obj):
    """Recursively convert psycopg2 RealDictRow / dates / datetimes to JSON-safe types."""
    if isinstance(obj, list):
        return [_serialize(r) for r in obj]
    if isinstance(obj, dict):
        return {k: _serialize(v) for k, v in obj.items()}
    if hasattr(obj, "items"):
        return {k: _serialize(v) for k, v in obj.items()}
    if isinstance(obj, (datetime.datetime, datetime.date, datetime.time)):
        return obj.isoformat()
    if isinstance(obj, datetime.timedelta):
        return str(obj)
    return obj


def _err(code: str, message: str, status: int = 400):
    return jsonify({"error": {"code": code, "message": message}}), status


# ── GET /api/v1/home ─────────────────────────────────────────────────────────

@bp.route("/home")
def get_home():
    """Dashboard summary: stats + today status + trends."""
    stats = db.get_dashboard_stats()
    today_schedule = db.get_today_schedule()
    today_plan = db.get_today_plan()
    today_session = db.get_today_session()
    latest_weight = db.get_latest_weight()
    exp_trend = db.get_exp_trend(8)
    exp_history_30d, rest_since_hours, recommended_interval_hours, next_training_label = db.get_exp_history_30d()
    weight_trend = db.get_weight_trend(14)
    # Determine today.status
    if today_session:
        # Check if any exercise has been completed
        session_data, exercises = db.get_session_with_exercises(today_session["id"])
        any_set_done = any(
            ex.get("set1_completed") or ex.get("set2_completed") or ex.get("set3_completed")
            for ex in exercises
        )
        today_status = "in_progress" if any_set_done else "planned"
        # Check if session is finished
        if session_data and session_data.get("finished_at"):
            today_status = "completed"
    elif today_plan:
        today_status = "planned"
    elif today_schedule and today_schedule.get("my_set_id"):
        today_status = "planned"
    else:
        today_status = "rest"

    return jsonify({
        "stats": _serialize(dict(stats)),
        "today": {
            "date": _today().isoformat(),
            "status": today_status,
            "session_id": today_session["id"] if today_session else None,
            "plan": _serialize(dict(today_plan)) if today_plan else None,
            "schedule": _serialize(dict(today_schedule)) if today_schedule else None,
        },
        "latest_weight": _serialize(dict(latest_weight)) if latest_weight else None,
        "exp_trend": _serialize(list(exp_trend)),
        "exp_history_30d": exp_history_30d,
        "rest_since_hours": rest_since_hours,
        "recommended_interval_hours": recommended_interval_hours,
        "next_training_label": next_training_label,
        "weight_trend": _serialize(list(weight_trend)),
    })


# ── GET /api/v1/sessions ─────────────────────────────────────────────────────

@bp.route("/sessions")
def list_sessions():
    limit = request.args.get("limit", type=int)
    sessions = db.list_sessions()
    if limit and limit > 0:
        sessions = sessions[:limit]
    return jsonify({"sessions": _serialize(list(sessions))})


# ── GET /api/v1/sessions/:id ─────────────────────────────────────────────────

@bp.route("/sessions/<int:session_id>")
def get_session(session_id: int):
    session, exercises = db.get_session_with_exercises(session_id)
    if session is None:
        return _err("not_found", "session not found", 404)

    prev_map = db.get_prev_exercise_values_batch(session_id)
    bw_row = db.get_latest_weight()
    body_weight = float(bw_row["weight_kg"]) if bw_row else 65.0

    category_exp = {"上肢": 0, "下肢": 0, "体幹": 0}
    merged = []
    for ex in exercises:
        ex = dict(ex)
        bp_val = ex.get("body_part")
        if bp_val in category_exp:
            category_exp[bp_val] += ex.get("exp_earned") or 0
        prev = prev_map.get(ex["exercise_id"])
        if prev:
            prev_mode = prev.get("load_mode") or "high"
            ex["prev_weight"] = (prev.get("weight_low_load") if prev_mode == "low"
                                 else prev.get("weight_setting"))
            ex["prev_reps"] = (prev.get("reps_low") or 20 if prev_mode == "low"
                               else prev.get("reps") or 8)
            ex["prev_sets"] = prev.get("sets_done")
            ex["prev_mode"] = prev_mode
        merged.append(ex)

    return jsonify({
        "session": _serialize(dict(session)),
        "exercises": _serialize(merged),
        "category_exp": category_exp,
        "body_weight": body_weight,
    })


# ── GET /api/v1/exercises ─────────────────────────────────────────────────────

@bp.route("/exercises")
def list_exercises():
    exercises = db.list_exercises_with_latest_data()
    return jsonify({"exercises": _serialize(list(exercises))})


# ── POST /api/v1/exercises ────────────────────────────────────────────────────

@bp.route("/exercises", methods=["POST"])
def create_exercise():
    data = request.get_json(force=True) or {}
    name = (data.get("name") or "").strip()
    if not name:
        return _err("bad_request", "name is required", 400)
    body_part = data.get("body_part") or "上肢"
    cardio_subtype = data.get("cardio_subtype") or None
    ex_id = db.create_exercise(name, body_part, cardio_subtype)
    return jsonify({"id": ex_id, "name": name}), 201


# ── GET /api/v1/exercises/:id ─────────────────────────────────────────────────

@bp.route("/exercises/<int:exercise_id>")
def get_exercise(exercise_id: int):
    data = db.get_exercise_quick_data(exercise_id)
    if data is None:
        return _err("not_found", "exercise not found", 404)
    return jsonify(_serialize(data))


# ── PATCH /api/v1/exercises/:id ──────────────────────────────────────────────

@bp.route("/exercises/<int:exercise_id>", methods=["PATCH"])
def patch_exercise(exercise_id: int):
    ex = db.get_exercise(exercise_id)
    if ex is None:
        return _err("not_found", "exercise not found", 404)
    data = request.get_json(force=True) or {}
    body_part = data.get("body_part")
    primary_muscle = data.get("primary_muscle")
    if body_part is not None and body_part not in ("上肢", "下肢", "体幹", ""):
        return _err("invalid_value", "body_part must be 上肢/下肢/体幹 or empty")
    db.update_exercise_meta(
        exercise_id,
        body_part=body_part if body_part != "" else None,
        needs_bench=ex.get("needs_bench", False),
        primary_muscle=primary_muscle if primary_muscle is not None else ex.get("primary_muscle"),
    )
    updated = db.get_exercise(exercise_id)
    return jsonify({"exercise": _serialize(dict(updated))})


# ── GET /api/v1/exercises/:id/progress ───────────────────────────────────────

@bp.route("/exercises/<int:exercise_id>/progress")
def get_exercise_progress(exercise_id: int):
    exercise = db.get_exercise(exercise_id)
    if exercise is None:
        return _err("not_found", "exercise not found", 404)
    history = db.get_exercise_progress(exercise_id)
    return jsonify({
        "exercise": _serialize(dict(exercise)),
        "history": _serialize(list(history)),
    })


# ── GET /api/v1/routines ─────────────────────────────────────────────────────
# "routines" = my_sets (migration-friendly naming)

@bp.route("/routines")
def list_routines():
    routines = db.list_my_sets()
    return jsonify({"routines": _serialize(list(routines))})


# ── GET /api/v1/routines/:id ─────────────────────────────────────────────────

@bp.route("/routines/<int:routine_id>")
def get_routine(routine_id: int):
    routine, exercises = db.get_my_set_with_exercises(routine_id)
    if routine is None:
        return _err("not_found", "routine not found", 404)
    return jsonify({
        "routine": _serialize(dict(routine)),
        "exercises": _serialize(list(exercises)),
    })


# ── GET /api/v1/schedule ─────────────────────────────────────────────────────

@bp.route("/schedule")
def get_schedule():
    schedule = db.get_weekly_schedule()
    return jsonify({"schedule": _serialize(list(schedule))})


# ── GET /api/v1/muscles ───────────────────────────────────────────────────────

@bp.route("/muscles")
def list_muscles():
    muscles = db.list_muscles()
    return jsonify({"muscles": _serialize(list(muscles))})


# ── GET /api/v1/body-metrics ─────────────────────────────────────────────────

@bp.route("/body-metrics")
def get_body_metrics():
    latest = db.get_latest_weight()
    trend = db.get_weight_trend(30)
    return jsonify({
        "latest": _serialize(dict(latest)) if latest else None,
        "trend": _serialize(list(trend)),
    })


# ── POST /api/v1/body-metrics ────────────────────────────────────────────────

@bp.route("/body-metrics", methods=["POST"])
def save_body_metrics():
    data = request.get_json(force=True) or {}
    weight_kg = data.get("weight_kg")
    if weight_kg is None:
        return _err("missing_field", "weight_kg required")
    try:
        weight_kg = float(weight_kg)
    except (TypeError, ValueError):
        return _err("invalid_value", "weight_kg must be a number")
    notes = data.get("notes", "")
    db.upsert_weight(_today(), weight_kg, notes)
    return jsonify({"weight_kg": weight_kg, "logged_date": _today().isoformat()})


# ── POST /api/v1/session-exercises/:id/toggle-set ────────────────────────────

@bp.route("/session-exercises/<int:se_id>/toggle-set", methods=["POST"])
def toggle_set(se_id: int):
    data = request.get_json(force=True) or {}
    set_num = data.get("set_num")
    if not isinstance(set_num, int) or set_num not in range(1, 11):
        return _err("invalid_value", "set_num must be 1–10")
    result = db.toggle_set_completion(se_id, set_num)
    if result is None:
        return _err("not_found", "session exercise not found", 404)
    return jsonify(result)


# ── DELETE /api/v1/session-exercises/:id ─────────────────────────────────────

@bp.route("/session-exercises/<int:se_id>", methods=["DELETE"])
def delete_session_exercise(se_id: int):
    ok = db.delete_session_exercise(se_id)
    if not ok:
        return _err("not_found", "session exercise not found", 404)
    return jsonify({"ok": True})


# ── PATCH /api/v1/session-exercises/:id ──────────────────────────────────────
# Unified quick-edit: handles 1RM, reps, load_mode, low_load_pct,
# bench_angle, assist_weight, bar_weight, quality, pain_flag,
# at_home, set_reps, weight_to_orm, skip, complete

_MISSING = object()


@bp.route("/session-exercises/<int:se_id>", methods=["PATCH"])
def patch_session_exercise(se_id: int):
    data = request.get_json(force=True) or {}

    # --- bar_weight ---
    if "bar_weight" in data:
        bw = data["bar_weight"]
        if bw is None or isinstance(bw, (int, float)):
            db.update_se_bar_weight(se_id, float(bw) if bw is not None else None)
        else:
            return _err("invalid_value", "bar_weight must be a number or null")

    # --- quality / pain_flag / contacts / throws / stop_reason ---
    _qp_keys = {"quality", "pain_flag", "contacts", "throws", "stop_reason"}
    if _qp_keys & set(data.keys()):
        quality     = data.get("quality")
        pain_flag   = data.get("pain_flag")
        contacts    = data.get("contacts")
        throws      = data.get("throws")
        stop_reason = data.get("stop_reason")
        db.record_se_quality_pain(
            se_id,
            quality=int(quality) if quality is not None else None,
            pain_flag=bool(pain_flag) if pain_flag is not None else None,
            contacts=int(contacts) if contacts is not None else None,
            throws=int(throws) if throws is not None else None,
            stop_reason=str(stop_reason) if stop_reason else None,
        )

    # --- at_home ---
    if "at_home" in data:
        db.set_exercise_at_home(se_id, bool(data["at_home"]))

    # --- set_reps (actual reps for a completed set) ---
    if "set_num" in data and "reps_actual" in data:
        sn = data["set_num"]
        if isinstance(sn, int) and sn in range(1, 7):
            db.save_set_reps_actual(se_id, sn, data["reps_actual"])

    # --- weight_to_orm (back-calculate 1RM from working weight, optionally update reps) ---
    if "weight_to_orm" in data:
        weight = data["weight_to_orm"]
        pct = float(data.get("pct") or 80.0)
        if not weight or float(weight) <= 0:
            return _err("invalid_value", "weight_to_orm must be > 0")
        orm = round(float(weight) / (pct / 100), 1)
        kwargs = {"one_rep_max": orm}
        if data.get("reps"):
            kwargs["reps"] = int(data["reps"])
        result = db.quick_edit_se(se_id, **kwargs)
        if result is None:
            return _err("not_found", "session exercise not found", 404)
        return jsonify(result)

    # --- quick-edit (1RM / reps / load_mode / low_load_pct / bench_angle / assist_weight) ---
    _qe_keys = {"one_rep_max", "reps", "load_mode", "low_load_pct", "bench_angle", "assist_weight"}
    if _qe_keys & set(data.keys()):
        kwargs = {}
        for k in ("one_rep_max", "reps", "load_mode", "low_load_pct"):
            if k in data:
                kwargs[k] = data[k]
        if "bench_angle" in data:
            kwargs["bench_angle"] = data["bench_angle"]
        if "assist_weight" in data:
            kwargs["assist_weight"] = data["assist_weight"]
        result = db.quick_edit_se(se_id, **kwargs)
        if result is None:
            return _err("not_found", "session exercise not found", 404)
        return jsonify(result)

    # --- cardio params (有酸素種目) ---
    _cardio_keys = {"cardio_duration_min", "cardio_incline", "cardio_rpm",
                    "cardio_speed", "cardio_resistance", "cardio_calories"}
    if _cardio_keys & set(data.keys()):
        result = db.update_se_cardio(
            se_id,
            duration_min=data.get("cardio_duration_min"),
            incline=data.get("cardio_incline"),
            rpm=data.get("cardio_rpm"),
            speed_or_resistance=data.get("cardio_speed") or data.get("cardio_resistance"),
            calories=data.get("cardio_calories"),
        )
        if result is None:
            return _err("not_found", "session exercise not found", 404)
        return jsonify(result)

    # --- skip toggle ---
    if data.get("action") == "skip":
        result = db.toggle_skip_exercise(se_id)
        return jsonify(result)

    # --- complete toggle ---
    if data.get("action") == "complete":
        result = db.toggle_complete_exercise(se_id)
        return jsonify(result)

    return jsonify({"ok": True})


# ── POST /api/v1/sessions ─────────────────────────────────────────────────────

@bp.route("/sessions", methods=["POST"])
def create_session():
    data = request.get_json(force=True) or {}
    copy_from_id = data.get("copy_from_session_id")
    routine_id = data.get("routine_id") or data.get("my_set_id")

    # Validate inputs before writing anything
    if copy_from_id and db.get_session(int(copy_from_id)) is None:
        return _err("not_found", "source session not found", 404)
    if routine_id and not copy_from_id:
        if db.get_my_set(int(routine_id)) is None:
            return _err("not_found", "routine not found", 404)

    # Return 409 if today already has a session
    existing = db.get_today_session()
    if existing:
        return jsonify({
            "error": {"code": "conflict", "message": "今日のセッションはすでに存在します"},
            "session_id": existing["id"],
        }), 409

    today = _today()
    now_str = _now_jst_str()
    session_id = db.create_session(today, now_str, None, None)
    db.record_session_start(session_id)

    if copy_from_id:
        db.copy_exercises_to_session(int(copy_from_id), session_id, "full")
    elif routine_id:
        db.copy_my_set_to_session(int(routine_id), session_id)
    # else: blank session — no exercises added

    session, exercises = db.get_session_with_exercises(session_id)
    return jsonify({
        "session_id": session_id,
        "session": _serialize(dict(session)),
        "exercise_count": len(exercises),
    }), 201


# ── DELETE /api/v1/sessions/:id ───────────────────────────────────────────────

@bp.route("/sessions/<int:session_id>", methods=["DELETE"])
def delete_session(session_id: int):
    session = db.get_session(session_id)
    if session is None:
        return _err("not_found", "session not found", 404)
    db.delete_session(session_id)
    return jsonify({"ok": True, "deleted_id": session_id})


# ── POST /api/v1/sessions/:id/finish ─────────────────────────────────────────

@bp.route("/sessions/<int:session_id>/finish", methods=["POST"])
def finish_session(session_id: int):
    data = request.get_json(force=True) or {}
    post_notes = data.get("post_notes", "")
    session, exercises = db.get_session_with_exercises(session_id)
    if session is None:
        return _err("not_found", "session not found", 404)
    db.finish_session(session_id, post_notes)
    bw_row = db.get_latest_weight()
    body_weight = float(bw_row["weight_kg"]) if bw_row else 65.0
    advice_list, intensity, overload_tips = db.build_advice(
        dict(session), [dict(e) for e in exercises], body_weight
    )
    recalc = db.recalculate_all_exp(session_id)
    # reload finished session
    session_updated = db.get_session(session_id)
    category_exp = recalc.get("category_exp", {"上肢": 0, "下肢": 0, "体幹": 0})
    return jsonify({
        "session": _serialize(dict(session_updated)),
        "total_exp": recalc.get("session_total_exp", 0),
        "category_exp": category_exp,
        "intensity": intensity,
        "advice": _serialize(advice_list),
        "overload_tips": _serialize(overload_tips),
    })


# ── GET /api/v1/sessions/:id/analytics ───────────────────────────────────────

@bp.route("/sessions/<int:session_id>/analytics")
def get_session_analytics(session_id: int):
    data = db.get_session_analytics(session_id)
    if not data:
        return _err("not_found", "session not found", 404)
    return jsonify(_serialize(data))


# ── GET /api/v1/sessions/:id/advice ──────────────────────────────────────────

@bp.route("/sessions/<int:session_id>/advice")
def get_session_advice(session_id: int):
    session, exercises = db.get_session_with_exercises(session_id)
    if session is None:
        return _err("not_found", "session not found", 404)
    bw_row = db.get_latest_weight()
    body_weight = float(bw_row["weight_kg"]) if bw_row else 65.0
    advice_list, intensity, overload_tips = db.build_advice(
        dict(session), [dict(e) for e in exercises], body_weight
    )
    return jsonify({
        "advice": _serialize(advice_list),
        "intensity": intensity,
        "overload_tips": _serialize(overload_tips),
    })


# ── POST /api/v1/sessions/:id/exercises ──────────────────────────────────────

@bp.route("/sessions/<int:session_id>/exercises", methods=["POST"])
def add_session_exercise(session_id: int):
    data = request.get_json(force=True) or {}
    exercise_id = data.get("exercise_id")
    if not exercise_id:
        return _err("missing_field", "exercise_id required")
    result = db.add_exercise_to_session(session_id, int(exercise_id))
    if result is None:
        return _err("conflict", "exercise already in session or not found", 409)
    return jsonify({"exercise": _serialize(result)}), 201


# ── DELETE /api/v1/body-metrics/:date ────────────────────────────────────────

@bp.route("/body-metrics/<date_str>", methods=["DELETE"])
def delete_body_metric(date_str: str):
    db.delete_weight(date_str)
    return jsonify({"ok": True, "deleted_date": date_str})


# ── POST /api/v1/routines ─────────────────────────────────────────────────────

@bp.route("/routines", methods=["POST"])
def create_routine():
    data = request.get_json(force=True) or {}
    name = (data.get("name") or "").strip()
    if not name:
        return _err("missing_field", "name required")
    location = data.get("location", "gym")
    description = data.get("description", "")
    routine_id = db.create_my_set(name, description, location)
    routine, exercises = db.get_my_set_with_exercises(routine_id)
    return jsonify({"routine": _serialize(dict(routine)), "exercises": []}), 201


# ── PUT /api/v1/routines/:id ──────────────────────────────────────────────────

@bp.route("/routines/<int:routine_id>", methods=["PUT"])
def update_routine(routine_id: int):
    data = request.get_json(force=True) or {}
    routine = db.get_my_set(routine_id)
    if routine is None:
        return _err("not_found", "routine not found", 404)
    name = (data.get("name") or "").strip() or routine["name"]
    description = data.get("description", routine.get("description") or "")
    db.update_my_set(routine_id, name, description)
    updated, exercises = db.get_my_set_with_exercises(routine_id)
    return jsonify({"routine": _serialize(dict(updated)), "exercises": _serialize(list(exercises))})


# ── DELETE /api/v1/routines/:id ───────────────────────────────────────────────

@bp.route("/routines/<int:routine_id>", methods=["DELETE"])
def delete_routine(routine_id: int):
    routine = db.get_my_set(routine_id)
    if routine is None:
        return _err("not_found", "routine not found", 404)
    db.delete_my_set(routine_id)
    return jsonify({"ok": True, "deleted_id": routine_id})


# ── PUT /api/v1/schedule/:dow ─────────────────────────────────────────────────

@bp.route("/schedule/<int:dow>", methods=["PUT"])
def update_schedule_dow(dow: int):
    if dow not in range(7):
        return _err("invalid_value", "dow must be 0–6")
    data = request.get_json(force=True) or {}
    my_set_id = data.get("my_set_id")  # None → rest day
    location = data.get("location", "gym")
    notes = data.get("notes", "")
    db.update_weekly_schedule(dow, location, my_set_id, notes)
    schedule = db.get_weekly_schedule()
    return jsonify({"schedule": _serialize(list(schedule))})
