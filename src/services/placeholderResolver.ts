import type { ReviewLanguage } from '../types';
import type { BusinessCatalog } from './businessCatalogService';
import {
  mapCategoryToComposerDomain,
  type BlankSentiment,
  type ComposerChoiceOption,
  type ComposerDomainKey,
  type ComposerFieldId,
  type ComposerTemplateConfig,
} from './reviewTemplateService';

export type ComposerSelections = Partial<Record<ComposerFieldId, string>>;

export interface DraftTextSegment {
  type: 'text' | 'dropdown';
  value: string;
  slotIndex: number;
  kind?: 'product' | 'service';
  matchedItemName?: string;
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function capitalizeFirst(text: string): string {
  const t = text.trim();
  if (!t) return '';
  return t.charAt(0).toUpperCase() + t.slice(1);
}

function lowerFirst(text: string): string {
  const t = text.trim();
  if (!t) return '';
  return t.charAt(0).toLowerCase() + t.slice(1);
}

function joinWithContrast(
  a: string,
  b: string,
  aNeg: boolean,
  bPos: boolean,
  language: ReviewLanguage,
): string {
  if (!a) return b;
  if (!b) return a;
  if (aNeg && bPos) {
    const connector =
      language === 'hi'
        ? ', हालांकि'
        : language === 'mr'
          ? ', तरीही'
          : language === 'hinglish'
            ? ', par'
            : ', although';
    return `${a}${connector} ${lowerFirst(b)}`;
  }
  const connector =
    language === 'hi'
      ? ' और'
      : language === 'mr'
        ? ' आणि'
        : language === 'hinglish'
          ? ' aur'
          : ' and';
  return `${a}${connector} ${lowerFirst(b)}`;
}

function endPunctuation(language: ReviewLanguage): string {
  return language === 'hi' ? '।' : '.';
}

export const PlaceholderResolver = {
  resolveOption(
    template: ComposerTemplateConfig,
    fieldId: Exclude<ComposerFieldId, 'item'>,
    optionId?: string,
  ): ComposerChoiceOption | undefined {
    if (!optionId) return undefined;
    return template.fieldsById[fieldId]?.options?.find((opt) => opt.id === optionId);
  },

  /**
   * Composes a natural, human review from selected blanks across multiple
   * variation patterns while strictly omitting unselected fields and preserving
   * positive, neutral, and negative sentiment accurately.
   */
  resolveComposerSentences(params: {
    catalog: BusinessCatalog;
    template: ComposerTemplateConfig;
    selections: ComposerSelections;
    language: ReviewLanguage;
    variantIndex?: number;
  }): string {
    const { catalog, template, selections, language } = params;
    const variant = Math.abs(Math.round(params.variantIndex ?? 0)) % 3;
    const punct = endPunctuation(language);
    const domain: ComposerDomainKey = template.domain;
    const isFood = domain === 'food';
    const biz = catalog.businessName;

    const item = (selections.item || '').trim();
    const itemExpOpt = this.resolveOption(template, 'itemExperience', selections.itemExperience);
    const qualOpt = this.resolveOption(template, 'quality', selections.quality);
    const staffOpt = this.resolveOption(template, 'staff', selections.staff);
    const envOpt = this.resolveOption(template, 'environment', selections.environment);
    const priceOpt = this.resolveOption(template, 'pricing', selections.pricing);
    const overallOpt = this.resolveOption(template, 'overall', selections.overall);

    const itemExpClause = itemExpOpt?.clauses[language] || '';
    const qualClause = qualOpt?.clauses[language] || '';
    const staffClause = staffOpt?.clauses[language] || '';
    const envClause = envOpt?.clauses[language] || '';
    const priceClause = priceOpt?.clauses[language] || '';
    const overallClause = overallOpt?.clauses[language] || '';

    const sentences: string[] = [];

    // Sentence 1: Lead item &/or experience with item + business name
    if (item && itemExpClause) {
      if (language === 'en') {
        const verb = isFood ? 'tried' : 'picked';
        const leadVariants = [
          `I recently ${verb} the ${item} at ${biz}, and ${lowerFirst(itemExpClause)}.`,
          `Went to ${biz} for ${item} — ${lowerFirst(itemExpClause)}.`,
          `Got the ${item} at ${biz} and ${lowerFirst(itemExpClause)}.`,
        ];
        sentences.push(leadVariants[variant]);
      } else if (language === 'hi') {
        const hiLeads = [
          `मैंने ${biz} में ${item} ट्राई किया और ${itemExpClause}।`,
          `हाल ही में ${biz} से ${item} लिया था, ${itemExpClause}।`,
          `${biz} में ${item} के लिए आया था और ${itemExpClause}।`,
        ];
        sentences.push(hiLeads[variant]);
      } else if (language === 'mr') {
        const mrLeads = [
          `मी ${biz} मध्ये ${item} घेतलं आणि ${itemExpClause}.`,
          `नुकतंच ${biz} इथे ${item} अनुभवले, ${itemExpClause}.`,
          `${biz} मध्ये ${item} साठी आलो होतो आणि ${itemExpClause}.`,
        ];
        sentences.push(mrLeads[variant]);
      } else {
        const hingLeads = [
          `Main ${biz} pe ${item} try kia aur ${itemExpClause}.`,
          `Abhi ${biz} se ${item} lia tha — ${itemExpClause}.`,
          `${biz} mai ${item} ke liye gaya tha aur ${itemExpClause}.`,
        ];
        sentences.push(hingLeads[variant]);
      }
    } else if (item) {
      if (language === 'en') {
        sentences.push(
          variant === 1
            ? `Visited ${biz} for ${item}.`
            : `I recently ${isFood ? 'tried' : 'went for'} ${item} at ${biz}.`,
        );
      } else if (language === 'hi') {
        sentences.push(`मैंने ${biz} में ${item} ट्राई किया।`);
      } else if (language === 'mr') {
        sentences.push(`मी ${biz} मध्ये ${item} घेतलं.`);
      } else {
        sentences.push(`Maine ${biz} pe ${item} try kia.`);
      }
    } else if (itemExpClause) {
      if (language === 'en') {
        sentences.push(`At ${biz}, ${lowerFirst(itemExpClause)}.`);
      } else if (language === 'hi') {
        sentences.push(`${biz} में ${itemExpClause}।`);
      } else if (language === 'mr') {
        sentences.push(`${biz} मध्ये ${itemExpClause}.`);
      } else {
        sentences.push(`${biz} pe ${itemExpClause}.`);
      }
    }

    // Sentence 2: Quality + Staff (joining negative + positive with contrast connector cleanly)
    const expNeg = itemExpOpt?.sentiment === 'negative';
    const qualNeg = qualOpt?.sentiment === 'negative';
    const staffPos = staffOpt?.sentiment === 'positive';
    const pricePos = priceOpt?.sentiment === 'positive';

    if (qualClause && staffClause && priceClause && qualNeg && (staffPos || pricePos)) {
      const staffPrice = joinWithContrast(
        staffClause,
        priceClause,
        false,
        false,
        language,
      );
      const contrast = joinWithContrast(
        capitalizeFirst(qualClause),
        staffPrice,
        true,
        true,
        language,
      );
      sentences.push(`${contrast}${punct}`);
    } else {
      if (qualClause && staffClause) {
        const combined = joinWithContrast(
          capitalizeFirst(qualClause),
          staffClause,
          Boolean(qualNeg || expNeg),
          Boolean(staffPos),
          language,
        );
        sentences.push(`${combined}${punct}`);
      } else if (qualClause) {
        sentences.push(`${capitalizeFirst(qualClause)}${punct}`);
      } else if (staffClause) {
        if (expNeg && staffPos && sentences.length > 0 && language === 'en') {
          sentences.push(`On the plus side, ${lowerFirst(staffClause)}.`);
        } else {
          sentences.push(`${capitalizeFirst(staffClause)}${punct}`);
        }
      }

      if (envClause && priceClause) {
        const combinedEnvPrice = joinWithContrast(
          capitalizeFirst(envClause),
          priceClause,
          envOpt?.sentiment === 'negative',
          Boolean(pricePos),
          language,
        );
        sentences.push(`${combinedEnvPrice}${punct}`);
      } else if (envClause) {
        sentences.push(`${capitalizeFirst(envClause)}${punct}`);
      } else if (priceClause) {
        sentences.push(`${capitalizeFirst(priceClause)}${punct}`);
      }
    }

    if (qualClause && staffClause && priceClause && qualNeg && (staffPos || pricePos) && envClause) {
      sentences.push(`${capitalizeFirst(envClause)}${punct}`);
    }

    // Final sentence: Overall impression
    if (overallClause) {
      sentences.push(`${capitalizeFirst(overallClause)}${punct}`);
    }

    // If no item sentence ran and sentences has >= 1 item without biz name, weave biz cleanly on first sentence
    const joined = sentences.join(' ').replace(/\s+/g, ' ').trim();
    if (joined && !joined.toLowerCase().includes(biz.toLowerCase())) {
      if (language === 'en') return `${biz}: ${joined}`;
      return `${biz} — ${joined}`;
    }
    return joined;
  },

  /**
   * Splits a drafted review into plain text segments and interactive catalogue dropdowns
   * wherever any configured product/service name from the business catalogue appears.
   * For example: "Tried Chicken Focaccia..." -> [Text("Tried "), Dropdown("Chicken Focaccia"), Text("...")]
   */
  tokenizeReviewWithCatalogueDropdowns(
    draftText: string,
    catalog: BusinessCatalog,
  ): DraftTextSegment[] {
    if (!draftText || catalog.allItems.length === 0) {
      return [{ type: 'text', value: draftText, slotIndex: 0 }];
    }

    const candidates = [...catalog.allItems]
      .filter((item) => item.name.trim().length >= 2)
      .sort((a, b) => b.name.length - a.name.length);
    if (candidates.length === 0) {
      return [{ type: 'text', value: draftText, slotIndex: 0 }];
    }

    const itemByLower = new Map<string, typeof candidates[number]>();
    for (const c of candidates) {
      itemByLower.set(c.name.toLowerCase(), c);
    }

    const patternSource = candidates.map((c) => escapeRegExp(c.name.trim())).join('|');
    // Match whole terms (supports ASCII & Devanagari word boundaries without regex lookbehind for older Android WebViews)
    let matcher: RegExp;
    try {
      matcher = new RegExp(`(^|[^\\p{L}\\p{N}])(${patternSource})(?=$|[^\\p{L}\\p{N}])`, 'giu');
    } catch {
      matcher = new RegExp(`(^|[^a-zA-Z0-9])(${patternSource})(?=$|[^a-zA-Z0-9])`, 'gi');
    }

    const segments: DraftTextSegment[] = [];
    let cursor = 0;
    let slotCounter = 0;
    let match: RegExpExecArray | null;
    while ((match = matcher.exec(draftText)) !== null) {
      const prefix = match[1] || '';
      const rawMatched = match[2];
      const start = match.index + prefix.length;
      if (start > cursor) {
        segments.push({
          type: 'text',
          value: draftText.slice(cursor, start),
          slotIndex: slotCounter,
        });
      }
      const catalogMeta = itemByLower.get(rawMatched.toLowerCase());
      segments.push({
        type: 'dropdown',
        value: rawMatched,
        slotIndex: slotCounter,
        kind: catalogMeta?.kind || 'product',
        matchedItemName: catalogMeta?.name || rawMatched,
      });
      slotCounter += 1;
      cursor = start + rawMatched.length;
    }

    if (cursor < draftText.length) {
      segments.push({
        type: 'text',
        value: draftText.slice(cursor),
        slotIndex: slotCounter,
      });
    }

    return segments.length > 0 ? segments : [{ type: 'text', value: draftText, slotIndex: 0 }];
  },

  /** Replaces a single matched catalogue dropdown occurrence inside a drafted review cleanly. */
  replaceDraftSegmentItem(
    draftText: string,
    catalog: BusinessCatalog,
    targetSlotIndex: number,
    nextItemName: string,
  ): string {
    const cleanNext = nextItemName.trim();
    if (!cleanNext) return draftText;
    const segments = this.tokenizeReviewWithCatalogueDropdowns(draftText, catalog);
    let replaced = false;
    const rebuilt = segments
      .map((seg) => {
        if (seg.type === 'dropdown' && seg.slotIndex === targetSlotIndex) {
          replaced = true;
          // Preserve initial uppercase if the matched item started the sentence
          const startsSentence =
            seg.value[0] === seg.value[0].toUpperCase() && seg.value[0] !== seg.value[0].toLowerCase();
          return startsSentence
            ? cleanNext.charAt(0).toUpperCase() + cleanNext.slice(1)
            : cleanNext;
        }
        return seg.value;
      })
      .join('');
    return replaced ? rebuilt : draftText;
  },

  /**
   * Applies customer-selected catalogue items (or custom dish/service entries) into a
   * drafted review as clean, natural text — replacing existing catalogue item mentions
   * and cleanly weaving selections in if the draft used generic wording.
   */
  applySelectedItemsToDraft(
    draftText: string,
    catalog: BusinessCatalog,
    selectedItems: string[],
    language: ReviewLanguage = 'en',
  ): string {
    const cleanSelected = selectedItems.map((s) => s.trim()).filter(Boolean);
    if (cleanSelected.length === 0 || !draftText.trim()) return draftText;

    const joiner =
      language === 'hi'
        ? ' और '
        : language === 'mr'
          ? ' आणि '
          : language === 'hinglish'
            ? ' aur '
            : ' and ';

    const formatList = (items: string[]): string => {
      if (items.length === 1) return items[0];
      if (items.length === 2) return `${items[0]}${joiner}${items[1]}`;
      return `${items.slice(0, -1).join(', ')}${joiner}${items[items.length - 1]}`;
    };

    const formatted = formatList(cleanSelected);
    const segments = this.tokenizeReviewWithCatalogueDropdowns(draftText, catalog);
    const dropdownIndices = segments
      .filter((s) => s.type === 'dropdown')
      .map((s) => s.slotIndex);

    if (dropdownIndices.length > 0) {
      let dropdownOrder = 0;
      return segments
        .map((seg) => {
          if (seg.type !== 'dropdown') return seg.value;
          const replacement =
            dropdownOrder === 0
              ? formatted
              : cleanSelected[dropdownOrder % cleanSelected.length];
          dropdownOrder += 1;
          const startsSentence =
            seg.value[0] === seg.value[0].toUpperCase() &&
            seg.value[0] !== seg.value[0].toLowerCase();
          return startsSentence
            ? replacement.charAt(0).toUpperCase() + replacement.slice(1)
            : replacement;
        })
        .join('');
    }

    const lowerDraft = draftText.toLowerCase();
    if (cleanSelected.every((item) => lowerDraft.includes(item.toLowerCase()))) {
      return draftText;
    }

    // Fall back to weaving a crisp, category-appropriate mention when the draft used generic wording
    const domain = mapCategoryToComposerDomain(catalog.category, catalog.subcategoryName);
    const leadNote =
      domain === 'food'
        ? language === 'hi'
          ? `हमने ${formatted} ट्राई किया।`
          : language === 'mr'
            ? `आम्ही ${formatted} घेतलं.`
            : language === 'hinglish'
              ? `Humne ${formatted} try kiya.`
              : `Had the ${formatted}.`
        : domain === 'retail'
          ? language === 'hi'
            ? `यहाँ से ${formatted} लिया।`
            : language === 'mr'
              ? `येथून ${formatted} घेतले.`
              : language === 'hinglish'
                ? `Yahan se ${formatted} liya.`
                : `Picked up ${formatted}.`
          : language === 'hi'
            ? `${formatted} के लिए विजिट किया।`
            : language === 'mr'
              ? `${formatted} साठी भेट दिली.`
              : language === 'hinglish'
                ? `${formatted} ke liye visit kiya.`
                : `Visited for ${formatted}.`;
    return `${leadNote} ${draftText}`.trim();
  },

  inferOverallSentiment(
    template: ComposerTemplateConfig,
    selections: ComposerSelections,
  ): BlankSentiment {
    const ids: Array<Exclude<ComposerFieldId, 'item'>> = [
      'overall',
      'itemExperience',
      'quality',
      'staff',
      'environment',
      'pricing',
    ];
    let pos = 0;
    let neg = 0;
    for (const id of ids) {
      const opt = this.resolveOption(template, id, selections[id]);
      if (!opt) continue;
      if (opt.sentiment === 'positive') pos += 1;
      else if (opt.sentiment === 'negative') neg += 1;
    }
    if (neg > pos) return 'negative';
    if (neg > 0 && pos > 0) return 'neutral';
    if (pos > 0) return 'positive';
    return 'neutral';
  },
};
