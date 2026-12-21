import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  aiFlashcardDraftToLeitnerCardPatch,
  buildAiFlashcardPrompt,
  buildDefaultAiConfig,
  buildOneShotBatchPrompt,
  buildSavedFlashcardIndex,
  deduplicateSubtitleLines,
  describeAiStatusFa,
  findSavedMatchesForWordList,
  formatAiCardExplanationFa,
  formatAiModelBadge,
  hasConfiguredAiKey,
  mergeIncomingAiConfig,
  normalizeBaseUrl,
  parseAiFlashcardResponse,
  parseAiJsonArray,
  parseAiJsonObject,
  parseOneShotBatchResponse,
  planSubtitleTranslationBatches,
  resolveChatCompletionsUrl,
  sanitizeAiConfigForSync,
  stemEnglishWordBasic,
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

describe('savedFlashcardHighlighter', () => {
  it('stems regular and irregular English inflections conservatively', () => {
    assert.equal(stemEnglishWordBasic('going'), 'go');
    assert.equal(stemEnglishWordBasic('went'), 'go');
    assert.equal(stemEnglishWordBasic('strategies'), 'strategy');
    assert.equal(stemEnglishWordBasic('learned'), 'learn');
    assert.equal(stemEnglishWordBasic('stopped'), 'stop');
    assert.equal(stemEnglishWordBasic('is'), 'be');
  });

  it('matches exact words, lemma inflections, and multi-word saved phrases longest-first', () => {
    const index = buildSavedFlashcardIndex([
      { word: 'learn', status: 'learning', translationFa: 'یاد گرفتن' },
      { word: 'go through', status: 'learning', translationFa: 'تجربه کردن', isPhrase: true },
      { word: 'revolution', status: 'known', translationFa: 'انقلاب' },
      { word: 'in the long run', status: 'learning', translationFa: 'در درازمدت', isPhrase: true },
    ]);

    const words = ['We', 'are', 'going', 'through', 'a', 'revolution', 'while', 'learning', 'fast'];
    const matches = findSavedMatchesForWordList(words, index);

    assert.equal(matches[0], null);
    assert.equal(matches[2]?.matchType, 'phrase');
    assert.equal(matches[2]?.entry.word, 'go through');
    assert.equal(matches[2]?.spanStart, 2);
    assert.equal(matches[2]?.spanEnd, 3);
    assert.equal(matches[3]?.entry.word, 'go through');
    assert.equal(matches[5]?.matchType, 'exact');
    assert.equal(matches[5]?.entry.status, 'known');
    assert.equal(matches[7]?.matchType, 'lemma');
    assert.equal(matches[7]?.entry.word, 'learn');
  });
});

describe('oneShotSubtitleBatching', () => {
  it('deduplicates repeated lines and packs normal videos into a single API call', () => {
    const raw = [
      'Hello everyone!',
      '[Music]',
      'hello everyone!',
      'We are learning fast.',
      '[Music]',
      '',
    ];
    const plan = deduplicateSubtitleLines(raw);
    assert.equal(plan.uniqueLines.length, 3);
    assert.equal(plan.duplicateCount, 2);
    assert.deepEqual(plan.originToUniqueIdx, [0, 1, 0, 2, 1, -1]);

    const batches = planSubtitleTranslationBatches(plan.uniqueLines);
    assert.equal(batches.length, 1);

    const prompt = buildOneShotBatchPrompt(batches[0], 'en', 'fa');
    assert.match(prompt, /0\|\|Hello everyone!/);
    assert.match(prompt, /1\|\|\[Music\]/);
    assert.match(prompt, /2\|\|We are learning fast\./);
  });

  it('splits only very large transcripts into minimal batches', () => {
    const big = Array.from({ length: 40 }, (_, i) => ({
      index: i,
      text: 'This is a moderately long English subtitle line for testing batching.',
    }));
    const batches = planSubtitleTranslationBatches(big, 1200, 250);
    assert.ok(batches.length > 1 && batches.length < 5);
    const total = batches.reduce((acc, b) => acc + b.length, 0);
    assert.equal(total, 40);
  });

  it('parses indexed pipe responses, Persian digits, code fences, and JSON fallbacks reliably', () => {
    const pipeRes = parseOneShotBatchResponse(
      '```\n۰||سلام همگی!\n1||[موسیقی]\n2||خیلی سریع داریم یاد می‌گیریم.\n```',
      [0, 1, 2]
    );
    assert.deepEqual(pipeRes, {
      0: 'سلام همگی!',
      1: '[موسیقی]',
      2: 'خیلی سریع داریم یاد می‌گیریم.',
    });

    const partialRes = parseOneShotBatchResponse('0||خط اول\n2||خط سوم', [0, 1, 2]);
    assert.equal(partialRes[0], 'خط اول');
    assert.equal(partialRes[1], undefined);
    assert.equal(partialRes[2], 'خط سوم');

    const jsonFallback = parseOneShotBatchResponse('{"translations":["الف","ب"]}', [0, 1]);
    assert.deepEqual(jsonFallback, { 0: 'الف', 1: 'ب' });

    const plainFallback = parseOneShotBatchResponse('خط اول\nخط دوم', [0, 1]);
    assert.deepEqual(plainFallback, { 0: 'خط اول', 1: 'خط دوم' });
  });
});

describe('aiFlashcardDesigner', () => {
  it('builds a focused contextual prompt including video title and subtitle sentence', () => {
    const prompt = buildAiFlashcardPrompt({
      word: 'resilient',
      contextSentenceEn: 'We need resilient systems to handle failures.',
      contextSentenceFa: 'ما به سیستم‌های مقاوم نیاز داریم.',
      videoTitle: 'Tech Talk 2026',
    });
    assert.match(prompt, /"resilient"/);
    assert.match(prompt, /Tech Talk 2026/);
    assert.match(prompt, /We need resilient systems to handle failures\./);
    assert.match(prompt, /primaryMeaningFa/);
    assert.match(prompt, /collocations/);
  });

  it('parses fenced JSON flashcard responses and converts cleanly to a LeitnerCard patch', () => {
    const raw = '```json\n' + JSON.stringify({
      lemma: 'resilient',
      phonetic: '/rɪˈzɪl.jənt/',
      cefr: 'c1',
      registerFa: 'نیمه‌رسمی و حرفه‌ای',
      primaryMeaningFa: 'تاب‌آور و مقاوم',
      contextualNuanceFa: 'در این جمله به سیستمی اشاره دارد که بعد از خطا سریع بازیابی می‌شود.',
      englishDefinition: 'Able to recover quickly from difficulties or failures.',
      contextSentenceFa: 'ما به سیستم‌های تاب‌آور نیاز داریم تا خطاها را مدیریت کنند.',
      posEntries: [
        { pos: 'adjective', terms: ['تاب‌آور', 'مقاوم', 'انعطاف‌پذیر'] },
      ],
      examples: [
        { en: 'Kids are often surprisingly resilient.', fa: 'بچه‌ها اغلب به‌طرز شگفت‌آوری تاب‌آور هستند.', contextTag: 'روزمره' },
      ],
      collocations: [
        { phrase: 'resilient economy', meaningFa: 'اقتصاد مقاوم' },
        'highly resilient',
      ],
      synonyms: ['tough', 'adaptable', 'tough'],
      antonyms: ['fragile'],
      wordFamily: ['resilience (n)', 'resiliently (adv)'],
      commonMistakeFa: 'فقط به معنی سفت و سخت نیست، بلکه یعنی انعطاف‌پذیر بعد از ضربه.',
      mnemonicFa: 'ریشه‌اش در لاتین یعنی «برگشتن به عقب / جهش دوباره».',
    }) + '\n```';

    const draft = parseAiFlashcardResponse(
      raw,
      {
        word: 'Resilient',
        contextSentenceEn: 'We need resilient systems to handle failures.',
      },
      'OpenRouter · gemini-2.5-flash'
    );

    assert.ok(draft);
    assert.equal(draft.word, 'resilient');
    assert.equal(draft.cefr, 'C1');
    assert.equal(draft.primaryMeaningFa, 'تاب‌آور و مقاوم');
    assert.equal(draft.synonyms.length, 2); // deduplicated
    assert.equal(draft.collocations.length, 2);
    assert.equal(draft.collocations[1].phrase, 'highly resilient');
    assert.equal(draft.examples.length, 1);

    const summary = formatAiCardExplanationFa(draft);
    assert.match(summary, /ترفند حفظ:/);
    assert.match(summary, /نکته مهم:/);

    const patch = aiFlashcardDraftToLeitnerCardPatch(draft, {
      translationFa: 'تاب‌آور، انعطاف‌پذیر',
      customNotesFa: 'یادداشت من',
      videoId: 'vid-1',
      videoTitle: 'Demo Video',
      videoTimestampSec: 12.5,
    });
    assert.equal(patch.translationFa, 'تاب‌آور، انعطاف‌پذیر');
    assert.equal(patch.customNotesFa, 'یادداشت من');
    assert.equal(patch.aiCard.aiBadge, 'OpenRouter · gemini-2.5-flash');
    assert.equal(patch.videoId, 'vid-1');
    assert.equal(patch.tatoebaExamples.length, 1);
  });

  it('returns null when AI output is malformed or missing primary meaning', () => {
    assert.equal(parseAiFlashcardResponse('not json', { word: 'test' }), null);
    assert.equal(parseAiFlashcardResponse('{"synonyms":["a"]}', { word: 'test' }), null);
  });
});


