import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

interface QueryResult {
  data: unknown;
  error: { code?: string; message?: string } | null;
}

interface QueryCall {
  table: string;
  method: string;
  args: unknown[];
}

interface QueryBuilder extends PromiseLike<QueryResult> {
  select: (columns: string) => QueryBuilder;
  eq: (column: string, value: unknown) => QueryBuilder;
  order: (
    column: string,
    options: { ascending: boolean },
  ) => QueryBuilder;
  insert: (values: unknown) => QueryBuilder;
  update: (values: unknown) => QueryBuilder;
  single: () => Promise<QueryResult>;
  maybeSingle: () => Promise<QueryResult>;
}

const supabaseMock = vi.hoisted(() => ({
  from: vi.fn(),
  results: [] as QueryResult[],
  calls: [] as QueryCall[],
}));

vi.mock('@/lib/supabase', () => ({
  supabaseAdmin: { from: supabaseMock.from },
}));

import { POST as join } from '@/app/api/join/route';
import { POST as answer } from '@/app/api/answer/route';
import { GET as leaderboard } from '@/app/api/leaderboard/route';
import { GET as questions } from '@/app/api/questions/route';

const SESSION_ID = 'a1111111-1111-4111-8111-111111111111';
const PARTICIPANT_ID = 'c1111111-1111-4111-8111-111111111111';
const QUESTION_ID = 'b1111111-1111-4111-8111-111111111111';
const OTHER_PARTICIPANT_ID = 'c2222222-2222-4222-8222-222222222222';

function createQueryBuilder(
  table: string,
  result: QueryResult,
): QueryBuilder {
  const builder = {} as QueryBuilder;
  const chain = (method: string) =>
    (...args: unknown[]): QueryBuilder => {
      supabaseMock.calls.push({ table, method, args });
      return builder;
    };

  builder.select = vi.fn(chain('select'));
  builder.eq = vi.fn(chain('eq'));
  builder.order = vi.fn(chain('order'));
  builder.insert = vi.fn(chain('insert'));
  builder.update = vi.fn(chain('update'));
  builder.single = vi.fn(async () => result);
  builder.maybeSingle = vi.fn(async () => result);
  builder.then = (onFulfilled, onRejected) =>
    Promise.resolve(result).then(onFulfilled, onRejected);

  return builder;
}

function queueResults(...results: QueryResult[]) {
  supabaseMock.results.push(...results);
  supabaseMock.from.mockImplementation((table: string) => {
    const result = supabaseMock.results.shift();
    if (!result) {
      throw new Error(`No mock Supabase result queued for ${table}.`);
    }
    return createQueryBuilder(table, result);
  });
}

function result(data: unknown, error: QueryResult['error'] = null): QueryResult {
  return { data, error };
}

function jsonRequest(url: string, body: unknown): NextRequest {
  return new NextRequest(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  supabaseMock.results.length = 0;
  supabaseMock.calls.length = 0;
  supabaseMock.from.mockReset();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('GET /api/questions', () => {
  it('rejects a missing session id without querying Supabase', async () => {
    const response = await questions(
      new NextRequest('http://localhost/api/questions'),
    );

    expect(response.status).toBe(400);
    expect(supabaseMock.from).not.toHaveBeenCalled();
  });

  it('localizes English to Turkish and excludes answer data', async () => {
    queueResults(
      result([
        {
          id: QUESTION_ID,
          session_id: SESSION_ID,
          order_index: 1,
          type: 'image_choice',
          time_limit_sec: 20,
          is_final: false,
          prompt_tr: 'Türkçe soru',
          prompt_ar: 'سؤال عربي',
          options_tr: [{ id: 'cube', text: 'Küp' }],
          options_ar: [{ id: 'cube', text: 'مكعب' }],
          correct_answer: 'must not be returned',
          explanation_tr: 'must not be returned',
          explanation_ar: 'must not be returned',
          media_url: null,
        },
      ]),
    );

    const response = await questions(
      new NextRequest(
        `http://localhost/api/questions?session_id=${SESSION_ID}&lang=en`,
      ),
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.questions[0]).toMatchObject({
      id: QUESTION_ID,
      prompt: 'Türkçe soru',
      options: [{ id: 'cube', text: 'Küp' }],
    });
    expect(body.questions[0]).not.toHaveProperty('correct_answer');
    expect(body.questions[0]).not.toHaveProperty('explanation_tr');
    expect(body.questions[0]).not.toHaveProperty('explanation_ar');

    const selectCall = supabaseMock.calls.find(
      (call) => call.table === 'questions' && call.method === 'select',
    );
    expect(selectCall?.args[0]).not.toMatch(/correct_answer|explanation/);
  });
});

describe('POST /api/join', () => {
  it('rejects an invalid language', async () => {
    const response = await join(
      jsonRequest('http://localhost/api/join', {
        session_id: SESSION_ID,
        display_name: 'Ada',
        avatar_id: null,
        language: 'fr',
      }),
    );

    expect(response.status).toBe(400);
    expect(supabaseMock.from).not.toHaveBeenCalled();
  });

  it('returns 404 when the session is not active', async () => {
    queueResults(result(null));

    const response = await join(
      jsonRequest('http://localhost/api/join', {
        session_id: SESSION_ID,
        display_name: 'Ada',
        avatar_id: null,
        language: 'tr',
      }),
    );

    expect(response.status).toBe(404);
    expect(supabaseMock.from).toHaveBeenCalledTimes(1);
  });

  it('creates a participant in an active session', async () => {
    const participant = {
      id: PARTICIPANT_ID,
      session_id: SESSION_ID,
      display_name: 'Ada',
      avatar_id: null,
      language: 'tr',
      total_score: 0,
      correct_count: 0,
      total_time_ms: 0,
      created_at: '2026-12-31T00:00:00Z',
    };
    queueResults(result({ id: SESSION_ID }), result(participant));

    const response = await join(
      jsonRequest('http://localhost/api/join', {
        session_id: SESSION_ID,
        display_name: ' Ada ',
        avatar_id: null,
        language: 'tr',
      }),
    );
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(body.participant).toEqual(participant);
  });
});

describe('POST /api/answer', () => {
  const answerBody = {
    session_id: SESSION_ID,
    participant_id: PARTICIPANT_ID,
    question_id: QUESTION_ID,
    submitted_answer: { option: 'cube', values: [1, 2] },
    time_taken_ms: 2500,
  };

  it('rejects a negative elapsed time', async () => {
    const response = await answer(
      jsonRequest('http://localhost/api/answer', {
        ...answerBody,
        time_taken_ms: -1,
      }),
    );

    expect(response.status).toBe(400);
    expect(supabaseMock.from).not.toHaveBeenCalled();
  });

  it('compares JSON objects independent of key order and records the score', async () => {
    queueResults(
      result({ language: 'tr' }),
      result({
        correct_answer: { values: [1, 2], option: 'cube' },
        explanation_tr: 'Doğru cevap.',
        explanation_ar: 'إجابة صحيحة.',
        time_limit_sec: 20,
        is_final: false,
      }),
      result(null),
      result({ total_score: 0, correct_count: 0, total_time_ms: 0 }),
      result({ id: PARTICIPANT_ID }),
    );

    const response = await answer(
      jsonRequest('http://localhost/api/answer', answerBody),
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toEqual({
      is_correct: true,
      score_earned: 118,
      correct_answer: { values: [1, 2], option: 'cube' },
      explanation: 'Doğru cevap.',
    });
    expect(supabaseMock.from).toHaveBeenCalledWith('answers');
  });

  it('returns 409 when the answer violates the unique constraint', async () => {
    queueResults(
      result({ language: 'tr' }),
      result({
        correct_answer: answerBody.submitted_answer,
        explanation_tr: null,
        explanation_ar: null,
        time_limit_sec: 20,
        is_final: false,
      }),
      result(null, { code: '23505', message: 'duplicate answer' }),
    );

    const response = await answer(
      jsonRequest('http://localhost/api/answer', answerBody),
    );

    expect(response.status).toBe(409);
    expect(supabaseMock.from).toHaveBeenCalledTimes(3);
  });

  it('keeps a correct answer but awards zero points after time expires', async () => {
    queueResults(
      result({ language: 'ar' }),
      result({
        correct_answer: answerBody.submitted_answer,
        explanation_tr: 'Türkçe açıklama.',
        explanation_ar: null,
        time_limit_sec: 20,
        is_final: false,
      }),
      result(null),
      result({ total_score: 0, correct_count: 0, total_time_ms: 0 }),
      result({ id: PARTICIPANT_ID }),
    );

    const response = await answer(
      jsonRequest('http://localhost/api/answer', {
        ...answerBody,
        time_taken_ms: 20_001,
      }),
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.is_correct).toBe(true);
    expect(body.score_earned).toBe(0);
    expect(body.explanation).toBe('Türkçe açıklama.');
  });
});

describe('GET /api/leaderboard', () => {
  it('returns sorted ranks, localized titles, and the requested participant', async () => {
    queueResults(
      result([
        {
          id: PARTICIPANT_ID,
          display_name: 'Ada',
          avatar_id: null,
          language: 'tr',
          total_score: 500,
          correct_count: 9,
          total_time_ms: 4000,
        },
        {
          id: OTHER_PARTICIPANT_ID,
          display_name: 'Omar',
          avatar_id: 'robot',
          language: 'ar',
          total_score: 400,
          correct_count: 6,
          total_time_ms: 3000,
        },
      ]),
    );

    const response = await leaderboard(
      new NextRequest(
        `http://localhost/api/leaderboard?session_id=${SESSION_ID}&participant_id=${OTHER_PARTICIPANT_ID}`,
      ),
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.leaderboard.map((entry: { rank: number }) => entry.rank)).toEqual([
      1, 2,
    ]);
    expect(body.me).toMatchObject({
      participant_id: OTHER_PARTICIPANT_ID,
      title: 'مصمم شاب',
    });
    expect(
      supabaseMock.calls
        .filter((call) => call.method === 'order')
        .map((call) => call.args),
    ).toEqual([
      ['total_score', { ascending: false }],
      ['correct_count', { ascending: false }],
      ['total_time_ms', { ascending: true }],
    ]);
  });
});
