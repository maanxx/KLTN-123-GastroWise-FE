import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { migrateFavoritesStorage } from '@/lib/utils/favoritesMigration';

export interface FavoriteRestaurant {
  id: string;
  name: string;
  address: string;
  image?: string;
  rating?: number;
  priceRange?: string;
  tags?: string[];
  district?: string;
}

interface FavoritesStore {
  favorites: FavoriteRestaurant[];
  addFavorite: (restaurant: FavoriteRestaurant) => void;
  removeFavorite: (id: string) => void;
  toggleFavorite: (restaurant: FavoriteRestaurant) => boolean; // returns true if now favorite
  isFavorite: (id: string) => boolean;
  clearFavorites: () => void;
}

export const useFavoritesStore = create<FavoritesStore>()(
  persist(
    (set, get) => ({
      // Phiên 52 (R01): không khởi tạo sẵn quán mẫu (trước đây có 2 quán với ảnh stock, điểm 4.8/4.9).
      favorites: [],

      addFavorite: (restaurant) => {
        set((state) => {
          if (state.favorites.some((f) => f.id === restaurant.id)) return state;
          return { favorites: [...state.favorites, restaurant] };
        });
      },

      removeFavorite: (id) => {
        set((state) => ({
          favorites: state.favorites.filter((f) => f.id !== id),
        }));
      },

      toggleFavorite: (restaurant) => {
        const exists = get().isFavorite(restaurant.id);
        if (exists) {
          get().removeFavorite(restaurant.id);
          return false;
        } else {
          get().addFavorite(restaurant);
          return true;
        }
      },

      isFavorite: (id) => {
        return get().favorites.some((f) => f.id === id);
      },

      clearFavorites: () => {
        set({ favorites: [] });
      },
    }),
    {
      name: 'gastrowise-favorites-storage',
      version: 1,
      migrate: (persisted, version) =>
        migrateFavoritesStorage(persisted, version) as unknown as FavoritesStore,
    }
  )
);
