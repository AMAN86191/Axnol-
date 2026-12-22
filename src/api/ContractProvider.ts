import api from './axiosConfig';
import {cachedRequest, invalidateRequests} from './requestCache';

export type ContractState =
  | 'sent'
  | 'upcoming'
  | 'active'
  | 'achieved'
  | 'completed'
  | 'possible_breach'
  | 'breached'
  | 'rejected';

export interface ContractRecord {
  id: number;
  contract_number?: string;
  status?: string;
  state?: ContractState | string;
  achieved_amount?: number;
  remaining_amount?: number;
  progress_percent?: number;
  days_left?: number;
  can_respond?: boolean;
  target_amount?: number;
  start_date?: string;
  end_date?: string;
  discount_percent?: number | null;
  commission_percent?: number | null;
  above_target_rule?: 'same' | 'percent' | 'none' | 'approval' | string | null;
  above_target_percent?: number | null;
  terms?: string | null;
  pdf_url?: string | null;
  sent_at?: string | null;
  responded_at?: string | null;
  reject_reason?: string | null;
  [key: string]: any;
}

export interface CommissionRecord {
  id: number;
  contract_id?: number | null;
  contract_number?: string | null;
  base_amount?: number | null;
  percent?: number | null;
  amount?: number;
  status?: 'due' | 'paid' | string;
  paid_at?: string | null;
  [key: string]: any;
}

export interface CommissionsPayload {
  total_due: number;
  total_paid: number;
  commissions: CommissionRecord[];
}

const toNumber = (v: unknown, fallback = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
};

const normalizeContract = (raw: any): ContractRecord => ({
  ...raw,
  id: toNumber(raw?.id),
  achieved_amount: raw?.achieved_amount != null ? toNumber(raw.achieved_amount) : raw?.achieved_amount,
  remaining_amount: raw?.remaining_amount != null ? toNumber(raw.remaining_amount) : raw?.remaining_amount,
  progress_percent: raw?.progress_percent != null ? toNumber(raw.progress_percent) : raw?.progress_percent,
  days_left: raw?.days_left != null ? toNumber(raw.days_left) : raw?.days_left,
  target_amount: raw?.target_amount != null ? toNumber(raw.target_amount) : raw?.target_amount,
});

const extractContracts = (data: any): ContractRecord[] => {
  const list = data?.data?.contracts ?? data?.contracts ?? data?.data ?? data ?? [];
  return (Array.isArray(list) ? list : []).map(normalizeContract);
};

const extractContract = (data: any): ContractRecord => {
  const raw = data?.data?.contract ?? data?.contract ?? data?.data ?? data;
  return normalizeContract(raw);
};

export const getContracts = async (force = false): Promise<ContractRecord[]> => {
  try {
    return await cachedRequest({
      resource: '/contracts',
      force,
      request: async () => {
        const response = await api.get('/contracts');
        console.log('[Contract API] GET /contracts response:', response.data);
        return extractContracts(response.data);
      },
    });
  } catch (error: any) {
    console.log('[Contract API] GET /contracts error:', error?.response?.data ?? error?.message);
    throw error.response?.data ?? {message: error.message};
  }
};

export const getContractById = async (
  contractId: number | string,
  force = false,
): Promise<ContractRecord> => {
  try {
    return await cachedRequest({
      resource: `/contracts/${contractId}`,
      force,
      request: async () => {
        const response = await api.get(`/contracts/${contractId}`);
        console.log(`[Contract API] GET /contracts/${contractId} response:`, response.data);
        return extractContract(response.data);
      },
    });
  } catch (error: any) {
    console.log(`[Contract API] GET /contracts/${contractId} error:`, error?.response?.data ?? error?.message);
    throw error.response?.data ?? {message: error.message};
  }
};

export const getContractPdfUrl = (contractId: number | string): string =>
  `/contracts/${contractId}/pdf`;

export const respondToContract = async (
  contractId: number | string,
  payload:
    | {response: 'accepted'; terms_accepted: true}
    | {response: 'rejected'; reason?: string},
): Promise<{contract?: ContractRecord; user_type?: string; message?: string; status?: boolean; raw?: any}> => {
  try {
    const response = await api.post(`/contracts/${contractId}/respond`, payload);
    console.log(`[Contract API] POST /contracts/${contractId}/respond response:`, response.data);
    invalidateRequests('/contracts');
    invalidateRequests(`/contracts/${contractId}`);
    invalidateRequests('/products');
    invalidateRequests('/cart');
    const data = response.data?.data ?? response.data;
    const raw = data?.contract ?? data?.data?.contract ?? data?.contract;
    return {
      status: response.data?.status,
      message: response.data?.message,
      user_type: data?.user_type,
      contract: raw ? normalizeContract(raw) : undefined,
      raw: response.data,
    };
  } catch (error: any) {
    console.log(`[Contract API] POST /contracts/${contractId}/respond error:`, error?.response?.data ?? error?.message);
    throw error.response?.data ?? {message: error.message};
  }
};

export const getCommissions = async (force = false): Promise<CommissionsPayload> => {
  try {
    return await cachedRequest({
      resource: '/commissions',
      force,
      request: async () => {
        const response = await api.get('/commissions');
        console.log('[Contract API] GET /commissions response:', response.data);
        const data = response.data?.data ?? response.data ?? {};
        return {
          total_due: toNumber(data?.total_due),
          total_paid: toNumber(data?.total_paid),
          commissions: Array.isArray(data?.commissions) ? data.commissions : [],
        };
      },
    });
  } catch (error: any) {
    console.log('[Contract API] GET /commissions error:', error?.response?.data ?? error?.message);
    throw error.response?.data ?? {message: error.message};
  }
};
