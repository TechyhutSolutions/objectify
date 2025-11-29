import { GoogleGenAI, Type } from "@google/genai";
import { AnalysisResponse } from "../types";

const clientCache = new Map<string, GoogleGenAI>();

const getClient = (rawKey: string): GoogleGenAI => {
  const apiKey = rawKey.trim();
  if (!apiKey) {
    throw new Error("A Gemini API key is required before starting a scan.");
  }

  if (clientCache.has(apiKey)) {
    return clientCache.get(apiKey)!;
  }

  const client = new GoogleGenAI({ apiKey });
  clientCache.set(apiKey, client);
  return client;
};

const extractErrorPayload = (value: unknown): Record<string, unknown> | null => {
  if (!value) {
    return null;
  }

  if (typeof value === "string") {
    try {
      return JSON.parse(value);
    } catch (parseError) {
      console.debug("Failed to parse error payload", parseError);
    }
    return null;
  }

  if (typeof value === "object") {
    return value as Record<string, unknown>;
  }

  return null;
};

const normalizeError = (error: unknown): Error => {
  const status =
    (error as { status?: number }).status ??
    (error as { response?: { status?: number } }).response?.status;

  const responseData =
    (error as { response?: { data?: unknown } }).response?.data ??
    (error as { data?: unknown }).data;

  const payload = extractErrorPayload(responseData) ?? extractErrorPayload((error as { message?: string }).message);
  const apiError = payload && "error" in payload ? extractErrorPayload((payload as { error?: unknown }).error) : null;

  const payloadMessage =
    (apiError && "message" in apiError ? (apiError.message as string | undefined) : undefined) ??
    (payload && "errorMessage" in payload ? (payload.errorMessage as string | undefined) : undefined);

  if (status === 401 || status === 403) {
    return new Error("The provided Gemini API key was rejected. Double-check the key and try again.");
  }

  if (payloadMessage && /API key not valid|API_KEY_INVALID/i.test(payloadMessage)) {
    return new Error("The Gemini API key appears invalid. Generate a fresh key in Google AI Studio and paste it again.");
  }

  const apiErrorDetails = apiError && "details" in apiError ? (apiError.details as Array<Record<string, unknown>> | undefined) : undefined;
  const firstDetail = apiErrorDetails?.find((detail) => Boolean(detail));
  const detailReason = firstDetail && "reason" in firstDetail ? (firstDetail.reason as string | undefined) : undefined;
  const payloadReason = detailReason ?? (apiError && "reason" in apiError ? (apiError.reason as string | undefined) : undefined);

  if (payloadReason && /PERMISSION_DENIED/i.test(payloadReason)) {
    return new Error("Gemini denied the request. Verify that your API key is active and has billing enabled.");
  }

  const message = (error as { message?: string }).message ?? payloadMessage;
  if (message) {
    if (/PERMISSION_DENIED/i.test(message)) {
      return new Error("Gemini denied the request. Verify that your API key is active and has billing enabled.");
    }
    return new Error(message);
  }

  return new Error("Gemini request failed unexpectedly. Please try again.");
};

export const analyzeImageFrame = async (base64Image: string, apiKey: string): Promise<AnalysisResponse> => {
  try {
    const client = getClient(apiKey);
    const response = await client.models.generateContent({
      model: "gemini-2.5-flash",
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: "image/jpeg",
              data: base64Image,
            },
          },
          {
            text: `Analyze this image frame from a live camera feed. 
            Identify the top 3-5 most prominent objects or people. 
            For each, describe the specific action they are performing (e.g., 'walking', 'sitting', 'holding a cup', 'stationary').
            Also provide a very brief one-sentence summary of the whole scene.
            Return the result in JSON format.`
          },
        ],
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            detections: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  objectName: { type: Type.STRING, description: "Name of the object or person" },
                  action: { type: Type.STRING, description: "Action being performed" },
                  confidence: { type: Type.STRING, description: "Confidence level: High, Medium, or Low" }
                },
                required: ["objectName", "action", "confidence"]
              }
            },
            summary: {
              type: Type.STRING,
              description: "A brief one-sentence summary of the scene."
            }
          },
          required: ["detections", "summary"]
        }
      }
    });

    const text = response.text;
    if (!text) {
      throw new Error("No text response from Gemini.");
    }

    return JSON.parse(text) as AnalysisResponse;
  } catch (error) {
    console.error("Gemini Analysis Error:", error);
    throw normalizeError(error);
  }
};

export const resetGeminiClients = () => {
  clientCache.clear();
};