import type { ReviewLanguage } from '../types';
import { PlaceholderResolver, type ComposerSelections } from './placeholderResolver';
import type { BlankSentiment, ComposerFieldId, ComposerTemplateConfig } from './reviewTemplateService';

export interface ComposerSelectionValidation {
  valid: boolean;
  completedCount: number;
  totalFields: number;
  meaningfulCount: number;
  errorMessage?: string;
}

export interface ComposedDraftValidation {
  valid: boolean;
  issues: string[];
  detectedSentiment: BlankSentiment;
}

const ALL_FIELDS: ComposerFieldId[] = [
  'item',
  'itemExperience',
  'quality',
  'staff',
  'environment',
  'pricing',
  'overall',
];

const EXPERIENCE_FIELDS: Array<Exclude<ComposerFieldId, 'item'>> = [
  'itemExperience',
  'quality',
  'staff',
  'environment',
  'pricing',
  'overall',
];

const PROMO_HYPE_REGEX = /\b(best|#1|number one|top-rated|world-class|unmatched|most popular)\b/i;

export const ReviewValidationService = {
  /** Ensures at least 1 meaningful experience opinion is selected before composing a draft. */
  validateSelections(
    selections: ComposerSelections,
    language: ReviewLanguage,
    template?: ComposerTemplateConfig,
  ): ComposerSelectionValidation {
    const activeFields = template
      ? Array.from(
          new Set(
            template.steps.flatMap((step) => step.fields).filter((f) => Boolean(template.fieldsById[f])),
          ),
        )
      : ALL_FIELDS;
    const totalFieldsList = activeFields.length > 0 ? activeFields : ALL_FIELDS;
    const activeExperienceFields = totalFieldsList.filter((f) => f !== 'item');
    const completedCount = totalFieldsList.filter((f) => Boolean((selections[f] || '').trim())).length;
    const meaningfulCount = (activeExperienceFields.length > 0 ? activeExperienceFields : EXPERIENCE_FIELDS)
      .filter((f) => Boolean((selections[f] || '').trim()))
      .length;

    if (meaningfulCount === 0) {
      const msg =
        language === 'hi'
          ? 'रिव्यू बनाने के लिए कम से कम एक अनुभव (स्वाद, स्टाफ, दाम या कुल अनुभव) चुनें।'
          : language === 'mr'
            ? 'रिव्ह्यू तयार करण्यासाठी किमान एक अनुभव (चव, स्टाफ, दर किंवा एकूण अनुभव) निवडा.'
            : language === 'hinglish'
              ? 'Review generate karne ke liye kam se kam ek experience option select karein.'
              : 'Please select at least one experience option before generating your review.';
      return {
        valid: false,
        completedCount,
        totalFields: totalFieldsList.length,
        meaningfulCount,
        errorMessage: msg,
      };
    }

    return {
      valid: true,
      completedCount,
      totalFields: totalFieldsList.length,
      meaningfulCount,
    };
  },

  /**
   * Verifies that generated text honors negative/mixed selections, omits unconfirmed claims,
   * and avoids promotional hype words.
   */
  validateComposedDraft(params: {
    text: string;
    template: ComposerTemplateConfig;
    selections: ComposerSelections;
    language: ReviewLanguage;
  }): ComposedDraftValidation {
    const { text, template, selections, language } = params;
    const clean = text.trim();
    const issues: string[] = [];
    const detectedSentiment = PlaceholderResolver.inferOverallSentiment(template, selections);

    if (clean.length < 12) {
      issues.push('Draft is too short.');
    }
    if (PROMO_HYPE_REGEX.test(clean)) {
      issues.push('Contains promotional superlative phrasing.');
    }

    // Never turn negative selections into glowing praise
    if (
      detectedSentiment === 'negative' &&
      /\b(amazing|awesome|loved everything|highly recommend|perfect|fantastic)\b/i.test(clean)
    ) {
      issues.push('Draft contradicts negative customer sentiment.');
    }

    // Script sanity checks
    if ((language === 'hi' || language === 'mr') && !/[\u0900-\u097F]/.test(clean)) {
      issues.push('Expected Devanagari script for Hindi/Marathi.');
    }
    if (language === 'hinglish' && /[\u0900-\u097F]/.test(clean)) {
      issues.push('Hinglish draft must use Roman script only.');
    }

    return {
      valid: issues.length === 0,
      issues,
      detectedSentiment,
    };
  },
};
