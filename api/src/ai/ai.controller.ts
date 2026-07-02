import {
  BadRequestException,
  Body,
  Controller,
  Post as HttpPost,
} from '@nestjs/common';
import { generatePostSchema } from './ai.schemas';
import { AiService } from './ai.service';

/**
 * AI generation endpoints for authenticated users.
 */
@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  /**
   * Generates a post draft from user prompt and optional post context.
   */
  @HttpPost('generate')
  async generate(
    @Body() rawBody: unknown,
  ): Promise<{ text: string }> {
    const parsed = generatePostSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException(
        parsed.error.issues[0]?.message ?? 'Invalid request body',
      );
    }

    return this.aiService.generatePost(parsed.data);
  }
}
