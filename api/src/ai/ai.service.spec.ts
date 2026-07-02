import { buildAiChatMessages } from './ai.constants';

describe('buildAiChatMessages', () => {
  it('includes context when includePostContext is true and context is non-empty', () => {
    const messages = buildAiChatMessages({
      prompt: 'Write about testing',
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
      includePostContext: true,
      context: '   ',
      language: 'en',
      lengthMode: 'with_media',
    });

    expect(messages[1]?.content).toBe('Hello');
    expect(messages[0]?.content).toContain('1024');
  });
});
