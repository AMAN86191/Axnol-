import api from './axiosConfig';
import {cachedRequest} from './requestCache';
import {toProductApiParams} from './productQueryParams';

export {toProductApiParams} from './productQueryParams';

export interface ProductDiscountPart {
  label?: string | null;
  type?: string | null;
  value?: number | string | null;
  amount?: number | string | null;
}

export interface ProductRateChart {
  rate_chart_id?: number | string;
  unit?: string | null;
  qty?: number | string | null;
  size?: string | null;
  packSize?: string | null;
  price?: string | number | null;
  final_price?: string | number | null;
  discount_label?: string | null;
  discount_type?: string | null;
  discount_value?: number | string | null;
  discount_parts?: ProductDiscountPart[] | null;
  [key: string]: any;
}

export interface ProductApi {
  id: number;
  name: string;
  description: string;
  extra_information?: string | null;
  thumbnail_url?: string | null;
  image_urls?: string[];
  technical_datasheet_url?: string | null;
  technical_datasheet_name?: string | null;
  msds_url?: string | null;
  msds_name?: string | null;
  brochure_url?: string | null;
  rate_charts?: ProductRateChart[];
  industry_id?: number | null;
  category_id?: number | null;
  sub_category_id?: number | null;
  industry?: any;
  category?: { id: number; title?: string; name?: string };
  sub_category?: any;
}

export interface ProductsResponse {
  status: boolean;
  data: {
    products: ProductApi[];
    pagination?: any;
  };
}

export interface ProductDetailResponse {
  status: boolean;
  data: ProductApi;
}

export const getProducts = async (
  params?: Record<string, any>,
  force = false,
): Promise<ProductsResponse> => {
  try {
    const apiParams = toProductApiParams(params);
    return await cachedRequest({
      resource: '/products',
      params: apiParams,
      force,
      request: async () => {
        const response = await api.get('/products', {params: apiParams});
        console.log('[Product API] GET /products raw response:', JSON.stringify(response.data, null, 2));
        return response.data;
      },
    });
  } catch (error: any) {
    const data = error.response?.data ?? { message: error.message };
    throw data;
  }
};

export const getProductById = async (
  productId: string | number,
  force = false,
): Promise<ProductDetailResponse> => {
  try {
    return await cachedRequest({
      resource: `/products/${productId}`,
      force,
      request: async () => {
        const response = await api.get(`/products/${productId}`);
        console.log(`[Product API] GET /products/${productId} raw response:`, JSON.stringify(response.data, null, 2));
        return response.data;
      },
    });
  } catch (error: any) {
    const data = error.response?.data ?? { message: error.message };
    throw data;
  }
};
