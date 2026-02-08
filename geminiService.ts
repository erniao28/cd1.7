
import { GoogleGenAI, Type } from "@google/genai";
import { ParsedQuote } from './types';

export const parseQuotesWithGemini = async (text: string): Promise<ParsedQuote[]> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: `解析以下银行报价文本，提取出银行名称、期限、利率、以及可能的额外信息（如募集量或非银）。
    
    规则：
    1. 银行名称可能是简写（如“兴业”对应“兴业银行”）。
    2. 期限可能是 1M, 3M, 6M, 9M, 1Y 等。
    3. 利率为数字，可能带%。
    4. 额外信息包括募集量（如40e+）或特定客户群体（如非银）。
    
    待解析文本：
    ${text}`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            bankName: { type: Type.STRING },
            tenor: { type: Type.STRING },
            yield: { type: Type.NUMBER },
            amount: { type: Type.STRING },
          },
          required: ["bankName", "tenor", "yield"]
        }
      }
    }
  });

  try {
    const result = JSON.parse(response.text || "[]");
    return result;
  } catch (e) {
    console.error("Failed to parse Gemini response", e);
    return [];
  }
};
