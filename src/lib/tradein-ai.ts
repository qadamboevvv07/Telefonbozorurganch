import { supabase } from "./supabase";

const GEMINI_MODEL = "gemini-3.6-flash";
const USD_TO_UZS = 12800; // Kerak bo'lsa shu kursni yangilab turing

type TradeInResult = {
  estimatedPriceUSD: number;
  estimatedPriceUZS: number;
  reasoning: string;
};
type NotFoundResult = { error: "not_found"; message: string };

// ---- 1) LOKAL (OFFLINE) BAHOLASH ----
// AI limiti tugagan yoki kalit vaqtincha ishlamay qolgan har qanday holatda ham
// mijozga HAR DOIM natija ko'rsatilishini kafolatlaydi (natija "null" yoki "Xatolik" bo'lmaydi).
const MODEL_BASE_PRICES_USD: { keywords: string[]; base: number }[] = [
  { keywords: ["16 pro max"], base: 900 },
  { keywords: ["16 pro"], base: 780 },
  { keywords: ["16"], base: 620 },
  { keywords: ["15 pro max"], base: 750 },
  { keywords: ["15 pro"], base: 650 },
  { keywords: ["15"], base: 500 },
  { keywords: ["14 pro max"], base: 620 },
  { keywords: ["14 pro"], base: 540 },
  { keywords: ["14"], base: 420 },
  { keywords: ["13 pro max"], base: 480 },
  { keywords: ["13 pro"], base: 420 },
  { keywords: ["13"], base: 340 },
  { keywords: ["12"], base: 260 },
  { keywords: ["11"], base: 190 },
  { keywords: ["s24 ultra"], base: 650 },
  { keywords: ["s24"], base: 420 },
  { keywords: ["s23"], base: 340 },
  { keywords: ["s22"], base: 260 },
  { keywords: ["a55", "a54"], base: 170 },
  { keywords: ["a35", "a34"], base: 130 },
  { keywords: ["redmi note 13"], base: 130 },
  { keywords: ["redmi note 12"], base: 100 },
  { keywords: ["redmi"], base: 80 },
];

const STORAGE_MULTIPLIER: { match: string; mult: number }[] = [
  { match: "1 tb", mult: 1.35 },
  { match: "512", mult: 1.2 },
  { match: "256", mult: 1.1 },
  { match: "128", mult: 1.0 },
  { match: "64", mult: 0.9 },
];

const DAMAGE_KEYWORDS: { keywords: string[]; penalty: number }[] = [
  { keywords: ["ekran", "displey", "singan", "yorilgan", "darz"], penalty: 0.35 },
  { keywords: ["batareya", "quvvat"], penalty: 0.12 },
  { keywords: ["kamera"], penalty: 0.15 },
  { keywords: ["orqa", "korpus", "qopqoq"], penalty: 0.1 },
  { keywords: ["nosoz", "ishlamaydi", "yonmaydi"], penalty: 0.3 },
  { keywords: ["almashgan", "original emas"], penalty: 0.1 },
];

function localFallbackEstimate(phoneData: {
  model: string;
  storage: string;
  conditionDetails: string;
}): TradeInResult {
  const modelText = phoneData.model.toLowerCase();
  const storageText = phoneData.storage.toLowerCase();
  const conditionText = phoneData.conditionDetails.toLowerCase();

  const matchedModel = MODEL_BASE_PRICES_USD.find((m) =>
    m.keywords.some((k) => modelText.includes(k)),
  );
  let price = matchedModel?.base ?? 150; // noma'lum model uchun ehtiyotkor boshlang'ich narx

  const matchedStorage = STORAGE_MULTIPLIER.find((s) => storageText.includes(s.match));
  if (matchedStorage) price *= matchedStorage.mult;

  let totalPenalty = 0;
  const foundIssues: string[] = [];
  for (const d of DAMAGE_KEYWORDS) {
    if (d.keywords.some((k) => conditionText.includes(k))) {
      totalPenalty += d.penalty;
      foundIssues.push(d.keywords[0]);
    }
  }
  totalPenalty = Math.min(totalPenalty, 0.7);
  price = price * (1 - totalPenalty);

  // Do'kon marjasi uchun standart ~38% kamaytirish (35-45% oralig'i)
  price = price * 0.62;
  price = Math.max(Math.round(price / 5) * 5, 20);

  const reasoning = foundIssues.length
    ? `Taxminiy formula asosida hisoblandi (nuqsonlar: ${foundIssues.join(", ")}). Aniq narx do'konda usta tekshiruvidan so'ng belgilanadi.`
    : "Taxminiy formula asosida hisoblandi. Aniq narx do'konda usta tekshiruvidan so'ng belgilanadi.";

  return {
    estimatedPriceUSD: price,
    estimatedPriceUZS: Math.round(price * USD_TO_UZS),
    reasoning,
  };
}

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

// ---- 2) GEMINI AI orqali baholash (asosiy usul, kalit va limit bor bo'lsa) ----
async function evaluateWithGemini(
  apiKey: string,
  phoneData: { model: string; storage: string; conditionDetails: string },
): Promise<TradeInResult | NotFoundResult | null> {
  const promptText = `
Sen "Telefon Bozor" do'konining professional Trade-In telefon baholovchisisan.

Mijoz telefoni:

Model: ${phoneData.model}
Xotira: ${phoneData.storage}
Holati: ${phoneData.conditionDetails}

Vazifang:
- Telefonning real ikkilamchi bozor qiymatini hisobla.
- Model, xotira va holatini hisobga ol.
- Do'kon foydasi va xavfini hisobga ol.
- Do'kon sotib olish narxini bozor narxidan taxminan 35-45% pastroq belgila.
- Narxni asossiz baland qo'yma.
- Agar model mavjud bo'lmasa yoki noaniq bo'lsa, not_found qaytar.
- 1 USD = ${USD_TO_UZS} UZS deb hisobla.

FAQAT TOZA JSON QAYTAR.
Hech qanday markdown yoki qo'shimcha matn yozma.

Agar model topilmasa:
{
  "error": "not_found",
  "message": "Telefon modeli topilmadi yoki model nomi noaniq."
}

Agar model mavjud bo'lsa:
{
  "estimatedPriceUSD": 500,
  "estimatedPriceUZS": 6100000,
  "reasoning": "Telefonning modeli, xotirasi va holatiga asoslangan qisqa izoh."
}

estimatedPriceUSD va estimatedPriceUZS faqat raqam bo'lishi kerak.
`;

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(
      apiKey,
    )}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: promptText }] }],
        generationConfig: { temperature: 0.2, responseMimeType: "application/json" },
      }),
    },
  );

  if (!response.ok) {
    const errorData = await response.json().catch(() => null);
    console.error(
      "Gemini API xatosi (limit tugagan yoki kalit noto'g'ri bo'lishi mumkin):",
      errorData?.error?.message || response.status,
    );
    return null;
  }

  const data = await response.json();
  const content = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!content) return null;

  try {
    const result = JSON.parse(content);
    if (result?.error === "not_found") return result as NotFoundResult;
    if (typeof result?.estimatedPriceUSD !== "number" || typeof result?.estimatedPriceUZS !== "number") {
      return null;
    }
    return result as TradeInResult;
  } catch {
    console.error("Gemini JSON javobi noto'g'ri:", content);
    return null;
  }
}

// ---- 3) TASHQI FUNKSIYA — komponent shu yerni chaqiradi ----
export async function evaluatePhoneWithAI(phoneData: {
  model: string;
  storage: string;
  conditionDetails: string;
}): Promise<TradeInResult | NotFoundResult> {
  const apiKey = await getStoredApiKey();

  if (apiKey) {
    try {
      const aiResult = await evaluateWithGemini(apiKey, phoneData);
      if (aiResult) return aiResult;
    } catch (error) {
      console.error("Gemini orqali telefon baholashda xato:", error);
    }
  }

  // Kalit yo'q, limit tugagan yoki AI vaqtincha ishlamasa — mijoz baribir natija oladi
  console.warn("Gemini orqali baholab bo'lmadi, lokal formula ishlatildi.");
  return localFallbackEstimate(phoneData);
}
