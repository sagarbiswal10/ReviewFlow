import type {
  DynamicComposerCustomization,
  DynamicComposerFieldOverride,
  DynamicComposerOptionOverride,
  DynamicComposerStepOverride,
  FeedbackQuestion,
  ReviewLanguage,
} from '../types';

export const DYNAMIC_COMPOSER_CONFIG_ID = '__dynamic_composer_config__';

const SUPPORTED_LANGS: ReviewLanguage[] = ['en', 'hi', 'mr', 'hinglish'];
const VALID_FIELD_IDS = new Set([
  'item',
  'itemExperience',
  'quality',
  'staff',
  'environment',
  'pricing',
  'overall',
]);

function clampText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function sanitizeLangMap(raw: unknown, maxLen: number): Partial<Record<ReviewLanguage, string>> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const src = raw as Record<string, unknown>;
  const out: Partial<Record<ReviewLanguage, string>> = {};
  let count = 0;
  for (const lang of SUPPORTED_LANGS) {
    const clean = clampText(src[lang], maxLen);
    if (clean) {
      out[lang] = clean;
      count += 1;
    }
  }
  return count > 0 ? out : undefined;
}

export function sanitizeDynamicComposerConfig(raw?: unknown): DynamicComposerCustomization | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const src = raw as Record<string, unknown>;

  const heading = sanitizeLangMap(src.heading, 140);
  const subtitle = sanitizeLangMap(src.subtitle, 240);

  const steps: DynamicComposerStepOverride[] = [];
  if (Array.isArray(src.steps)) {
    for (const item of src.steps.slice(0, 8)) {
      if (!item || typeof item !== 'object') continue;
      const obj = item as Record<string, unknown>;
      const id = clampText(obj.id, 48);
      if (!id) continue;
      const sentenceTemplate = sanitizeLangMap(obj.sentenceTemplate, 260);
      const enabled = typeof obj.enabled === 'boolean' ? obj.enabled : undefined;
      if (enabled === undefined && !sentenceTemplate) continue;
      steps.push({
        id,
        ...(enabled !== undefined ? { enabled } : {}),
        ...(sentenceTemplate ? { sentenceTemplate } : {}),
      });
    }
  }

  const fields: Partial<Record<string, DynamicComposerFieldOverride>> = {};
  let hasFields = false;
  if (src.fields && typeof src.fields === 'object' && !Array.isArray(src.fields)) {
    for (const [fieldId, fieldRaw] of Object.entries(src.fields as Record<string, unknown>)) {
      if (!VALID_FIELD_IDS.has(fieldId)) continue;
      if (!fieldRaw || typeof fieldRaw !== 'object' || Array.isArray(fieldRaw)) continue;
      const fieldObj = fieldRaw as Record<string, unknown>;
      const placeholder = sanitizeLangMap(fieldObj.placeholder, 120);

      let cleanOptions: DynamicComposerOptionOverride[] | undefined;
      if (Array.isArray(fieldObj.options)) {
        const parsedOpts: DynamicComposerOptionOverride[] = [];
        for (let idx = 0; idx < fieldObj.options.slice(0, 15).length; idx += 1) {
          const optRaw = fieldObj.options[idx];
          if (!optRaw || typeof optRaw !== 'object') continue;
          const optObj = optRaw as Record<string, unknown>;
          const id = clampText(optObj.id, 64) || `custom_opt_${idx + 1}`;
          const sentiment =
            optObj.sentiment === 'neutral' || optObj.sentiment === 'negative'
              ? optObj.sentiment
              : 'positive';
          const labels = sanitizeLangMap(optObj.labels, 120);
          if (!labels) continue;
          const clauses = sanitizeLangMap(optObj.clauses, 180);
          parsedOpts.push({
            id,
            sentiment,
            labels,
            ...(clauses ? { clauses } : {}),
          });
        }
        if (parsedOpts.length > 0) {
          cleanOptions = parsedOpts;
        }
      }

      if (placeholder || cleanOptions) {
        fields[fieldId] = {
          ...(placeholder ? { placeholder } : {}),
          ...(cleanOptions ? { options: cleanOptions } : {}),
        };
        hasFields = true;
      }
    }
  }

  if (!heading && !subtitle && steps.length === 0 && !hasFields) {
    return undefined;
  }

  return {
    version: 1,
    ...(heading ? { heading } : {}),
    ...(subtitle ? { subtitle } : {}),
    ...(steps.length > 0 ? { steps } : {}),
    ...(hasFields ? { fields } : {}),
  };
}

export function extractGuidedQuestions(questions?: FeedbackQuestion[] | null): FeedbackQuestion[] {
  if (!Array.isArray(questions)) return [];
  return questions.filter((q) => q && q.id !== DYNAMIC_COMPOSER_CONFIG_ID);
}

export function extractDynamicComposerConfig(
  questions?: FeedbackQuestion[] | null,
): DynamicComposerCustomization | undefined {
  if (!Array.isArray(questions)) return undefined;
  const entry = questions.find((q) => q && q.id === DYNAMIC_COMPOSER_CONFIG_ID);
  if (!entry?.composerConfig) return undefined;
  return sanitizeDynamicComposerConfig(entry.composerConfig);
}

export function mergeDynamicComposerIntoQuestions(
  guidedQuestions: FeedbackQuestion[],
  composerConfig?: DynamicComposerCustomization | null,
): FeedbackQuestion[] {
  const cleanGuided = extractGuidedQuestions(guidedQuestions);
  const cleanConfig = sanitizeDynamicComposerConfig(composerConfig);
  if (!cleanConfig) {
    return cleanGuided.slice(0, 25);
  }
  const configQuestion: FeedbackQuestion = {
    id: DYNAMIC_COMPOSER_CONFIG_ID,
    prompt: 'Dynamic Composer Configuration',
    type: 'text',
    options: [],
    required: false,
    enabled: false,
    composerConfig: cleanConfig,
  };
  return [...cleanGuided.slice(0, 24), configQuestion];
}
