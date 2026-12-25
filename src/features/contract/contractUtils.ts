import {colors} from '../../theme';

export interface ContractStateMeta {
  label: string;
  shortLabel: string;
  bg: string;
  text: string;
  dot: string;
  progress: string;
}

const STATE_META: Record<string, ContractStateMeta> = {
  sent: {
    label: 'Waiting for your answer',
    shortLabel: 'Action required',
    bg: colors.warningLight,
    text: '#B45309',
    dot: '#F59E0B',
    progress: colors.warning,
  },
  upcoming: {
    label: 'Accepted, starts later',
    shortLabel: 'Upcoming',
    bg: colors.infoLight,
    text: '#1D4ED8',
    dot: '#3B82F6',
    progress: colors.info,
  },
  active: {
    label: 'Active',
    shortLabel: 'Active',
    bg: colors.successLight,
    text: colors.approved,
    dot: '#22C55E',
    progress: colors.success,
  },
  achieved: {
    label: 'Target reached',
    shortLabel: 'Target reached',
    bg: '#D1FAE5',
    text: '#047857',
    dot: '#10B981',
    progress: '#059669',
  },
  completed: {
    label: 'Completed',
    shortLabel: 'Completed',
    bg: colors.primaryLight,
    text: colors.primaryDark,
    dot: colors.primary,
    progress: colors.primary,
  },
  possible_breach: {
    label: 'Ended, target not reached',
    shortLabel: 'Target missed',
    bg: colors.dangerLight,
    text: '#B91C1C',
    dot: '#EF4444',
    progress: colors.danger,
  },
  breached: {
    label: 'Breached',
    shortLabel: 'Breached',
    bg: colors.dangerLight,
    text: '#B91C1C',
    dot: '#EF4444',
    progress: colors.danger,
  },
  rejected: {
    label: 'Rejected',
    shortLabel: 'Rejected',
    bg: '#EEF2F7',
    text: '#475569',
    dot: '#94A3B8',
    progress: '#94A3B8',
  },
};

const FALLBACK_META: ContractStateMeta = {
  label: 'Unknown',
  shortLabel: 'Unknown',
  bg: '#EEF2F7',
  text: '#475569',
  dot: '#94A3B8',
  progress: colors.primary,
};

export const getContractMeta = (state?: string): ContractStateMeta =>
  STATE_META[String(state || '').toLowerCase()] || {
    ...FALLBACK_META,
    label: state || FALLBACK_META.label,
    shortLabel: state || FALLBACK_META.shortLabel,
  };

export const fmtMoney = (v?: number | null): string =>
  `Rs. ${Number(v || 0).toLocaleString('en-IN', {maximumFractionDigits: 2})}`;

export const fmtDate = (v?: string | null): string => {
  if (!v) return '-';
  const d = new Date(v);
  return Number.isNaN(d.getTime())
    ? String(v)
    : d.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
};

export const fmtDateTime = (v?: string | null): string => {
  if (!v) return '-';
  const d = new Date(v);
  return Number.isNaN(d.getTime())
    ? String(v)
    : d.toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
};

export const getAfterTargetLabel = (contract: {
  above_target_rule?: string | null;
  above_target_percent?: number | null;
}): string => {
  const rule = String(contract.above_target_rule || '');
  switch (rule) {
    case 'same':
      return 'Same discount continues';
    case 'percent':
      return `Discount becomes ${contract.above_target_percent ?? '-'}%`;
    case 'none':
      return 'No discount after target';
    case 'approval':
      return 'Needs Axnol approval after target';
    default:
      return rule || '-';
  }
};
