/**
 * Photography used by the mock data. In production these URLs come from the media library / CDN.
 * Photos are from Unsplash (https://unsplash.com/license) and were chosen to match each dish.
 */
export function unsplash(id: string, width = 900): string {
  return `https://images.unsplash.com/photo-${id}?w=${width}&q=75&auto=format&fit=crop`
}

export const photos = {
  dalTadka: '1567337710282-00832b415979',
  paneerButterMasala: '1631452180519-c014fe946bc7',
  masalaDosa: '1668236543090-82eba5ee5976',
  chickenBiryani: '1631515243349-e0cb75fb8d3a',
  palakPaneer: '1589647363585-f4a7d3877b10',
  masalaChai: '1619581073186-5b4ae1b0caad',
  pavBhaji: '1606491956689-2ea866880c84',
  butterChicken: '1565557623262-b51c2513a641',
  idliSambar: '1630383249896-424e482df921',
  samosa: '1601050690597-df0568f70950',
  paneerTikka: '1567188040759-fb8a883dc6d8',
  gajarHalwa: '1517244683847-7456b63c5969',
  fishCurry: '1574484284002-952d92456975',
  upma: '1630409351217-bc4fa6422075',
  vegPulao: '1642821373181-696a54913e93',
  tandooriChicken: '1617692855027-33b14f061079',
  chilliPaneer: '1690401767645-595de0e0e5f8',
  // Category, editorial and banner imagery
  southIndianThali: '1665660710687-b44c50751054',
  curries: '1585937421612-70a008356fbe',
  biryaniHandi: '1563379091339-03b21ab4a4f8',
  chaatPlatter: '1613292443284-8d10ef9383fe',
  samosaPlatter: '1601050690117-94f5f6fa8bd7',
  spices: '1596040033229-a9821ebd058d',
  thali: '1546833999-b9f581a1996d',
  cookingPan: '1528712306091-ed0763094c98',
  bananaLeafMeal: '1625398407796-82650a8c135f',
  tikkaMasala: '1606471191009-63994c53433b',
  seekhKebab: '1599487488170-d11ec9c172f0',
  idliBananaLeaf: '1589301760014-d929f3979dbc',
  muttonCurry: '1606843046080-45bf7a23c39f',
} as const
