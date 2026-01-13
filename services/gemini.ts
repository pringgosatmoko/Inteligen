
import { GoogleGenAI, Modality, VideoGenerationReferenceType, Type } from "@google/genai";
import { ModelConfig, ReferenceImage } from "../types";

// Logic Hybrid: Selalu utamakan key dari environment untuk fitur produksi (Image/Video/Voice)
const getGeminiKey = (config?: ModelConfig) => {
  // Guidelines strictly mandate process.env.API_KEY for all Gemini calls.
  return process.env.API_KEY || '';
};

const getProviderKey = (config?: ModelConfig) => {
  return config?.apiKey || process.env.API_KEY || '';
};

async function fetchOpenAICompatible(prompt: string, systemInstruction: string, config: ModelConfig) {
  const url = `${config.endpoint || 'https://api.openai.com/v1'}/chat/completions`;
  const apiKey = getProviderKey(config);
  
  const body = {
    model: config.activeModel,
    messages: [
      { role: "system", content: systemInstruction },
      { role: "user", content: prompt }
    ],
    stream: false
  };

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "Authorization": `Bearer ${apiKey}`
  };

  let requestUrl = url;
  if (config.proxyUrl) {
    requestUrl = config.proxyUrl;
    headers["X-Target-URL"] = url;
  }

  const response = await fetch(requestUrl, {
    method: "POST",
    headers,
    body: JSON.stringify(body)
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error?.message || `API Error: ${response.status}`);
  }

  const data = await response.json();
  return data.choices?.[0]?.message?.content || "";
}

function addWavHeader(pcmData: Uint8Array, sampleRate: number): Uint8Array {
  const header = new ArrayBuffer(44);
  const view = new DataView(header);
  view.setUint32(0, 0x52494646, false);
  view.setUint32(4, 36 + pcmData.length, true);
  view.setUint32(8, 0x57415645, false);
  view.setUint32(12, 0x666d7420, false);
  view.setUint16(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  view.setUint32(36, 0x64617461, false);
  view.setUint32(40, pcmData.length, true);
  const wav = new Uint8Array(44 + pcmData.length);
  wav.set(new Uint8Array(header));
  wav.set(pcmData, 44);
  return wav;
}

export const aiService = {
  async ensureApiKey() {
    // @ts-ignore
    if (typeof window.aistudio !== 'undefined') {
      // @ts-ignore
      const hasKey = await window.aistudio.hasSelectedApiKey();
      if (!hasKey) {
        // @ts-ignore
        await window.aistudio.openSelectKey();
      }
    }
  },

  async testConnection(config: ModelConfig): Promise<boolean> {
    try {
      if (config.provider === 'gemini-native') {
        // Always initialize with process.env.API_KEY for Gemini calls.
        const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
        const response = await ai.models.generateContent({
          model: 'gemini-3-flash-preview',
          contents: 'ping',
          config: { 
            maxOutputTokens: 200,
            thinkingConfig: { thinkingBudget: 100 }
          }
        });
        return !!response.text;
      } else {
        const res = await fetchOpenAICompatible("ping", "respond with 'pong'", config);
        return !!res;
      }
    } catch (e) { return false; }
  },

  async generateText(prompt: string, systemInstruction: string, config: ModelConfig) {
    if (config.provider === 'gemini-native') {
      // Create a new instance with the up-to-date API key from process.env.API_KEY.
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const response = await ai.models.generateContent({
        model: config.activeModel || 'gemini-3-pro-preview',
        contents: prompt,
        config: { systemInstruction },
      });
      return response.text;
    } else {
      return await fetchOpenAICompatible(prompt, systemInstruction, config);
    }
  },

  async generateImage(prompt: string, config: ModelConfig, options: { size?: '1K'|'2K'|'4K', references?: ReferenceImage[] } = {}) {
    if (options.size !== '1K') await this.ensureApiKey();
    const modelName = options.size !== '1K' ? 'gemini-3-pro-image-preview' : 'gemini-2.5-flash-image';
    
    // Use process.env.API_KEY as per guidelines.
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const parts: any[] = [];
    if (options.references && options.references.length > 0) {
      options.references.forEach(ref => {
        parts.push({ inlineData: { data: ref.data.split(',')[1], mimeType: ref.mimeType } });
      });
      parts.push({ text: `Generate image based on reference: ${prompt}` });
    } else {
      parts.push({ text: prompt });
    }

    const response = await ai.models.generateContent({
      model: modelName,
      contents: { parts },
      config: { imageConfig: { aspectRatio: "1:1", imageSize: options.size || '1K' } }
    });
    
    // Iterate through all parts to find the image part, as recommended.
    if (response.candidates?.[0]?.content?.parts) {
      for (const part of response.candidates[0].content.parts) {
        if (part.inlineData) {
          return `data:image/png;base64,${part.inlineData.data}`;
        }
      }
    }
    throw new Error("Gagal generate gambar.");
  },

  async generateVideo(prompt: string, resolution: '720p'|'1080p', aspectRatio: '16:9'|'9:16', config?: ModelConfig, references?: ReferenceImage[]) {
    await this.ensureApiKey();
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    
    const model = (references && references.length > 0) ? 'veo-3.1-generate-preview' : 'veo-3.1-fast-generate-preview';
    const referenceImagesPayload: any[] = [];
    if (references && references.length > 0) {
      references.slice(0, 3).forEach(ref => {
        referenceImagesPayload.push({
          image: { imageBytes: ref.data.split(',')[1], mimeType: ref.mimeType },
          referenceType: VideoGenerationReferenceType.ASSET,
        });
      });
    }

    let operation = await ai.models.generateVideos({
      model,
      prompt,
      config: { 
        numberOfVideos: 1, 
        resolution: referenceImagesPayload.length > 0 ? '720p' : resolution, 
        aspectRatio: referenceImagesPayload.length > 0 ? '16:9' : aspectRatio,
        referenceImages: referenceImagesPayload.length > 0 ? referenceImagesPayload : undefined
      }
    });
    
    while (!operation.done) {
      await new Promise(resolve => setTimeout(resolve, 10000));
      operation = await ai.operations.getVideosOperation({ operation });
    }
    
    const downloadLink = operation.response?.generatedVideos?.[0]?.video?.uri;
    // Append the API key from process.env.API_KEY when fetching the video bytes.
    const response = await fetch(`${downloadLink}&key=${process.env.API_KEY}`);
    const blob = await response.blob();
    return URL.createObjectURL(blob);
  },

  async generateSpeech(text: string, voiceName: string = 'Kore', config?: ModelConfig) {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName } } },
      },
    });
    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) throw new Error("Audio error");
    const binaryString = atob(base64Audio);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) bytes[i] = binaryString.charCodeAt(i);
    // The TTS API returns raw PCM data. We add a WAV header for browser compatibility.
    const wavBytes = addWavHeader(bytes, 24000);
    return URL.createObjectURL(new Blob([wavBytes], { type: 'audio/wav' }));
  },

  async searchGrounding(query: string, config: ModelConfig) {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: query,
      config: { tools: [{ googleSearch: {} }] },
    });
    const text = response.text || "";
    const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    const sources = groundingChunks.filter((chunk: any) => chunk.web).map((chunk: any) => ({
        title: chunk.web.title,
        uri: chunk.web.uri
    }));
    return { text, sources };
  },

  async connectLive(callbacks: { onopen: () => void; onmessage: (message: any) => void; onerror: (e: any) => void; onclose: () => void; }) {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    return ai.live.connect({
      model: 'gemini-2.5-flash-native-audio-preview-12-2025',
      callbacks,
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } } },
      },
    });
  }
};
