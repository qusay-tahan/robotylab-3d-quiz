import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import type {
  Json,
  Language,
  PublicQuestion,
} from '@/types/quiz';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type LocalizedPublicQuestion = Omit<
  PublicQuestion,
  'prompt_tr' | 'prompt_ar' | 'options_tr' | 'options_ar'
> & {
  prompt: string;
  options: Json | null;
};

function isLanguage(value: string): value is Language {
  return value === 'tr' || value === 'ar' || value === 'en';
}

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const sessionId = searchParams.get('session_id');
  const requestedLanguage = searchParams.get('lang') ?? 'tr';

  if (!sessionId || !UUID_PATTERN.test(sessionId)) {
    return NextResponse.json(
      { error: 'Geçerli bir session_id query parametresi gereklidir.' },
      { status: 400 },
    );
  }

  if (!isLanguage(requestedLanguage)) {
    return NextResponse.json(
      { error: "lang 'tr', 'ar' veya 'en' olmalıdır." },
      { status: 400 },
    );
  }

  const { data, error } = await supabaseAdmin
    .from('questions')
    .select(
      'id, session_id, order_index, type, time_limit_sec, is_final, prompt_tr, prompt_ar, options_tr, options_ar, media_url',
    )
    .eq('session_id', sessionId)
    .order('order_index', { ascending: true });

  if (error) {
    console.error('Failed to load quiz questions.', error);
    return NextResponse.json(
      { error: 'Sorular yüklenemedi.' },
      { status: 500 },
    );
  }

  const questions: PublicQuestion[] = data ?? [];
  const publicQuestions: LocalizedPublicQuestion[] = questions.map(
    (question) => {
      const useArabic = requestedLanguage === 'ar';
      const prompt =
        useArabic && question.prompt_ar.trim()
          ? question.prompt_ar
          : question.prompt_tr;
      const options = useArabic
        ? question.options_ar ?? question.options_tr
        : question.options_tr;

      return {
        id: question.id,
        session_id: question.session_id,
        order_index: question.order_index,
        type: question.type,
        time_limit_sec: question.time_limit_sec,
        is_final: question.is_final,
        media_url: question.media_url,
        prompt,
        options,
      };
    },
  );

  return NextResponse.json({ questions: publicQuestions });
}
