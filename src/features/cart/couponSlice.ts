import {createAsyncThunk, createSlice} from '@reduxjs/toolkit';
import {applyCartCoupon, removeCartCoupon} from '../../api/CouponProvider';

interface CouponState {
  loading: boolean;
  code: string;
  response: any;
  error: string | null;
}

const initialState: CouponState = {
  loading: false,
  code: '',
  response: null,
  error: null,
};

export const applyCoupon = createAsyncThunk<
  {code: string; response: any},
  string,
  {rejectValue: string}
>('cartCoupon/apply', async (code, {rejectWithValue}) => {
  try {
    const response = await applyCartCoupon(code);
    return {code, response};
  } catch (error: any) {
    return rejectWithValue(
      error?.message ?? error?.error ?? 'Unable to apply this coupon.',
    );
  }
});

export const removeCoupon = createAsyncThunk<
  {response: any},
  void,
  {rejectValue: string}
>('cartCoupon/remove', async (_, {rejectWithValue}) => {
  try {
    const response = await removeCartCoupon();
    return {response};
  } catch (error: any) {
    return rejectWithValue(
      error?.message ?? error?.error ?? 'Unable to remove this coupon.',
    );
  }
});

const couponSlice = createSlice({
  name: 'cartCoupon',
  initialState,
  reducers: {
    clearCouponResult: state => {
      state.code = '';
      state.response = null;
      state.error = null;
      state.loading = false;
    },
  },
  extraReducers: builder => {
    builder
      .addCase(applyCoupon.pending, state => {
        state.loading = true;
        state.response = null;
        state.error = null;
      })
      .addCase(applyCoupon.fulfilled, (state, action) => {
        state.loading = false;
        state.code = action.payload.code;
        state.response = action.payload.response;
        state.error = null;
      })
      .addCase(applyCoupon.rejected, (state, action) => {
        state.loading = false;
        state.response = null;
        state.error = action.payload ?? 'Unable to apply this coupon.';
      })
      .addCase(removeCoupon.pending, state => {
        state.loading = true;
        state.response = null;
        state.error = null;
      })
      .addCase(removeCoupon.fulfilled, (state, action) => {
        state.loading = false;
        state.code = '';
        state.response = action.payload.response;
        state.error = null;
      })
      .addCase(removeCoupon.rejected, (state, action) => {
        state.loading = false;
        state.response = null;
        state.error = action.payload ?? 'Unable to remove this coupon.';
      });
  },
});

export const {clearCouponResult} = couponSlice.actions;
export default couponSlice.reducer;
