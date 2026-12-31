CREATE TABLE public.sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.participants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL,
  avatar_id TEXT,
  language TEXT NOT NULL CHECK (language IN ('tr', 'ar', 'en')),
  total_score INT NOT NULL DEFAULT 0,
  correct_count INT NOT NULL DEFAULT 0,
  total_time_ms INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
  order_index INT NOT NULL,
  type TEXT NOT NULL,
  time_limit_sec INT NOT NULL,
  is_final BOOLEAN NOT NULL DEFAULT false,
  prompt_tr TEXT NOT NULL,
  prompt_ar TEXT NOT NULL,
  options_tr JSONB,
  options_ar JSONB,
  correct_answer JSONB NOT NULL,
  explanation_tr TEXT,
  explanation_ar TEXT,
  media_url TEXT,
  UNIQUE (session_id, order_index)
);

CREATE TABLE public.answers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
  participant_id UUID NOT NULL REFERENCES public.participants(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  submitted_answer JSONB NOT NULL,
  is_correct BOOLEAN NOT NULL,
  time_taken_ms INT NOT NULL,
  score_earned INT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (session_id, participant_id, question_id)
);

CREATE INDEX participants_session_id_idx ON public.participants(session_id);
CREATE INDEX questions_session_order_idx ON public.questions(session_id, order_index);
CREATE INDEX answers_session_id_idx ON public.answers(session_id);
CREATE INDEX answers_participant_id_idx ON public.answers(participant_id);
CREATE INDEX answers_question_id_idx ON public.answers(question_id);
