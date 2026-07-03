export const AI_PROMPT_MAX_LENGTH = 2000;

export const AI_LENGTH_LIMITS = {
  with_media: 1024,
  without_media: 4096,
} as const;

export type AiLengthMode = keyof typeof AI_LENGTH_LIMITS;
export type AiLanguage = 'ru' | 'en';
export type AiGenerateMode = 'generate' | 'rewrite' | 'expand' | 'shorten';

const LANGUAGE_NAMES: Record<AiLanguage, string> = {
  ru: 'Russian',
  en: 'English',
};

const MODE_SYSTEM_INSTRUCTIONS: Record<AiGenerateMode, string> = {
  generate: 'Create a new post from the user instructions.',
  rewrite:
    'Rewrite the provided text. Keep the meaning. Follow the user instructions.',
  expand:
    'Expand the provided text with more detail. Do not change the core message.',
  shorten: 'Shorten the provided text while preserving the key points.',
};

/**
 * Builds OpenRouter chat messages for post generation.
 */
export function buildAiChatMessages(input: {
  prompt: string;
  mode: AiGenerateMode;
  includePostContext: boolean;
  context?: string;
  selection?: string;
  language: AiLanguage;
  lengthMode: AiLengthMode;
}): Array<{ role: 'system' | 'user'; content: string }> {
  const maxChars = AI_LENGTH_LIMITS[input.lengthMode];
  const languageName = LANGUAGE_NAMES[input.language];
  const modeInstruction = MODE_SYSTEM_INSTRUCTIONS[input.mode];

  const systemContent = [
    'You are an assistant for writing Telegram channel posts.',
    modeInstruction,
    `Write in ${languageName}. Short paragraphs, no filler.`,
    'Do not use emoji unless the user asks.',
    `Maximum ${maxChars} characters.`,
    'Return only the post text, no preamble or markdown fences.',
  ].join('\n');

  const trimmedSelection = input.selection?.trim() ?? '';
  const trimmedContext =
    input.includePostContext && input.context?.trim()
      ? input.context.trim()
      : '';

  const userParts: string[] = [];

  if (input.mode === 'generate') {
    userParts.push(input.prompt.trim());
    if (trimmedContext) {
      userParts.push('', 'Current post draft:', trimmedContext);
    }
  } else {
    const textToEdit = trimmedSelection || trimmedContext;
    if (textToEdit) {
      userParts.push('Text to edit:', textToEdit);
    }
    userParts.push('', input.prompt.trim());
  }

  return [
    { role: 'system', content: systemContent },
    { role: 'user', content: userParts.join('\n') },
  ];
}
