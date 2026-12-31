// Types derived from docs/api_v1_spec.md and api/v1.py

export interface ApiError {
  error: { code: string; message: string };
}

// /api/v1/home — stats from db.get_dashboard_stats()
export interface HomeStats {
  week_count: number;
  total_sessions: number;
  total_exp: number;
  streak_weeks: number;
  week_exp: number;
  month_exp: number;
  today_exp: number;
  recent_sessions?: SessionSummary[];
}

export interface TodayInfo {
  date: string;
  status: "rest" | "planned" | "in_progress" | "completed";
  session_id: number | null;
  plan: Record<string, unknown> | null;
  schedule: Record<string, unknown> | null;
}

export interface ExpTrendItem {
  session_date: string;
  day_of_week: string;
  total_exp: number;
}

export interface ExpHistoryItem {
  date: string;        // "M/D" format
  exp: number;
  is_training: boolean;
  is_today: boolean;
}

export interface WeightTrendItem {
  logged_date: string;
  weight_kg: number;
}

export interface HomeResponse {
  stats: HomeStats;
  today: TodayInfo;
  latest_weight: { logged_date: string; weight_kg: number } | null;
  exp_trend: ExpTrendItem[];
  exp_history_30d: ExpHistoryItem[];
  rest_since_hours: number | null;
  recommended_interval_hours: number | null;
  next_training_label: string | null;
  weight_trend: WeightTrendItem[];
}

// /api/v1/sessions
export interface SessionSummary {
  id: number;
  session_date: string;
  day_of_week: string;
  total_exp: number;
  exercise_count: number;
}

export interface SessionsResponse {
  sessions: SessionSummary[];
}

// /api/v1/sessions/:id
export interface Session {
  id: number;
  session_date: string;
  total_exp: number;
  finished_at: string | null;
}

export interface SessionExercise {
  id: number;
  exercise_id: number;
  exercise_name: string;
  body_part: string;
  weight_setting: number | null;
  reps: number;
  set1_completed: boolean;
  set2_completed: boolean;
  set3_completed: boolean;
  set4_completed?: boolean;
  set5_completed?: boolean;
  set6_completed?: boolean;
  exp_earned: number;
  load_mode: "high" | "low";
  bar_weight: number | null;
  completed?: boolean;
  skipped?: boolean;
  unilateral_type?: string | null;
  prev_weight?: number | null;
  prev_reps?: number | null;
  prev_sets?: number | null;
  prev_mode?: string | null;
  cardio_subtype?: "treadmill" | "bike" | null;
  cardio_duration_min?: number | null;
  cardio_incline?: number | null;
  cardio_rpm?: number | null;
  cardio_calories?: number | null;
}

export interface CategoryExp {
  上肢: number;
  下肢: number;
  体幹: number;
  有酸素?: number;
}

export interface SessionDetailResponse {
  session: Session;
  exercises: SessionExercise[];
  category_exp: CategoryExp;
  body_weight: number;
}

export interface ToggleSetResult {
  set_num: number;
  completed: boolean;
  exp_earned: number;
  session_total_exp: number;
  category_exp: CategoryExp;
  lvup_high: boolean;
  lvup_low: boolean;
  exercise_id: number;
}

// /api/v1/exercises
export interface ExerciseMaster {
  id: number;
  name: string;
  body_part: string;
  one_rep_max: number | null;
  high_load_weight?: number | null;
  has_log_data?: boolean;
}

export interface ExercisesResponse {
  exercises: ExerciseMaster[];
}

// /api/v1/exercises/:id
export interface ExerciseQuickData {
  exercise: ExerciseMaster;
  recent_sessions: Array<{
    session_date: string;
    weight: number | null;
    sets_done: number;
  }>;
}

// /api/v1/exercises/:id/progress
export interface ExerciseProgressHistory {
  session_date: string;
  one_rep_max: number | null;
  exp_earned: number;
}

export interface ExerciseProgressResponse {
  exercise: ExerciseMaster;
  history: ExerciseProgressHistory[];
}

// /api/v1/routines
export interface RoutineSummary {
  id: number;
  name: string;
  location: string;
  exercise_count: number;
}

export interface RoutinesResponse {
  routines: RoutineSummary[];
}

// /api/v1/routines/:id
export interface RoutineExercise {
  id: number;
  exercise_id: number;
  exercise_name: string;
  body_part?: string;
}

export interface RoutineDetailResponse {
  routine: RoutineSummary;
  exercises: RoutineExercise[];
}

// /api/v1/schedule
export interface ScheduleDay {
  day_of_week: number;
  location: string | null;
  my_set_id: number | null;
  my_set_name: string | null;
}

export interface ScheduleResponse {
  schedule: ScheduleDay[];
}

// /api/v1/sessions/:id/analytics
export interface ExerciseGrowthItem {
  name: string;
  body_part: string;
  primary_muscle: string;
  current_weight: number | null;
  current_reps: number | null;
  done_sets: number;
  exp_earned: number;
  prev_weight: number | null;
  prev_reps: number | null;
  prev_sets: number | null;
  delta_weight: number | null;
  delta_reps: number | null;
  delta_sets: number | null;
}

export interface SessionAnalytics {
  exp_history: { date: string; exp: number; is_training: boolean }[];
  volume: {
    cat_exp: CategoryExp;
    muscle_exp_list: { name: string; exp: number; pct: number; body_part: string }[];
    purpose: string;
  };
  exercise_growth: ExerciseGrowthItem[];
  weekly_stats: {
    sessions_count: number;
    total_exp: number;
    cat_exp: CategoryExp;
  };
  recommended_muscles: string[];
  recommended_exercises: { muscle_group: string; name: string; primary_muscle: string }[];
  next_training_date: string;
  next_training_day_name: string;
  next_training_label: string;
  rest_hours: number;
}

// /api/v1/body-metrics
export interface BodyMetricsResponse {
  latest: { logged_date: string; weight_kg: number } | null;
  trend: WeightTrendItem[];
}
