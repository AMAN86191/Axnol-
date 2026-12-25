import {createSelector} from '@reduxjs/toolkit';
import {RootState} from '../../store';
import {CartItem} from './cartSlice';

export interface CartTotals {
  itemCount: number;
  uniqueCount: number;
  subtotal: number;
  mrpTotal: number;
  savings: number;
  discountPercent: number;
  discountTotal: number;
  gstRate: number;
  gstAmount: number;
  roundOff: number;
  total: number;
  couponCode: string | null;
  couponMessage: string | null;
}

export const selectCartItems = (state: RootState): CartItem[] =>
  state.cart.items;

export const selectCartItemCount = (state: RootState): number =>
  state.cart.summary?.totalQty ??
  state.cart.items.reduce((sum, item) => sum + item.quantity, 0);

export const selectCartTotals = createSelector(
  [selectCartItems, (state: RootState) => state.cart.summary],
  (items, summary): CartTotals => {
    const calculatedSubtotal = items.reduce(
      (sum, item) => sum + (item.lineTotal ?? item.price * item.quantity),
      0,
    );
    const subtotal = summary?.totalPrice ?? calculatedSubtotal;
    const mrpTotal = items.reduce(
      (sum, item) => sum + (item.originalPrice ?? item.mrp ?? item.price) * item.quantity,
      0,
    );
    const calculatedSavings = Math.max(0, mrpTotal - subtotal);
    const discountTotal = summary?.discountTotal ?? (calculatedSavings > 0 ? calculatedSavings : 0);
    const savings = discountTotal;
    const discountPercent =
      mrpTotal > 0 ? Math.round((savings / mrpTotal) * 100) : 0;
    const gstRate = summary?.gstRate ?? 18;
    const calculatedGstAmount =
      Math.round((subtotal * gstRate + Number.EPSILON) * 100) / 100;
    const gstAmount = summary?.gstAmount ?? calculatedGstAmount;
    const roundOff = summary?.roundOff ?? 0;
    const total =
      summary?.grandTotal ??
      Math.round((subtotal + gstAmount + roundOff + Number.EPSILON) * 100) / 100;

    return {
      itemCount:
        summary?.totalQty ??
        items.reduce((sum, item) => sum + item.quantity, 0),
      uniqueCount: summary?.totalItems ?? items.length,
      subtotal,
      mrpTotal,
      savings,
      discountPercent,
      discountTotal,
      gstRate,
      gstAmount,
      roundOff,
      total,
      couponCode: summary?.couponCode ?? null,
      couponMessage: summary?.couponMessage ?? null,
    };
  },
);

export const selectCartQuantity =
  (id: string) =>
  (state: RootState): number =>
    state.cart.items.find(item => item.id === id)?.quantity ?? 0;
