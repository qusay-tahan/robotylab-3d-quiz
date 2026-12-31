import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import type { Language, Participant } from '@/types/quiz';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isLanguage(value: unknown): value is Language {
  return value === 'tr' || value === 'ar' || value === 'en';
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

  const { session_id, display_name, avatar_id, language } = body;

  if (typeof session_id !== 'string' || !UUID_PATTERN.test(session_id)) {
    return NextResponse.json(
      { error: 'Geçerli bir session_id gereklidir.' },
      { status: 400 },
    );
  }

  if (typeof display_name !== 'string' || !display_name.trim()) {
    return NextResponse.json(
      { error: 'display_name boş olmayan bir metin olmalıdır.' },
      { status: 400 },
    );
  }

  if (!('avatar_id' in body) || (avatar_id !== null && typeof avatar_id !== 'string')) {
    return NextResponse.json(
      { error: 'avatar_id bir metin veya null olmalıdır.' },
      { status: 400 },
    );
  }

  if (!isLanguage(language)) {
    return NextResponse.json(
      { error: "language 'tr', 'ar' veya 'en' olmalıdır." },
      { status: 400 },
    );
  }

  const { data: session, error: sessionError } = await supabaseAdmin
    .from('sessions')
    .select('id')
    .eq('id', session_id)
    .eq('is_active', true)
    .maybeSingle();

  if (sessionError) {
    console.error('Failed to look up active quiz session.', sessionError);
    return NextResponse.json(
      { error: 'Oturum kontrol edilemedi.' },
      { status: 500 },
    );
  }

  if (!session) {
    return NextResponse.json(
      { error: 'Aktif oturum bulunamadı.' },
      { status: 404 },
    );
  }

  const { data, error } = await supabaseAdmin
    .from('participants')
    .insert({
      session_id,
      display_name: display_name.trim(),
      avatar_id: typeof avatar_id === 'string' ? avatar_id.trim() || null : null,
      language,
    })
    .select(
      'id, session_id, display_name, avatar_id, language, total_score, correct_count, total_time_ms, created_at',
    )
    .single();

  if (error) {
    console.error('Failed to create quiz participant.', error);
    return NextResponse.json(
      { error: 'Katılımcı kaydı oluşturulamadı.' },
      { status: 500 },
    );
  }

  const participant: Participant = data;
  return NextResponse.json({ participant }, { status: 201 });
}
