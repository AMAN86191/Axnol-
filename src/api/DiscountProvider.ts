import api from './axiosConfig';
import {cachedRequest} from './requestCache';

export interface DiscountRecord { id?: number; [key: string]: any }

export const getDiscounts = async (force = false): Promise<any> => {
  try {
    return await cachedRequest({
      resource: '/discounts',
      force,
      request: async () => {
        const response = await api.get('/discounts');
        console.log('[Discount API] GET /discounts response:', response.data);
        return response.data?.data ?? response.data ?? {};
      },
    });
  } catch (error: any) {
    console.log('[Discount API] GET /discounts error:', error?.response?.data ?? error?.message);
    throw error.response?.data ?? {message: error.message};
  }
};
