import cambodianPlaceNames from '../../assets/data/cambodian-place-names.json';

// Names from sfa-api/core/data/{provinces,districts,communes}.json.
// Entries with conflicting romanizations for the same labeled name are omitted.
const placeNames: Record<string, string> = cambodianPlaceNames;
const khmerScript = /\p{Script=Khmer}/u;

export function normalizeDeliveryAddress(address: string): string {
  return address.trim().replace(/ផ្ទះលេង(?=[\s\u200b៖:#.-]*[0-9០-៩])/g, 'ផ្ទះលេខ');
}

function westernDigits(address: string): string {
  return address.replace(/[០-៩]/g, (digit) => String(digit.charCodeAt(0) - '០'.charCodeAt(0)));
}

export function englishAddressText(address: string): string {
  const value = westernDigits(address.trim());
  return /\p{Script=Latin}/u.test(value) && !khmerScript.test(value) ? value : '';
}

function translateKhmerAddress(address: string): string {
  const readable = westernDigits(normalizeDeliveryAddress(address)).replace(/\p{Cf}/gu, '');
  const parts = readable.split(',').map((value) => value.trim()).filter(Boolean).map((value) => {
    const key = value.normalize('NFC').replace(/\s/gu, '');
    if (Object.hasOwn(placeNames, key)) return placeNames[key];
    if (/^(?:ប្រទេស|ព្រះរាជាណាចក្រ)?កម្ពុជា$/.test(key)) return 'Cambodia';
    return value
      .replace(/ផ្ទះលេខ[\s៖:#.-]*(\d+[a-z]?(?:[-/]\d+[a-z]?)?)/gi, 'House No. $1, ')
      .replace(/ផ្លូវលំ/g, 'Local Road, ')
      .replace(/ផ្លូវ\s*(?:លេខ\s*)?(\d+[a-z]?)/gi, 'Street $1, ')
      .replace(/ក្រុម[\s៖:#.-]*(\d+)/g, 'Group $1, ')
      .replace(/ភូមិ\s*(?:លេខ\s*)?(\d+)/g, 'Village $1, ')
      .replace(/,\s*$/, '').replace(/,\s*/g, ', ').trim();
  });
  return englishAddressText(parts.join(', '));
}

export function englishDeliveryAddress(address: string, mapAddress: string): string {
  const english = englishAddressText(address) || translateKhmerAddress(address);
  if (english) return english;

  const translated = englishAddressText(mapAddress) || translateKhmerAddress(mapAddress);
  if (!translated) return '';

  // Keep explicit delivery details that a pin lookup may miss.
  const localAddress = westernDigits(address);
  const house = localAddress.match(/^ផ្ទះលេខ[\s\u200b៖:#.-]*(\d+[a-z]?(?:[-/]\d+[a-z]?)?)/i)?.[1];
  const group = localAddress.match(/ក្រុម[\s\u200b៖:#.-]*(\d+)/)?.[1];
  const street = house ? translated
    .replace(/^(?:house(?:\s+no\.?)?|#)\s*\d+[a-z]?(?:[-/]\d+[a-z]?)?(?:\s*,\s*|\s+|$)/i, '')
    .replace(/^\d+[a-z]?\s+(?=(?:street|st\.?|road|rd\.?|local road)\s)/i, '') : translated;
  const parts = [house && `House No. ${house}`, group && `Group ${group}`, ...street.split(/\s*,\s*/)];
  return [...new Set(parts.filter(Boolean))].join(', ');
}
