import {
  BadGatewayException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { buildAiChatMessages } from './ai.constants';
import type { GeneratePostInput } from './ai.schemas';

type OpenRouterChatResponse = {
  choices?: Array<{
    message?: {
      content?: string;
    };
  }>;
  error?: {
    message?: string;
  };
};

/**
 * Generates Telegram post drafts via OpenRouter.
 */
@Injectable()
export class AiService {
  /**
   * Calls OpenRouter and returns generated post text.
   */
  async generatePost(input: GeneratePostInput): Promise<{ text: string }> {
    const apiKey = process.env.OPENROUTER_API_KEY?.trim();
    if (!apiKey) {
      throw new ServiceUnavailableException(
        'AI generation is not configured',
      );
    }

    const model =
      process.env.OPENROUTER_MODEL?.trim() || 'openai/gpt-4o-mini';
    const messages = buildAiChatMessages(input);

    const headers: Record<string, string> = {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    };

    const referer = process.env.OPENROUTER_HTTP_REFERER?.trim();
    const appTitle = process.env.OPENROUTER_APP_TITLE?.trim();
    if (referer) {
      headers['HTTP-Referer'] = referer;
    }
    if (appTitle) {
      headers['X-Title'] = appTitle;
    }

    let response: Response;
    try {
      response = await fetch(
        'https://openrouter.ai/api/v1/chat/completions',
        {
          method: 'POST',
          headers,
          body: JSON.stringify({
            model,
            messages,
          }),
        },
      );
    } catch {
      throw new BadGatewayException('AI provider is unavailable');
    }

    const payload = (await response.json()) as OpenRouterChatResponse;

    if (!response.ok) {
      throw new BadGatewayException(
        payload.error?.message ?? 'AI provider returned an error',
      );
    }

    const text = payload.choices?.[0]?.message?.content?.trim();
    if (!text) {
      throw new BadGatewayException('AI provider returned an empty response');
    }

    return { text };
  }
}
