import { NextRequest, NextResponse } from 'next/server';
import { calculateScore } from '@/lib/scoring';
import { supabaseAdmin } from '@/lib/supabase';
import type { Json, Language, Participant, Question } from '@/types/quiz';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_POSTGRES_INT = 2_147_483_647;

type ParticipantStats = Pick<
  Participant,
  'total_score' | 'correct_count' | 'total_time_ms'
>;

type QuestionForAnswer = Pick<
  Question,
  | 'correct_answer'
  | 'explanation_tr'
  | 'explanation_ar'
  | 'time_limit_sec'
  | 'is_final'
>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isJson(value: unknown): value is Json {
  if (
    value === null ||
    typeof value === 'string' ||
    typeof value === 'boolean'
  ) {
    return true;
  }

  if (typeof value === 'number') {
    return Number.isFinite(value);
  }

  if (Array.isArray(value)) {
    return value.every(isJson);
  }

  if (isRecord(value)) {
    return Object.values(value).every(isJson);
  }

  return false;
}

function areJsonEqual(left: Json, right: Json): boolean {
  if (left === right) {
    return true;
  }

  if (Array.isArray(left) || Array.isArray(right)) {
    return (
      Array.isArray(left) &&
      Array.isArray(right) &&
      left.length === right.length &&
      left.every((value, index) => areJsonEqual(value, right[index]))
    );
  }

  if (
    typeof left === 'object' &&
    left !== null &&
    typeof right === 'object' &&
    right !== null
  ) {
    const leftKeys = Object.keys(left);
    const rightKeys = Object.keys(right);

    return (
      leftKeys.length === rightKeys.length &&
      leftKeys.every(
        (key) =>
          Object.prototype.hasOwnProperty.call(right, key) &&
          areJsonEqual(left[key] as Json, right[key] as Json),
      )
    );
  }

  return false;
}

async function incrementParticipantStats(
  participantId: string,
  scoreEarned: number,
  isCorrect: boolean,
  timeTakenMs: number,
): Promise<'updated' | 'missing' | 'failed'> {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const { data: current, error: readError } = await supabaseAdmin
      .from('participants')
      .select('total_score, correct_count, total_time_ms')
      .eq('id', participantId)
      .maybeSingle();

    if (readError) {
      console.error('Failed to read participant score totals.', readError);
      return 'failed';
    }

    if (!current) {
      return 'missing';
    }

    const currentStats: ParticipantStats = current;
    const { data: updated, error: updateError } = await supabaseAdmin
      .from('participants')
      .update({
        total_score: currentStats.total_score + scoreEarned,
        correct_count: currentStats.correct_count + Number(isCorrect),
        total_time_ms: currentStats.total_time_ms + timeTakenMs,
      })
      .eq('id', participantId)
      .eq('total_score', currentStats.total_score)
      .eq('correct_count', currentStats.correct_count)
      .eq('total_time_ms', currentStats.total_time_ms)
      .select('id')
      .maybeSingle();

    if (updateError) {
      console.error('Failed to update participant score totals.', updateError);
      return 'failed';
    }

    if (updated) {
      return 'updated';
    }
  }

  return 'failed';
}

export async function POST(request: NextRequest) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'İstek gövdesi geçerli bir JSON olmalıdır.' },
      { status: 400 },
    );
  }

  if (!isRecord(body)) {
    return NextResponse.json(
      { error: 'İstek gövdesi bir JSON nesnesi olmalıdır.' },
      { status: 400 },
    );
  }

  const {
    session_id: sessionId,
    participant_id: participantId,
    question_id: questionId,
    submitted_answer: submittedAnswer,
    time_taken_ms: timeTakenMs,
  } = body;

  if (
    typeof sessionId !== 'string' ||
    !UUID_PATTERN.test(sessionId) ||
    typeof participantId !== 'string' ||
    !UUID_PATTERN.test(participantId) ||
    typeof questionId !== 'string' ||
    !UUID_PATTERN.test(questionId)
  ) {
    return NextResponse.json(
      { error: 'Geçerli session_id, participant_id ve question_id gereklidir.' },
      { status: 400 },
    );
  }

  if (!('submitted_answer' in body) || !isJson(submittedAnswer)) {
    return NextResponse.json(
      { error: 'submitted_answer geçerli bir JSON değeri olmalıdır.' },
      { status: 400 },
    );
  }

  if (
    typeof timeTakenMs !== 'number' ||
    !Number.isSafeInteger(timeTakenMs) ||
    timeTakenMs < 0 ||
    timeTakenMs > MAX_POSTGRES_INT
  ) {
    return NextResponse.json(
      { error: 'time_taken_ms sıfır veya daha büyük bir tam sayı olmalıdır.' },
      { status: 400 },
    );
  }

  const { data: participantData, error: participantError } = await supabaseAdmin
    .from('participants')
    .select('language')
    .eq('id', participantId)
    .eq('session_id', sessionId)
    .maybeSingle();

  if (participantError) {
    console.error('Failed to look up quiz participant.', participantError);
    return NextResponse.json(
      { error: 'Katılımcı kontrol edilemedi.' },
      { status: 500 },
    );
  }

  if (!participantData) {
    return NextResponse.json(
      { error: 'Bu oturumda katılımcı bulunamadı.' },
      { status: 404 },
    );
  }

  const participant: Pick<Participant, 'language'> = participantData;
  const { data: questionData, error: questionError } = await supabaseAdmin
    .from('questions')
    .select(
      'correct_answer, explanation_tr, explanation_ar, time_limit_sec, is_final',
    )
    .eq('id', questionId)
    .eq('session_id', sessionId)
    .maybeSingle();

  if (questionError) {
    console.error('Failed to load quiz question for answer checking.', questionError);
    return NextResponse.json(
      { error: 'Soru kontrol edilemedi.' },
      { status: 500 },
    );
  }

  if (!questionData) {
    return NextResponse.json(
      { error: 'Bu oturumda soru bulunamadı.' },
      { status: 404 },
    );
  }

  const question: QuestionForAnswer = questionData;

  if (question.time_limit_sec <= 0) {
    console.error('Question has an invalid time limit.', { questionId });
    return NextResponse.json(
      { error: 'Soru zaman sınırı geçersiz.' },
      { status: 500 },
    );
  }

  const isCorrect = areJsonEqual(question.correct_answer, submittedAnswer);
  const remainingSec =
    question.time_limit_sec - timeTakenMs / 1000;
  const scoreEarned = calculateScore({
    isCorrect,
    remainingSec,
    timeLimitSec: question.time_limit_sec,
    isFinal: question.is_final,
  });

  const { error: answerError } = await supabaseAdmin.from('answers').insert({
    session_id: sessionId,
    participant_id: participantId,
    question_id: questionId,
    submitted_answer: submittedAnswer,
    is_correct: isCorrect,
    time_taken_ms: timeTakenMs,
    score_earned: scoreEarned,
  });

  if (answerError) {
    if (answerError.code === '23505') {
      return NextResponse.json(
        { error: 'Bu katılımcı bu soruyu daha önce yanıtladı.' },
        { status: 409 },
      );
    }

    console.error('Failed to save quiz answer.', answerError);
    return NextResponse.json(
      { error: 'Yanıt kaydedilemedi.' },
      { status: 500 },
    );
  }

  const statsUpdate = await incrementParticipantStats(
    participantId,
    scoreEarned,
    isCorrect,
    timeTakenMs,
  );

  if (statsUpdate !== 'updated') {
    return NextResponse.json(
      {
        error:
          'Yanıt kaydedildi ancak katılımcı puanları güncellenemedi. Yönetici desteği alın.',
      },
      { status: 500 },
    );
  }

  const explanation =
    participant.language === 'ar'
      ? question.explanation_ar ?? question.explanation_tr
      : question.explanation_tr;

  return NextResponse.json({
    is_correct: isCorrect,
    score_earned: scoreEarned,
    correct_answer: question.correct_answer,
    explanation,
  });
}
