import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import {
  changePassword,
  deleteAccount,
  loginUser,
  registerUser,
  removeProfileImage,
  resendOtp,
  updateProfile,
  verifyOtp,
  logout,
} from '../api/AuthProvider';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {invalidateRequests} from '../api/requestCache';

export const registerUserSlice = createAsyncThunk(
  'auth/registerUserSlice',
  async (payload: any, { rejectWithValue }) => {
    try {
      const res = await registerUser(payload);
      const data = res?.data ?? res;
      if (data?.token) {
        await AsyncStorage.setItem('axnol_token', data.token);
      }
      invalidateRequests();
      return data;
    } catch (error) {
      return rejectWithValue(error);
    }
  },
);

export const loginUserSlice = createAsyncThunk(
  'auth/loginUserSlice',
  async (payload: any, { rejectWithValue }) => {
    try {
      const res = await loginUser(payload);
      const data = res?.data ?? res;
      if (data?.token) {
        await AsyncStorage.setItem('axnol_token', data.token);
      }
      if (data?.user) {
        await AsyncStorage.setItem('axnol_user', JSON.stringify(data.user));
      }
      invalidateRequests();
      return data;
    } catch (error) {
      return rejectWithValue(error);
    }
  },
);

export const verifyOtpSlice = createAsyncThunk(
  'auth/verifyOtpSlice',
  async (payload: any, { rejectWithValue }) => {
    try {
      const res = await verifyOtp(payload);
      const data = res?.data ?? res;
      const token =
        data?.token ?? (await AsyncStorage.getItem('axnol_token')) ?? undefined;
      if (token) {
        await AsyncStorage.setItem('axnol_token', token);
      }
      if (data?.user) {
        await AsyncStorage.setItem('axnol_user', JSON.stringify(data.user));
      }
      invalidateRequests();
      return { ...data, token };
    } catch (error) {
      return rejectWithValue(error);
    }
  },
);

export const resendOtpSlice = createAsyncThunk(
  'auth/resendOtpSlice',
  async (payload: any, { rejectWithValue }) => {
    try {
      const res = await resendOtp(payload);
      return res?.data ?? res;
    } catch (error) {
      return rejectWithValue(error);
    }
  },
);

export const updateProfileSlice = createAsyncThunk(
  'auth/updateProfileSlice',
  async (payload: any, { rejectWithValue }) => {
    try {
      const res = await updateProfile(payload);
      const data = res?.data ?? res;
      const user = data?.user ?? data;
      if (user) {
        await AsyncStorage.setItem('axnol_user', JSON.stringify(user));
      }
      return user;
    } catch (error) {
      return rejectWithValue(error);
    }
  },
);

export const removeProfileImageSlice = createAsyncThunk(
  'auth/removeProfileImageSlice',
  async (_, {rejectWithValue, getState}) => {
    try {
      const res = await removeProfileImage();
      const data = res?.data ?? res;
      const responseUser = data?.user ?? data?.data?.user;
      const currentUser =
        (getState() as {auth?: {user?: Record<string, any>}}).auth?.user ?? {};
      const user = {
        ...currentUser,
        ...(responseUser && typeof responseUser === 'object'
          ? responseUser
          : {}),
        profile_pic_url: null,
        profile_pic: null,
        avatar: null,
      };
      await AsyncStorage.setItem('axnol_user', JSON.stringify(user));
      invalidateRequests('/profile');
      return user;
    } catch (error) {
      return rejectWithValue(error);
    }
  },
);

export const changePasswordSlice = createAsyncThunk(
  'auth/changePasswordSlice',
  async (
    payload: {
      current_password: string;
      password: string;
      password_confirmation: string;
    },
    { rejectWithValue },
  ) => {
    try {
      const res = await changePassword(payload);
      return res?.data ?? res;
    } catch (error) {
      return rejectWithValue(error);
    }
  },
);

export const deleteAccountSlice = createAsyncThunk(
  'auth/deleteAccountSlice',
  async (_: void, {rejectWithValue}) => {
    try {
      const res = await deleteAccount({confirm: true});
      await AsyncStorage.clear().catch(() => {});
      invalidateRequests();
      return res?.data ?? res;
    } catch (error) {
      return rejectWithValue(error);
    }
  },
);

export const logoutSlice = createAsyncThunk(
  'auth/logoutSlice',
  async (_: void, {rejectWithValue}) => {
    try {
      const res = await logout();
      console.log('[AuthSlice] logout response:', res);
      return res?.data ?? res;
    } catch (error) {
      return rejectWithValue(error);
    }
  },
);

const authSlice = createSlice({
  name: 'auth',
  initialState: {
    loading: false,
    removingProfileImage: false,
    error: null as any,
    user: null as any,
    token: null as string | null,
  },
  reducers: {
    setAuth: (state, action) => {
      state.token = action.payload?.token || null;
      state.user = action.payload?.user || null;
      state.error = null;
    },
    clearAuth: state => {
      state.token = null;
      state.user = null;
      state.error = null;
    },
  },
  extraReducers: builder => {
    builder
      .addCase(registerUserSlice.pending, state => {
        state.loading = true;
        state.error = null;
      })
      .addCase(registerUserSlice.fulfilled, state => {
        state.loading = false;
      })
      .addCase(registerUserSlice.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(loginUserSlice.pending, state => {
        state.loading = true;
        state.error = null;
      })
      .addCase(loginUserSlice.fulfilled, (state, action) => {
        state.loading = false;
        state.token = action.payload?.token || null;
        state.user = action.payload?.user || null;
      })
      .addCase(loginUserSlice.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(verifyOtpSlice.pending, state => {
        state.loading = true;
        state.error = null;
      })
      .addCase(verifyOtpSlice.fulfilled, (state, action) => {
        state.loading = false;
        state.token = action.payload?.token || null;
        state.user = action.payload?.user || null;
      })
      .addCase(verifyOtpSlice.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(resendOtpSlice.pending, state => {
        state.loading = true;
        state.error = null;
      })
      .addCase(resendOtpSlice.fulfilled, state => {
        state.loading = false;
      })
      .addCase(resendOtpSlice.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(updateProfileSlice.pending, state => {
        state.loading = true;
        state.error = null;
      })
      .addCase(updateProfileSlice.fulfilled, (state, action) => {
        state.loading = false;
        if (action.payload) {
          state.user = action.payload;
        }
      })
      .addCase(updateProfileSlice.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(removeProfileImageSlice.pending, state => {
        state.removingProfileImage = true;
        state.error = null;
      })
      .addCase(removeProfileImageSlice.fulfilled, (state, action) => {
        state.removingProfileImage = false;
        state.user = action.payload;
      })
      .addCase(removeProfileImageSlice.rejected, (state, action) => {
        state.removingProfileImage = false;
        state.error = action.payload;
      })
      .addCase(changePasswordSlice.pending, state => {
        state.loading = true;
        state.error = null;
      })
      .addCase(changePasswordSlice.fulfilled, state => {
        state.loading = false;
      })
      .addCase(changePasswordSlice.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(deleteAccountSlice.pending, state => {
        state.loading = true;
        state.error = null;
      })
      .addCase(deleteAccountSlice.fulfilled, state => {
        state.loading = false;
        state.token = null;
        state.user = null;
        state.error = null;
      })
      .addCase(deleteAccountSlice.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(logoutSlice.fulfilled, state => {
        state.token = null;
        state.user = null;
        state.error = null;
      });
  },
});

export const { setAuth, clearAuth } = authSlice.actions;
export default authSlice.reducer;
