export async function evaluatePhoneWithAI(phoneData: {
  model: string;
  storage: string;
  conditionDetails: string;
}) {
  const API_KEY = import.meta.env.VITE_GEMINI_API_KEY;

  if (!API_KEY) {
    console.error("VITE_GEMINI_API_KEY topilmadi!");
    return null;
  }

  try {
    const promptText = `
Sen "Telefon Bozor" do'konining professional Trade-In telefon baholovchisisan.

Mijoz quyidagi telefon haqida ma'lumot berdi:

Model: ${phoneData.model}
Xotira: ${phoneData.storage}
Holati va nuqsonlari: ${phoneData.conditionDetails}

Vazifang:
1. Ushbu telefonning ikkilamchi bozordagi taxminiy qiymatini aniqlash.
2. Telefonning holati, xotirasi, modeli va nuqsonlarini hisobga olish.
3. Do'kon foydasi va xavfini hisobga olib, real bozor narxidan taxminan 35-45% pastroq Trade-In sotib olish narxini hisoblash.
4. Narxni haddan tashqari baland qo'yma.
5. Agar model mavjud bo'lmasa yoki model nomi tushunarsiz bo'lsa, xatolik qaytar.
6. USD narxini UZSga 1 USD = 12,200 so'm kursi bilan hisobla.

FAQAT TOZA JSON QAYTAR.
Markdown, \`\`\`json, izoh yoki boshqa matn yozma.

Agar telefon topilmasa:
{
  "error": "not_found",
  "message": "Telefon modeli topilmadi yoki model nomi noaniq."
}

Agar telefon mavjud bo'lsa:
{
  "estimatedPriceUSD": 500,
  "estimatedPriceUZS": 6100000,
  "reasoning": "Telefonning modeli, xotirasi va holatiga asoslangan qisqa baholash."
}

estimatedPriceUSD faqat raqam bo'lsin.
estimatedPriceUZS faqat raqam bo'lsin.
`;

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.6-flash:generateContent?key=${encodeURIComponent(
        API_KEY
      )}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: promptText,
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: "application/json",
          },
        }),
      }
    );

    if (!response.ok) {
      let errorMessage = "Gemini AI bilan bog'lanishda xatolik yuz berdi.";

      try {
        const errorData = await response.json();

        const apiMessage =
          errorData?.error?.message || errorData?.message;

        if (apiMessage) {
          errorMessage = `Gemini xatosi: ${apiMessage}`;
        }
      } catch {
        // JSON xatosi bo'lsa asosiy xabar qoladi
      }

      console.error("Gemini API xatosi:", errorMessage);
      return null;
    }

    const data = await response.json();

    const content =
      data?.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!content) {
      console.error("Gemini bo'sh javob qaytardi.");
      return null;
    }

    let result;

    try {
      result = JSON.parse(content);
    } catch {
      console.error("Gemini JSON javobi noto'g'ri:", content);
      return null;
    }

    if (result?.error === "not_found") {
      return result;
    }

    if (
      typeof result?.estimatedPriceUSD !== "number" ||
      typeof result?.estimatedPriceUZS !== "number"
    ) {
      console.error("Gemini javobida narx ma'lumotlari noto'g'ri:", result);
      return null;
    }

    return result;
  } catch (error) {
    console.error("Telefonni Gemini orqali baholashda xato:", error);
    return null;
  }
}