-- STRIDE Gym Tracker migration
-- Additive only: does not drop or alter existing STRIDE tables.

CREATE TABLE IF NOT EXISTS public.gym_routines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  day_of_week SMALLINT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  name TEXT NOT NULL DEFAULT 'Workout',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, day_of_week)
);

CREATE TABLE IF NOT EXISTS public.gym_exercises (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  routine_id UUID NOT NULL REFERENCES public.gym_routines(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  muscle_group TEXT NOT NULL DEFAULT 'Other',
  target_sets INTEGER NOT NULL DEFAULT 3 CHECK (target_sets > 0),
  target_reps INTEGER NOT NULL DEFAULT 10 CHECK (target_reps > 0),
  target_weight_kg NUMERIC(8,2) NOT NULL DEFAULT 0 CHECK (target_weight_kg >= 0),
  sort_order INTEGER NOT NULL DEFAULT 0,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.gym_workout_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  routine_id UUID REFERENCES public.gym_routines(id) ON DELETE SET NULL,
  exercise_id UUID REFERENCES public.gym_exercises(id) ON DELETE SET NULL,
  exercise_name TEXT NOT NULL,
  muscle_group TEXT NOT NULL DEFAULT 'Other',
  workout_date DATE NOT NULL,
  completed BOOLEAN NOT NULL DEFAULT TRUE,
  sets JSONB NOT NULL DEFAULT '[]'::jsonb,
  volume_kg NUMERIC(12,2) NOT NULL DEFAULT 0,
  best_weight_kg NUMERIC(8,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, exercise_id, workout_date)
);

CREATE INDEX IF NOT EXISTS gym_routines_user_day_idx
  ON public.gym_routines(user_id, day_of_week);
CREATE INDEX IF NOT EXISTS gym_exercises_user_routine_idx
  ON public.gym_exercises(user_id, routine_id, active, sort_order);
CREATE INDEX IF NOT EXISTS gym_logs_user_date_idx
  ON public.gym_workout_logs(user_id, workout_date DESC);
CREATE INDEX IF NOT EXISTS gym_logs_user_exercise_idx
  ON public.gym_workout_logs(user_id, exercise_id, workout_date DESC);

ALTER TABLE public.gym_routines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gym_exercises ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gym_workout_logs ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.gym_routines TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.gym_exercises TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.gym_workout_logs TO authenticated;

DROP POLICY IF EXISTS "gym_routines_own" ON public.gym_routines;
CREATE POLICY "gym_routines_own" ON public.gym_routines
  FOR ALL USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "gym_exercises_own" ON public.gym_exercises;
CREATE POLICY "gym_exercises_own" ON public.gym_exercises
  FOR ALL USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "gym_workout_logs_own" ON public.gym_workout_logs;
CREATE POLICY "gym_workout_logs_own" ON public.gym_workout_logs
  FOR ALL USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
