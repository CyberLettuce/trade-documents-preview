// Box P rules supplied in Countries.xlsx. 1 = Europe and 2 = Worldwide.
export const ATA_COUNTRY_RULES = Object.freeze({
  "Albania": 1,
  "Algeria": 2,
  "Andorra": 1,
  "Australia": 2,
  "Bahrain": 2,
  "Belarus": 2,
  "Bosnia & Herzegovina": 1,
  "Botswana": 2,
  "Brazil": 2,
  "Canada": 2,
  "Canary Islands": 1,
  "Ceuta": 1,
  "Chile": 2,
  "China": 2,
  "Côte d'Ivoire": 2,
  "Croatia": 1,
  "European Union": 1,
  "Faroe Islands": 2,
  "French Guiana": 2,
  "French Polynesia": 2,
  "Gibraltar": 1,
  "Guadeloupe": 2,
  "Guernsey": 1,
  "Hong Kong, China": 2,
  "Iceland": 1,
  "India": 2,
  "Indonesia": 2,
  "Iran": 2,
  "Israel": 2,
  "Japan": 2,
  "Jersey": 1,
  "Kazakhstan": 2,
  "Kingdom of Eswatini": 2,
  "Lebanon": 2,
  "Lesotho": 2,
  "Liechtenstein": 1,
  "Macau": 2,
  "Macedonia": 1,
  "Madagascar": 2,
  "Malaysia": 2,
  "Martinique": 2,
  "Mauritius": 2,
  "Mayotte": 2,
  "Melilla": 1,
  "Mexico": 2,
  "Moldova": 2,
  "Mongolia": 2,
  "Montenegro": 1,
  "Morocco": 2,
  "Namibia": 2,
  "New Caledonia": 2,
  "New Zealand": 2,
  "Northern Ireland": 1,
  "Norway": 1,
  "Pakistan": 2,
  "Peru": 2,
  "Philippines": 2,
  "Puerto Rico": 2,
  "Qatar": 2,
  "Republic of Korea": 2,
  "Reunion": 2,
  "Russian Federation": 2,
  "Saint Barthélemy": 2,
  "Saint Martin (French part)": 2,
  "Saint Pierre et Miquelon": 2,
  "Saipan": 2,
  "Saudi Arabia": 2,
  "Senegal": 2,
  "Serbia": 1,
  "Singapore": 2,
  "South Africa": 2,
  "Sri Lanka": 2,
  "Switzerland": 1,
  "Taiwan": 2,
  "Thailand": 2,
  "Tunisia": 2,
  "Türkiye": 1,
  "Ukraine": 2,
  "United Arab Emirates": 2,
  "United Kingdom": 1,
  "USA": 2,
  "Vietnam": 2,
  "Wallis and Futuna": 2,
});

export const ATA_CARNET_COUNTRIES = Object.keys(ATA_COUNTRY_RULES);

export const isAtaCarnetCountry = country => ATA_CARNET_COUNTRIES.includes(country);

/** Dropdown options; a saved country that is no longer on the list stays visible so it can be changed. */
export function ataCountryOptions(current) {
  const options = ATA_CARNET_COUNTRIES.map(country => ({value: country, label: country}));
  return current && !isAtaCarnetCountry(current) ? [{value: current, label: `${current} (not on the ATA Carnet list)`}, ...options] : options;
}

// Goods types for Box C (Intended use of Goods), in the order supplied by the user (20 October 2026).
export const ATA_GOODS_TYPES = [
  'Antiques', 'Books', 'Caravans', 'Carpets and Rugs', 'Catering Equipment', 'Clothing', 'Computer Equipment',
  'Concert and Musical Equipment - Electric/Electronic', 'Concert and Musical Equipment - non Electric/Electronic',
  'Display Stands', 'Electric/Electronic and Scientific Video Equipment (excluding Computers)', 'Engine Machinery',
  'Footwear', 'Furniture and Furnishings', 'Hand Tools', 'Hides, Skins, Furs and Leather Goods',
  'Imitation/Costume Jewellery', 'Jewellery and Articles of Precious Metal/Stones', 'Livestock', 'Loose Precious Stones',
  'Machinery (non electrical)', 'Original Paintings/Works of Art', 'Sports Equipment', 'Stamps',
  'Still Photography (35mm film)', 'Theatrical Effects', 'Toys (Electric or not)', 'Yachts and Boats',
];
/** Dropdown options in the supplied order; an older saved type stays visible so it can be changed. */
export function ataGoodsTypeOptions(current) {
  const options = ATA_GOODS_TYPES.map(type => ({value: type, label: type}));
  return current && !ATA_GOODS_TYPES.includes(current) ? [{value: current, label: `${current} (not on the list)`}, ...options] : options;
}
