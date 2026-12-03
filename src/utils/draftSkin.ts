import type { FormTemplateId } from '../types';

/**
 * Class bundles for the "Your Review Draft" step so it visually matches whichever
 * feedback-form template the business uses (neo-brutal, glass, clay, dark, ...).
 */
export interface DraftSkin {
  /** Main wrapper card around the draft. */
  card: string;
  /** Card wrapping one review option. */
  option: string;
  optionActive: string;
  /** Primary action (Copy Review). Uses accent colour via inline style when `primaryUsesAccent`. */
  primary: string;
  primaryUsesAccent: boolean;
  secondary: string;
  secondaryActive: string;
  danger: string;
  textarea: string;
  textareaEditing: string;
  chip: string;
  chipActive: string;
  heading: string;
  sub: string;
  label: string;
  segmentWrap: string;
  segmentActive: string;
  segmentIdle: string;
  badge: string;
}

const base = 'transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';

const LIGHT: DraftSkin = {
  card: 'bg-white border border-slate-200 rounded-2xl shadow-sm',
  option: 'rounded-xl border border-slate-200 bg-white',
  optionActive: 'rounded-xl border-2 border-slate-900 bg-white shadow-xs',
  primary: `text-white font-semibold rounded-xl shadow-sm hover:opacity-95 active:scale-[0.99] ${base}`,
  primaryUsesAccent: true,
  secondary: `border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 rounded-xl font-medium ${base}`,
  secondaryActive: 'border border-slate-900 bg-slate-900 text-white rounded-xl font-medium',
  danger: `border border-slate-200 bg-white text-red-600 hover:bg-red-50 hover:border-red-200 rounded-xl font-medium ${base}`,
  textarea: 'bg-slate-50/70 text-slate-900 border border-slate-200 rounded-xl',
  textareaEditing: 'bg-white text-slate-900 border-2 border-slate-900 rounded-xl',
  chip: 'border border-slate-200 bg-slate-100 text-slate-600',
  chipActive: 'border border-teal-200 bg-teal-50 text-teal-800',
  heading: 'text-slate-900',
  sub: 'text-slate-500',
  label: 'text-slate-500',
  segmentWrap: 'bg-slate-100/80 rounded-xl',
  segmentActive: 'bg-white text-slate-900 font-semibold shadow-xs',
  segmentIdle: 'text-slate-600 hover:text-slate-900',
  badge: 'bg-slate-900 text-white',
};

const DARK: DraftSkin = {
  ...LIGHT,
  card: 'bg-[#131C31] border border-slate-800 rounded-2xl shadow-sm',
  option: 'rounded-xl border border-slate-700 bg-[#0F172A]',
  optionActive: 'rounded-xl border-2 border-blue-400 bg-[#0F172A]',
  secondary: `border border-slate-700 bg-[#0F172A] text-slate-200 hover:bg-slate-800 rounded-xl font-medium ${base}`,
  secondaryActive: 'border border-blue-400 bg-blue-600 text-white rounded-xl font-medium',
  danger: `border border-slate-700 bg-[#0F172A] text-red-400 hover:bg-red-950/40 rounded-xl font-medium ${base}`,
  textarea: 'bg-[#0F172A]/80 text-slate-100 border border-slate-700/80 rounded-xl',
  textareaEditing: 'bg-[#0F172A] text-white border-2 border-blue-400 rounded-xl',
  chip: 'border border-slate-700 bg-slate-800 text-slate-400',
  chipActive: 'border border-emerald-500/40 bg-emerald-950/50 text-emerald-300',
  heading: 'text-white',
  sub: 'text-slate-400',
  label: 'text-slate-400',
  segmentWrap: 'bg-[#0F172A] rounded-xl',
  segmentActive: 'bg-[#1E293B] text-white font-semibold shadow-xs',
  segmentIdle: 'text-slate-400 hover:text-white',
  badge: 'bg-blue-500 text-white',
};

const CYBER: DraftSkin = {
  ...DARK,
  card: 'bg-[#0B1022]/90 border border-cyan-500/30 rounded-2xl shadow-[0_0_28px_rgba(34,211,238,0.12)]',
  option: 'rounded-xl border border-cyan-500/20 bg-[#060812]',
  optionActive: 'rounded-xl border-2 border-cyan-400 bg-[#060812] shadow-[0_0_18px_rgba(34,211,238,0.25)]',
  secondaryActive: 'border border-cyan-400 bg-cyan-500 text-slate-950 rounded-xl font-semibold',
  textareaEditing: 'bg-[#060812] text-white border-2 border-cyan-400 rounded-xl',
  badge: 'bg-cyan-400 text-slate-950',
};

const BRUTAL: DraftSkin = {
  card: 'bg-white border-2 border-slate-900 rounded-2xl shadow-[6px_6px_0px_#0F172A]',
  option: 'rounded-xl border-2 border-slate-900 bg-white shadow-[3px_3px_0px_#0F172A]',
  optionActive: 'rounded-xl border-2 border-slate-900 bg-[#FFF7CC] shadow-[5px_5px_0px_#0F172A]',
  primary: `bg-[#FACC15] hover:bg-[#FDE047] text-slate-950 font-black rounded-2xl border-2 border-slate-900 shadow-[5px_5px_0px_#0F172A] active:translate-x-[3px] active:translate-y-[3px] active:shadow-[2px_2px_0px_#0F172A] ${base}`,
  primaryUsesAccent: false,
  secondary: `border-2 border-slate-900 bg-white text-slate-900 font-bold rounded-xl shadow-[3px_3px_0px_#0F172A] active:translate-x-[2px] active:translate-y-[2px] active:shadow-[1px_1px_0px_#0F172A] ${base}`,
  secondaryActive: 'border-2 border-slate-900 bg-[#FB923C] text-slate-950 font-bold rounded-xl translate-x-[2px] translate-y-[2px] shadow-[1px_1px_0px_#0F172A]',
  danger: `border-2 border-slate-900 bg-rose-100 text-rose-700 font-bold rounded-xl shadow-[3px_3px_0px_#0F172A] active:translate-x-[2px] active:translate-y-[2px] active:shadow-[1px_1px_0px_#0F172A] ${base}`,
  textarea: 'bg-[#FFFDF7] text-slate-950 border-2 border-slate-900 rounded-xl shadow-[3px_3px_0px_#0F172A]',
  textareaEditing: 'bg-white text-slate-950 border-2 border-slate-900 rounded-xl shadow-[3px_3px_0px_#0F172A]',
  chip: 'border-2 border-slate-900 bg-white text-slate-800 font-bold',
  chipActive: 'border-2 border-slate-900 bg-[#FDE047] text-slate-950 font-bold',
  heading: 'text-slate-950 font-black',
  sub: 'text-slate-700',
  label: 'text-slate-700 font-bold',
  segmentWrap: 'bg-white border-2 border-slate-900 rounded-xl p-1 shadow-[3px_3px_0px_#0F172A]',
  segmentActive: 'bg-[#FB923C] text-slate-950 font-bold rounded-lg',
  segmentIdle: 'text-slate-800 font-semibold hover:bg-slate-100 rounded-lg',
  badge: 'bg-[#FDE047] text-slate-950 border-2 border-slate-900',
};

const GLASS: DraftSkin = {
  ...LIGHT,
  card: 'bg-white/70 backdrop-blur-xl border border-white/80 rounded-3xl shadow-[0_18px_40px_rgba(79,70,229,0.10)]',
  option: 'rounded-2xl border border-white/80 bg-white/70 backdrop-blur',
  optionActive: 'rounded-2xl border-2 border-indigo-400 bg-white/90 shadow-[0_8px_24px_rgba(99,102,241,0.18)]',
  badge: 'bg-indigo-600 text-white',
};

const CLAY: DraftSkin = {
  ...LIGHT,
  card: 'bg-white rounded-[26px] border border-rose-100 shadow-[12px_12px_24px_rgba(244,63,94,0.10),-6px_-6px_16px_rgba(255,255,255,0.95)]',
  option: 'rounded-2xl border border-rose-100 bg-[#FFF8F6]',
  optionActive: 'rounded-2xl border-2 border-rose-300 bg-white shadow-[6px_6px_14px_rgba(244,63,94,0.12)]',
  secondaryActive: 'border border-rose-400 bg-rose-500 text-white rounded-xl font-medium',
  textareaEditing: 'bg-white text-slate-900 border-2 border-rose-300 rounded-xl',
  badge: 'bg-rose-500 text-white',
};

const EDITORIAL: DraftSkin = {
  ...LIGHT,
  card: 'bg-white border border-stone-200 rounded-2xl shadow-sm',
  option: 'rounded-xl border border-stone-200 bg-[#FDFBF7]',
  optionActive: 'rounded-xl border-2 border-stone-800 bg-white',
  heading: 'text-stone-900',
  sub: 'text-stone-500',
  label: 'text-stone-500',
  badge: 'bg-stone-800 text-white',
};

export function getDraftSkin(template: FormTemplateId | string | undefined): DraftSkin {
  switch (template) {
    case 'neo_brutal_3d':
      return BRUTAL;
    case 'obsidian_cyber_3d':
      return CYBER;
    case 'emoji_checklist_dark':
      return DARK;
    case 'spatial_glass_3d':
      return GLASS;
    case 'clay_soft_3d':
      return CLAY;
    case 'warm_editorial':
      return EDITORIAL;
    default:
      return LIGHT;
  }
}
