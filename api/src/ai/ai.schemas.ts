import { z } from 'zod';
import { AI_PROMPT_MAX_LENGTH } from './ai.constants';

const aiGenerateModeSchema = z.enum([
  'generate',
  'rewrite',
  'expand',
  'shorten',
]);

export const generatePostSchema = z
  .object({
    prompt: z.string().trim().max(AI_PROMPT_MAX_LENGTH),
    mode: aiGenerateModeSchema.default('generate'),
    includePostContext: z.boolean(),
    context: z.string().optional(),
    selection: z.string().optional(),
    language: z.enum(['ru', 'en']),
    lengthMode: z.enum(['with_media', 'without_media']),
  })
  .superRefine((value, ctx) => {
    const editModes = ['rewrite', 'expand', 'shorten'] as const;
    const hasContext = Boolean(value.context?.trim());
    const hasSelection = Boolean(value.selection?.trim());

    if (value.mode === 'generate') {
      if (!value.prompt) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Prompt is required',
          path: ['prompt'],
        });
      }
      return;
    }

    if (!editModes.includes(value.mode as (typeof editModes)[number])) {
      return;
    }

    if (!hasContext && !hasSelection) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Post text or selection is required for this mode',
        path: ['context'],
      });
    }

    if (!value.prompt) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Prompt is required',
        path: ['prompt'],
      });
    }
  });

export type GeneratePostInput = z.infer<typeof generatePostSchema>;
