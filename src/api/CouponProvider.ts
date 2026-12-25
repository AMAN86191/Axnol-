import api from './axiosConfig';
import {invalidateRequests} from './requestCache';

export const applyCartCoupon = async (couponCode: string): Promise<any> => {
  try {
    const response = await api.post('/cart/coupon', {
      code: couponCode,
    });
    console.log(
      '[Cart Coupon API] POST /cart/coupon raw response:',
      JSON.stringify(response.data, null, 2),
    );
    invalidateRequests('/cart');
    return response.data;
  } catch (error: any) {
    const data = error.response?.data ?? {message: error.message};
    console.log(
      '[Cart Coupon API] POST /cart/coupon error:',
      JSON.stringify(data, null, 2),
    );
    throw data;
  }
};

export const removeCartCoupon = async (): Promise<any> => {
  try {
    const response = await api.delete('/cart/coupon');
    console.log(
      '[Cart Coupon API] DELETE /cart/coupon raw response:',
      JSON.stringify(response.data, null, 2),
    );
    invalidateRequests('/cart');
    return response.data;
  } catch (error: any) {
    const data = error.response?.data ?? {message: error.message};
    console.log(
      '[Cart Coupon API] DELETE /cart/coupon error:',
      JSON.stringify(data, null, 2),
    );
    throw data;
  }
};

export default applyCartCoupon;
