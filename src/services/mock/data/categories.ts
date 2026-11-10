import type { Category } from '@/types/domain'
import { photos, unsplash } from './media'

export const categories: Category[] = [
  {
    id: 'cat-breakfast',
    slug: 'breakfast',
    name: { en: 'Breakfast', hi: 'नाश्ता' },
    description: { en: 'Light, quick starts to the day', hi: 'दिन की हल्की और जल्दी शुरुआत' },
    image: unsplash(photos.southIndianThali, 600),
    recipeCount: 0,
  },
  {
    id: 'cat-curries',
    slug: 'curries',
    name: { en: 'Dal & Curries', hi: 'दाल और करी' },
    description: { en: 'Everyday comfort for rice and roti', hi: 'चावल और रोटी के साथ रोज़ का स्वाद' },
    image: unsplash(photos.curries, 600),
    recipeCount: 0,
  },
  {
    id: 'cat-rice',
    slug: 'rice',
    name: { en: 'Rice & Biryani', hi: 'चावल और बिरयानी' },
    description: { en: 'Fragrant, layered one-pot meals', hi: 'खुशबूदार, एक बर्तन में बने व्यंजन' },
    image: unsplash(photos.biryaniHandi, 600),
    recipeCount: 0,
  },
  {
    id: 'cat-street-food',
    slug: 'street-food',
    name: { en: 'Street Food', hi: 'स्ट्रीट फ़ूड' },
    description: { en: 'Bold flavours from the thela', hi: 'ठेले जैसा चटपटा स्वाद' },
    image: unsplash(photos.chaatPlatter, 600),
    recipeCount: 0,
  },
  {
    id: 'cat-snacks',
    slug: 'snacks',
    name: { en: 'Snacks & Starters', hi: 'स्नैक्स और स्टार्टर' },
    description: { en: 'For chai time and guests', hi: 'चाय के समय और मेहमानों के लिए' },
    image: unsplash(photos.samosaPlatter, 600),
    recipeCount: 0,
  },
  {
    id: 'cat-desserts',
    slug: 'desserts',
    name: { en: 'Sweets', hi: 'मिठाइयाँ' },
    description: { en: 'Festive and everyday desserts', hi: 'त्योहार और रोज़ की मिठाइयाँ' },
    image: unsplash(photos.gajarHalwa, 600),
    recipeCount: 0,
  },
  {
    id: 'cat-beverages',
    slug: 'beverages',
    name: { en: 'Chai & Drinks', hi: 'चाय और पेय' },
    description: { en: 'Warm cups and cool sips', hi: 'गरम चाय और ठंडे पेय' },
    image: unsplash(photos.masalaChai, 600),
    recipeCount: 0,
  },
]
