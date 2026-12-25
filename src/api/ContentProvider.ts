import api from './axiosConfig';
import {cachedRequest} from './requestCache';

export interface AboutUsPayload { description?: string; [key: string]: any }
export interface MissionVisionPayload { mission?: string; vision?: string; description?: string; [key: string]: any }

export const getAboutUs = async (force = false): Promise<AboutUsPayload> => {
  try {
    return await cachedRequest({
      resource: '/about-us',
      force,
      request: async () => {
        const response = await api.get('/about-us');
        console.log('[Content API] GET /about-us response:', response.data);
        return response.data?.data ?? response.data ?? {};
      },
    });
  } catch (error: any) {
    console.log('[Content API] GET /about-us error:', error?.response?.data ?? error?.message);
    throw error.response?.data ?? {message: error.message};
  }
};

export const getMissionVision = async (force = false): Promise<MissionVisionPayload> => {
  try {
    return await cachedRequest({
      resource: '/mission-vision',
      force,
      request: async () => {
        const response = await api.get('/mission-vision');
        console.log('[Content API] GET /mission-vision response:', response.data);
        return response.data?.data ?? response.data ?? {};
      },
    });
  } catch (error: any) {
    console.log('[Content API] GET /mission-vision error:', error?.response?.data ?? error?.message);
    throw error.response?.data ?? {message: error.message};
  }
};
