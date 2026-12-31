INSERT INTO public.sessions (id, title, is_active)
VALUES ('a1111111-1111-4111-8111-111111111111', 'RobotyLab 3D Quiz - Test Oturumu', true);

INSERT INTO public.questions (
  id, session_id, order_index, type, time_limit_sec, is_final,
  prompt_tr, prompt_ar, options_tr, options_ar, correct_answer,
  explanation_tr, explanation_ar, media_url
)
VALUES
(
  'b1111111-1111-4111-8111-111111111111',
  'a1111111-1111-4111-8111-111111111111',
  1,
  'image_choice',
  20,
  false,
  'Bu görselde hangi geometrik şekil gösteriliyor?',
  'ما الشكل الهندسي الظاهر في هذه الصورة؟',
  '[{"id":"cube","text":"Küp"},{"id":"sphere","text":"Küre"},{"id":"cone","text":"Koni"}]'::jsonb,
  '[{"id":"cube","text":"مكعب"},{"id":"sphere","text":"كرة"},{"id":"cone","text":"مخروط"}]'::jsonb,
  '"cube"'::jsonb,
  'Görseldeki şekil bir küptür.',
  'الشكل الظاهر في الصورة هو مكعب.',
  'https://placehold.co/600x400/png?text=3D+Cube'
),
(
  'b2222222-2222-4222-8222-222222222222',
  'a1111111-1111-4111-8111-111111111111',
  2,
  'true_false',
  15,
  false,
  'Bir küpün 6 yüzü vardır. Doğru mu, yanlış mı?',
  'للمكعب 6 أوجه. صح أم خطأ؟',
  '[{"id":"true","text":"Doğru"},{"id":"false","text":"Yanlış"}]'::jsonb,
  '[{"id":"true","text":"صح"},{"id":"false","text":"خطأ"}]'::jsonb,
  '"true"'::jsonb,
  'Bir küpün eşit büyüklükte 6 kare yüzü vardır.',
  'للمكعب ستة أوجه مربعة متساوية.',
  NULL
),
(
  'b3333333-3333-4333-8333-333333333333',
  'a1111111-1111-4111-8111-111111111111',
  3,
  'multiple_choice',
  30,
  true,
  'Bir 3D modelde x, y ve z eksenleri neyi temsil eder?',
  'ماذا تمثل المحاور x وy وz في نموذج ثلاثي الأبعاد؟',
  '[{"id":"dimensions","text":"Genişlik, yükseklik ve derinlik"},{"id":"colors","text":"Kırmızı, yeşil ve mavi"},{"id":"angles","text":"Üç farklı açı"}]'::jsonb,
  '[{"id":"dimensions","text":"العرض والارتفاع والعمق"},{"id":"colors","text":"الأحمر والأخضر والأزرق"},{"id":"angles","text":"ثلاث زوايا مختلفة"}]'::jsonb,
  '"dimensions"'::jsonb,
  'Üç eksen, üç boyuttaki konum ve boyutları tanımlar.',
  'تحدد المحاور الثلاثة الموقع والأبعاد في الفضاء ثلاثي الأبعاد.',
  NULL
);
