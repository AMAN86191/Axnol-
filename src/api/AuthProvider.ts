import api from './axiosConfig';

export const registerUser = async (payload: any) => {
  try {
    const response = await api.post('/register', payload);
    return response.data;
  } catch (error: any) {
    const data = error.response?.data ?? { message: error.message };
    throw data;
  }
};

export const loginUser = async (payload: any) => {
  try {
    const response = await api.post('/login', payload);
    return response.data;
  } catch (error: any) {
    const data = error.response?.data ?? { message: error.message };
    throw data;
  }
};

export const verifyOtp = async (payload: any) => {
  try {
    const response = await api.post('/otp/verify', payload);
    return response.data;
  } catch (error: any) {
    const data = error.response?.data ?? { message: error.message };
    throw data;
  }
};

export const resendOtp = async (payload: any) => {
  try {
    const response = await api.post('/otp/resend', payload);
    return response.data;
  } catch (error: any) {
    const data = error.response?.data ?? { message: error.message };
    throw data;
  }
};

export const requestPasswordResetOtp = async (payload: {email: string}) => {
  try {
    const response = await api.post('/password/forgot', payload);
    return response.data;
  } catch (error: any) {
    const data = error.response?.data ?? {message: error.message};
    throw data;
  }
};

export const resetPassword = async (payload: {
  email: string;
  otp: string;
  password: string;
  password_confirmation: string;
}) => {
  try {
    const response = await api.post('/password/reset', payload);
    return response.data;
  } catch (error: any) {
    const data = error.response?.data ?? {message: error.message};
    throw data;
  }
};

export const getProfile = async () => {
  try {
    const response = await api.get('/profile');
    return response.data;
  } catch (error: any) {
    const data = error.response?.data ?? { message: error.message };
    throw data;
  }
};

export const updateProfile = async (payload: any) => {
  try {
    const isFormData = payload instanceof FormData;
    // PHP cannot read multipart bodies on PUT; use POST + _method=PUT for FormData.
    if (isFormData) {
      const parts = (payload as any)?._parts as any[] | undefined;
      if (!parts?.some(p => p?.[0] === '_method')) {
        payload.append('_method', 'PUT');
      }
      const response = await api.post('/profile', payload, {
        headers: {'Content-Type': 'multipart/form-data'},
      });
      return response.data;
    }
    const response = await api.put('/profile', payload, {
      headers: {'Content-Type': 'application/json'},
    });
    return response.data;
  } catch (error: any) {
    const data = error.response?.data ?? {message: error.message};
    throw data;
  }
};

export const updateProfileTransport = async (payload: {
  transport_type: 'axnol' | 'own';
  transporter_name?: string;
  transporter_phone?: string;
  transporter_gstin?: string;
  transport_notes?: string;
}) => {
  try {
    const response = await api.put('/profile/transport', payload);
    return response.data;
  } catch (error: any) {
    const data = error.response?.data ?? {message: error.message};
    throw data;
  }
};

export const removeProfileImage = async () => {
  try {
    const response = await api.delete('/profile/image');
    return response.data;
  } catch (error: any) {
    const data = error.response?.data ?? {message: error.message};
    throw data;
  }
};

export const changePassword = async (payload: {
  current_password: string;
  password: string;
  password_confirmation: string;
}) => {
  try {
    const response = await api.post('/password/change', payload);
    return response.data;
  } catch (error: any) {
    const data = error.response?.data ?? { message: error.message };
    throw data;
  }
};

export const deleteAccount = async (payload: {confirm: boolean} = {confirm: true}) => {
  try {
    const response = await api.delete('/delete/account', {data: payload});
    return response.data;
  } catch (error: any) {
    const data = error.response?.data ?? { message: error.message };
    throw data;
  }
};

export const logout = async () => {
  try {
    const response = await api.post('/logout');
    console.log('[Auth API] POST /logout response:', response.data);
    return response.data;
  } catch (error: any) {
    console.log('[Auth API] POST /logout error:', error?.response?.data ?? error?.message);
    const data = error.response?.data ?? {message: error.message};
    throw data;
  }
};
