import api from './axios';
import { extractObjectId } from './config';

export interface Restaurant {
  id: string;
  name: string;
  address: string;
  cuisine: string | null;
  opening_hours: string | null;
  phone: string | null;
  rating_avg: number | null;
  cover_image: string | null;
  lat: number;
  lng: number;
  distance_m?: number;
  priceRange?: string;
  openingTime?: string;
}

export interface GetRestaurantsParams {
  search?: string;
  cuisine?: string;
  lat?: number;
  lng?: number;
  radius?: number; // in meters
}

export const restaurantApi = {
  getRestaurants: async (params?: GetRestaurantsParams): Promise<any> => {
    // Gọi tới /restaurants thay vì /explore, dùng phân trang và query
    const res = await api.get('/restaurants', { 
      params: { 
        search: params?.search,
        page: 1, 
        limit: 32, 
        sortBy: "diemTrungBinh", 
        order: "desc" 
      } 
    });
    return res.data?.data || res.data;
  },

  getRestaurantById: async (id: string): Promise<any> => {
    const cleanId = extractObjectId(id);
    const res = await api.get(`/restaurants/${cleanId}`);
    return res.data;
  },

  getRecommendations: async (params?: {
    lat?: number;
    lng?: number;
    latitude?: number;
    longitude?: number;
    keyword?: string;
    page?: number;
    limit?: number;
  }): Promise<any> => {
    const query: Record<string, string | number> = {
      limit: params?.limit ?? 10,
      page: params?.page ?? 1,
    };
    const latitude = params?.latitude ?? params?.lat;
    const longitude = params?.longitude ?? params?.lng;
    if (typeof latitude === 'number' && latitude !== 0) query.latitude = latitude;
    if (typeof longitude === 'number' && longitude !== 0) query.longitude = longitude;
    if (params?.keyword) query.keyword = params.keyword;

    const res = await api.get('/recommendations/food', { params: query });
    const items = res.data?.data ?? (Array.isArray(res.data) ? res.data : []);
    const meta = res.data?.meta ?? {
      total: Array.isArray(items) ? items.length : 0,
      page: query.page,
      limit: query.limit,
      totalPages: 1,
    };
    return { data: items, meta, pagination: meta };
  },

  getRestaurantMenu: async (id: string): Promise<any[]> => {
    const cleanId = extractObjectId(id);
    const res = await api.get(`/restaurants/${cleanId}/dishes`, {
      params: { page: 1, limit: 100 },
    });
    return res.data?.data ?? (Array.isArray(res.data) ? res.data : []);
  },

  searchByImage: async (file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    const res = await api.post("/restaurants/search-by-image", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return res.data;
  },

  chat: async (message: string, userLat: string = "", userLon: string = "") => {
    const res = await api.post("/restaurants/chat", { message, userLat, userLon });
    return res.data;
  }
};
