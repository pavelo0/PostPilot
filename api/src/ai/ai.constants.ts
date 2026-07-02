export const AI_PROMPT_MAX_LENGTH = 2000;

export const AI_LENGTH_LIMITS = {
  with_media: 1024,
  without_media: 4096,
} as const;

export type AiLengthMode = keyof typeof AI_LENGTH_LIMITS;
export type AiLanguage = 'ru' | 'en';

const LANGUAGE_NAMES: Record<AiLanguage, string> = {
  ru: 'Russian',
  en: 'English',
};

/**
 * Builds OpenRouter chat messages for post generation.
 */
export function buildAiChatMessages(input: {
  prompt: string;
  includePostContext: boolean;
  context?: string;
  language: AiLanguage;
  lengthMode: AiLengthMode;
}): Array<{ role: 'system' | 'user'; content: string }> {
  const maxChars = AI_LENGTH_LIMITS[input.lengthMode];
  const languageName = LANGUAGE_NAMES[input.language];

  const systemContent = [
    'You are an assistant for writing Telegram channel posts.',
    `Write in ${languageName}. Short paragraphs, no filler.`,
    'Do not use emoji unless the user asks.',
    `Maximum ${maxChars} characters.`,
    'Return only the post text, no preamble or markdown fences.',
  ].join('\n');

  const trimmedContext =
    input.includePostContext && input.context?.trim()
      ? input.context.trim()
      : '';

  const userParts = [input.prompt.trim()];
  if (trimmedContext) {
    userParts.push('', 'Current post draft:', trimmedContext);
  }

  return [
    { role: 'system', content: systemContent },
    { role: 'user', content: userParts.join('\n') },
  ];
}
