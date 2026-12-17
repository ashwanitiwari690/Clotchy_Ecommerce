export interface ProductColorImages {
  color: string;
  images: string[];
}

export interface Product {
  id: string;
  name: string;
  category: string;
  collection: string;
  price: number;
  oldPrice?: number;
  rating: number;
  reviews: number;
  image: string;
  gallery?: string[];
  colorImages?: ProductColorImages[];
  badge?: string;
  description: string;
  sizes: string[];
  colors: string[];
}

export interface CartItem extends Product {
  quantity: number;
  selectedSize: string;
  selectedColor: string;
}