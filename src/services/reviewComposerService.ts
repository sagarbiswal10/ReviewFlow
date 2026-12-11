import type { PackageTier, ReviewLanguage } from '../types';
import type { BusinessCatalog } from './businessCatalogService';
import { PlaceholderResolver, type ComposerSelections } from './placeholderResolver';
import type { ComposerTemplateConfig } from './reviewTemplateService';
import { ReviewValidationService } from './reviewValidationService';

export interface ComposeReviewRequest {
  catalog: BusinessCatalog;
  template: ComposerTemplateConfig;
  selections: ComposerSelections;
  language: ReviewLanguage;
  variantIndex?: number;
  useAiPolish?: boolean;
  packageTier?: PackageTier;
  visitorId?: string;
}

export interface ComposeReviewResult {
  ok: boolean;
  reviewText: string;
  source: 'template' | 'hybrid_ai';
  errorMessage?: string;
}

export const ReviewComposerService = {
  /**
   * Hybrid review generator: builds a grounded deterministic template draft first
   * to avoid unnecessary API calls and hallucinations, and optionally polishes
   * phrasing via Gemini when requested while validating sentiment preservation.
   */
  async composeReview(req: ComposeReviewRequest): Promise<ComposeReviewResult> {
    const check = ReviewValidationService.validateSelections(req.selections, req.language, req.template);
    if (!check.valid) {
      return {
        ok: false,
        reviewText: '',
        source: 'template',
        errorMessage: check.errorMessage,
      };
    }

    const templateDraft = PlaceholderResolver.resolveComposerSentences({
      catalog: req.catalog,
      template: req.template,
      selections: req.selections,
      language: req.language,
      variantIndex: req.variantIndex ?? 0,
    });

    if (!req.useAiPolish || !req.catalog.businessId) {
      return {
        ok: true,
        reviewText: templateDraft,
        source: 'template',
      };
    }

    const selectedSummary: string[] = [];
    if (req.selections.item?.trim()) {
      selectedSummary.push(`Item: ${req.selections.item.trim()}`);
    }
    const orderedFields = [
      ['itemExperience', 'Item Experience'],
      ['quality', 'Quality'],
      ['staff', 'Staff'],
      ['environment', 'Cleanliness & Setup'],
      ['pricing', 'Pricing'],
      ['overall', 'Overall Impression'],
    ] as const;
    for (const [key, label] of orderedFields) {
      const opt = PlaceholderResolver.resolveOption(req.template, key, req.selections[key]);
      if (opt) {
        selectedSummary.push(`${label}: ${opt.labels[req.language]} (${opt.sentiment})`);
      }
    }

    try {
      const { apiFetch } = await import('../utils/apiClient');
      const res = await apiFetch('/api/generate-review', {
        method: 'POST',
        timeoutMs: 9000,
        body: JSON.stringify({
          businessId: req.catalog.businessId,
          visitorId: req.visitorId,
          businessName: req.catalog.businessName,
          category: req.catalog.category,
          subcategoryName: req.catalog.subcategoryName,
          packageTier: req.packageTier || 'standard_plus',
          mode: 'composer_polish',
          language: req.language,
          variationSeed: (req.variantIndex ?? 0) + 1,
          composerTemplateDraft: templateDraft,
          composerFacts: selectedSummary,
          responses: [],
          style: 'short',
        }),
      });
      if (!res.ok) {
        return { ok: true, reviewText: templateDraft, source: 'template' };
      }
      const data = (await res.json().catch(() => ({}))) as { review?: unknown };
      const aiText = typeof data.review === 'string' ? data.review.trim() : '';
      if (!aiText) {
        return { ok: true, reviewText: templateDraft, source: 'template' };
      }
      const validation = ReviewValidationService.validateComposedDraft({
        text: aiText,
        template: req.template,
        selections: req.selections,
        language: req.language,
      });
      if (!validation.valid) {
        return { ok: true, reviewText: templateDraft, source: 'template' };
      }
      return {
        ok: true,
        reviewText: aiText,
        source: 'hybrid_ai',
      };
    } catch {
      return {
        ok: true,
        reviewText: templateDraft,
        source: 'template',
      };
    }
  },
};
