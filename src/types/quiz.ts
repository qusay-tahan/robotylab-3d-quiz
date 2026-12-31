export type Language = 'tr' | 'ar' | 'en';

export type QuestionType = 'image_choice' | 'true_false' | 'multiple_choice';

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Session {
  id: string;
  title: string;
  is_active: boolean;
  created_at: string;
}

export interface Participant {
  id: string;
  session_id: string;
  display_name: string;
  avatar_id: string | null;
  language: Language;
  total_score: number;
  correct_count: number;
  total_time_ms: number;
  created_at: string;
}

export interface Question {
  id: string;
  session_id: string;
  order_index: number;
  type: QuestionType;
  time_limit_sec: number;
  is_final: boolean;
  prompt_tr: string;
  prompt_ar: string;
  options_tr: Json | null;
  options_ar: Json | null;
  correct_answer: Json;
  explanation_tr: string | null;
  explanation_ar: string | null;
  media_url: string | null;
}

export type PublicQuestion = Omit<
  Question,
  'correct_answer' | 'explanation_tr' | 'explanation_ar'
>;

export interface Answer {
  id: string;
  session_id: string;
  participant_id: string;
  question_id: string;
  submitted_answer: Json;
  is_correct: boolean;
  time_taken_ms: number;
  score_earned: number;
  created_at: string;
}

export interface LeaderboardEntry {
  rank: number;
  participant_id: string;
  display_name: string;
  avatar_id: string | null;
  total_score: number;
  correct_count: number;
  total_time_ms: number;
  title: string;
}
