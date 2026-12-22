import { GoogleGenAI, Type } from '@google/genai';
import type { CodeGenerationFile } from '../types/cloud.ts';

function getGeminiClient(): GoogleGenAI {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'iraq-cloud-engine',
      },
    },
  });
}

const MODEL_NAME = 'gemini-4-hydrogen';

export interface GeneratedCodeOutput {
  title: string;
  summary: string;
  files: CodeGenerationFile[];
  setupSteps: string[];
}

export async function generateProgrammingCode(input: {
  prompt: string;
  language: string;
  mode: 'build' | 'debug' | 'refactor' | 'explain';
  existingCode?: string;
}): Promise<GeneratedCodeOutput> {
  const ai = getGeminiClient();

  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: [
              `Mode: ${input.mode}`,
              `Target Language / Stack: ${input.language}`,
              `User Request:\n${input.prompt}`,
              input.existingCode?.trim()
                ? `\nExisting Code Provided:\n\`\`\`\n${input.existingCode.trim().slice(0, 12000)}\n\`\`\``
                : '',
            ]
              .filter(Boolean)
              .join('\n\n'),
          },
        ],
      },
    ],
    config: {
      systemInstruction:
        'You are a senior software architect. Produce complete, production-ready, clean, runnable code with zero placeholders or TODO stubs. Always provide concise practical setupSteps in the same language as the user prompt (Arabic if Arabic prompt, English if English prompt), and complete code files in `files`. Never invent fake API keys or insecure credentials.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          summary: { type: Type.STRING },
          files: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                language: { type: Type.STRING },
                code: { type: Type.STRING },
              },
              required: ['name', 'language', 'code'],
            },
          },
          setupSteps: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
        required: ['title', 'summary', 'files', 'setupSteps'],
      },
    },
  });

  const rawText = response.text?.trim();
  if (!rawText) {
    throw new Error('Model returned an empty response.');
  }
  const parsed = JSON.parse(rawText) as Partial<GeneratedCodeOutput>;
  const files = Array.isArray(parsed.files)
    ? parsed.files
        .filter((f) => f && typeof f.code === 'string' && f.code.trim())
        .map((f) => ({
          name: String(f.name || 'main.txt').slice(0, 80),
          language: String(f.language || input.language || 'text').slice(0, 32),
          code: f.code,
        }))
    : [];

  if (files.length === 0) {
    throw new Error('No code files were generated.');
  }

  return {
    title: String(parsed.title || 'Generated Code').slice(0, 120),
    summary: String(parsed.summary || '').slice(0, 600),
    files,
    setupSteps: Array.isArray(parsed.setupSteps)
      ? parsed.setupSteps.map((s) => String(s)).slice(0, 8)
      : [],
  };
}

export async function generateRobloxMapAndScripts(input: {
  prompt: string;
  genre: string;
  includeDataStore: boolean;
  includeUi: boolean;
  includeMapBuilder: boolean;
}): Promise<GeneratedCodeOutput> {
  const ai = getGeminiClient();

  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: [
              `Roblox Map / Game Genre: ${input.genre}`,
              `Include Procedural Workspace Map Builder Script: ${input.includeMapBuilder ? 'YES (include a clean Script that generates terrain/zones/parts/lighting/spawns inside Workspace)' : 'NO'}`,
              `Include DataStoreService Save System: ${input.includeDataStore ? 'YES' : 'NO'}`,
              `Include StarterGui UI LocalScript: ${input.includeUi ? 'YES' : 'NO'}`,
              `User Request:\n${input.prompt}`,
            ].join('\n'),
          },
        ],
      },
    ],
    config: {
      systemInstruction:
        'You are an expert Roblox Studio Luau Engineer & Map Architect. Generate strictly valid, modern Roblox Luau scripts (`task.wait`, `game:GetService(...)`, `Players`, `ReplicatedStorage`, `DataStoreService`, `TweenService`, `Lighting`, `Instance.new`, `RemoteEvent`, `Vector3`, `CFrame`). Never use deprecated `wait()`, `spawn()`, or insecure RemoteEvents without server validation. Organize output cleanly into `files` specifying `robloxPath` (e.g. `ServerScriptService/MapBuilder.server.lua`, `ReplicatedStorage/RemotesSetup.lua`, `StarterGui/ShopHUD.client.lua`) and `scriptType` (`Script`, `LocalScript`, `ModuleScript`, or `MapBuilder`). Write `summary` and `setupSteps` in the same language as the user prompt (Arabic if Arabic, English if English).',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          summary: { type: Type.STRING },
          files: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                robloxPath: { type: Type.STRING },
                scriptType: { type: Type.STRING },
                code: { type: Type.STRING },
              },
              required: ['name', 'robloxPath', 'scriptType', 'code'],
            },
          },
          setupSteps: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
        required: ['title', 'summary', 'files', 'setupSteps'],
      },
    },
  });

  const rawText = response.text?.trim();
  if (!rawText) {
    throw new Error('Model returned an empty response.');
  }
  const parsed = JSON.parse(rawText) as {
    title?: string;
    summary?: string;
    files?: Array<{ name?: string; robloxPath?: string; scriptType?: string; code?: string }>;
    setupSteps?: string[];
  };

  const validTypes = new Set(['Script', 'LocalScript', 'ModuleScript', 'MapBuilder']);
  const files: CodeGenerationFile[] = (Array.isArray(parsed.files) ? parsed.files : [])
    .filter((f) => f && typeof f.code === 'string' && f.code.trim())
    .map((f) => ({
      name: String(f.name || 'Script.lua').slice(0, 80),
      language: 'lua',
      robloxPath: String(f.robloxPath || `ServerScriptService/${f.name || 'Script'}`).slice(0, 120),
      scriptType: (validTypes.has(String(f.scriptType)) ? f.scriptType : 'Script') as CodeGenerationFile['scriptType'],
      code: f.code!,
    }));

  if (files.length === 0) {
    throw new Error('No Roblox scripts were generated.');
  }

  return {
    title: String(parsed.title || 'Roblox Map & Luau Scripts').slice(0, 120),
    summary: String(parsed.summary || '').slice(0, 600),
    files,
    setupSteps: Array.isArray(parsed.setupSteps)
      ? parsed.setupSteps.map((s) => String(s)).slice(0, 10)
      : [],
  };
}
