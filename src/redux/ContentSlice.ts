import {createAsyncThunk, createSlice} from '@reduxjs/toolkit';
import {AboutUsPayload, MissionVisionPayload, getAboutUs, getMissionVision} from '../api/ContentProvider';
import {getDiscounts} from '../api/DiscountProvider';

export const fetchAboutUsSlice = createAsyncThunk('content/fetchAboutUsSlice', async (_: void, {rejectWithValue}) => {
  try {
    const data = await getAboutUs();
    console.log('[ContentSlice] about-us:', data);
    return data as AboutUsPayload;
  } catch (e) { return rejectWithValue(e); }
});

export const fetchMissionVisionSlice = createAsyncThunk('content/fetchMissionVisionSlice', async (_: void, {rejectWithValue}) => {
  try {
    const data = await getMissionVision();
    console.log('[ContentSlice] mission-vision:', data);
    return data as MissionVisionPayload;
  } catch (e) { return rejectWithValue(e); }
});

export const fetchDiscountsSlice = createAsyncThunk('content/fetchDiscountsSlice', async (_: void, {rejectWithValue}) => {
  try {
    const data = await getDiscounts();
    console.log('[ContentSlice] discounts:', data);
    return data;
  } catch (e) { return rejectWithValue(e); }
});

const contentSlice = createSlice({
  name: 'content',
  initialState: {
    aboutUs: null as AboutUsPayload | null,
    aboutUsLoading: false,
    aboutUsError: null as any,
    missionVision: null as MissionVisionPayload | null,
    missionVisionLoading: false,
    missionVisionError: null as any,
    discounts: [] as any[],
    discountsLoading: false,
    discountsError: null as any,
  },
  reducers: {},
  extraReducers: builder => {
    builder
      .addCase(fetchAboutUsSlice.pending, s => { s.aboutUsLoading = true; s.aboutUsError = null; })
      .addCase(fetchAboutUsSlice.fulfilled, (s, a) => { s.aboutUsLoading = false; s.aboutUs = a.payload; })
      .addCase(fetchAboutUsSlice.rejected, (s, a) => { s.aboutUsLoading = false; s.aboutUsError = a.payload; })
      .addCase(fetchMissionVisionSlice.pending, s => { s.missionVisionLoading = true; s.missionVisionError = null; })
      .addCase(fetchMissionVisionSlice.fulfilled, (s, a) => { s.missionVisionLoading = false; s.missionVision = a.payload; })
      .addCase(fetchMissionVisionSlice.rejected, (s, a) => { s.missionVisionLoading = false; s.missionVisionError = a.payload; })
      .addCase(fetchDiscountsSlice.pending, s => { s.discountsLoading = true; s.discountsError = null; })
      .addCase(fetchDiscountsSlice.fulfilled, (s, a) => { s.discountsLoading = false; const p: any = a.payload; s.discounts = Array.isArray(p) ? p : (p?.discounts ?? []); })
      .addCase(fetchDiscountsSlice.rejected, (s, a) => { s.discountsLoading = false; s.discountsError = a.payload; });
  },
});

export default contentSlice.reducer;
