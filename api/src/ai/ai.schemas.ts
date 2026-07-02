import { z } from 'zod';
import { AI_PROMPT_MAX_LENGTH } from './ai.constants';

export const generatePostSchema = z.object({
  prompt: z
    .string()
    .trim()
    .min(1, 'Prompt is required')
    .max(AI_PROMPT_MAX_LENGTH),
  includePostContext: z.boolean(),
  context: z.string().optional(),
  language: z.enum(['ru', 'en']),
  lengthMode: z.enum(['with_media', 'without_media']),
});

export type GeneratePostInput = z.infer<typeof generatePostSchema>;
