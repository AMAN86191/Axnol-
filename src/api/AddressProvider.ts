import api from './axiosConfig';
import {invalidateRequests} from './requestCache';

export interface DeliveryAddress {
  id: number | string;
  label: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  is_default: boolean;
}

export type DeliveryAddressPayload = Omit<DeliveryAddress, 'id'>;

const unwrap = (response: any) => response?.data?.data ?? response?.data ?? response;

const normalizeAddress = (value: any): DeliveryAddress => ({
  id: value?.id ?? value?.address_id ?? value?._id,
  label: String(value?.label ?? ''),
  phone: String(value?.phone ?? ''),
  address: String(value?.address ?? ''),
  city: String(value?.city ?? ''),
  state: String(value?.state ?? ''),
  pincode: String(value?.pincode ?? ''),
  is_default: Boolean(value?.is_default),
});

const throwApiError = (error: any): never => {
  throw error?.response?.data ?? {message: error?.message ?? 'Request failed'};
};

export const getAddresses = async (): Promise<DeliveryAddress[]> => {
  try {
    const response = await api.get('/addresses');
    const data = unwrap(response);
    const rows = Array.isArray(data)
      ? data
      : data?.addresses ?? data?.items ?? data?.data ?? [];
    return Array.isArray(rows) ? rows.map(normalizeAddress) : [];
  } catch (error) {
    return throwApiError(error);
  }
};

export const createAddress = async (payload: DeliveryAddressPayload) => {
  try {
    const response = await api.post('/addresses', payload);
    invalidateRequests('/addresses');
    return unwrap(response);
  } catch (error) {
    return throwApiError(error);
  }
};

export const updateAddress = async (
  id: DeliveryAddress['id'],
  payload: DeliveryAddressPayload,
) => {
  try {
    const response = await api.put(`/addresses/${encodeURIComponent(String(id))}`, payload);
    invalidateRequests('/addresses');
    return unwrap(response);
  } catch (error) {
    return throwApiError(error);
  }
};

export const deleteAddress = async (id: DeliveryAddress['id']) => {
  try {
    const response = await api.delete(`/addresses/${encodeURIComponent(String(id))}`);
    invalidateRequests('/addresses');
    return unwrap(response);
  } catch (error) {
    return throwApiError(error);
  }
};
