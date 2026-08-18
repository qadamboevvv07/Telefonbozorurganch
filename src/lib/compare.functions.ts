import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const CompareInput = z.object({
  phoneA: z.string().min(1).max(120),
  phoneB: z.string().min(1).max(120),
});

export type CompareSpec = {
  name: string;
  image?: string;
  release: string;
  display: string;
  processor: string;
  gpu?: string;
  ram: string;
  storage: string;
  mainCamera: string;
  frontCamera: string;
  video?: string;
  battery: string;
  charging?: string;
  os: string;
  connectivity?: string;
  build?: string;
  extras?: string;
  advantages: string[];
};

export type CompareResult = {
  phoneA: CompareSpec;
  phoneB: CompareSpec;
  categories: Array<{
    name: string;
    winner: "A" | "B" | "Teng";
    note: string;
  }>;
  verdict: {
    winner: "A" | "B" | "Teng";
    summary: string;
  };
};

export type CompareError = {
  error: "not_found";
  message: string;
};

export type CompareResponse = CompareResult | CompareError;

export const comparePhones = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => CompareInput.parse(data))
  .handler(async ({ data }): Promise<CompareResponse> => {
    const apiKey = process.env.LOVABLE_API_KEY;

    if (!apiKey) {
      console.error("LOVABLE_API_KEY topilmadi.");
      throw new Error("AI xizmati sozlanmagan.");
    }

    const system = `Siz tajribali smartfon ekspertisiz.

Siz FAQAT O'ZBEK TILIDA javob berasiz.

Foydalanuvchi telefon nomlarini qisqacha, xato yoki har xil formatda yozishi mumkin.

Masalan:
- "redmi a3"
- "s24"
- "iphone 16"
- "iphone 15 pro"
- "samsung s24 ultra"

Siz foydalanuvchi nimani nazarda tutganini o'zingiz aniqlashingiz kerak.

"Topilmadi" deb xato berishga shoshilmang.

Model nomini imkon qadar haqiqiy rasmiy modelga moslang.

FAQAT quyidagi JSON strukturani qaytaring.

Boshqa hech qanday matn yozmang.

{
  "phoneA": {
    "name": "to'liq rasmiy nomi",
    "image": "rasm URL manzili",
    "release": "yil, oy",
    "display": "ekran",
    "processor": "chipset",
    "gpu": "GPU",
    "ram": "RAM",
    "storage": "xotira",
    "mainCamera": "asosiy kamera",
    "frontCamera": "old kamera",
    "video": "video",
    "battery": "batareya",
    "charging": "zaryadlash",
    "os": "OS",
    "connectivity": "aloqa",
    "build": "korpus",
    "extras": "qo'shimcha",
    "advantages": ["1", "2", "3"]
  },

  "phoneB": {
    "name": "to'liq rasmiy nomi",
    "image": "rasm URL manzili",
    "release": "yil, oy",
    "display": "ekran",
    "processor": "chipset",
    "gpu": "GPU",
    "ram": "RAM",
    "storage": "xotira",
    "mainCamera": "asosiy kamera",
    "frontCamera": "old kamera",
    "video": "video",
    "battery": "batareya",
    "charging": "zaryadlash",
    "os": "OS",
    "connectivity": "aloqa",
    "build": "korpus",
    "extras": "qo'shimcha",
    "advantages": ["1", "2", "3"]
  },

  "categories": [
    {
      "name": "Dizayn va material",
      "winner": "A",
      "note": "izoh"
    },
    {
      "name": "Ekran",
      "winner": "B",
      "note": "izoh"
    },
    {
      "name": "Protsessor (ishlash)",
      "winner": "Teng",
      "note": "izoh"
    },
    {
      "name": "Operativ xotira (RAM)",
      "winner": "A",
      "note": "izoh"
    },
    {
      "name": "Kamera",
      "winner": "A",
      "note": "izoh"
    },
    {
      "name": "Batareya va zaryadlash",
      "winner": "B",
      "note": "izoh"
    },
    {
      "name": "Dasturiy ta'minot",
      "winner": "Teng",
      "note": "izoh"
    },
    {
      "name": "Narx / qiymat",
      "winner": "A",
      "note": "izoh"
    }
  ],

  "verdict": {
    "winner": "A",
    "summary": "Umumiy xulosa"
  }
}`;

    const user = `Solishtir:

A) ${data.phoneA}

B) ${data.phoneB}`;

    try {
      const response = await fetch(
        "https://ai.gateway.lovable.dev/v1/chat/completions",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model: "google/gemini-2.5-flash",
            messages: [
              {
                role: "system",
                content: system,
              },
              {
                role: "user",
                content: user,
              },
            ],
            response_format: {
              type: "json_object",
            },
          }),
        },
      );

      if (!response.ok) {
        const errorText = await response.text();

        console.error(
          "Lovable AI xatosi:",
          response.status,
          errorText,
        );

        throw new Error(
          "AI xizmatida xatolik yuz berdi.",
        );
      }

      const json = (await response.json()) as {
        choices?: Array<{
          message?: {
            content?: string;
          };
        }>;
        error?: {
          message?: string;
        };
      };

      if (json.error) {
        console.error(
          "Lovable AI API xatosi:",
          json.error,
        );

        throw new Error(
          json.error.message ||
            "AI xizmatida xatolik yuz berdi.",
        );
      }

      const content =
        json.choices?.[0]?.message?.content?.trim() || "";

      if (!content) {
        console.error(
          "AI bo'sh javob qaytardi:",
          json,
        );

        return {
          error: "not_found",
          message:
            "AI javob qaytarmadi. Iltimos, qaytadan urinib ko'ring.",
        };
      }

      let parsed: Record<string, unknown> = {};

      try {
        parsed = JSON.parse(content);
      } catch {
        const match = content.match(
          /\{[\s\S]*\}/,
        );

        if (!match) {
          console.error(
            "JSON topilmadi:",
            content,
          );

          return {
            error: "not_found",
            message:
              "Modelni aniqlashda xatolik yuz berdi.",
          };
        }

        try {
          parsed = JSON.parse(match[0]);
        } catch (parseError) {
          console.error(
            "JSON parse xatosi:",
            parseError,
          );

          return {
            error: "not_found",
            message:
              "AI javobini o'qishda xatolik yuz berdi.",
          };
        }
      }

      const result =
        parsed as Partial<CompareResult>;

      if (
        !result.phoneA?.name ||
        !result.phoneB?.name ||
        !Array.isArray(result.categories) ||
        !result.verdict
      ) {
        console.error(
          "AI noto'g'ri compare strukturasi qaytardi:",
          result,
        );

        return {
          error: "not_found",
          message:
            "Modelni aniqlashda xatolik. Iltimos, nomini aniqroq yozib ko'ring.",
        };
      }

      return result as CompareResult;
    } catch (error) {
      console.error(
        "Telefonlarni solishtirishda xato:",
        error,
      );

      throw error;
    }
  });