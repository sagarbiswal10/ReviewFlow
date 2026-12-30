import type {
  AiBusinessClassification,
  BusinessCategory,
  DynamicDashboardConfig,
  InformationSourceRecord,
  KnowledgeAttributeItem,
  KnowledgeProductItem,
  KnowledgeServiceItem,
  StaffMemberProfile,
} from '../types';
import { apiFetch, formatApiError, parseApiJson } from '../utils/apiClient';
import type { ClassificationReconciliationDiff } from '../utils/knowledgeProfilePure';

export interface UploadedDocumentPayload {
  fileName: string;
  mimeType: string;
  base64Data?: string;
  textContent?: string;
}

export interface ExtractedBusinessIntelligencePayload {
  businessIdentity: {
    businessName: string;
    mainCategory: string;
    legacyCategory: BusinessCategory;
    customBusinessType: string;
    secondaryActivities: string[];
    businessDescription: string;
    locality: string;
    city: string;
    targetCustomers: string[];
  };
  aiClassification?: AiBusinessClassification;
  classificationDiff?: ClassificationReconciliationDiff;
  products: KnowledgeProductItem[];
  services: KnowledgeServiceItem[];
  staffMembers: StaffMemberProfile[];
  specialties: KnowledgeAttributeItem[];
  amenities: KnowledgeAttributeItem[];
  experienceAttributes: KnowledgeAttributeItem[];
  uniqueSellingPoints: string[];
  uiConfiguration: DynamicDashboardConfig;
  informationSource: InformationSourceRecord;
  usedAiModel?: string;
}

interface IntelligenceApiResponse {
  intelligence?: ExtractedBusinessIntelligencePayload;
  classification?: AiBusinessClassification;
  diff?: ClassificationReconciliationDiff;
  error?: string;
}

export interface ClassifyBusinessResult {
  intelligence: ExtractedBusinessIntelligencePayload;
  classification: AiBusinessClassification;
  diff?: ClassificationReconciliationDiff;
}

/**
 * Calls the backend Gemini classification endpoint (`/api/business-intelligence`, action `classify_business`).
 * Never exposes Gemini API keys to the browser. On failure, throws a user-friendly error so callers
 * retain the previous successfully saved classification untouched.
 */
export async function classifyBusinessApi(params: {
  businessName?: string;
  description: string;
  locality?: string;
  city?: string;
  products?: string[];
  services?: string[];
  specialties?: string[];
  amenities?: string[];
  existingClassification?: Partial<Pick<AiBusinessClassification, 'primaryCategory' | 'subcategories'>>;
}): Promise<ClassifyBusinessResult> {
  try {
    const res = await apiFetch('/api/business-intelligence', {
      method: 'POST',
      requireAuth: true,
      body: JSON.stringify({
        action: 'classify_business',
        businessName: params.businessName || '',
        description: params.description,
        locality: params.locality || '',
        city: params.city || '',
        products: params.products || [],
        services: params.services || [],
        specialties: params.specialties || [],
        amenities: params.amenities || [],
        ...(params.existingClassification
          ? { existingClassification: params.existingClassification }
          : {}),
      }),
    });
    const parsed = await parseApiJson<IntelligenceApiResponse>(res);
    if (!parsed.ok || !parsed.data?.intelligence) {
      throw new Error(
        parsed.data?.error ||
          'AI classification failed. Your previous saved categories were preserved.',
      );
    }
    const classification =
      parsed.data.classification || parsed.data.intelligence.aiClassification;
    if (!classification) {
      throw new Error(
        'AI returned an incomplete classification. Your previous saved categories were preserved.',
      );
    }
    return {
      intelligence: parsed.data.intelligence,
      classification,
      diff: parsed.data.diff || parsed.data.intelligence.classificationDiff,
    };
  } catch (err) {
    throw new Error(
      formatApiError(
        err,
        'Unable to classify business right now. Your previous saved categories were preserved.',
      ),
    );
  }
}

export async function analyzeBusinessDescriptionApi(params: {
  businessName?: string;
  description: string;
  locality?: string;
  city?: string;
}): Promise<ExtractedBusinessIntelligencePayload> {
  try {
    const res = await apiFetch('/api/business-intelligence', {
      method: 'POST',
      requireAuth: true,
      body: JSON.stringify({
        action: 'analyze_description',
        businessName: params.businessName || '',
        description: params.description,
        locality: params.locality || '',
        city: params.city || '',
      }),
    });
    const parsed = await parseApiJson<IntelligenceApiResponse>(res);
    if (!parsed.ok || !parsed.data?.intelligence) {
      throw new Error(parsed.data?.error || 'Failed to analyze business description.');
    }
    return parsed.data.intelligence;
  } catch (err) {
    throw new Error(formatApiError(err, 'Unable to analyze business description right now.'));
  }
}

export async function importBusinessFromWebsiteApi(params: {
  businessName?: string;
  websiteUrl: string;
  locality?: string;
  city?: string;
}): Promise<ExtractedBusinessIntelligencePayload> {
  try {
    const res = await apiFetch('/api/business-intelligence', {
      method: 'POST',
      requireAuth: true,
      body: JSON.stringify({
        action: 'import_website',
        businessName: params.businessName || '',
        websiteUrl: params.websiteUrl,
        locality: params.locality || '',
        city: params.city || '',
      }),
    });
    const parsed = await parseApiJson<IntelligenceApiResponse>(res);
    if (!parsed.ok || !parsed.data?.intelligence) {
      throw new Error(
        parsed.data?.error || 'Could not extract structured data from this website URL.',
      );
    }
    return parsed.data.intelligence;
  } catch (err) {
    throw new Error(formatApiError(err, 'Unable to import business information from website.'));
  }
}

export async function extractBusinessDocumentsApi(params: {
  businessName?: string;
  locality?: string;
  city?: string;
  description?: string;
  documents: UploadedDocumentPayload[];
}): Promise<ExtractedBusinessIntelligencePayload> {
  try {
    const res = await apiFetch('/api/business-intelligence', {
      method: 'POST',
      requireAuth: true,
      body: JSON.stringify({
        action: 'extract_documents',
        businessName: params.businessName || '',
        locality: params.locality || '',
        city: params.city || '',
        description: params.description || '',
        documents: params.documents,
      }),
    });
    const parsed = await parseApiJson<IntelligenceApiResponse>(res);
    if (!parsed.ok || !parsed.data?.intelligence) {
      throw new Error(parsed.data?.error || 'Could not extract items from uploaded documents.');
    }
    return parsed.data.intelligence;
  } catch (err) {
    throw new Error(formatApiError(err, 'Unable to extract business documents right now.'));
  }
}

const MAX_SINGLE_FILE_BYTES = 5 * 1024 * 1024; // 5 MB raw per file

/**
 * Reads uploaded browser File objects into base64 or plain text payloads ready for
 * `/api/business-intelligence` (`action: 'extract_documents'`).
 */
export async function readFilesForExtraction(files: File[]): Promise<UploadedDocumentPayload[]> {
  const selected = files.slice(0, 5);
  const results: UploadedDocumentPayload[] = [];

  for (const file of selected) {
    if (file.size > MAX_SINGLE_FILE_BYTES) {
      throw new Error(
        `"${file.name}" is ${(file.size / (1024 * 1024)).toFixed(1)} MB. Maximum per-file size is 5 MB.`,
      );
    }

    const lowerName = file.name.toLowerCase();
    let mimeType = file.type || '';
    if (!mimeType) {
      if (lowerName.endsWith('.pdf')) mimeType = 'application/pdf';
      else if (lowerName.endsWith('.png')) mimeType = 'image/png';
      else if (lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg')) mimeType = 'image/jpeg';
      else if (lowerName.endsWith('.webp')) mimeType = 'image/webp';
      else if (lowerName.endsWith('.csv')) mimeType = 'text/csv';
      else if (lowerName.endsWith('.txt') || lowerName.endsWith('.md')) mimeType = 'text/plain';
    }

    if (mimeType.startsWith('text/')) {
      const textContent = await file.text();
      results.push({
        fileName: file.name,
        mimeType,
        textContent: textContent.slice(0, 12_000),
      });
    } else {
      const base64Data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const raw = typeof reader.result === 'string' ? reader.result : '';
          const stripped = raw.replace(/^data:[^;]+;base64,/, '');
          resolve(stripped);
        };
        reader.onerror = () => reject(new Error(`Could not read file "${file.name}".`));
        reader.readAsDataURL(file);
      });
      results.push({
        fileName: file.name,
        mimeType: mimeType || 'application/octet-stream',
        base64Data,
      });
    }
  }

  return results;
}
