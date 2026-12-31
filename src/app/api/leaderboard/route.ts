import { NextRequest, NextResponse } from 'next/server';
import { getTitleByCorrectCount } from '@/lib/scoring';
import { supabaseAdmin } from '@/lib/supabase';
import type { LeaderboardEntry, Participant } from '@/types/quiz';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type LeaderboardParticipant = Pick<
  Participant,
  | 'id'
  | 'display_name'
  | 'avatar_id'
  | 'language'
  | 'total_score'
  | 'correct_count'
  | 'total_time_ms'
>;

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const sessionId = searchParams.get('session_id');
  const participantId = searchParams.get('participant_id');

  if (!sessionId || !UUID_PATTERN.test(sessionId)) {
    return NextResponse.json(
      { error: 'Geçerli bir session_id query parametresi gereklidir.' },
      { status: 400 },
    );
  }

  if (participantId !== null && !UUID_PATTERN.test(participantId)) {
    return NextResponse.json(
      { error: 'participant_id geçerli bir UUID olmalıdır.' },
      { status: 400 },
    );
  }

  const { data, error } = await supabaseAdmin
    .from('participants')
    .select(
      'id, display_name, avatar_id, language, total_score, correct_count, total_time_ms',
    )
    .eq('session_id', sessionId)
    .order('total_score', { ascending: false })
    .order('correct_count', { ascending: false })
    .order('total_time_ms', { ascending: true });

  if (error) {
    console.error('Failed to load quiz leaderboard.', error);
    return NextResponse.json(
      { error: 'Sıralama tablosu yüklenemedi.' },
      { status: 500 },
    );
  }

  const participants: LeaderboardParticipant[] = data ?? [];
  const leaderboard: LeaderboardEntry[] = participants.map(
    (participant, index) => ({
      rank: index + 1,
      participant_id: participant.id,
      display_name: participant.display_name,
      avatar_id: participant.avatar_id,
      total_score: participant.total_score,
      correct_count: participant.correct_count,
      total_time_ms: participant.total_time_ms,
      title: getTitleByCorrectCount(
        participant.correct_count,
        participant.language,
      ),
    }),
  );

  if (participantId !== null) {
    const me =
      leaderboard.find((entry) => entry.participant_id === participantId) ??
      null;
    return NextResponse.json({ leaderboard, me });
  }

  return NextResponse.json({ leaderboard });
}
