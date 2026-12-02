import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { recordTelemetryEventAsync } from '../telemetry';

type SupportedLang = 'kn' | 'hi' | 'en';

interface ApiRequest {
  method?: string;
  headers?: Record<string, string | string[] | undefined>;
  body?: unknown;
}

interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (data: unknown) => void;
}

interface JobItem {
  id: string;
  titleKannada: string;
  titleHindi: string;
  titleEnglish: string;
  category: string;
  wage: number;
  wageUnit: string;
  shiftTime: string;
  slotsLeft: number;
  location: string;
  areaTag: string;
  distanceKm: number;
  employer: string;
  ownerName: string;
  phone: string;
  paymentMode: string;
  description: string;
  descriptionKannada: string;
}

const DEFAULT_FALLBACK_VOICE_ID = 'JBFqnCBsd6RMkjVDRZzb';
let cachedVoiceId: string | null = null;
const chatLangStore = new Map<string, SupportedLang>();
const chatModeStore = new Map<string, 'search' | 'post'>();

const DEMO_JOBS: JobItem[] = [
  {
    id: 'j1',
    titleKannada: 'ದ್ವಿಚಕ್ರ ವಾಹನ ಮೆಕ್ಯಾನಿಕ್ / ಪಂಕ್ಚರ್ ಟೆಕ್',
    titleHindi: 'टू-व्हीलर मैकेनिक / पंचर टेक्नीशियन',
    titleEnglish: 'Two-Wheeler Mechanic / Puncture Tech',
    category: 'Auto Garage',
    wage: 850,
    wageUnit: '/day',
    shiftTime: '9:00 AM – 6:30 PM',
    slotsLeft: 1,
    location: 'Majestic, Bengaluru',
    areaTag: 'Majestic',
    distanceKm: 0.9,
    employer: 'Sri Vinayaka Auto Garage',
    ownerName: 'Prakash Gowda',
    phone: '+91 98450 12345',
    paymentMode: 'Evening UPI',
    description: 'Bike servicing, puncture repair, and engine oil change near Majestic Bus Stand.',
    descriptionKannada: 'ಬೈಕ್ ಸರ್ವಿಸಿಂಗ್ ಮತ್ತು ಪಂಕ್ಚರ್ ರಿಪೇರಿ ಕೆಲಸ, ಮೆಜೆಸ್ಟಿಕ್. ಸಂಜೆ ಯುಪಿಐ ಪಾವತಿ.',
  },
  {
    id: 'j2',
    titleKannada: 'ಕಟ್ಟಡ ಗೌಂಡಿ ಹೆಲ್ಪರ್ (ಮೇಸನ್ ಸಹಾಯಕ)',
    titleHindi: 'निर्माण राजमिस्त्री हेल्पर (गौंडी)',
    titleEnglish: 'Construction Mason Helper (Goundi)',
    category: 'Construction',
    wage: 750,
    wageUnit: '/day',
    shiftTime: '8:00 AM – 5:00 PM',
    slotsLeft: 2,
    location: 'Jayanagar 4th Block, Bengaluru',
    areaTag: 'Jayanagar',
    distanceKm: 4.5,
    employer: 'Maruthi Residential Site',
    ownerName: 'Nagaraj Contractor',
    phone: '+91 98210 98765',
    paymentMode: 'Evening Cash',
    description: 'Residential foundation cementing and brick shifting in Jayanagar.',
    descriptionKannada: 'ಜಯನಗರದಲ್ಲಿ ಕಟ್ಟಡ ಕೆಲಸ ಮತ್ತು ಇಟ್ಟಿಗೆ ಸಾಗಣೆ. ಪ್ರತಿದಿನ ಸಂಜೆ ನಗದು ಪಾವತಿ.',
  },
  {
    id: 'j3',
    titleKannada: 'ಎಪಿಎಂಸಿ ಧಾನ್ಯ ಗೋದಾಮು ಲೋಡರ್ (ಹಮಾಲಿ)',
    titleHindi: 'एपीएमसी अनाज गोदाम लोडर (हमाली)',
    titleEnglish: 'APMC Grain Godown Loader (Hamali)',
    category: 'Logistics',
    wage: 900,
    wageUnit: '/shift',
    shiftTime: '6:00 AM – 1:00 PM',
    slotsLeft: 4,
    location: 'Yeshwanthpur APMC Yard, Bengaluru',
    areaTag: 'Yeshwanthpur',
    distanceKm: 4.8,
    employer: 'Basaveshwara Grain Traders',
    ownerName: 'Shivakumar Shetty',
    phone: '+91 97311 44556',
    paymentMode: 'Evening Cash',
    description: 'Morning shift grain sack loading at Yeshwanthpur APMC. Breakfast and tea provided.',
    descriptionKannada: 'ಯಶವಂತಪುರ ಎಪಿಎಂಸಿಯಲ್ಲಿ ಬೆಳಗಿನ ಪಾಳಿ ಧಾನ್ಯ ಚೀಲ ಲೋಡಿಂಗ್. ತಿಂಡಿ ಸೌಲಭ್ಯವಿದೆ.',
  },
  {
    id: 'j4',
    titleKannada: 'ಆರ್ಕ್ ವೆಲ್ಡರ್ / ಗ್ರಿಲ್ ಫ್ಯಾಬ್ರಿಕೇಟರ್',
    titleHindi: 'आर्क वेल्डर / ग्रिल फैब्रिकेटर',
    titleEnglish: 'Arc Welder / Grill Fabricator',
    category: 'Industrial',
    wage: 1100,
    wageUnit: '/day',
    shiftTime: '8:30 AM – 6:00 PM',
    slotsLeft: 2,
    location: 'Peenya Industrial Stage 2, Bengaluru',
    areaTag: 'Peenya',
    distanceKm: 7.4,
    employer: 'Siddalingeshwara Fab Works',
    ownerName: 'Mahesh Patil',
    phone: '+91 99001 88990',
    paymentMode: 'Weekly UPI',
    description: 'Industrial truss and gate welding contract in Peenya.',
    descriptionKannada: 'ಪೀಣ್ಯ ಕೈಗಾರಿಕಾ ಶೆಡ್‌ನಲ್ಲಿ ವೆಲ್ಡಿಂಗ್ ಗುತ್ತಿಗೆ ಕೆಲಸ.',
  },
  {
    id: 'j5',
    titleKannada: 'ಹಾರ್ಡ್‌ವೇರ್ ಮತ್ತು ಎಲೆಕ್ಟ್ರಿಕಲ್ ಅಂಗಡಿ ಹೆಲ್ಪರ್',
    titleHindi: 'हार्डवेयर और इलेक्ट्रिकल शॉप हेल्पर',
    titleEnglish: 'Hardware & Electrical Shop Helper',
    category: 'Retail Shop',
    wage: 650,
    wageUnit: '/day',
    shiftTime: '9:30 AM – 7:30 PM',
    slotsLeft: 1,
    location: 'Chickpet Main Road, Bengaluru',
    areaTag: 'Chickpet',
    distanceKm: 1.0,
    employer: 'Mahalakshmi Hardwares',
    ownerName: 'Raghavendra Gupta',
    phone: '+91 94480 22334',
    paymentMode: 'Evening UPI',
    description: 'Pipe sorting, local delivery, and counter help in Chickpet.',
    descriptionKannada: 'ಚಿಕ್ಕಪೇಟೆ ಹಾರ್ಡ್‌ವೇರ್ ಅಂಗಡಿ ಸಹಾಯಕ ಕೆಲಸ. ದಿನಕ್ಕೆ 650 ರೂಪಾಯಿ.',
  },
  {
    id: 'j7',
    titleKannada: 'ಮನೆ ಎಲೆಕ್ಟ್ರಿಷಿಯನ್ ಮತ್ತು ವೈರಿಂಗ್ ಟೆಕ್ನಿಷಿಯನ್',
    titleHindi: 'हाउस इलेक्ट्रीशियन और वायरिंग टेक्नीशियन',
    titleEnglish: 'House Electrician & Wiring Technician',
    category: 'Electrical & Plumbing',
    wage: 950,
    wageUnit: '/day',
    shiftTime: '9:00 AM – 6:00 PM',
    slotsLeft: 2,
    location: 'Chickpet Avenue Road, Bengaluru',
    areaTag: 'Chickpet',
    distanceKm: 1.3,
    employer: 'Kaveri Electrical Works',
    ownerName: 'Suresh Babu',
    phone: '+91 98452 33110',
    paymentMode: 'Evening UPI',
    description: 'Switchboard fitting, ceiling fan installation, and MCB wiring repair.',
    descriptionKannada: 'ಸ್ವಿಚ್‌ಬೋರ್ಡ್, ಫ್ಯಾನ್ ಫಿಟ್ಟಿಂಗ್ ಮತ್ತು ವೈರಿಂಗ್ ರಿಪೇರಿ ಕೆಲಸ.',
  },
  {
    id: 'j8',
    titleKannada: 'ಪ್ಲಂಬರ್ ಮತ್ತು ಪೈಪ್ ಫಿಟ್ಟಿಂಗ್ ಸಹಾಯಕ',
    titleHindi: 'प्लंबर और पाइप फिटिंग हेल्पर',
    titleEnglish: 'Plumber & Pipe Fitting Helper',
    category: 'Electrical & Plumbing',
    wage: 850,
    wageUnit: '/day',
    shiftTime: '8:30 AM – 5:30 PM',
    slotsLeft: 2,
    location: 'Indiranagar 100ft Road, Bengaluru',
    areaTag: 'Indiranagar',
    distanceKm: 4.9,
    employer: 'Ganga Sanitary & Plumbing',
    ownerName: 'Harish Gowda',
    phone: '+91 97410 66221',
    paymentMode: 'Evening Cash',
    description: 'Bathroom tap replacement, overhead tank pipe joint sealing in Indiranagar.',
    descriptionKannada: 'ಇಂದಿರಾನಗರದಲ್ಲಿ ನಲ್ಲಿ ರಿಪೇರಿ, ಟ್ಯಾಂಕ್ ಪೈಪ್ ಜೋಡಣೆ ಮತ್ತು ಪ್ಲಂಬಿಂಗ್ ಕೆಲಸ.',
  },
  {
    id: 'j9',
    titleKannada: 'ಸ್ಥಳೀಯ ಡೆಲಿವರಿ ರೈಡರ್ / ಬೈಕ್ ಕೊರಿಯರ್',
    titleHindi: 'लोकल डिलीवरी राइडर / बाइक कूरियर',
    titleEnglish: 'Local Delivery Rider & Bike Courier',
    category: 'Delivery & Driving',
    wage: 800,
    wageUnit: '/day',
    shiftTime: '8:00 AM – 5:00 PM',
    slotsLeft: 3,
    location: 'KR Market Circle, Bengaluru',
    areaTag: 'KR Market',
    distanceKm: 1.6,
    employer: 'QuickCart Local Logistics',
    ownerName: 'Vinay Kulkarni',
    phone: '+91 99801 44229',
    paymentMode: 'Evening UPI',
    description: 'Grocery and pharmacy parcel delivery within 5 km. ₹150 fuel extra.',
    descriptionKannada: '5 ಕಿ.ಮೀ ಒಳಗೆ ದಿನಸಿ ಮತ್ತು ಮೆಡಿಕಲ್ ಪಾರ್ಸೆಲ್ ಡೆಲಿವರಿ ಕೆಲಸ.',
  },
  {
    id: 'j10',
    titleKannada: 'ಮನೆ ಪೇಂಟರ್ ಮತ್ತು ವಾಲ್ ಪುಟ್ಟಿ ಕೆಲಸಗಾರ',
    titleHindi: 'हाउस पेंटर और वॉल पुट्टी कारीगर',
    titleEnglish: 'House Painter & Wall Putty Worker',
    category: 'Construction',
    wage: 900,
    wageUnit: '/day',
    shiftTime: '8:30 AM – 5:30 PM',
    slotsLeft: 3,
    location: 'Jayanagar East, Bengaluru',
    areaTag: 'Jayanagar',
    distanceKm: 4.2,
    employer: 'Sri Sai Interiors & Painting',
    ownerName: 'Mohan Rao',
    phone: '+91 98445 77123',
    paymentMode: 'Evening UPI',
    description: 'Interior wall putty, primer coat, and emulsion rolling in Jayanagar.',
    descriptionKannada: 'ಜಯನಗರದಲ್ಲಿ 2BHK ಮನೆಗೆ ಪುಟ್ಟಿ ಮತ್ತು ಪೇಂಟಿಂಗ್ ಕೆಲಸ.',
  },
  {
    id: 'j11',
    titleKannada: 'ಬಡಗಿ (ಕಾರ್ಪೆಂಟರ್) ಮತ್ತು ಫರ್ನಿಚರ್ ರಿಪೇರಿ',
    titleHindi: 'बढ़ई (कारपेंटर) और फर्नीचर रिपेयर',
    titleEnglish: 'Carpenter & Furniture Repair',
    category: 'Construction',
    wage: 1050,
    wageUnit: '/day',
    shiftTime: '9:00 AM – 6:00 PM',
    slotsLeft: 1,
    location: 'Majestic KG Road, Bengaluru',
    areaTag: 'Majestic',
    distanceKm: 1.2,
    employer: 'Annapurna Wood Works',
    ownerName: 'Shankar Acharya',
    phone: '+91 94482 99012',
    paymentMode: 'Evening Cash',
    description: 'Door hinge alignment, cupboard lock fitting, and plywood work.',
    descriptionKannada: 'ಬಾಗಿಲು ಜೋಡಣೆ, ಕಪಾಟು ಲಾಕ್ ಫಿಟ್ಟಿಂಗ್ ಮತ್ತು ಬಡಗಿ ಕೆಲಸ.',
  },
  {
    id: 'j12',
    titleKannada: 'ರಾತ್ರಿ ಪಾಳಿ ಸೆಕ್ಯುರಿಟಿ ಗಾರ್ಡ್ (ಗೋದಾಮು ಗೇಟ್)',
    titleHindi: 'नाइट शिफ्ट सिक्योरिटी गार्ड (गोदाम गेट)',
    titleEnglish: 'Night Security Guard (Warehouse Gate)',
    category: 'Security & Care',
    wage: 750,
    wageUnit: '/shift',
    shiftTime: '8:00 PM – 6:00 AM',
    slotsLeft: 2,
    location: 'Peenya Gate 1, Bengaluru',
    areaTag: 'Peenya',
    distanceKm: 6.9,
    employer: 'Kaveri Agro Cold Storage',
    ownerName: 'Rajendra Prasad',
    phone: '+91 98456 12098',
    paymentMode: 'Weekly UPI',
    description: 'Gate entry register check and night watchman duty in Peenya.',
    descriptionKannada: 'ಪೀಣ್ಯ ಗೋದಾಮು ಗೇಟ್‌ನಲ್ಲಿ ರಾತ್ರಿ ಕಾವಲು ಕೆಲಸ.',
  },
  {
    id: 'j14',
    titleKannada: 'ಪ್ಯಾಕಿಂಗ್ ಮತ್ತು ಗೋದಾಮು ಡಿಸ್ಪ್ಯಾಚ್ ಹೆಲ್ಪರ್',
    titleHindi: 'पैकिंग और गोदाम डिस्पैच हेल्पर',
    titleEnglish: 'Packing & Warehouse Dispatch Helper',
    category: 'Logistics',
    wage: 700,
    wageUnit: '/day',
    shiftTime: '9:00 AM – 6:00 PM',
    slotsLeft: 4,
    location: 'Yeshwanthpur Market Yard, Bengaluru',
    areaTag: 'Yeshwanthpur',
    distanceKm: 4.9,
    employer: 'Deccan Agro Packaging Hub',
    ownerName: 'Manoj Shetty',
    phone: '+91 97390 88214',
    paymentMode: 'Evening UPI',
    description: 'Carton box sealing, labeling, and wholesale loading.',
    descriptionKannada: 'ಬಾಕ್ಸ್ ಪ್ಯಾಕಿಂಗ್ ಮತ್ತು ಲೋಡಿಂಗ್ ಸಹಾಯಕ ಕೆಲಸ.',
  },
];

const SKILL_SYNONYMS: Record<string, string[]> = {
  electrician: ['electrician', 'electrical', 'wiring', 'wireman', 'ಎಲೆಕ್ಟ್ರಿಷಿಯನ್', 'ಎಲೆಕ್ಟ್ರಿಕಲ್', 'इलेक्ट्रीशियन'],
  plumber: ['plumber', 'plumbing', 'pipe', 'tap', 'sanitary', 'ಪ್ಲಂಬರ್', 'ಪೈಪ್', 'प्लंबर'],
  driver: ['driver', 'delivery', 'rider', 'courier', 'tempo', 'ಡೆಲಿವರಿ', 'ಡ್ರೈವರ್', 'ड्राइवर', 'डिलीवरी'],
  painter: ['painter', 'painting', 'putty', 'ಪೇಂಟರ್', 'ಪೇಂಟಿಂಗ್', 'पेंटर'],
  carpenter: ['carpenter', 'wood', 'furniture', 'plywood', 'ಬಡಗಿ', 'ಕಾರ್ಪೆಂಟರ್', 'बढ़ई'],
  security: ['security', 'guard', 'watchman', 'night', 'ಸೆಕ್ಯುರಿಟಿ', 'ಗಾರ್ಡ್', 'सिक्योरिटी', 'गार्ड'],
  cook: ['cook', 'kitchen', 'catering', 'hotel', 'tiffin', 'ಅಡುಗೆ', 'ಕ್ಯಾಟರಿಂಗ್', 'रसोइया', 'कैटरिंग'],
  welder: ['welder', 'welding', 'grill', 'fabricator', 'ವೆಲ್ಡರ್', 'वेल्डर'],
  mason: ['mason', 'goundi', 'construction', 'brick', 'ಗೌಂಡಿ', 'ಮೇಸನ್', 'राजमिस्त्री'],
  loader: ['loader', 'loading', 'hamali', 'packing', 'warehouse', 'godown', 'dispatch', 'ಹಮಾಲಿ', 'ಪ್ಯಾಕಿಂಗ್', 'लोडर', 'हमाली', 'पैकिंग'],
  mechanic: ['mechanic', 'garage', 'puncture', 'servicing', 'ಮೆಕ್ಯಾನಿಕ್', 'ಗ್ಯಾರೇಜ್', 'मैकेनिक'],
  shop: ['shop', 'hardware', 'retail', 'ಅಂಗಡಿ', 'दुकान'],
  helper: ['helper', 'ಸಹಾಯಕ', 'ಹೆಲ್ಪರ್', 'हेल्पर'],
};

const SKILL_META: Record<string, { en: string; kn: string; hi: string; category: string }> = {
  electrician: { en: 'Electrician Needed', kn: 'ಎಲೆಕ್ಟ್ರಿಷಿಯನ್ ಬೇಕಾಗಿದ್ದಾರೆ', hi: 'इलेक्ट्रीशियन चाहिए', category: 'Electrical & Plumbing' },
  plumber: { en: 'Plumber Needed', kn: 'ಪ್ಲಂಬರ್ ಬೇಕಾಗಿದ್ದಾರೆ', hi: 'प्लंबर चाहिए', category: 'Electrical & Plumbing' },
  driver: { en: 'Delivery Driver Needed', kn: 'ಡೆಲಿವರಿ ಡ್ರೈವರ್ ಬೇಕಾಗಿದ್ದಾರೆ', hi: 'डिलीवरी ड्राइवर चाहिए', category: 'Delivery & Driving' },
  painter: { en: 'Painter Needed', kn: 'ಪೇಂಟರ್ ಬೇಕಾಗಿದ್ದಾರೆ', hi: 'पेंटर चाहिए', category: 'Construction' },
  carpenter: { en: 'Carpenter Needed', kn: 'ಬಡಗಿ (ಕಾರ್ಪೆಂಟರ್) ಬೇಕಾಗಿದ್ದಾರೆ', hi: 'बढ़ई (कारपेंटर) चाहिए', category: 'Construction' },
  security: { en: 'Security Guard Needed', kn: 'ಸೆಕ್ಯುರಿಟಿ ಗಾರ್ಡ್ ಬೇಕಾಗಿದ್ದಾರೆ', hi: 'सिक्योरिटी गार्ड चाहिए', category: 'Security' },
  cook: { en: 'Cook / Kitchen Helper Needed', kn: 'ಅಡುಗೆ ಸಹಾಯಕರು ಬೇಕಾಗಿದ್ದಾರೆ', hi: 'रसोइया / किचन हेल्पर चाहिए', category: 'Events' },
  welder: { en: 'Welder Needed', kn: 'ವೆಲ್ಡರ್ ಬೇಕಾಗಿದ್ದಾರೆ', hi: 'वेल्डर चाहिए', category: 'Industrial' },
  mason: { en: 'Mason / Goundi Needed', kn: 'ಕಟ್ಟಡ ಗೌಂಡಿ ಬೇಕಾಗಿದ್ದಾರೆ', hi: 'राजमिस्त्री (मेसन) चाहिए', category: 'Construction' },
  loader: { en: 'Loader / Hamali Needed', kn: 'ಲೋಡರ್ / ಹಮಾಲಿ ಬೇಕಾಗಿದ್ದಾರೆ', hi: 'लोडर / हमाली चाहिए', category: 'Logistics' },
  mechanic: { en: 'Mechanic Needed', kn: 'ಮೆಕ್ಯಾನಿಕ್ ಬೇಕಾಗಿದ್ದಾರೆ', hi: 'मैकेनिक चाहिए', category: 'Auto Garage' },
  shop: { en: 'Shop Helper Needed', kn: 'ಅಂಗಡಿ ಸಹಾಯಕರು ಬೇಕಾಗಿದ್ದಾರೆ', hi: 'दुकान हेल्पर चाहिए', category: 'Retail Shop' },
  helper: { en: 'Shift Helper Needed', kn: 'ಶಿಫ್ಟ್ ಹೆಲ್ಪರ್ ಬೇಕಾಗಿದ್ದಾರೆ', hi: 'शिफ्ट हेल्पर चाहिए', category: 'General' },
};

interface AreaDef {
  name: string;
  aliases: string[];
  lat: number;
  lng: number;
  pincode: string;
}

const BENGALURU_AREAS: AreaDef[] = [
  { name: 'Chickpet', aliases: ['chickpet', 'chickpete', 'chikpet', 'chikpete', 'cikpet', 'chikkapete', 'ಚಿಕ್ಕಪೇಟ', 'ಚಿಕ್‌ಪೇಟ', 'ಚಿಕ್ಕಪೇಟೆ', 'चिकपेट', 'चिकपेटे'], lat: 12.9698, lng: 77.5778, pincode: '560053' },
  { name: 'Majestic', aliases: ['majestic', 'mejestic', 'mejastik', 'kempegowda', 'ಮೆಜೆಸ್ಟಿಕ್', 'मेजेस्टिक'], lat: 12.9767, lng: 77.5713, pincode: '560009' },
  { name: 'KR Market', aliases: ['kr market', 'k r market', 'k.r. market', 'k.r market', 'k.r', 'city market', 'ಕೆ.ಆರ್', 'ಮಾರುಕಟ್ಟೆ', 'के.आर'], lat: 12.9634, lng: 77.5767, pincode: '560002' },
  { name: 'Yeshwanthpur', aliases: ['yeshwanthpur', 'yashwanthpur', 'yeshwantpur', 'yashwantpur', 'yeswantpur', 'yaswantpur', 'apmc', 'ಯಶವಂತಪುರ', 'यशवंतपुर', 'ಎಪಿಎಂಸಿ'], lat: 13.025, lng: 77.5517, pincode: '560022' },
  { name: 'Peenya', aliases: ['peenya', 'pinya', 'penya', 'ಪೀಣ್ಯ', 'पीण्या', 'industrial', 'ಕೈಗಾರಿಕಾ'], lat: 13.0285, lng: 77.5197, pincode: '560058' },
  { name: 'Jayanagar', aliases: ['jayanagar', 'jayanagara', 'jaynagar', 'ಜಯನಗರ', 'जयनगर'], lat: 12.9308, lng: 77.5838, pincode: '560011' },
  { name: 'Indiranagar', aliases: ['indiranagar', 'indranagar', 'indira nagar', 'ಇಂದಿರಾನಗರ', 'इंदिरानगर'], lat: 12.9784, lng: 77.6408, pincode: '560038' },
  { name: 'Koramangala', aliases: ['koramangala', 'kormangala', 'koramangla', 'ಕೋರಮಂಗಲ', 'कोरमंगला'], lat: 12.9352, lng: 77.6245, pincode: '560034' },
  { name: 'Malleshwaram', aliases: ['malleshwaram', 'malleswaram', 'malleshwara', 'ಮಲ್ಲೇಶ್ವರಂ', 'मल्लेश्वरम'], lat: 13.0031, lng: 77.5643, pincode: '560003' },
  { name: 'Whitefield', aliases: ['whitefield', 'white field', 'ವೈಟ್‌ಫೀಲ್ಡ್', 'व्हाइटफील्ड'], lat: 12.9698, lng: 77.7499, pincode: '560066' },
  { name: 'BTM Layout', aliases: ['btm layout', 'btm', 'ಬಿಟಿಎಂ'], lat: 12.9166, lng: 77.6101, pincode: '560076' },
  { name: 'Marathahalli', aliases: ['marathahalli', 'marathalli', 'ಮಾರತಹಳ್ಳಿ', 'मराठाहल्ली'], lat: 12.9591, lng: 77.6974, pincode: '560037' },
  { name: 'Hebbal', aliases: ['hebbal', 'hebbala', 'ಹೆಬ್ಬಾಳ', 'हेब्बल'], lat: 13.0358, lng: 77.597, pincode: '560024' },
  { name: 'Rajajinagar', aliases: ['rajajinagar', 'rajaji nagar', 'ರಾಜಾಜಿನಗರ', 'राजाजीनगर'], lat: 12.9982, lng: 77.553, pincode: '560010' },
  { name: 'Vijayanagar', aliases: ['vijayanagar', 'vijaynagar', 'ವಿಜಯನಗರ', 'विजयनगर'], lat: 12.9719, lng: 77.5326, pincode: '560040' },
  { name: 'Banashankari', aliases: ['banashankari', 'bsk', 'ಬನಶಂಕರಿ', 'बनशंकरी'], lat: 12.9255, lng: 77.5468, pincode: '560070' },
  { name: 'Electronic City', aliases: ['electronic city', 'ecity', 'e-city', 'ಎಲೆಕ್ಟ್ರಾನಿಕ್ ಸಿಟಿ', 'इलेक्ट्रॉनिक सिटी'], lat: 12.8399, lng: 77.677, pincode: '560100' },
];

function matchesAlias(lowerText: string, alias: string): boolean {
  if (/^[a-z0-9.]{1,4}$/.test(alias)) {
    const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, 'i').test(lowerText);
  }
  return lowerText.includes(alias);
}

function detectBengaluruArea(text: string): AreaDef | undefined {
  const t = text.toLowerCase();
  const matched = BENGALURU_AREAS.find((item) => item.aliases.some((alias) => matchesAlias(t, alias)));
  if (matched) return matched;
  if (/\bmarket\b/i.test(t)) return BENGALURU_AREAS.find((item) => item.name === 'KR Market');
  return undefined;
}

function getSupabase(): SupabaseClient | null {
  const rawUrl = (
    process.env.SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    ''
  ).trim();
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    ''
  ).trim();
  if (!rawUrl || !key) return null;
  const cleanUrl = rawUrl.replace(/\/rest\/v1\/?$/i, '').replace(/\/$/, '');
  return createClient(cleanUrl, key);
}

function parseBody(body: unknown): Record<string, unknown> {
  if (!body) return {};
  if (typeof body === 'string') {
    try {
      return JSON.parse(body) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  if (typeof body === 'object') return body as Record<string, unknown>;
  return {};
}

function normalizeLangCode(code?: string): SupportedLang {
  const c = (code || '').toLowerCase();
  if (c.startsWith('hi')) return 'hi';
  if (c.startsWith('en')) return 'en';
  return 'kn';
}

function detectLanguageHintFromText(text: string, fallback: SupportedLang): SupportedLang {
  if (/[\u0C80-\u0CFF]/.test(text)) return 'kn';
  if (/[\u0900-\u097F]/.test(text)) return 'hi';
  if (/[a-zA-Z]{3,}/.test(text)) return 'en';
  return fallback;
}

async function resolveElevenVoiceId(apiKey: string): Promise<string> {
  const envId = (process.env.ELEVENLABS_VOICE_ID || '').trim();
  if (envId) return envId;
  if (cachedVoiceId) return cachedVoiceId;

  try {
    const res = await fetch('https://api.elevenlabs.io/v1/voices', {
      headers: { 'xi-api-key': apiKey },
    });
    if (res.ok) {
      const data = (await res.json()) as {
        voices?: Array<{ voice_id?: string; name?: string; labels?: Record<string, string> }>;
      };
      const voices = Array.isArray(data?.voices) ? data.voices : [];
      const preferred = voices.find((v) => {
        const meta = `${v.name || ''} ${JSON.stringify(v.labels || {})}`.toLowerCase();
        return meta.includes('indian') || meta.includes('hindi') || meta.includes('kannada');
      });
      const chosen = preferred?.voice_id || voices[0]?.voice_id;
      if (chosen) {
        cachedVoiceId = chosen;
        return chosen;
      }
    }
  } catch {
    // Ignore
  }
  return DEFAULT_FALLBACK_VOICE_ID;
}

async function generateElevenVoiceBuffer(
  text: string,
  lang: SupportedLang
): Promise<{ buffer: Buffer; filename: string; mime: string } | null> {
  const apiKey = (process.env.ELEVENLABS_API_KEY || '').trim();
  if (!apiKey || !text.trim()) return null;

  try {
    const voiceId = await resolveElevenVoiceId(apiKey);
    const ttsUrl = `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(
      voiceId
    )}?output_format=opus_48000_64`;

    let res = await fetch(ttsUrl, {
      method: 'POST',
      headers: {
        'xi-api-key': apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        text: text.slice(0, 1000),
        model_id: 'eleven_v3',
        language_code: lang,
      }),
    });

    if (res.status === 400 || res.status === 422) {
      const mp3Url = `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(
        voiceId
      )}?output_format=mp3_44100_128`;
      res = await fetch(mp3Url, {
        method: 'POST',
        headers: {
          'xi-api-key': apiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text: text.slice(0, 800),
          model_id: 'eleven_multilingual_v2',
        }),
      });
      if (res.ok) {
        return {
          buffer: Buffer.from(await res.arrayBuffer()),
          filename: 'reply.mp3',
          mime: 'audio/mpeg',
        };
      }
      return null;
    }

    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.byteLength < 64) return null;
    return { buffer: buf, filename: 'voice.ogg', mime: 'audio/ogg' };
  } catch {
    return null;
  }
}

async function transcribeTelegramAudioWithElevenLabs(
  token: string,
  fileId: string
): Promise<{ transcript: string; lang: SupportedLang } | null> {
  const apiKey = (process.env.ELEVENLABS_API_KEY || '').trim();
  if (!apiKey) return null;

  try {
    const fileMetaRes = await fetch(
      `https://api.telegram.org/bot${token}/getFile?file_id=${encodeURIComponent(fileId)}`
    );
    const fileMeta = (await fileMetaRes.json()) as { ok?: boolean; result?: { file_path?: string } };
    const filePath = fileMeta?.result?.file_path;
    if (!fileMeta?.ok || !filePath) return null;

    const audioRes = await fetch(`https://api.telegram.org/file/bot${token}/${filePath}`);
    if (!audioRes.ok) return null;
    const audioBuf = Buffer.from(await audioRes.arrayBuffer());

    const form = new FormData();
    form.append('file', new Blob([audioBuf], { type: 'audio/ogg' }), 'voice.ogg');
    form.append('model_id', 'scribe_v2');

    let sttRes = await fetch('https://api.elevenlabs.io/v1/speech-to-text', {
      method: 'POST',
      headers: { 'xi-api-key': apiKey },
      body: form,
    });

    if (sttRes.status === 400 || sttRes.status === 422) {
      const fbForm = new FormData();
      fbForm.append('file', new Blob([audioBuf], { type: 'audio/ogg' }), 'voice.ogg');
      fbForm.append('model_id', 'scribe_v1');
      sttRes = await fetch('https://api.elevenlabs.io/v1/speech-to-text', {
        method: 'POST',
        headers: { 'xi-api-key': apiKey },
        body: fbForm,
      });
    }

    if (!sttRes.ok) return null;
    const sttData = (await sttRes.json()) as { text?: string; language_code?: string };
    const transcript = (sttData.text || '').trim();
    if (!transcript) return null;
    const lang = normalizeLangCode(sttData.language_code);
    return { transcript, lang };
  } catch {
    return null;
  }
}

async function tgCall(token: string, method: string, payload: Record<string, unknown>) {
  await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  }).catch(() => {});
}

async function tgSendVoiceReply(
  token: string,
  chatId: string | number,
  spokenText: string,
  lang: SupportedLang,
  caption?: string
) {
  const audio = await generateElevenVoiceBuffer(spokenText, lang);
  if (!audio) return;

  const form = new FormData();
  form.append('chat_id', String(chatId));
  form.append('voice', new Blob([new Uint8Array(audio.buffer)], { type: audio.mime }), audio.filename);
  if (caption) form.append('caption', caption.slice(0, 900));

  await fetch(`https://api.telegram.org/bot${token}/sendVoice`, {
    method: 'POST',
    body: form,
  }).catch(() => {});
}

async function fetchMergedJobs(): Promise<JobItem[]> {
  const supabase = getSupabase();
  let liveJobs: JobItem[] = [];

  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('jobs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(30);

      if (!error && data && data.length > 0) {
        const sanitizeArea = (val: string) => {
          const low = val.toLowerCase();
          if (low.includes('kyath')) return 'Jayanagar, Bengaluru';
          if (low.includes('vasanth')) return 'Peenya Industrial, Bengaluru';
          if (low.includes('apmc')) return 'Yeshwanthpur APMC, Bengaluru';
          if (low.includes('b.h') || low.includes('bh road')) return 'Majestic, Bengaluru';
          return val.replace(/tumakuru|tumkur/gi, 'Bengaluru');
        };
        liveJobs = data.map((row: Record<string, unknown>) => {
          const cleanLoc = sanitizeArea(String(row.area || row.location || 'Majestic, Bengaluru'));
          const cleanTag = sanitizeArea(String(row.area_tag || row.area || 'Majestic')).replace(/,\s*Bengaluru/i, '');
          return {
            id: String(row.id),
            titleKannada: String(row.title_kannada || row.title || row.title_english || 'Local Shift'),
            titleHindi: String(row.title_hindi || row.title || row.title_english || 'Local Shift'),
            titleEnglish: String(row.title_english || row.title || row.title_kannada || 'Local Shift'),
            category: String(row.category || 'General'),
            wage: Number(row.wage || 700),
            wageUnit: String(row.wage_unit || '/day'),
            shiftTime: String(row.shift_time || '9:00 AM – 6:00 PM'),
            slotsLeft: Number(row.workers_count ?? row.slots_left ?? 1),
            location: cleanLoc,
            areaTag: cleanTag,
            distanceKm: Number(row.distance_km ?? 2.0),
            employer: String(row.employer_name || row.employer || 'Local Business').replace(/tumakuru|tumkur/gi, 'Bengaluru'),
            ownerName: String(row.owner_name || 'Owner'),
            phone: String(row.employer_phone || row.phone || '+91 98450 55443'),
            paymentMode: String(row.payment_mode || 'Evening UPI'),
            description: String(row.description || ''),
            descriptionKannada: String(row.description_kannada || ''),
          };
        });
      }
    } catch {
      // Fallback to demo jobs
    }
  }

  const seenIds = new Set(liveJobs.map((j) => j.id));
  const seenTitles = new Set(liveJobs.map((j) => j.titleEnglish.trim().toLowerCase()));
  return [
    ...liveJobs,
    ...DEMO_JOBS.filter(
      (j) => !seenIds.has(j.id) && !seenTitles.has(j.titleEnglish.trim().toLowerCase())
    ),
  ];
}

function parseTelegramIntent(text: string, forceMode?: 'search' | 'post') {
  const t = text.toLowerCase();
  const areaDef = detectBengaluruArea(text);
  const area = areaDef?.name;

  let skill: string | undefined;
  if (t.includes('electric') || t.includes('wiring') || t.includes('ಎಲೆಕ್ಟ್ರಿ') || t.includes('इलेक्ट्रीशियन') || t.includes('बिजली')) skill = 'electrician';
  else if (t.includes('plumb') || t.includes('pipe') || t.includes('tap') || t.includes('ಪ್ಲಂಬರ್') || t.includes('ನಲ್ಲಿ') || t.includes('प्लंबर')) skill = 'plumber';
  else if (t.includes('driver') || t.includes('delivery') || t.includes('rider') || t.includes('ಡೆಲಿವರಿ') || t.includes('ಡ್ರೈವರ್') || t.includes('ड्राइवर') || t.includes('डिलीवरी')) skill = 'driver';
  else if (t.includes('paint') || t.includes('putty') || t.includes('ಪೇಂಟ್') || t.includes('पेंटर')) skill = 'painter';
  else if (t.includes('carpent') || t.includes('wood') || t.includes('ಬಡಗಿ') || t.includes('बढ़ई')) skill = 'carpenter';
  else if (t.includes('security') || t.includes('guard') || t.includes('watchman') || t.includes('ಸೆಕ್ಯುರಿಟಿ') || t.includes('ಗಾರ್ಡ್') || t.includes('गार्ड')) skill = 'security';
  else if (t.includes('cook') || t.includes('catering') || t.includes('hotel') || t.includes('ಅಡುಗೆ') || t.includes('ಹೋಟೆಲ್') || t.includes('रसोइया')) skill = 'cook';
  else if (t.includes('weld') || t.includes('grill') || t.includes('ವೆಲ್ಡರ್') || t.includes('वेल्डर')) skill = 'welder';
  else if (t.includes('mason') || t.includes('goundi') || t.includes('ಗೌಂಡಿ') || t.includes('ಮೇಸನ್') || t.includes('राजमिस्त्री')) skill = 'mason';
  else if (t.includes('load') || t.includes('hamali') || t.includes('packing') || t.includes('warehouse') || t.includes('ಹಮಾಲಿ') || t.includes('ಪ್ಯಾಕಿಂಗ್') || t.includes('लोडर')) skill = 'loader';
  else if (t.includes('mechanic') || t.includes('garage') || t.includes('puncture') || t.includes('ಮೆಕ್ಯಾನಿಕ್') || t.includes('मैकेनिक')) skill = 'mechanic';
  else if (t.includes('shop') || t.includes('hardware') || t.includes('ಅಂಗಡಿ') || t.includes('दुकान')) skill = 'shop';
  else if (t.includes('helper') || t.includes('ಹೆಲ್ಪರ್') || t.includes('हेल्पर')) skill = 'helper';

  const normalizedNums = text
    .replace(/[೦-೯]/g, (d) => String(d.charCodeAt(0) - 0x0ce6))
    .replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x0966))
    .replace(/(\d),(?=\d)/g, '$1')
    .replace(/\b(\d+(?:\.\d+)?)\s*k\b/gi, (_, num) => String(Math.round(Number(num) * 1000)));

  const withoutPhones = normalizedNums.replace(/(?:\+?91[\s-]?)?[6-9]\d{9}\b/g, ' ');
  const wageMatch = withoutPhones.match(/\b([3-9]\d{2}|[1-4]\d{3})\b/);
  const minWage = wageMatch ? Number(wageMatch[1]) : undefined;

  let wageUnit = '/day';
  if (/\b(shift|per\s*shift)\b|ಶಿಫ್ಟ್|शिफ्ट/i.test(t)) {
    wageUnit = '/shift';
  } else if (/\b(week|weekly|per\s*week)\b|ವಾರ|हफ्ता|सप्ताह/i.test(t)) {
    wageUnit = '/week';
  }

  const countMatch = normalizedNums.match(/\b([1-9]|1\d)\s*(workers?|helpers?|people|men|boys|staff|persons?|ಹುಡುಗರು|ಜನ|लोग|लड़के)\b/i);
  const headcount = countMatch ? Number(countMatch[1]) : 1;

  const isPosting =
    forceMode === 'post' ||
    /^(post|hire)\b/i.test(t.trim()) ||
    t.includes('hire') ||
    t.includes('post job') ||
    t.includes('need workers') ||
    t.includes('need staff') ||
    t.includes('ಕೆಲಸಗಾರರು ಬೇಕು') ||
    t.includes('ಹುಡುಗರು ಬೇಕು') ||
    t.includes('कामगार चाहिए') ||
    t.includes('लड़के चाहिए');

  return { isPosting, skill, area, areaDef, minWage, wageUnit, headcount };
}

function getMainReplyKeyboard(lang: SupportedLang = 'kn') {
  if (lang === 'en') {
    return {
      keyboard: [
        [{ text: '📱 Share Phone Number', request_contact: true }],
        [{ text: '🔍 Find Jobs' }, { text: '📢 Post Job' }],
        [{ text: '📋 All Jobs' }, { text: '🌐 Language' }],
      ],
      resize_keyboard: true,
    };
  }
  if (lang === 'hi') {
    return {
      keyboard: [
        [{ text: '📱 नंबर शेयर करें / Share Phone', request_contact: true }],
        [{ text: '🔍 काम खोजें / Find Jobs' }, { text: '📢 काम पोस्ट करें / Post Job' }],
        [{ text: '📋 सभी काम / All Jobs' }, { text: '🌐 भाषा / Language' }],
      ],
      resize_keyboard: true,
    };
  }
  return {
    keyboard: [
      [{ text: '📱 ಫೋನ್ ನಂಬರ್ ಹಂಚಿ / Share Phone', request_contact: true }],
      [{ text: '🔍 ಕೆಲಸ ಹುಡುಕಿ / Find Jobs' }, { text: '📢 ಕೆಲಸ ಪೋಸ್ಟ್ / Post Job' }],
      [{ text: '📋 ಎಲ್ಲಾ ಕೆಲಸ / All Jobs' }, { text: '🌐 ಭಾಷೆ / Language' }],
    ],
    resize_keyboard: true,
  };
}

function getLanguageInlineKeyboard() {
  return {
    inline_keyboard: [
      [
        { text: 'ಕನ್ನಡ / Kannada', callback_data: 'lang:kn' },
        { text: 'हिंदी / Hindi', callback_data: 'lang:hi' },
        { text: 'English', callback_data: 'lang:en' },
      ],
    ],
  };
}

function getJobTitleForLang(job: JobItem, lang: SupportedLang): string {
  if (lang === 'kn') return job.titleKannada || job.titleEnglish;
  if (lang === 'hi') return job.titleHindi || job.titleEnglish;
  return job.titleEnglish;
}

function formatJobSpokenSummary(job: JobItem, lang: SupportedLang): string {
  const title = getJobTitleForLang(job, lang);
  if (lang === 'kn') {
    return `${title}. ದಿನಕ್ಕೆ ${job.wage} ರೂಪಾಯಿ, ${job.paymentMode}. ಸ್ಥಳ: ${job.location}. ಸಮಯ: ${job.shiftTime}. ಮಾಲೀಕರು: ${job.employer}.`;
  }
  if (lang === 'hi') {
    return `${title}. वेतन ${job.wage} रुपये प्रति दिन, ${job.paymentMode}. स्थान: ${job.location}. समय: ${job.shiftTime}. नियोक्ता: ${job.employer}.`;
  }
  return `${title}. Pay ${job.wage} rupees ${job.wageUnit}, ${job.paymentMode}. Location: ${job.location}. Timing: ${job.shiftTime}. Employer: ${job.employer}.`;
}

async function getUserPhoneByChatId(chatId: string): Promise<{ name: string; phone: string; lang?: SupportedLang } | null> {
  const supabase = getSupabase();
  if (!supabase) return null;
  try {
    const { data } = await supabase
      .from('users')
      .select('name, phone, preferred_lang')
      .eq('telegram_chat_id', chatId)
      .limit(1)
      .maybeSingle();
    if (data) {
      return {
        name: String(data.name || ''),
        phone: String(data.phone || ''),
        lang: data.preferred_lang ? normalizeLangCode(String(data.preferred_lang)) : undefined,
      };
    }
  } catch {
    // Column might not exist yet if schema hasn't been re-run
  }
  return null;
}

async function sendWelcome(token: string, chatId: string | number, lang: SupportedLang) {
  const msg =
    lang === 'kn'
      ? '🙏 *KELSAಮಿತ್ರಕ್ಕೆ ಸ್ವಾಗತ!*\n\nನೀವು ಟೈಪ್ ಮಾಡದೆ **ಧ್ವನಿ ಸಂದೇಶ (Voice Note)** ಕಳುಹಿಸಿ ಹತ್ತಿರದ ಕೆಲಸಗಳನ್ನು ಹುಡುಕಬಹುದು ಅಥವಾ ಕೆಲಸಗಾರರನ್ನು ನೇಮಿಸಬಹುದು.\n\nಉದಾ: *"ಎಲೆಕ್ಟ್ರಿಷಿಯನ್ ಕೆಲಸ ಬೇಕು"*, *"ಪ್ಲಂಬರ್ 800 ರೂಪಾಯಿ"*\n\nಕೆಳಗಿನ **📱 ಫೋನ್ ನಂಬರ್ ಹಂಚಿ / Share Phone** ಒತ್ತಿ ನಿಮ್ಮ ಖಾತೆ ಲಿಂಕ್ ಮಾಡಿ:'
      : lang === 'hi'
      ? '🙏 *KELSAमित्र में आपका स्वागत है!*\n\nबिना टाइप किए **वॉइस नोट (Voice Note)** भेजकर अपने पास का काम खोजें या कामगार रखें।\n\nउदाहरण: *"इलेक्ट्रीशियन काम चाहिए"*, *"प्लंबर 800 रुपये"*\n\nनीचे **📱 नंबर शेयर करें / Share Phone** दबाकर अपना नंबर जोड़ें:'
      : '🙏 *Welcome to KELSA Mitra!*\n\nNo typing needed — just hold the mic and send a **Voice Note** in Kannada, Hindi, or English to find nearby shifts or post a job.\n\nTry saying: *"Electrician near Chickpet"*, *"Plumber above 800"*\n\nTap **📱 Share Phone Number** below to link your account in 1 tap:';

  await tgCall(token, 'sendMessage', {
    chat_id: chatId,
    text: msg,
    parse_mode: 'Markdown',
    reply_markup: getMainReplyKeyboard(lang),
  });

  await tgCall(token, 'sendMessage', {
    chat_id: chatId,
    text: 'ಭಾಷೆ ಆಯ್ಕೆಮಾಡಿ / Choose language / भाषा चुनें:',
    reply_markup: getLanguageInlineKeyboard(),
  });

  const spoken =
    lang === 'kn'
      ? 'ನಮಸ್ಕಾರ! ಕೆಲಸ ಮಿತ್ರಕ್ಕೆ ಸ್ವಾಗತ. ಮೈಕ್ ಬಟನ್ ಒತ್ತಿ ನಿಮ್ಮ ಕೆಲಸದ ಬಗ್ಗೆ ಮಾತನಾಡಿ, ನಾನು ತಕ್ಷಣ ಹತ್ತಿರದ ಕೆಲಸಗಳನ್ನು ತಿಳಿಸುತ್ತೇನೆ.'
      : lang === 'hi'
      ? 'नमस्ते! केलसा मित्र में स्वागत है। माइक दबाकर बोलिए कि आपको कौन सा काम चाहिए।'
      : 'Namaskara! Welcome to KELSA Mitra. Hold the mic button and tell me what work you need, and I will find nearby jobs for you.';

  await tgSendVoiceReply(token, chatId, spoken, lang);
}

async function handleSearchAndSendJobs(
  token: string,
  chatId: string | number,
  queryText: string,
  lang: SupportedLang
) {
  const { skill, area, minWage } = parseTelegramIntent(queryText, 'search');
  const allJobs = await fetchMergedJobs();

  const matches = allJobs.filter((job) => {
    if (skill) {
      const hay = `${job.titleEnglish} ${job.titleKannada} ${job.titleHindi} ${job.category} ${job.description}`.toLowerCase();
      const syns = SKILL_SYNONYMS[skill] || [skill];
      if (!syns.some((kw) => hay.includes(kw))) return false;
    }
    if (area) {
      const areaHay = `${job.location} ${job.areaTag}`.toLowerCase();
      const jobDetectedArea = detectBengaluruArea(areaHay)?.name;
      if (!areaHay.includes(area.toLowerCase()) && jobDetectedArea !== area) return false;
    }
    if (minWage && job.wage < minWage) return false;
    return true;
  });

  const topJobs = (matches.length > 0 ? matches : allJobs).slice(0, 3);
  const header =
    matches.length > 0
      ? lang === 'kn'
        ? `✅ *${matches.length} ಹತ್ತಿರದ ಕೆಲಸಗಳು ಸಿಕ್ಕಿವೆ:*`
        : lang === 'hi'
        ? `✅ *${matches.length} नजदीकी काम मिले हैं:*`
        : `✅ *Found ${matches.length} matching jobs:*`
      : lang === 'kn'
      ? 'ನಿಖರವಾದ ಪಂದ್ಯ ಸಿಗಲಿಲ್ಲ, ಹತ್ತಿರದ ಲಭ್ಯವಿರುವ ಕೆಲಸಗಳು ಇಲ್ಲಿವೆ:'
      : lang === 'hi'
      ? 'सीधा मैच नहीं मिला, पास के उपलब्ध काम देखें:'
      : 'No exact filter match — here are top nearby shifts available now:';

  await tgCall(token, 'sendMessage', {
    chat_id: chatId,
    text: header,
    parse_mode: 'Markdown',
  });

  for (const job of topJobs) {
    const title = getJobTitleForLang(job, lang);
    const card = [
      `💼 *${title}*`,
      `💰 *₹${job.wage}${job.wageUnit}* · ${job.paymentMode}`,
      `📍 ${job.location} (${job.distanceKm} km)`,
      `🕒 ${job.shiftTime} · ${job.slotsLeft} spot(s)`,
      `🏢 ${job.employer}`,
    ].join('\n');

    const inlineRow =
      lang === 'kn'
        ? [
            { text: '✅ ಅರ್ಜಿ / Apply', callback_data: `apply:${job.id}` },
            { text: '🔊 ಕೇಳಿ / Listen', callback_data: `listen:${job.id}` },
            { text: '📞 ಕರೆ / Call', callback_data: `call:${job.id}` },
          ]
        : lang === 'hi'
        ? [
            { text: '✅ आवेदन / Apply', callback_data: `apply:${job.id}` },
            { text: '🔊 सुनें / Listen', callback_data: `listen:${job.id}` },
            { text: '📞 कॉल / Call', callback_data: `call:${job.id}` },
          ]
        : [
            { text: '✅ Apply / Book', callback_data: `apply:${job.id}` },
            { text: '🔊 Listen', callback_data: `listen:${job.id}` },
            { text: '📞 Call Owner', callback_data: `call:${job.id}` },
          ];

    await tgCall(token, 'sendMessage', {
      chat_id: chatId,
      text: card,
      parse_mode: 'Markdown',
      reply_markup: {
        inline_keyboard: [inlineRow],
      },
    });
  }

  if (topJobs.length > 0) {
    const voiceSummary = formatJobSpokenSummary(topJobs[0], lang);
    await tgSendVoiceReply(token, chatId, voiceSummary, lang);
  }
}

async function handleCreateJobFromTelegram(
  token: string,
  chatId: string | number,
  rawText: string,
  lang: SupportedLang,
  senderName: string
) {
  const { skill, areaDef, minWage, wageUnit, headcount } = parseTelegramIntent(rawText, 'post');
  const meta = skill ? SKILL_META[skill] : undefined;
  const title = meta ? meta.en : rawText.slice(0, 60);
  const titleKannada = meta ? meta.kn : title;
  const titleHindi = meta ? meta.hi : title;
  const category = meta ? meta.category : 'General';
  const resolvedArea = areaDef || BENGALURU_AREAS.find((a) => a.name === 'Majestic')!;
  const jobArea = `${resolvedArea.name}, Bengaluru`;
  const wage = minWage || 750;
  const formattedWage = wage.toLocaleString('en-IN');
  const linkedUser = await getUserPhoneByChatId(String(chatId));
  const employerName = linkedUser?.name || senderName || 'Local Business';
  const employerPhone = linkedUser?.phone ? `+91 ${linkedUser.phone}` : '+91 98450 55443';

  const supabase = getSupabase();
  let createdId = `tg-${Date.now()}`;

  if (supabase) {
    try {
      const { data, error: insertError } = await supabase
        .from('jobs')
        .insert({
          title,
          title_kannada: titleKannada,
          title_hindi: titleHindi,
          title_english: title,
          category,
          wage,
          wage_unit: wageUnit,
          shift_time: 'Today · Immediate Start',
          workers_count: headcount,
          slots_left: headcount,
          area: jobArea,
          location: jobArea,
          area_tag: resolvedArea.name,
          pincode: resolvedArea.pincode,
          employer_name: employerName,
          employer: employerName,
          owner_name: employerName,
          employer_phone: employerPhone,
          phone: employerPhone,
          payment_mode: 'Evening UPI',
          status: 'open',
          description: `${headcount} worker(s) needed in ${jobArea}. Posted via Telegram Bot.`,
          description_kannada: `${jobArea} ಬಳಿ ${headcount} ಕೆಲಸಗಾರರು ಬೇಕಾಗಿದ್ದಾರೆ. ₹${formattedWage}${wageUnit}.`,
          lat: resolvedArea.lat,
          lng: resolvedArea.lng,
        })
        .select('id')
        .single();
      if (insertError) {
        console.error('[Telegram Webhook] Supabase job insert error:', insertError.message);
      }
      if (data?.id) createdId = String(data.id);
    } catch (err) {
      console.error('[Telegram Webhook] Unexpected job insert failure:', err);
    }
  }

  chatModeStore.set(String(chatId), 'search');

  const replyText =
    lang === 'kn'
      ? `✅ *ಕೆಲಸ ಪ್ರಕಟಿಸಲಾಗಿದೆ!*\n\n💼 ${titleKannada}\n💰 ₹${formattedWage}${wageUnit}\n📍 ${jobArea}\n👥 ${headcount} ಕೆಲಸಗಾರರು`
      : lang === 'hi'
      ? `✅ *काम पोस्ट हो गया है!*\n\n💼 ${titleHindi}\n💰 ₹${formattedWage}${wageUnit}\n📍 ${jobArea}\n👥 ${headcount} कामगार`
      : `✅ *Job Posted Live!*\n\n💼 ${title}\n💰 ₹${formattedWage}${wageUnit}\n📍 ${jobArea}\n👥 ${headcount} worker(s)\n\nIt is now visible on KELSA Mitra web & Telegram.`;

  await tgCall(token, 'sendMessage', {
    chat_id: chatId,
    text: replyText,
    parse_mode: 'Markdown',
    reply_markup: {
      inline_keyboard: [
        [
          {
            text:
              lang === 'kn'
                ? '🔊 ದೃಢೀಕರಣ ಕೇಳಿ / Listen'
                : lang === 'hi'
                ? '🔊 पुष्टि सुनें / Listen'
                : '🔊 Listen Confirmation',
            callback_data: `listen:${createdId}`,
          },
        ],
      ],
    },
  });

  const spoken =
    lang === 'kn'
      ? `${jobArea} ನಲ್ಲಿ ${wage} ರೂಪಾಯಿ ಸಂಬಳದ ${titleKannada} ಕೆಲಸ ಪ್ರಕಟಿಸಲಾಗಿದೆ.`
      : lang === 'hi'
      ? `${jobArea} में ${wage} रुपये का ${titleHindi} काम पोस्ट हो गया है।`
      : `Posted ${title} in ${jobArea} at ${wage} rupees.`;
  await tgSendVoiceReply(token, chatId, spoken, lang);
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  const reqStart = performance.now();
  const alreadyTracked = Boolean((req as { __telemetryTracked?: boolean }).__telemetryTracked);

  if (req.method !== 'POST') {
    res.status(200).json({ ok: true, service: 'KELSA Mitra Telegram Webhook' });
    return;
  }

  const token = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
  if (!token) {
    if (!alreadyTracked) {
      await recordTelemetryEventAsync({
        source: 'api',
        method: 'POST',
        action: '/api/telegram/webhook',
        statusCode: 503,
        ok: false,
        durationMs: performance.now() - reqStart,
        deviceId: 'Telegram-Bot',
        detail: 'TELEGRAM_BOT_TOKEN missing',
      });
    }
    res.status(503).json({ ok: false, error: 'TELEGRAM_BOT_TOKEN is not configured.' });
    return;
  }

  const expectedSecret = (process.env.TELEGRAM_WEBHOOK_SECRET || '').trim();
  if (expectedSecret) {
    const headerVal = req.headers?.['x-telegram-bot-api-secret-token'];
    const actual = Array.isArray(headerVal) ? headerVal[0] : headerVal;
    if (actual !== expectedSecret) {
      res.status(401).json({ ok: false, error: 'Invalid Telegram webhook secret.' });
      return;
    }
  }

  const update = parseBody(req.body);

  try {
    // 1. Handle Inline Button Callbacks
    const callback = update.callback_query as Record<string, unknown> | undefined;
    if (callback) {
      const callbackId = String(callback.id || '');
      const data = String(callback.data || '');
      const msg = callback.message as Record<string, unknown> | undefined;
      const chat = msg?.chat as Record<string, unknown> | undefined;
      const chatId = chat?.id ? String(chat.id) : '';

      await tgCall(token, 'answerCallbackQuery', { callback_query_id: callbackId });
      if (!chatId) {
        res.status(200).json({ ok: true });
        return;
      }

      const linked = await getUserPhoneByChatId(chatId);
      const lang = chatLangStore.get(chatId) || linked?.lang || 'kn';

      if (data.startsWith('lang:')) {
        const nextLang = normalizeLangCode(data.slice(5));
        chatLangStore.set(chatId, nextLang);
        const supabase = getSupabase();
        if (supabase) {
          try {
            await supabase
              .from('users')
              .update({ preferred_lang: nextLang })
              .eq('telegram_chat_id', chatId);
          } catch {
            // Ignore if schema column missing
          }
        }
        const confirmText =
          nextLang === 'kn'
            ? '✅ ಕನ್ನಡ ಭಾಷೆ ಆಯ್ಕೆಯಾಗಿದೆ! ಈಗ ಮೈಕ್ ಒತ್ತಿ ನಿಮಗೆ ಬೇಕಾದ ಕೆಲಸವನ್ನು ಹೇಳಿ.'
            : nextLang === 'hi'
            ? '✅ हिंदी भाषा चुनी गई है! अब माइक दबाकर बोलें कि आपको कौन सा काम चाहिए।'
            : '✅ English selected! Hold the mic button and tell me what work you are looking for.';
        await tgCall(token, 'sendMessage', {
          chat_id: chatId,
          text: confirmText,
          reply_markup: getMainReplyKeyboard(nextLang),
        });
        await tgSendVoiceReply(token, chatId, confirmText.replace('✅ ', ''), nextLang);
      } else if (data.startsWith('listen:')) {
        const jobId = data.slice(7);
        const jobs = await fetchMergedJobs();
        const job = jobs.find((j) => j.id === jobId) || jobs[0];
        if (job) {
          const spoken = formatJobSpokenSummary(job, lang);
          await tgSendVoiceReply(token, chatId, spoken, lang, getJobTitleForLang(job, lang));
        }
      } else if (data.startsWith('call:')) {
        const jobId = data.slice(5);
        const jobs = await fetchMergedJobs();
        const job = jobs.find((j) => j.id === jobId);
        if (job) {
          const callMsg =
            lang === 'kn'
              ? `📞 *ಮಾಲೀಕರ ನೇರ ಸಂಪರ್ಕ / Direct Contact*\n🏢 ${job.employer} (${job.ownerName})\n📱 ${job.phone}\n📍 ${job.location}`
              : lang === 'hi'
              ? `📞 *मालिक का सीधा नंबर / Direct Contact*\n🏢 ${job.employer} (${job.ownerName})\n📱 ${job.phone}\n📍 ${job.location}`
              : `📞 *Direct Owner Contact*\n🏢 ${job.employer} (${job.ownerName})\n📱 ${job.phone}\n📍 ${job.location}`;
          await tgCall(token, 'sendMessage', {
            chat_id: chatId,
            text: callMsg,
            parse_mode: 'Markdown',
          });
        }
      } else if (data.startsWith('apply:')) {
        const jobId = data.slice(6);
        const jobs = await fetchMergedJobs();
        const job = jobs.find((j) => j.id === jobId);
        if (job) {
          const supabase = getSupabase();
          if (supabase) {
            try {
              await supabase.from('shift_applications').insert({
                job_id: job.id,
                worker_phone: linked?.phone || `tg-${chatId}`,
                status: 'Shift Confirmed',
              });
            } catch {
              // Ignore if non-UUID demo job ID
            }
          }
          const confirmMsg =
            lang === 'kn'
              ? `✅ *ಶಿಫ್ಟ್ ದೃಢೀಕರಿಸಲಾಗಿದೆ!*\n\n💼 ${getJobTitleForLang(job, lang)}\n🏢 ${job.employer}\n📞 ಮಾಲೀಕರ ನಂಬರ್: ${job.phone}\n🕒 ${job.shiftTime}`
              : lang === 'hi'
              ? `✅ *शिफ्ट कन्फर्म हो गई!*\n\n💼 ${getJobTitleForLang(job, lang)}\n🏢 ${job.employer}\n📞 मालिक का नंबर: ${job.phone}\n🕒 ${job.shiftTime}`
              : `✅ *Shift Confirmed!*\n\n💼 ${job.titleEnglish}\n🏢 ${job.employer}\n📞 Call Owner: ${job.phone}\n🕒 ${job.shiftTime}`;
          await tgCall(token, 'sendMessage', {
            chat_id: chatId,
            text: confirmMsg,
            parse_mode: 'Markdown',
          });
          const spoken =
            lang === 'kn'
              ? `ನಿಮ್ಮ ಶಿಫ್ಟ್ ದೃಢೀಕರಿಸಲಾಗಿದೆ. ಮಾಲೀಕರಾದ ${job.employer} ಅವರಿಗೆ ಕರೆ ಮಾಡಿ.`
              : lang === 'hi'
              ? `आपकी शिफ्ट कन्फर्म हो गई है। नियोक्ता ${job.employer} को कॉल करें।`
              : `Your shift is confirmed for ${job.titleEnglish}. Please call ${job.employer}.`;
          await tgSendVoiceReply(token, chatId, spoken, lang);
        }
      }

      res.status(200).json({ ok: true });
      return;
    }

    // 2. Handle Standard Messages (Text, Contact, Voice)
    const message = update.message as Record<string, unknown> | undefined;
    if (!message) {
      res.status(200).json({ ok: true });
      return;
    }

    const chat = message.chat as Record<string, unknown> | undefined;
    const from = message.from as Record<string, unknown> | undefined;
    const chatId = chat?.id ? String(chat.id) : '';
    if (!chatId) {
      res.status(200).json({ ok: true });
      return;
    }

    const senderName = `${String(from?.first_name || '')} ${String(from?.last_name || '')}`.trim() || 'Telegram User';
    const linked = await getUserPhoneByChatId(chatId);
    let lang = chatLangStore.get(chatId) || linked?.lang || 'kn';

    // 2A. Shared Phone Contact (1-Tap Registration)
    const contact = message.contact as Record<string, unknown> | undefined;
    if (contact && contact.phone_number) {
      const cleanDigits = String(contact.phone_number).replace(/\D/g, '').slice(-10);
      const contactName =
        `${String(contact.first_name || '')} ${String(contact.last_name || '')}`.trim() || senderName;
      const supabase = getSupabase();
      if (supabase && cleanDigits.length === 10) {
        try {
          const { error } = await supabase
            .from('users')
            .upsert(
              {
                name: contactName,
                phone: cleanDigits,
                role: 'worker',
                telegram_chat_id: chatId,
                preferred_lang: lang,
              },
              { onConflict: 'phone' }
            );
          if (error) {
            await supabase
              .from('users')
              .upsert({ name: contactName, phone: cleanDigits, role: 'worker' }, { onConflict: 'phone' });
          }
        } catch {
          // Ignore DB error
        }
      }

      const linkedMsg =
        lang === 'kn'
          ? `✅ ಧನ್ಯವಾದಗಳು *${contactName}*! ನಿಮ್ಮ ನಂಬರ್ (+91 ${cleanDigits}) ಲಿಂಕ್ ಆಗಿದೆ. ಈಗ ಮೈಕ್ ಒತ್ತಿ ಬೇಕಾದ ಕೆಲಸವನ್ನು ಹೇಳಿ.`
          : lang === 'hi'
          ? `✅ धन्यवाद *${contactName}*! आपका नंबर (+91 ${cleanDigits}) जुड़ गया है। अब माइक दबाकर काम बताएं।`
          : `✅ Verified *${contactName}* (+91 ${cleanDigits})! Now send a voice note or type a job to search nearby shifts.`;

      await tgCall(token, 'sendMessage', {
        chat_id: chatId,
        text: linkedMsg,
        parse_mode: 'Markdown',
        reply_markup: getMainReplyKeyboard(lang),
      });
      await tgSendVoiceReply(token, chatId, linkedMsg.replace(/\*/g, '').replace('✅ ', ''), lang);
      res.status(200).json({ ok: true });
      return;
    }

    // 2B. Voice Note Message (ElevenLabs Scribe v2 -> Match Jobs / Post Job -> ElevenLabs v3 Voice Reply)
    const voice = (message.voice || message.audio) as Record<string, unknown> | undefined;
    if (voice && voice.file_id) {
      await tgCall(token, 'sendChatAction', { chat_id: chatId, action: 'typing' });
      const stt = await transcribeTelegramAudioWithElevenLabs(token, String(voice.file_id));
      if (!stt || !stt.transcript) {
        const retryMsg =
          lang === 'kn'
            ? '🎙️ ಧ್ವನಿ ಸ್ಪಷ್ಟವಾಗಿ ಕೇಳಿಸಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೊಮ್ಮೆ ಮಾತನಾಡಿ ಅಥವಾ ಕೆಲಸದ ಹೆಸರು ಟೈಪ್ ಮಾಡಿ (ಉದಾ: Electrician / ಎಲೆಕ್ಟ್ರಿಷಿಯನ್).'
            : lang === 'hi'
            ? '🎙️ आवाज़ साफ नहीं सुनाई दी। कृपया फिर से बोलें या काम का नाम लिखें (जैसे: Electrician, Plumber)।'
            : '🎙️ Sorry, I could not hear that clearly. Please speak again or type what job you want (e.g. Electrician, Plumber).';
        await tgCall(token, 'sendMessage', {
          chat_id: chatId,
          text: retryMsg,
        });
        res.status(200).json({ ok: true });
        return;
      }

      lang = chatLangStore.get(chatId) || stt.lang || 'kn';
      chatLangStore.set(chatId, lang);

      await tgCall(token, 'sendMessage', {
        chat_id: chatId,
        text: `🎙️ *Heard:* "${stt.transcript}"`,
        parse_mode: 'Markdown',
      });

      const currentMode = chatModeStore.get(chatId);
      const { isPosting } = parseTelegramIntent(stt.transcript, currentMode);
      if (isPosting) {
        await handleCreateJobFromTelegram(token, chatId, stt.transcript, lang, senderName);
      } else {
        await handleSearchAndSendJobs(token, chatId, stt.transcript, lang);
      }

      res.status(200).json({ ok: true });
      return;
    }

    // 2C. Text Messages & Quick Menu Buttons
    const text = typeof message.text === 'string' ? message.text.trim() : '';
    if (!text) {
      res.status(200).json({ ok: true });
      return;
    }

    const lower = text.toLowerCase();
    if (lower === '/start' || lower === '/help' || lower === 'hi' || lower === 'hello' || lower === 'namaskara' || text === 'ನಮಸ್ಕಾರ') {
      chatModeStore.set(chatId, 'search');
      await sendWelcome(token, chatId, lang);
      res.status(200).json({ ok: true });
      return;
    }

    if (
      text.includes('Language') ||
      text.includes('ಭಾಷೆ') ||
      text.includes('भाषा') ||
      lower === '/language'
    ) {
      await tgCall(token, 'sendMessage', {
        chat_id: chatId,
        text: 'ಭಾಷೆ ಆಯ್ಕೆಮಾಡಿ / Choose language / भाषा चुनें:',
        reply_markup: getLanguageInlineKeyboard(),
      });
      res.status(200).json({ ok: true });
      return;
    }

    if (
      text.includes('Find Jobs') ||
      text.includes('All Jobs') ||
      text.includes('ಕೆಲಸ ಹುಡುಕಿ') ||
      text.includes('ಎಲ್ಲಾ ಕೆಲಸ') ||
      text.includes('काम खोजें') ||
      text.includes('सभी काम') ||
      lower === '/jobs'
    ) {
      chatModeStore.set(chatId, 'search');
      await handleSearchAndSendJobs(token, chatId, '', lang);
      res.status(200).json({ ok: true });
      return;
    }

    if (
      text.includes('Post Job') ||
      text.includes('ಕೆಲಸ ಪೋಸ್ಟ್') ||
      text.includes('काम पोस्ट करें') ||
      lower === '/post'
    ) {
      chatModeStore.set(chatId, 'post');
      const prompt =
        lang === 'kn'
          ? '📢 *ಕೆಲಸ ಪೋಸ್ಟ್ ಮಾಡಿ:* ಮೈಕ್ ಒತ್ತಿ ಅಥವಾ ಟೈಪ್ ಮಾಡಿ — ಉದಾ: *"ಚಿಕ್ಕಪೇಟೆಯಲ್ಲಿ 2 ಎಲೆಕ್ಟ್ರಿಷಿಯನ್ ಬೇಕು, 900 ರೂಪಾಯಿ"*'
          : lang === 'hi'
          ? '📢 *काम पोस्ट करें:* माइक दबाकर बोलें या लिखें — उदा: *"चिकपेट में 2 इलेक्ट्रीशियन चाहिए, 900 रुपये"*'
          : '📢 *Post a Job:* Send a voice note or type details — e.g. *"Need 2 electricians in Chickpet at ₹900/day"*';
      await tgCall(token, 'sendMessage', {
        chat_id: chatId,
        text: prompt,
        parse_mode: 'Markdown',
      });
      await tgSendVoiceReply(token, chatId, prompt.replace(/[*📢]/g, ''), lang);
      res.status(200).json({ ok: true });
      return;
    }

    lang = detectLanguageHintFromText(text, lang);
    chatLangStore.set(chatId, lang);
    const currentMode = chatModeStore.get(chatId);
    const { isPosting } = parseTelegramIntent(text, currentMode);
    if (isPosting) {
      await handleCreateJobFromTelegram(token, chatId, text, lang, senderName);
    } else {
      await handleSearchAndSendJobs(token, chatId, text, lang);
    }

    if (!alreadyTracked) {
      await recordTelemetryEventAsync({
        source: 'api',
        method: 'POST',
        action: '/api/telegram/webhook',
        statusCode: 200,
        ok: true,
        durationMs: performance.now() - reqStart,
        deviceId: 'Telegram-Bot',
        detail: `${senderName}: ${text.slice(0, 32)}`,
      });
    }
    res.status(200).json({ ok: true });
  } catch (err) {
    console.error('Telegram webhook error:', err);
    if (!alreadyTracked) {
      await recordTelemetryEventAsync({
        source: 'api',
        method: 'POST',
        action: '/api/telegram/webhook',
        statusCode: 500,
        ok: false,
        durationMs: performance.now() - reqStart,
        deviceId: 'Telegram-Bot',
        detail: err instanceof Error ? err.message : 'Webhook error',
      });
    }
    res.status(200).json({ ok: true });
  }
}
