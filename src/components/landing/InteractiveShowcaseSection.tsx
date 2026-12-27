import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Award,
  BarChart3,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileBarChart2,
  Languages,
  LayoutTemplate,
  MapPin,
  PauseCircle,
  PlayCircle,
  QrCode,
  RefreshCw,
  Shield,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import type { ReviewLanguage } from '../../types';
import { copyToClipboard } from '../../utils/clipboard';
import { SpatialTilt } from '../ui/spatial-tilt';
import { ReviewFlowMark } from './ReviewFlowMark';

type ShowcaseMode = 'guest' | 'stands' | 'analytics';
type DraftTone = 'short' | 'detailed' | 'professional';
type TemplatePreviewId = 'alabaster' | 'obsidian' | 'warm-stone' | 'silver-mist';

const SHOWCASE_PILLS = [
  'Balayage',
  'Haircut',
  'Keratin Treatment',
  'Studio Atmosphere',
  'Courteous Staff',
];

const LANGUAGE_TABS: { id: ReviewLanguage; label: string }[] = [
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'हिंदी' },
  { id: 'mr', label: 'मराठी' },
  { id: 'hinglish', label: 'Hinglish' },
];

const TEMPLATE_SWATCHES: { id: TemplatePreviewId; label: string }[] = [
  { id: 'alabaster', label: 'Alabaster Glass' },
  { id: 'warm-stone', label: 'Warm Stone' },
  { id: 'silver-mist', label: 'Silver Mist' },
  { id: 'obsidian', label: 'Graphite Glass' },
];

interface StandItem {
  id: string;
  code: string;
  name: string;
  placement: string;
  scans: number;
  redirects: number;
}

const INITIAL_STANDS: StandItem[] = [
  { id: 's1', code: 'RF-01', name: 'Stand 01 · Reception', placement: 'Reception Desk', scans: 412, redirects: 389 },
  { id: 's2', code: 'RF-02', name: 'Stand 02 · Billing', placement: 'Cash Counter', scans: 298, redirects: 274 },
  { id: 's3', code: 'RF-03', name: 'Stand 03 · Chairs', placement: 'Dining Table / Stations', scans: 184, redirects: 168 },
  { id: 's4', code: 'RF-04', name: 'Stand 04 · Exit', placement: 'Pickup Window', scans: 96, redirects: 85 },
];

interface InteractiveShowcaseSectionProps {
  onTryDemo: () => void;
}

export function InteractiveShowcaseSection({ onTryDemo: _onTryDemo }: InteractiveShowcaseSectionProps) {
  const [mode, setMode] = useState<ShowcaseMode>('guest');
  const [selectedPills, setSelectedPills] = useState<string[]>([
    'Balayage',
    'Studio Atmosphere',
  ]);
  const [language, setLanguage] = useState<ReviewLanguage>('en');
  const [templatePreview, setTemplatePreview] = useState<TemplatePreviewId>('alabaster');
  const [tone, setTone] = useState<DraftTone>('short');
  const [phraseIdx, setPhraseIdx] = useState(0);
  const [copiedToast, setCopiedToast] = useState(false);
  const [copyErrorToast, setCopyErrorToast] = useState<string | null>(null);

  // 4 QR Stands interactive state
  const [stands, setStands] = useState<StandItem[]>(INITIAL_STANDS);
  const [lastScannedStandId, setLastScannedStandId] = useState<string | null>(null);

  // Analytics & PDF Weekly Report state
  const [qrTokenVer, setQrTokenVer] = useState(1);
  const [qrPaused, setQrPaused] = useState(false);
  const [tokenToast, setTokenToast] = useState<string | null>(null);
  const [pdfNotice, setPdfNotice] = useState<string | null>(null);

  const togglePill = (pill: string) => {
    setSelectedPills((prev) => {
      if (prev.includes(pill)) {
        return prev.length > 1 ? prev.filter((item) => item !== pill) : prev;
      }
      return [...prev, pill];
    });
  };

  const draftText = useMemo(() => {
    const joined = selectedPills.map((p) => p.toLowerCase()).join(', ');

    if (language === 'hi') {
      if (tone === 'short') {
        return phraseIdx % 2 === 0
          ? `आज ReviewFlow में बहुत अच्छा अनुभव रहा! ${joined} काफी पसंद आया। ज़रूर दोबारा आऊँगा।`
          : `ReviewFlow पर आज की सेवा बेहतरीन थी, खासकर ${joined}। सभी को ज़रूर सुझाव दूँगा।`;
      }
      if (tone === 'detailed') {
        return `आज ReviewFlow विज़िट किया और ${joined} का अनुभव बेहद शानदार रहा। स्टाफ ने ध्यान से मेरी पसंद समझी और पूरा माहौल साफ-सुथरा और आरामदायक था।`;
      }
      return `ReviewFlow में बेहतरीन सेवा मिली। ${joined} का स्तर बहुत अच्छा था और पूरी टीम समय की पाबंद और सहयोगी रही।`;
    }

    if (language === 'mr') {
      if (tone === 'short') {
        return phraseIdx % 2 === 0
          ? `आज ReviewFlow मध्ये खूप छान अनुभव आला! ${joined} विशेष आवडले. नक्की पुन्हा येईन.`
          : `ReviewFlow मधील सेवा उत्तम होती, खास करून ${joined}. नक्कीच शिफारस करेन.`;
      }
      if (tone === 'detailed') {
        return `आज ReviewFlow ला भेट दिली आणि ${joined} चा अनुभव अतिशय समाधानकारक होता. टीमने प्रत्येक गोष्ट नीट समजावून सांगितली आणि वातावरण खूप प्रसन्न होते.`;
      }
      return `ReviewFlow मध्ये दर्जेदार सेवा मिळाली. ${joined} उत्तम होते आणि संपूर्ण अनुभव व्यावसायिक व वेळेत पूर्ण झाला.`;
    }

    if (language === 'hinglish') {
      if (tone === 'short') {
        return phraseIdx % 2 === 0
          ? `Aaj ReviewFlow mein visit bahut badhiya raha! ${joined} kaafi pasand aaya. Zaroor recommend karunga.`
          : `ReviewFlow ka experience kaafi smooth tha, specially ${joined}. Staff bhi kaafi helpful raha.`;
      }
      if (tone === 'detailed') {
        return `Aaj ReviewFlow visit kiya aur ${joined} ka experience sach mein kaafi accha laga. Team ne sab kuch dhyan se samjha aur poora setup clean aur comfortable tha.`;
      }
      return `ReviewFlow par service kaafi consistent aur timely rahi. ${joined} ki quality impressive thi aur overall visit smooth raha.`;
    }

    if (tone === 'short') {
      return phraseIdx % 2 === 0
        ? `Had a great visit at ReviewFlow today! I really enjoyed ${joined}. Would happily recommend.`
        : `Visited ReviewFlow today and loved the ${joined}. Smooth experience from start to finish.`;
    }
    if (tone === 'detailed') {
      return phraseIdx % 2 === 0
        ? `Stopped by ReviewFlow today and had a wonderful experience with ${joined}. Every step felt thoughtful, unhurried, and tailored to what I wanted. I will definitely be booking my next visit here.`
        : `I visited ReviewFlow for ${joined} and appreciated how seamless everything felt. The team took the time to listen carefully and the entire space felt welcoming and spotless.`;
    }
    return phraseIdx % 2 === 0
      ? `Excellent experience at ReviewFlow. Highlighted by ${joined} and attentive attention to detail throughout the appointment. Highly recommended for consistent quality.`
      : `ReviewFlow delivered a polished, reliable appointment focused on ${joined}. Clean environment, clear communication, and timely service.`;
  }, [selectedPills, tone, phraseIdx, language]);

  const handleCopyDraft = async () => {
    setCopyErrorToast(null);
    const ok = await copyToClipboard(draftText);
    if (ok) {
      setCopiedToast(true);
      window.setTimeout(() => setCopiedToast(false), 2400);
    } else {
      setCopyErrorToast('Clipboard unavailable in this preview — please select and copy manually.');
      window.setTimeout(() => setCopyErrorToast(null), 2600);
    }
  };

  const simulateStandScan = (standId: string) => {
    setStands((prev) =>
      prev.map((s) =>
        s.id === standId ? { ...s, scans: s.scans + 1, redirects: s.redirects + 1 } : s,
      ),
    );
    setLastScannedStandId(standId);
    window.setTimeout(() => setLastScannedStandId(null), 1000);
  };

  const totalStandScans = useMemo(
    () => stands.reduce((sum, s) => sum + s.scans, 0),
    [stands],
  );
  const topStand = useMemo(
    () => [...stands].sort((a, b) => b.scans - a.scans)[0],
    [stands],
  );

  const showTokenFeedback = (msg: string) => {
    setTokenToast(msg);
    window.setTimeout(() => setTokenToast(null), 2400);
  };

  const activeTemplateSwatch =
    TEMPLATE_SWATCHES.find((t) => t.id === templatePreview) ?? TEMPLATE_SWATCHES[0];
  const isDarkPreview = templatePreview === 'obsidian';

  const guestSurfaceClass =
    templatePreview === 'obsidian'
      ? 'bg-gradient-to-br from-[#232327] to-[#161618] text-[#F8F7F4] border-white/10'
      : templatePreview === 'warm-stone'
      ? 'bg-gradient-to-br from-[#F3EFEA]/85 to-[#E9E3DC]/70 text-[#161618] border-black/[0.06]'
      : templatePreview === 'silver-mist'
      ? 'bg-gradient-to-br from-[#F0F2F5]/85 to-[#E6E9EE]/70 text-[#161618] border-black/[0.06]'
      : 'bg-gradient-to-br from-white/75 to-[#F6F5F2]/65 text-[#161618] border-black/[0.06]';

  return (
    <section
      id="showcase"
      className="relative z-10 w-full py-20 lg:py-28 border-t border-black/[0.06] overflow-hidden"
    >
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-80px' }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className="max-w-2xl"
          >
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full rf-mono-glass font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-[#525257] mb-4">
              <span className="w-1.5 h-1.5 rounded-full bg-[#3F7D5E]" />
              <span>INTERACTIVE WORKSPACE</span>
            </span>
            <h2 className="text-4xl sm:text-5xl lg:text-[3.35rem] font-semibold tracking-[-0.035em] text-[#161618] leading-[1.04]">
              See the customer
              <br />
              journey <span className="text-[#6E6E74] font-normal">in seconds.</span>
            </h2>
          </motion.div>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-80px' }}
            transition={{ duration: 0.6, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
            className="text-sm sm:text-base text-[#525257] max-w-sm leading-relaxed"
          >
            Try multilingual review generation, simulate 4-stand QR scans, and inspect weekly PDF
            reports inside one calm glass window.
          </motion.p>
        </div>

        {/* Frosted Glass Interactive Window */}
        <SpatialTilt maxTilt={1.8} scale={1.004} glare={false} className="rounded-[32px]">
          <motion.div
            initial={{ opacity: 0, y: 28 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-60px' }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            className="rounded-[32px] rf-mono-glass-strong overflow-hidden"
          >
            {/* Window Chrome Bar */}
            <div className="px-5 sm:px-7 py-4 border-b border-black/[0.06] flex flex-wrap items-center justify-between gap-4 bg-white/45">
              <div className="flex items-center gap-3 min-w-0">
                <div className="hidden sm:flex items-center gap-1.5 mr-1" aria-hidden="true">
                  <span className="w-2.5 h-2.5 rounded-full bg-black/10" />
                  <span className="w-2.5 h-2.5 rounded-full bg-black/10" />
                  <span className="w-2.5 h-2.5 rounded-full bg-black/10" />
                </div>
                <ReviewFlowMark size="sm" />
                <span className="text-sm font-semibold text-[#161618] truncate">ReviewFlow</span>
                <span className="hidden md:inline-block px-2.5 py-0.5 rounded-full rf-mono-glass-inset font-mono text-[10px] text-[#525257]">
                  Interactive Preview
                </span>
              </div>

              <div className="flex items-center gap-2.5 flex-wrap">
                {/* Sliding Glass Mode Switcher */}
                <div className="inline-flex p-1 rounded-full rf-mono-glass-inset">
                  {(
                    [
                      { id: 'guest', label: 'Guest View', icon: Smartphone },
                      { id: 'stands', label: '4 QR Stands', icon: QrCode },
                      { id: 'analytics', label: 'PDF & Analytics', icon: BarChart3 },
                    ] as const
                  ).map((item) => {
                    const Icon = item.icon;
                    const active = mode === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setMode(item.id)}
                        className={`rf-mono-glass-tab relative px-3.5 py-1.5 rounded-full text-[11px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                          active ? 'text-[#161618]' : 'text-[#6E6E74] hover:text-[#161618]'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="showcase-mode-glass-pill"
                            transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                            className="absolute inset-0 rounded-full rf-mono-active-pill"
                          />
                        )}
                        <Icon className="relative z-10 w-3 h-3" />
                        <span className="relative z-10">{item.label}</span>
                      </button>
                    );
                  })}
                </div>

                <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#3F7D5E]/10 border border-[#3F7D5E]/20 text-[#2E6248] font-mono text-[10px] font-medium tracking-wider uppercase">
                  <CheckCircle2 className="w-3 h-3" />
                  <span>Verified QR</span>
                </span>
              </div>
            </div>

            {/* Animated Tab Body */}
            <AnimatePresence mode="wait">
              {mode === 'guest' ? (
                <motion.div
                  key="mode-guest"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                  className="grid grid-cols-1 lg:grid-cols-12"
                >
                  {/* Left: Guest Taps + Glass Theme Switcher */}
                  <div
                    className={`lg:col-span-7 p-6 sm:p-8 lg:p-10 border-b lg:border-b-0 lg:border-r transition-colors duration-300 flex flex-col justify-between gap-8 ${guestSurfaceClass}`}
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                        <p
                          className={`font-mono text-[10px] font-medium uppercase tracking-[0.18em] ${
                            isDarkPreview ? 'text-white/55' : 'text-[#6E6E74]'
                          }`}
                        >
                          Guest View · {activeTemplateSwatch.label}
                        </p>

                        <div className="flex items-center gap-1.5 flex-wrap">
                          <LayoutTemplate
                            className={`w-3.5 h-3.5 ${
                              isDarkPreview ? 'text-white/50' : 'text-[#6E6E74]'
                            }`}
                          />
                          {TEMPLATE_SWATCHES.map((tpl) => {
                            const active = templatePreview === tpl.id;
                            return (
                              <button
                                key={tpl.id}
                                type="button"
                                onClick={() => setTemplatePreview(tpl.id)}
                                className={`rf-mono-glass-tab px-2.5 py-1 rounded-full text-[10px] font-medium transition-all cursor-pointer border ${
                                  active
                                    ? isDarkPreview
                                      ? 'bg-white text-[#161618] border-white'
                                      : 'bg-[#161618] text-white border-[#161618]'
                                    : isDarkPreview
                                    ? 'bg-white/8 text-white/70 border-white/12 hover:bg-white/15'
                                    : 'bg-white/70 text-[#525257] border-white hover:bg-white'
                                }`}
                              >
                                {tpl.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <h3
                        className={`text-2xl sm:text-3xl font-semibold tracking-[-0.03em] mb-6 ${
                          isDarkPreview ? 'text-white' : 'text-[#161618]'
                        }`}
                      >
                        How was your visit today?
                      </h3>

                      <div className="flex flex-wrap gap-2.5">
                        {SHOWCASE_PILLS.map((pill) => {
                          const active = selectedPills.includes(pill);
                          return (
                            <motion.button
                              key={pill}
                              type="button"
                              whileTap={{ scale: 0.96 }}
                              onClick={() => togglePill(pill)}
                              className={`rf-mono-glass-tab px-4 py-2.5 rounded-full text-xs sm:text-sm font-medium transition-all cursor-pointer border ${
                                active
                                  ? isDarkPreview
                                    ? 'bg-white text-[#161618] border-white shadow-[0_8px_22px_-8px_rgba(255,255,255,0.28)]'
                                    : 'bg-[#161618] text-white border-[#161618] shadow-[0_10px_22px_-10px_rgba(22,22,24,0.38)]'
                                  : isDarkPreview
                                  ? 'bg-white/8 text-white/75 border-white/12 hover:bg-white/15 hover:text-white'
                                  : 'bg-white/75 text-[#525257] border-white/95 hover:bg-white hover:text-[#161618]'
                              }`}
                            >
                              {pill}
                            </motion.button>
                          );
                        })}
                      </div>
                    </div>

                    {/* 3 Minimal Glass Trust Cells */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {[
                        { icon: Sparkles, text: '4 Languages: EN · हिंदी · मराठी · Hinglish' },
                        { icon: Shield, text: '100% Policy-Safe Architecture' },
                        { icon: Smartphone, text: '6 Switchable Form Templates' },
                      ].map((item) => {
                        const Icon = item.icon;
                        return (
                          <div
                            key={item.text}
                            className={`rounded-2xl p-4 border ${
                              isDarkPreview
                                ? 'bg-white/[0.06] border-white/10'
                                : 'bg-white/65 border-white/90 shadow-[0_4px_14px_-8px_rgba(22,22,24,0.08)]'
                            }`}
                          >
                            <Icon
                              className={`w-4 h-4 mb-2.5 ${
                                isDarkPreview ? 'text-white/75' : 'text-[#7C6A5C]'
                              }`}
                            />
                            <p
                              className={`text-xs font-medium leading-snug ${
                                isDarkPreview ? 'text-white/85' : 'text-[#161618]'
                              }`}
                            >
                              {item.text}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Right: Live Multilingual Draft Panel */}
                  <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between gap-4 bg-white/55">
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-3.5">
                        <span className="font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-[#6E6E74]">
                          Personalized Google Draft
                        </span>
                        <span className="text-[11px] font-medium text-[#7C6A5C]">Editable</span>
                      </div>

                      {/* Language Selector with Sliding Glass Pill */}
                      <div className="mb-3">
                        <div className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.16em] text-[#6E6E74] mb-1.5">
                          <Languages className="w-3 h-3" />
                          <span>Review Language</span>
                        </div>
                        <div className="grid grid-cols-4 gap-1 p-1 rounded-2xl rf-mono-glass-inset">
                          {LANGUAGE_TABS.map((lang) => {
                            const active = language === lang.id;
                            return (
                              <button
                                key={lang.id}
                                type="button"
                                onClick={() => setLanguage(lang.id)}
                                className={`rf-mono-glass-tab relative py-1.5 rounded-xl text-[11px] font-medium transition-colors cursor-pointer ${
                                  active ? 'text-[#161618]' : 'text-[#6E6E74] hover:text-[#161618]'
                                }`}
                              >
                                {active && (
                                  <motion.span
                                    layoutId="showcase-lang-pill"
                                    transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                                    className="absolute inset-0 rounded-xl rf-mono-active-pill"
                                  />
                                )}
                                <span className="relative z-10">{lang.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Tone Switcher with Sliding Glass Pill */}
                      <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl rf-mono-glass-inset mb-4">
                        {(
                          [
                            { id: 'short', label: 'Short' },
                            { id: 'detailed', label: 'Detailed' },
                            { id: 'professional', label: 'Professional' },
                          ] as const
                        ).map((item) => {
                          const active = tone === item.id;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => setTone(item.id)}
                              className={`rf-mono-glass-tab relative py-1.5 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                                active ? 'text-[#161618]' : 'text-[#6E6E74] hover:text-[#161618]'
                              }`}
                            >
                              {active && (
                                <motion.span
                                  layoutId="showcase-tone-pill"
                                  transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                                  className="absolute inset-0 rounded-xl rf-mono-active-pill"
                                />
                              )}
                              <span className="relative z-10">{item.label}</span>
                            </button>
                          );
                        })}
                      </div>

                      {/* Draft Box */}
                      <div className="rounded-2xl bg-white/85 border border-white p-4 mb-3 min-h-[126px] shadow-[0_8px_20px_-14px_rgba(22,22,24,0.14)]">
                        <AnimatePresence mode="wait">
                          <motion.p
                            key={`${language}-${tone}-${phraseIdx}-${selectedPills.join('|')}`}
                            initial={{ opacity: 0, y: 4 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -4 }}
                            transition={{ duration: 0.2 }}
                            className="review-text-multilingual text-xs sm:text-[13px] text-[#161618] leading-relaxed"
                          >
                            &ldquo;{draftText}&rdquo;
                          </motion.p>
                        </AnimatePresence>
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-[#6E6E74] font-mono tabular-nums mb-4">
                        <span>{draftText.length} characters</span>
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={handleCopyDraft}
                            className="inline-flex items-center gap-1 text-[#525257] hover:text-[#161618] transition-colors cursor-pointer"
                          >
                            {copiedToast ? (
                              <>
                                <Check className="w-3 h-3 text-[#3F7D5E]" />
                                <span className="text-[#3F7D5E]">Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                <span>Copy</span>
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => setPhraseIdx((n) => n + 1)}
                            className="inline-flex items-center gap-1 text-[#525257] hover:text-[#161618] transition-colors cursor-pointer"
                          >
                            <RefreshCw className="w-3 h-3" />
                            <span>Rephrase</span>
                          </button>
                        </div>
                      </div>
                      {copyErrorToast && (
                        <p className="text-[11px] text-[#7C6A5C] mb-2">{copyErrorToast}</p>
                      )}
                    </div>

                    <div>
                      <button
                        type="button"
                        disabled
                        aria-disabled="true"
                        title="Preview showcase only — live AI posting is active on store QR stands"
                        className="w-full py-3 px-4 rounded-full bg-[#161618]/85 text-[#F8F7F4] font-medium text-xs sm:text-sm opacity-90 cursor-not-allowed flex items-center justify-center gap-2"
                      >
                        <span>Scan to Post: 18–24 Seconds</span>
                      </button>

                      <button
                        type="button"
                        disabled
                        aria-disabled="true"
                        title="Public demo navigation disabled to protect AI tokens"
                        className="mt-2.5 w-full text-center text-[11px] text-[#6E6E74] cursor-not-allowed leading-snug"
                      >
                        Preview only — live AI activates after QR stand onboarding.
                      </button>
                    </div>
                  </div>
                </motion.div>
              ) : mode === 'stands' ? (
                <motion.div
                  key="mode-stands"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                  className="p-6 sm:p-8 lg:p-10 space-y-7"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <span className="font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-[#7C6A5C]">
                        In-Store QR Stands · 4 of 4 Active
                      </span>
                      <h3 className="text-xl sm:text-2xl font-semibold text-[#161618] mt-1 tracking-tight">
                        Pinpoint where your most reviews come from.
                      </h3>
                      <p className="text-xs sm:text-sm text-[#525257] mt-1 max-w-2xl">
                        Tap any card&apos;s test scan button to watch attribution percentages
                        recalculate smoothly across all 4 placements.
                      </p>
                    </div>

                    <div className="rounded-2xl rf-mono-glass px-4 py-3 shrink-0">
                      <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#6E6E74]">
                        Top Performing
                      </p>
                      <p className="text-sm font-semibold text-[#161618] flex items-center gap-1.5 mt-0.5">
                        <Award className="w-4 h-4 text-[#7C6A5C]" />
                        <span>{topStand.placement}</span>
                        <span className="font-mono text-xs text-[#3F7D5E]">
                          ({Math.round((topStand.scans / totalStandScans) * 100)}%)
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {stands.map((stand) => {
                      const sharePct = Math.round((stand.scans / totalStandScans) * 100);
                      const isTop = stand.id === topStand.id;
                      const justScanned = lastScannedStandId === stand.id;
                      return (
                        <div
                          key={stand.id}
                          className={`rounded-2xl p-5 transition-all duration-300 flex flex-col justify-between gap-4 rf-mono-glass-card-hover ${
                            isTop ? 'rf-mono-glass-strong' : 'rf-mono-glass'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2 mb-3">
                              <span className="font-mono text-[10px] font-medium px-2.5 py-0.5 rounded-full rf-mono-glass-inset text-[#525257]">
                                {stand.code}
                              </span>
                              {isTop && (
                                <span className="font-mono text-[9px] font-medium uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#161618] text-white">
                                  #1 Source
                                </span>
                              )}
                            </div>

                            <h4 className="text-base font-semibold text-[#161618]">
                              {stand.name}
                            </h4>
                            <p className="text-xs text-[#6E6E74] flex items-center gap-1 mt-1">
                              <MapPin className="w-3 h-3 text-[#7C6A5C]" />
                              <span>{stand.placement}</span>
                            </p>
                          </div>

                          <div className="space-y-2.5">
                            <div className="flex items-baseline justify-between font-mono tabular-nums">
                              <span
                                className={`text-2xl font-semibold transition-colors ${
                                  justScanned ? 'text-[#3F7D5E]' : 'text-[#161618]'
                                }`}
                              >
                                {stand.scans}
                              </span>
                              <span className="text-[11px] text-[#525257]">
                                {sharePct}% share
                              </span>
                            </div>

                            <div className="h-1.5 w-full rounded-full bg-black/[0.07] overflow-hidden">
                              <motion.div
                                initial={false}
                                animate={{ width: `${sharePct}%` }}
                                transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                                className={`h-full rounded-full ${
                                  isTop ? 'bg-[#161618]' : 'bg-[#7C6A5C]/70'
                                }`}
                              />
                            </div>

                            <div className="flex items-center justify-between text-[11px] text-[#6E6E74] font-mono pt-1">
                              <span>{stand.redirects} redirects</span>
                              <button
                                type="button"
                                onClick={() => simulateStandScan(stand.id)}
                                className="rf-mono-glass-tab px-2.5 py-1 rounded-full bg-white/80 hover:bg-white border border-white text-[#161618] font-medium cursor-pointer transition-all"
                              >
                                {justScanned ? '+1 Logged' : '+ Test Scan'}
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="mode-analytics"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                  className="p-6 sm:p-8 lg:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8"
                >
                  <div className="lg:col-span-7 space-y-6">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#7C6A5C] font-medium">
                          Weekly PDF Updates &amp; Analytics
                        </span>
                        <h3 className="text-xl sm:text-2xl font-semibold text-[#161618] mt-1 tracking-tight">
                          Real-Time Scan &amp; Post Velocity
                        </h3>
                      </div>
                      <span className="font-mono text-xs text-[#6E6E74]">
                        Mon–Sun · <strong className="text-[#3F7D5E] font-medium">PDF Ready</strong>
                      </span>
                    </div>

                    {/* Monochrome Velocity Chart */}
                    <div className="rounded-2xl bg-white/75 border border-white p-5 shadow-[0_8px_22px_-16px_rgba(22,22,24,0.14)]">
                      <svg
                        className="w-full h-32 overflow-visible"
                        fill="none"
                        preserveAspectRatio="none"
                        viewBox="0 0 600 150"
                        aria-label="30 day QR scan and review conversion curve"
                      >
                        <defs>
                          <linearGradient id="monoVelocityGrad" x1="0" x2="0" y1="0" y2="1">
                            <stop offset="0%" stopColor="#161618" stopOpacity="0.14" />
                            <stop offset="100%" stopColor="#161618" stopOpacity="0" />
                          </linearGradient>
                        </defs>
                        <path
                          d="M0 125 C80 112, 125 65, 185 80 C245 95, 305 38, 385 48 C465 58, 525 18, 600 12 L600 150 L0 150 Z"
                          fill="url(#monoVelocityGrad)"
                        />
                        <path
                          d="M0 125 C80 112, 125 65, 185 80 C245 95, 305 38, 385 48 C465 58, 525 18, 600 12"
                          stroke="#161618"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                        />
                        <circle cx="185" cy="80" r="4.5" fill="#F8F7F4" stroke="#161618" strokeWidth="2.2" />
                        <circle cx="385" cy="48" r="4.5" fill="#F8F7F4" stroke="#161618" strokeWidth="2.2" />
                        <circle cx="600" cy="12" r="5" fill="#3F7D5E" stroke="#F8F7F4" strokeWidth="2" />
                      </svg>
                      <div className="flex justify-between font-mono text-[11px] text-[#6E6E74] pt-2.5 border-t border-black/[0.06]">
                        <span>Week 1</span>
                        <span>Week 2</span>
                        <span>Week 3</span>
                        <span className="text-[#161618] font-medium">Current</span>
                      </div>
                    </div>

                    {/* Storefront Table */}
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs sm:text-sm">
                        <thead>
                          <tr className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#6E6E74] border-b border-black/[0.07]">
                            <th className="pb-2.5 font-medium">Location</th>
                            <th className="pb-2.5 font-medium">Top QR Stand</th>
                            <th className="pb-2.5 font-medium">Scans</th>
                            <th className="pb-2.5 text-right font-medium">Conversion</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-black/[0.06] text-[#161618]">
                          {[
                            { name: 'ReviewFlow – Flagship', stand: 'Reception Desk', scans: '1,480', rate: '94.1%' },
                            { name: 'ReviewFlow – Midtown', stand: 'Cash Counter', scans: '920', rate: '95.0%' },
                            { name: 'ReviewFlow – Westside', stand: 'Dining Table', scans: '1,110', rate: '92.7%' },
                          ].map((row) => (
                            <tr key={row.name} className="hover:bg-white/40 transition-colors">
                              <td className="py-2.5 font-medium">{row.name}</td>
                              <td className="py-2.5 text-[#525257]">{row.stand}</td>
                              <td className="py-2.5 font-mono tabular-nums text-[#525257]">
                                {row.scans}
                              </td>
                              <td className="py-2.5 text-right font-mono font-semibold text-[#3F7D5E] tabular-nums">
                                {row.rate}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Right Column: Weekly PDF Card & Token Controls */}
                  <div className="lg:col-span-5 flex flex-col gap-4 justify-between">
                    <div className="rounded-2xl bg-white/85 border border-white p-5 shadow-[0_14px_30px_-16px_rgba(22,22,24,0.16)] space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <div className="w-9 h-9 rounded-xl bg-[#161618] text-white flex items-center justify-center">
                            <FileBarChart2 className="w-4 h-4" />
                          </div>
                          <div>
                            <p className="text-xs font-semibold text-[#161618] leading-tight">
                              Weekly Performance Report
                            </p>
                            <p className="font-mono text-[9px] text-[#6E6E74]">
                              A4 PDF Format · Mon–Sun
                            </p>
                          </div>
                        </div>
                        <span className="px-2 py-0.5 rounded-full rf-mono-glass-inset text-[#525257] font-mono text-[9px] font-medium">
                          PDF
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5 text-xs">
                        <div className="rounded-xl bg-[#F4F3F0] p-3 border border-black/[0.04]">
                          <span className="font-mono text-[9px] text-[#6E6E74] block">
                            BEST STAND
                          </span>
                          <span className="font-semibold text-[#161618]">Reception (412)</span>
                        </div>
                        <div className="rounded-xl bg-[#F4F3F0] p-3 border border-black/[0.04]">
                          <span className="font-mono text-[9px] text-[#6E6E74] block">
                            REDIRECTS
                          </span>
                          <span className="font-semibold text-[#3F7D5E]">916 verified</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            const { downloadWeeklyReportPdf } = await import('../../utils/qrAndPdf');
                            await downloadWeeklyReportPdf({
                              id: 'demo-weekly-sample',
                              businessId: 'demo-studio-sample',
                              ownerId: 'demo',
                              clientEmail: 'demo@reviewflow.app',
                              businessName: 'Lumina Hair Studio (Interactive Demo)',
                              weekStart: '2026-03-16',
                              weekEnd: '2026-03-22',
                              reviewGenMetrics: {
                                totalScans: stands.reduce((sum, s) => sum + s.scans, 0),
                                uniqueSessions: stands.reduce((sum, s) => sum + Math.round(s.scans * 0.9), 0),
                                formsStarted: stands.reduce((sum, s) => sum + Math.round(s.scans * 0.78), 0),
                                draftsGenerated: stands.reduce((sum, s) => sum + Math.round(s.scans * 0.7), 0),
                                googleRedirects: stands.reduce((sum, s) => sum + s.redirects, 0),
                                confirmedGoogleReviews: 46,
                                averageGoogleRating: 4.8,
                                bestStandName: stands[0]?.name || 'Reception',
                                bestStandScans: stands[0]?.scans ?? 96,
                                lowestStandName: stands[stands.length - 1]?.name || 'Station 2',
                                lowestStandScans: stands[stands.length - 1]?.scans ?? 52,
                              },
                              autoReplyMetrics: {
                                totalNewReviews: 46,
                                aiRepliesGenerated: 46,
                                autoPublished: 41,
                                manuallyApproved: 4,
                                waitingApproval: 1,
                                failedReplies: 0,
                                ignoredReviews: 0,
                              },
                              aiUsageMetrics: {
                                totalRequests: 112,
                                successfulRequests: 112,
                                failedRequests: 0,
                                totalTokens: 28450,
                                estimatedCostUsd: 0.0082,
                                byModel: [
                                  {
                                    provider: 'gemini',
                                    modelId: 'gemini-2.5-flash-lite',
                                    count: 112,
                                    successCount: 112,
                                    failedCount: 0,
                                    totalTokens: 28450,
                                    estimatedCostUsd: 0.0082,
                                  },
                                ],
                              },
                              dispatchedToEmails: ['owner@luminastudio.example'],
                              generatedBy: 'Interactive Demo Showcase',
                            });
                            setPdfNotice('Sample A4 PDF downloaded.');
                          } catch {
                            setPdfNotice('Sample PDF ready inside your Business Portal.');
                          }
                          window.setTimeout(() => setPdfNotice(null), 2600);
                        }}
                        className="rf-mono-btn-primary w-full py-2.5 px-4 rounded-full text-xs font-medium flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download Sample A4 PDF</span>
                      </button>

                      {pdfNotice && (
                        <p className="font-mono text-[10px] text-[#3F7D5E] font-medium">
                          {pdfNotice}
                        </p>
                      )}
                    </div>

                    <div className="rounded-2xl rf-mono-glass p-4 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <h4 className="text-sm font-semibold text-[#161618]">
                          Instant Token Controls
                        </h4>
                        <Shield className="w-4 h-4 text-[#7C6A5C]" />
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          const next = qrTokenVer + 1;
                          setQrTokenVer(next);
                          showTokenFeedback(`Token rotated to revision v${next}.`);
                        }}
                        className="rf-mono-btn-secondary w-full py-2 px-3.5 rounded-full text-xs font-medium flex items-center justify-between cursor-pointer"
                      >
                        <span>Cycle QR Revision Token (v{qrTokenVer})</span>
                        <RefreshCw className="w-3.5 h-3.5 text-[#525257]" />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          const next = !qrPaused;
                          setQrPaused(next);
                          showTokenFeedback(next ? 'In-store QR paused.' : 'In-store QR active.');
                        }}
                        className={`rf-mono-glass-tab w-full py-2 px-3.5 rounded-full border text-xs font-medium flex items-center justify-between cursor-pointer transition-colors ${
                          qrPaused
                            ? 'bg-[#3F7D5E]/12 border-[#3F7D5E]/25 text-[#2E6248]'
                            : 'bg-white/70 border-white text-[#525257] hover:bg-white'
                        }`}
                      >
                        <span>{qrPaused ? 'Resume In-Store QR' : 'Pause In-Store QR'}</span>
                        {qrPaused ? (
                          <PlayCircle className="w-3.5 h-3.5" />
                        ) : (
                          <PauseCircle className="w-3.5 h-3.5" />
                        )}
                      </button>

                      {tokenToast && (
                        <p className="font-mono text-[10px] text-[#3F7D5E]">{tokenToast}</p>
                      )}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Bottom Window Status Bar */}
            <div className="px-5 sm:px-7 py-3 border-t border-black/[0.06] bg-white/40 flex items-center justify-between gap-4">
              <span className="font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-[#6E6E74]">
                Why customers complete this flow · 94.2% completion
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-[#3F7D5E]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#3F7D5E] animate-pulse" />
                <span>Interactive</span>
              </span>
            </div>
          </motion.div>
        </SpatialTilt>

        <p className="mt-8 text-center text-xs sm:text-sm text-[#6E6E74] max-w-xl mx-auto leading-relaxed">
          When guests open a blank Google review window on their phone, writer&apos;s block stops
          them. ReviewFlow turns open-ended prompts into effortless quick taps.
        </p>
      </div>
    </section>
  );
}
