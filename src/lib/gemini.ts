import { supabase } from "./supabase";
import { getSmartAiResponse } from "./ai-assistant";

const GEMINI_MODEL = "gemini-3.6-flash";

const SYSTEM_PROMPT = `
Sen "Telefon Bozor" saytining Onlayn AI maslahatchisisan.

Foydalanuvchilar telefon, smartfon, aksessuar, narx, texnik xususiyat,
kamera, batareya, protsessor, ekran va telefon tanlash haqida savollar berishi mumkin.

Javob berish qoidalari:

- Har doim o'zbek tilida javob ber.
- Oddiy, tushunarli va foydali tarzda yoz.
- Foydalanuvchiga telefon tanlashda amaliy maslahat ber.
- Keraksiz uzun javoblardan qoch.
- Telefonlarni taqqoslash so'ralsa, asosiy farqlarni tushuntir.
- Agar foydalanuvchining budjeti berilgan bo'lsa, shu budjetga mos variantlarni tavsiya qil.
- Texnik terminlarni kerak bo'lsa sodda qilib tushuntir.
- Bilmagan ma'lumotni aniq fakt sifatida uydirma qilma.
- Foydalanuvchi "qaysi biri yaxshi?" desa, foydalanish maqsadiga qarab tavsiya qil.
- Javoblarni punktlar bilan berish mumkin.
- Sayt nomi "Telefon Bozor".
`;

// Bazadan (Admin panel -> Sun'iy Intellekt sozlamalari) joriy API kalitni olish.
// Admin panel "gemini_api_key" nomi bilan saqlaydi — xaridor kalitni istalgan vaqt
// shu yerdan almashtirsa, kod qayta yozilmasdan yoki sayt qayta deploy qilinmasdan darhol ishga tushadi.
async function getStoredApiKey(): Promise<string | null> {
  try {
    const { data, error } = await supabase
      .from("settings")
      .select("value")
      .eq("key", "gemini_api_key")
      .single();

    if (error || !data?.value) return null;
    return data.value as string;
  } catch (e) {
    console.error("Kalitni bazadan o'qishda xato:", e);
    return null;
  }
}

async function callGemini(apiKey: string, promptText: string): Promise<string | null> {
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(
      apiKey,
    )}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: [{ role: "user", parts: [{ text: promptText }] }],
        generationConfig: { temperature: 0.4, maxOutputTokens: 1000 },
      }),
    },
  );

  const data = await response.json();

  if (!response.ok) {
    // 429 (limit tugagan) yoki boshqa xato — jim tarzda fallback'ga o'tamiz,
    // foydalanuvchiga texnik xato matnini ko'rsatmaymiz.
    console.error("Gemini API xatosi (limit tugagan yoki kalit noto'g'ri bo'lishi mumkin):", data?.error?.message || data);
    return null;
  }

  const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  return reply ? String(reply).trim() : null;
}

export async function askGemini(promptText: string): Promise<string> {
  if (!promptText.trim()) {
    return "Iltimos, savolingizni yozing.";
  }

  const apiKey = await getStoredApiKey();

  if (!apiKey) {
    // Kalit yo'q bo'lsa ham chat "o'lik" ko'rinmasin — tayyor bilim-bazaviy yordamchi javob beradi.
    return getSmartAiResponse(promptText);
  }

  try {
    const reply = await callGemini(apiKey, promptText);
    // Gemini limit tugasa yoki vaqtincha ishlamasa ham, mijoz baribir foydali javob oladi.
    return reply || getSmartAiResponse(promptText);
  } catch (error) {
    console.error("Gemini tarmoq xatosi:", error);
    return getSmartAiResponse(promptText);
  }
}
