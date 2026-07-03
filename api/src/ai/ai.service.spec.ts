import { buildAiChatMessages } from './ai.constants';
import { generatePostSchema } from './ai.schemas';

describe('buildAiChatMessages', () => {
  it('includes context when includePostContext is true and context is non-empty', () => {
    const messages = buildAiChatMessages({
      prompt: 'Write about testing',
      mode: 'generate',
      includePostContext: true,
      context: '  Draft line  ',
      language: 'ru',
      lengthMode: 'without_media',
    });

    expect(messages).toHaveLength(2);
    expect(messages[0]?.role).toBe('system');
    expect(messages[0]?.content).toContain('Russian');
    expect(messages[0]?.content).toContain('4096');
    expect(messages[1]?.content).toContain('Write about testing');
    expect(messages[1]?.content).toContain('Current post draft:');
    expect(messages[1]?.content).toContain('Draft line');
  });

  it('omits context when includePostContext is false', () => {
    const messages = buildAiChatMessages({
      prompt: 'Hello',
      mode: 'generate',
      includePostContext: false,
      context: 'Existing draft',
      language: 'en',
      lengthMode: 'with_media',
    });

    expect(messages[1]?.content).toBe('Hello');
    expect(messages[1]?.content).not.toContain('Current post draft');
  });

  it('omits context when includePostContext is true but context is empty', () => {
    const messages = buildAiChatMessages({
      prompt: 'Hello',
      mode: 'generate',
      includePostContext: true,
      context: '   ',
      language: 'en',
      lengthMode: 'with_media',
    });

    expect(messages[1]?.content).toBe('Hello');
    expect(messages[0]?.content).toContain('1024');
  });

  it('uses selection for shorten mode', () => {
    const messages = buildAiChatMessages({
      prompt: 'Make it shorter',
      mode: 'shorten',
      includePostContext: true,
      context: 'Full post body',
      selection: 'Selected paragraph',
      language: 'ru',
      lengthMode: 'without_media',
    });

    expect(messages[0]?.content).toContain('Shorten');
    expect(messages[1]?.content).toContain('Text to edit:');
    expect(messages[1]?.content).toContain('Selected paragraph');
    expect(messages[1]?.content).not.toContain('Full post body');
    expect(messages[1]?.content).toContain('Make it shorter');
  });

  it('uses full context for rewrite when selection is empty', () => {
    const messages = buildAiChatMessages({
      prompt: 'Make it livelier',
      mode: 'rewrite',
      includePostContext: true,
      context: 'Full draft text',
      language: 'en',
      lengthMode: 'with_media',
    });

    expect(messages[0]?.content).toContain('Rewrite');
    expect(messages[1]?.content).toContain('Full draft text');
  });
});

describe('generatePostSchema', () => {
  it('rejects generate mode without prompt', () => {
    const parsed = generatePostSchema.safeParse({
      prompt: '',
      mode: 'generate',
      includePostContext: false,
      language: 'ru',
      lengthMode: 'without_media',
    });

    expect(parsed.success).toBe(false);
  });

  it('rejects edit mode without context or selection', () => {
    const parsed = generatePostSchema.safeParse({
      prompt: 'Shorten this',
      mode: 'shorten',
      includePostContext: false,
      language: 'ru',
      lengthMode: 'without_media',
    });

    expect(parsed.success).toBe(false);
  });

  it('accepts shorten mode with selection', () => {
    const parsed = generatePostSchema.safeParse({
      prompt: 'Shorten this',
      mode: 'shorten',
      includePostContext: false,
      selection: 'Some text',
      language: 'ru',
      lengthMode: 'without_media',
    });

    expect(parsed.success).toBe(true);
  });
});
