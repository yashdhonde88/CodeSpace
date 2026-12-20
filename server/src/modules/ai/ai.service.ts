import axios from 'axios';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { ApiError } from '../../utils/ApiError.js';

export const aiAssistSchema = z.object({
  action: z.enum(['explain', 'generate', 'debug', 'improve', 'comments']),
  language: z.string().trim().min(1).max(40),
  code: z.string().max(100_000).default(''),
  prompt: z.string().max(4_000).optional().default(''),
  errorOutput: z.string().max(20_000).optional().default(''),
});

export type AiAssistInput = z.infer<typeof aiAssistSchema>;

export function getAiStatus(): {
  configured: boolean;
  provider: 'gemini' | 'openai' | null;
} {
  if (env.GEMINI_API_KEY) {
    return { configured: true, provider: 'gemini' };
  }
  if (env.OPENAI_API_KEY) {
    return { configured: true, provider: 'openai' };
  }
  return { configured: false, provider: null };
}

function buildInstructionPrompt(input: AiAssistInput): string {
  const base = `You are an expert senior software engineer assisting inside CodeSpace IDE. Target language: ${input.language}.`;
  switch (input.action) {
    case 'explain':
      return `${base}\nExplain clearly and concisely what the following code does, including key logic and edge cases:\n\n\`\`\`${input.language}\n${input.code}\n\`\`\``;
    case 'debug':
      return `${base}\nAnalyze the bug and fix the following code.\nError output:\n${input.errorOutput || 'No explicit stderr provided'}\n\nCode:\n\`\`\`${input.language}\n${input.code}\n\`\`\``;
    case 'improve':
      return `${base}\nSuggest concrete improvements for readability, performance, and safety, and provide the improved code:\n\n\`\`\`${input.language}\n${input.code}\n\`\`\``;
    case 'comments':
      return `${base}\nReturn the following code with concise, helpful inline comments and docstrings where appropriate:\n\n\`\`\`${input.language}\n${input.code}\n\`\`\``;
    case 'generate':
      return `${base}\nGenerate clean, production-quality ${input.language} code for the request below.\nRequest: ${input.prompt || 'Write a helpful utility module.'}\n\nExisting context:\n\`\`\`${input.language}\n${input.code}\n\`\`\``;
  }
}

export async function generateAiAssistance(input: AiAssistInput): Promise<{
  provider: 'gemini' | 'openai';
  suggestion: string;
}> {
  const status = getAiStatus();
  if (!status.configured || !status.provider) {
    throw ApiError.serviceUnavailable(
      'AI Code Assistant is not configured. Add GEMINI_API_KEY or OPENAI_API_KEY to server/.env.'
    );
  }

  const prompt = buildInstructionPrompt(input);

  if (status.provider === 'gemini') {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      env.GEMINI_MODEL
    )}:generateContent`;
    const res = await axios.post(
      url,
      {
        contents: [{ parts: [{ text: prompt }] }],
      },
      {
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': env.GEMINI_API_KEY,
        },
        timeout: 25000,
      }
    );

    const text =
      res.data?.candidates?.[0]?.content?.parts
        ?.map((p: { text?: string }) => p.text || '')
        .join('') || '';

    if (!text) {
      throw ApiError.serviceUnavailable('AI provider returned an empty response');
    }

    return { provider: 'gemini', suggestion: text };
  }

  const res = await axios.post(
    'https://api.openai.com/v1/chat/completions',
    {
      model: env.OPENAI_MODEL,
      messages: [
        { role: 'system', content: 'You are a concise, helpful coding assistant.' },
        { role: 'user', content: prompt },
      ],
      temperature: 0.3,
    },
    {
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.OPENAI_API_KEY}`,
      },
      timeout: 25000,
    }
  );

  const text = res.data?.choices?.[0]?.message?.content || '';
  if (!text) {
    throw ApiError.serviceUnavailable('AI provider returned an empty response');
  }

  return { provider: 'openai', suggestion: text };
}
