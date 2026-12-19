export type GarmentGroup =
  | 'top'
  | 'outerwear'
  | 'bottom'
  | 'dress'
  | 'footwear'
  | 'bag'
  | 'accessory';

export interface User {
  id: number;
  name: string;
  email: string;
  role: 'user' | 'admin';
  bio?: string | null;
  height_cm?: number | null;
  preferred_camera: 'user' | 'environment';
  style_preferences: string[];
  is_active: boolean;
  created_at?: string;
}

export interface BillingSummary {
  plan: {
    code: 'free' | 'premium';
    name: string;
    price_usd: number;
    currency: string;
    billing_interval: string;
    allows_multi_item_outfits: boolean;
    max_items_per_outfit: number;
    features: string[];
  };
  subscription: {
    id: number;
    status: string;
    provider: string;
    paypal_subscription_id?: string | null;
    current_period_start?: string | null;
    current_period_end?: string | null;
    cancelled_at?: string | null;
  } | null;
  usage: {
    wardrobe: { used: number; limit: number };
    outfits: { used: number; limit: number };
    saved_looks: { used: number; limit: number };
    photo_tryon: { period: string; used: number; limit: number; remaining: number };
  };
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  garment_group: GarmentGroup;
  fitting_layer: number;
  description?: string | null;
  is_active: boolean;
  sort_order: number;
}

export interface ClothingImage {
  id: number;
  url: string;
  mime_type: string;
  width?: number | null;
  height?: number | null;
  has_transparency: boolean;
  is_primary: boolean;
  variant_color?: string | null;
}

export interface Clothing {
  id: number;
  user_id: number;
  name: string;
  color: string;
  color_hex?: string | null;
  brand?: string | null;
  size?: string | null;
  notes?: string | null;
  is_public_catalog: boolean;
  is_moderated_hidden: boolean;
  try_on_count: number;
  is_favorited: boolean;
  category?: Category;
  primary_image?: ClothingImage | null;
  images: ClothingImage[];
  created_at?: string;
}

export interface OutfitItem {
  id?: number;
  slot: GarmentGroup;
  layer_order?: number;
  variant_color?: string | null;
  transform_overrides?: Record<string, number> | null;
  clothing: Clothing | null;
}

export interface Outfit {
  id: number;
  user_id: number;
  name: string;
  description?: string | null;
  occasion?: string | null;
  season?: string | null;
  is_favorite: boolean;
  last_used_at?: string | null;
  items: OutfitItem[];
  created_at?: string;
}

export interface SavedLook {
  id: number;
  outfit_id?: number | null;
  title: string;
  source_type: 'live_mirror' | 'photo_tryon' | 'outfit_snapshot';
  image_url: string;
  mime_type: string;
  width?: number | null;
  height?: number | null;
  is_favorite: boolean;
  is_shared: boolean;
  share_token?: string | null;
  share_url?: string | null;
  metadata?: Record<string, unknown>;
  created_at?: string;
}

export interface PhotoTryonJob {
  id: number;
  status: 'queued' | 'processing' | 'completed' | 'unavailable' | 'failed';
  provider: string;
  clothing_ids: number[];
  error_code?: string | null;
  error_message?: string | null;
  processing_ms?: number | null;
  result_url?: string | null;
  created_at?: string;
}
