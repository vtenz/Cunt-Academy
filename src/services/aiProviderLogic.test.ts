import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDefaultAiConfig,
  describeAiStatusFa,
  formatAiModelBadge,
  hasConfiguredAiKey,
  mergeIncomingAiConfig,
  normalizeBaseUrl,
  parseAiJsonArray,
  parseAiJsonObject,
  resolveChatCompletionsUrl,
  sanitizeAiConfigForSync,
} from './aiProviderLogic';

describe('aiProviderLogic', () => {
  it('normalizes trailing slashes on base URLs', () => {
    assert.equal(normalizeBaseUrl('https://openrouter.ai/api/v1/// '), 'https://openrouter.ai/api/v1');
    assert.equal(normalizeBaseUrl(''), '');
  });

  it('resolves chat completion endpoints accurately for OpenAI-compatible and Gemini providers', () => {
    assert.equal(
      resolveChatCompletionsUrl('openrouter', 'https://openrouter.ai/api/v1/', 'google/gemini-2.5-flash'),
      'https://openrouter.ai/api/v1/chat/completions'
    );
    assert.equal(
      resolveChatCompletionsUrl('custom', 'https://example.com/v1/chat/completions', 'my-model'),
      'https://example.com/v1/chat/completions'
    );
    assert.equal(
      resolveChatCompletionsUrl(
        'gemini',
        'https://generativelanguage.googleapis.com/v1beta',
        'gemini-2.5-flash',
        'AIzaTEST'
      ),
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=AIzaTEST'
    );
  });

  it('merges incoming config and resets verified state when key or provider changes', () => {
    const base = {
      ...buildDefaultAiConfig('openrouter'),
      apiKey: 'sk-old',
      verified: true,
      verifiedAt: 1000,
      lastLatencyMs: 250,
    };

    const changedKey = mergeIncomingAiConfig(base, { apiKey: 'sk-new' });
    assert.equal(changedKey.verified, false);
    assert.equal(changedKey.verifiedAt, null);
    assert.equal(changedKey.lastLatencyMs, null);

    const changedProvider = mergeIncomingAiConfig(base, { provider: 'deepseek' });
    assert.equal(changedProvider.provider, 'deepseek');
    assert.equal(changedProvider.verified, false);

    const cleared = mergeIncomingAiConfig(base, { apiKey: '   ' });
    assert.equal(hasConfiguredAiKey(cleared), false);
    assert.equal(cleared.verified, false);
  });

  it('sanitizes sync payload and formats honest badges & status messages', () => {
    const unset = buildDefaultAiConfig('openai');
    assert.equal(formatAiModelBadge(unset), 'بدون کلید AI');
    assert.match(describeAiStatusFa(unset), /کلید API ثبت نشده/);

    const active = mergeIncomingAiConfig(unset, {
      apiKey: 'sk-proj-123',
      model: 'gpt-4o-mini',
      verified: true,
      lastLatencyMs: 312,
    });
    assert.equal(formatAiModelBadge(active), 'OpenAI · gpt-4o-mini');
    assert.match(describeAiStatusFa(active), /312ms/);

    const synced = sanitizeAiConfigForSync(active);
    assert.ok(synced);
    assert.equal(synced?.provider, 'openai');
    assert.equal(synced?.apiKey, 'sk-proj-123');
    assert.equal(synced?.verified, true);
  });

  it('parses fenced and raw JSON objects and arrays safely', () => {
    const obj = parseAiJsonObject<{ contextualMeaningFa: string }>(
      'Here you go:\n```json\n{"contextualMeaningFa": "تجربه کردن"}\n```'
    );
    assert.equal(obj?.contextualMeaningFa, 'تجربه کردن');

    const arrFromObj = parseAiJsonArray<string>('{"translations": ["سلام", "خداحافظ"]}');
    assert.deepEqual(arrFromObj, ['سلام', 'خداحافظ']);

    const directArr = parseAiJsonArray<string>('["یک", "دو"]');
    assert.deepEqual(directArr, ['یک', 'دو']);

    assert.equal(parseAiJsonObject('not json at all'), null);
    assert.equal(parseAiJsonArray('also invalid'), null);
  });
});
