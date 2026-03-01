import { GoogleGenAI } from "@google/genai";

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  throw new Error("GEMINI_API_KEY is not set");
}

const client = new GoogleGenAI({ apiKey, apiVersion: "v1alpha" });

export async function analyzeImage(base64Image: string): Promise<string> {
  try {
    const response = await client.models.generateContent({
      model: "gemini-3.1-flash-image-preview",
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: "image/jpeg",
              data: base64Image.split(",")[1], // Remove data URL prefix
            },
          },
          {
            text: "Describe the mood and the main objects of this image in 5 words or less. Focus on feelings, objects and colors. Example: 'Cozy coffee shop, warm, brown; ocean, blue, calm; home office, warm, white'.",
          },
        ],
      },
    });
    return response.text || "Calm, neutral, ambient";
  } catch (error) {
    console.error("Error analyzing image:", error);
    return "Calm, neutral, ambient";
  }
}

export async function connectToMusic(
  onAudioChunk: (chunk: string) => void,
  onError: (error: any) => void
) {
  try {
    // @ts-ignore
    if (!client.live) {
      throw new Error("client.live is undefined. The SDK might not support Live API.");
    }
    // @ts-ignore
    if (!client.live.music) {
      console.warn("client.live.music is undefined. Checking client.live...");
      console.log("client.live keys:", Object.keys(client.live));
      throw new Error("client.live.music is undefined. This feature might not be available in this SDK version.");
    }

    // @ts-ignore - live.music might not be in the types yet
    const session = await client.live.music.connect({
      model: "models/lyria-realtime-exp",
      callbacks: {
        onmessage: (message: any) => {
          if (message.serverContent?.audioChunks) {
            for (const chunk of message.serverContent.audioChunks) {
              onAudioChunk(chunk.data);
            }
          }
        },
        onerror: (error: any) => {
          console.error("Music session error:", { error, apiKey });
          onError(error);
        },
        onclose: () => {
          console.log("Music session closed");
        },
      },
    });

    return session;
  } catch (error) {
    console.error("Failed to connect to music session:", error);
    throw error;
  }
}
