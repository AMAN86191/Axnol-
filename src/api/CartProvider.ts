import api from '../api/axiosConfig';
import {cachedRequest, invalidateRequests} from './requestCache';

export interface CartItemApi {
  id: number;
  product_id: number;
  rate_chart_id?: number | string | null;
  size?: string | null;
  qty: number;
  product?: any;
  unit?: string | null;
  price?: string | number | null;
  mrp?: string | number | null;
  name?: string | null;
  image?: string | null;
  thumbnail_url?: string | null;
}

export interface CartResponse {
  status: boolean;
  data: CartItemApi[] | any;
}

export const getCart = async (force = false): Promise<CartResponse> => {
  try {
    const response = await cachedRequest({
      resource: '/cart',
      force,
      request: async () => (await api.get('/cart')).data,
    });
    console.log('[Cart API] GET /cart raw response:', JSON.stringify(response, null, 2));
    return response;
  } catch (error: any) {
    const data = error.response?.data ?? { message: error.message };
    console.log('[Cart API] GET /cart error:', JSON.stringify(data, null, 2));
    throw data;
  }
};

export const addToCartApi = async (payload: {
  product_id: number | string;
  rate_chart_id?: number | string;
  size?: string;
  qty?: number;
}): Promise<any> => {
  try {
    const response = await api.post('/cart', payload);
    console.log(
      '[Cart API] POST /cart raw response:',
      JSON.stringify(response.data, null, 2),
    );
    invalidateRequests('/cart');
    return response.data;
  } catch (error: any) {
    const data = error.response?.data ?? { message: error.message };
    console.log('[Cart API] POST /cart error:', JSON.stringify(data, null, 2));
    throw data;
  }
};

export const updateCartItemApi = async (
  cartItemId: number | string,
  payload: { qty: number },
): Promise<any> => {
  try {
    const response = await api.put(`/cart/${cartItemId}`, payload);
    console.log(
      `[Cart API] PUT /cart/${cartItemId} raw response:`,
      JSON.stringify(response.data, null, 2),
    );
    invalidateRequests('/cart');
    return response.data;
  } catch (error: any) {
    const data = error.response?.data ?? { message: error.message };
    console.log(
      `[Cart API] PUT /cart/${cartItemId} error:`,
      JSON.stringify(data, null, 2),
    );
    throw data;
  }
};

export const removeCartItemApi = async (cartItemId: number | string): Promise<any> => {
  try {
    const response = await api.delete(`/cart/${cartItemId}`);
    console.log(
      `[Cart API] DELETE /cart/${cartItemId} raw response:`,
      JSON.stringify(response.data, null, 2),
    );
    invalidateRequests('/cart');
    return response.data;
  } catch (error: any) {
    const data = error.response?.data ?? { message: error.message };
    console.log(
      `[Cart API] DELETE /cart/${cartItemId} error:`,
      JSON.stringify(data, null, 2),
    );
    throw data;
  }
};

export const clearCartApi = async (): Promise<any> => {
  try {
    const response = await api.delete('/cart');
    console.log(
      '[Cart API] DELETE /cart raw response:',
      JSON.stringify(response.data, null, 2),
    );
    invalidateRequests('/cart');
    return response.data;
  } catch (error: any) {
    const data = error.response?.data ?? { message: error.message };
    console.log('[Cart API] DELETE /cart error:', JSON.stringify(data, null, 2));
    throw data;
  }
};
