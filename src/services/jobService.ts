// Isolated Hyper-Local Job & Worker Matching Service (PostGIS / Supabase ready)
// Plug in VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY in .env for live persistence.
import { supabase, isSupabaseConfigured } from './supabaseClient';

export interface Job {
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
  commuteNote: string;
  pincode: string;
  employer: string;
  ownerName: string;
  verifiedEmployer: boolean;
  phone: string;
  timeAgo: string;
  urgency: 'Immediate' | 'Tomorrow' | 'Weekly Contract';
  paymentMode: 'Evening UPI' | 'Evening Cash' | 'Weekly UPI';
  description: string;
  descriptionKannada: string;
  latLng: [number, number];
}

export interface Worker {
  id: string;
  name: string;
  nameKannada: string;
  skillKannada: string;
  skillHindi: string;
  skillEnglish: string;
  experience: string;
  rating: number;
  location: string;
  distanceKm: number;
  wageExpected: number;
  phone: string;
  verified: boolean;
  availableToday: boolean;
  gigsCompleted: number;
  audioNote: string;
  audioNoteKannada: string;
  latLng: [number, number];
}

export interface ShiftApplication {
  id: string;
  job: Job;
  status: 'Call Initiated' | 'Shift Confirmed' | 'Completed';
  appliedAt: string;
}

export interface PayoutRecord {
  id: string;
  employer: string;
  role: string;
  date: string;
  amount: number;
  mode: 'UPI' | 'Cash';
  settled: boolean;
}

export const isLiveDatabaseConfigured = (): boolean => isSupabaseConfigured();

function formatRelativeTime(isoDate?: string): string {
  if (!isoDate) return 'Live';
  const diffMins = Math.max(0, Math.floor((Date.now() - new Date(isoDate).getTime()) / 60000));
  if (diffMins < 2) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  return `${Math.floor(diffHours / 24)}d ago`;
}

export const BENGALURU_LOCALITIES = [
  { id: 'all', label: 'All Areas', kn: 'ಎಲ್ಲಾ ಪ್ರದೇಶಗಳು' },
  { id: 'Majestic', label: 'Majestic', kn: 'ಮೆಜೆಸ್ಟಿಕ್' },
  { id: 'Chickpet', label: 'Chickpet', kn: 'ಚಿಕ್ಕಪೇಟೆ' },
  { id: 'KR Market', label: 'KR Market', kn: 'ಕೆ.ಆರ್. ಮಾರುಕಟ್ಟೆ' },
  { id: 'Yeshwanthpur', label: 'Yeshwanthpur APMC', kn: 'ಯಶವಂತಪುರ ಎಪಿಎಂಸಿ' },
  { id: 'Peenya', label: 'Peenya Industrial', kn: 'ಪೀಣ್ಯ ಕೈಗಾರಿಕಾ ಪ್ರದೇಶ' },
  { id: 'Jayanagar', label: 'Jayanagar', kn: 'ಜಯನಗರ' },
  { id: 'Indiranagar', label: 'Indiranagar', kn: 'ಇಂದಿರಾನಗರ' },
];

export const INITIAL_BENGALURU_JOBS: Job[] = [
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
    commuteNote: '8 min walk',
    pincode: '560009',
    employer: 'Sri Vinayaka Auto Garage',
    ownerName: 'Prakash Gowda',
    verifiedEmployer: true,
    phone: '+91 98450 12345',
    timeAgo: '10m ago',
    urgency: 'Immediate',
    paymentMode: 'Evening UPI',
    description: 'Immediate opening for bike servicing, puncture repair, and engine oil change near Majestic Bus Stand.',
    descriptionKannada: 'ಶ್ರೀ ವಿನಾಯಕ ಆಟೋ ಗ್ಯಾರೇಜ್, ಮೆಜೆಸ್ಟಿಕ್, ಬೆಂಗಳೂರು. ತಕ್ಷಣ ಕೆಲಸ ಪ್ರಾರಂಭ, ಸಂಜೆ ಯುಪಿಐ ಪಾವತಿ.',
    latLng: [12.9767, 77.5713],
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
    commuteNote: '15 min metro/bus',
    pincode: '560011',
    employer: 'Maruthi Residential Site',
    ownerName: 'Nagaraj Contractor',
    verifiedEmployer: true,
    phone: '+91 98210 98765',
    timeAgo: '24m ago',
    urgency: 'Immediate',
    paymentMode: 'Evening Cash',
    description: '3 days work for residential foundation cementing and brick shifting near Jayanagar 4th Block.',
    descriptionKannada: 'ಜಯನಗರ 4ನೇ ಬ್ಲಾಕ್ ವಸತಿ ಕಟ್ಟಡ ಕೆಲಸ. 3 ದಿನಗಳ ಕೆಲಸ, ಪ್ರತಿದಿನ ಸಂಜೆ ನಗದು ಪಾವತಿ.',
    latLng: [12.9308, 77.5838],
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
    commuteNote: '15 min Namma Metro',
    pincode: '560022',
    employer: 'Basaveshwara Grain Traders',
    ownerName: 'Shivakumar Shetty',
    verifiedEmployer: true,
    phone: '+91 97311 44556',
    timeAgo: '45m ago',
    urgency: 'Immediate',
    paymentMode: 'Evening Cash',
    description: 'Morning shift 6 AM – 1 PM ragi & paddy sack loading at Yeshwanthpur APMC Yard. Breakfast and tea provided.',
    descriptionKannada: 'ಯಶವಂತಪುರ ಎಪಿಎಂಸಿ ಯಾರ್ಡ್ ಬೆಳಿಗ್ಗೆ 6 ರಿಂದ ಮಧ್ಯಾಹ್ನ 1 ಗಂಟೆ ಪಾಳಿ. ತಿಂಡಿ ಸೌಲಭ್ಯವಿದೆ.',
    latLng: [13.0250, 77.5517],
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
    location: 'Peenya Industrial Area, Bengaluru',
    areaTag: 'Peenya',
    distanceKm: 7.4,
    commuteNote: 'Green Line Metro',
    pincode: '560058',
    employer: 'Siddalingeshwara Fab Works',
    ownerName: 'Mahesh Patil',
    verifiedEmployer: true,
    phone: '+91 99001 88990',
    timeAgo: '1h ago',
    urgency: 'Weekly Contract',
    paymentMode: 'Weekly UPI',
    description: 'Weekly industrial truss and gate welding contract in Peenya 2nd Stage. Direct Green Line Metro connectivity.',
    descriptionKannada: 'ಪೀಣ್ಯ ಕೈಗಾರಿಕಾ ಪ್ರದೇಶದಲ್ಲಿ ವಾರದ ವೆಲ್ಡಿಂಗ್ ಗುತ್ತಿಗೆ. ಮೆಟ್ರೋ ಸೌಲಭ್ಯ ಲಭ್ಯವಿದೆ.',
    latLng: [13.0285, 77.5197],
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
    commuteNote: '8 min walk',
    pincode: '560053',
    employer: 'Mahalakshmi Hardwares',
    ownerName: 'Raghavendra Gupta',
    verifiedEmployer: true,
    phone: '+91 94480 22334',
    timeAgo: '2h ago',
    urgency: 'Tomorrow',
    paymentMode: 'Evening UPI',
    description: 'Full-time or monthly ₹18,000 option available in Chickpet. Pipe sorting, local delivery, and counter help.',
    descriptionKannada: 'ಚಿಕ್ಕಪೇಟೆ ಮುಖ್ಯ ರಸ್ತೆ, ಬೆಂಗಳೂರು ಹಾರ್ಡ್‌ವೇರ್ ಅಂಗಡಿ. ದಿನಕ್ಕೆ 650 ಅಥವಾ ತಿಂಗಳಿಗೆ 18,000 ರೂಪಾಯಿ.',
    latLng: [12.9698, 77.5778],
  },
  {
    id: 'j6',
    titleKannada: 'ಕ್ಯಾಟರಿಂಗ್ ಮತ್ತು ಟೆಂಟ್ ಸೆಟಪ್ ಸಿಬ್ಬಂದಿ',
    titleHindi: 'कैटरिंग और टेंट सेटअप क्रू',
    titleEnglish: 'Catering & Tent Setup Crew',
    category: 'Events',
    wage: 700,
    wageUnit: '/event',
    shiftTime: '7:00 AM – 4:00 PM',
    slotsLeft: 5,
    location: 'KR Market Circle, Bengaluru',
    areaTag: 'KR Market',
    distanceKm: 1.6,
    commuteNote: '10 min walk',
    pincode: '560002',
    employer: 'Sri Siddalinga Caterers',
    ownerName: 'Basavaraju K.',
    verifiedEmployer: true,
    phone: '+91 98860 11998',
    timeAgo: '3h ago',
    urgency: 'Tomorrow',
    paymentMode: 'Evening Cash',
    description: 'Tomorrow 7 AM reporting near KR Market Kalyana Mantapa. Buffet counter arrangement and pandal setup.',
    descriptionKannada: 'ನಾಳೆ ಬೆಳಿಗ್ಗೆ 7 ಗಂಟೆಗೆ ಕೆ.ಆರ್. ಮಾರುಕಟ್ಟೆ ಕಲ್ಯಾಣ ಮಂಟಪದಲ್ಲಿ ಕೆಲಸ. ಊಟ ಉಚಿತ.',
    latLng: [12.9634, 77.5767],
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
    location: 'Chickpet BVK Iyengar Road, Bengaluru',
    areaTag: 'Chickpet',
    distanceKm: 1.2,
    commuteNote: '10 min walk',
    pincode: '560053',
    employer: 'Kaveri Electrical Works',
    ownerName: 'Suresh Babu',
    verifiedEmployer: true,
    phone: '+91 98452 33110',
    timeAgo: '18m ago',
    urgency: 'Immediate',
    paymentMode: 'Evening UPI',
    description: 'Switchboard fitting, ceiling fan installation, and shop MCB wiring repair in Chickpet.',
    descriptionKannada: 'ಚಿಕ್ಕಪೇಟೆ ಮುಖ್ಯ ರಸ್ತೆ. ಸ್ವಿಚ್‌ಬೋರ್ಡ್, ಫ್ಯಾನ್ ಫಿಟ್ಟಿಂಗ್ ಮತ್ತು ವೈರಿಂಗ್ ರಿಪೇರಿ ಕೆಲಸ. ಸಂಜೆ ಯುಪಿಐ ಪಾವತಿ.',
    latLng: [12.9712, 77.5762],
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
    location: 'Majestic KG Road, Bengaluru',
    areaTag: 'Majestic',
    distanceKm: 1.4,
    commuteNote: '8 min auto',
    pincode: '560009',
    employer: 'Ganga Sanitary & Plumbing',
    ownerName: 'Harish Gowda',
    verifiedEmployer: true,
    phone: '+91 97410 66221',
    timeAgo: '32m ago',
    urgency: 'Immediate',
    paymentMode: 'Evening Cash',
    description: 'Bathroom tap replacement, overhead tank pipe joint sealing, and apartment plumbing maintenance.',
    descriptionKannada: 'ಮೆಜೆಸ್ಟಿಕ್ ಕೆ.ಜಿ. ರಸ್ತೆ. ನಲ್ಲಿ ರಿಪೇರಿ, ಟ್ಯಾಂಕ್ ಪೈಪ್ ಜೋಡಣೆ ಮತ್ತು ಪ್ಲಂಬಿಂಗ್ ಕೆಲಸ. ದಿನದ ಕೊನೆಗೆ ನಗದು ಪಾವತಿ.',
    latLng: [12.9748, 77.5795],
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
    location: 'Indiranagar 100ft Road, Bengaluru',
    areaTag: 'Indiranagar',
    distanceKm: 4.9,
    commuteNote: '15 min Purple Line',
    pincode: '560038',
    employer: 'QuickCart Local Logistics',
    ownerName: 'Vinay Kulkarni',
    verifiedEmployer: true,
    phone: '+91 99801 44229',
    timeAgo: '40m ago',
    urgency: 'Immediate',
    paymentMode: 'Evening UPI',
    description: 'Grocery and pharmacy parcel delivery within 5 km in Indiranagar. Fuel allowance ₹150 extra per day.',
    descriptionKannada: 'ಇಂದಿರಾನಗರದಲ್ಲಿ 5 ಕಿ.ಮೀ ಒಳಗೆ ದಿನಸಿ ಮತ್ತು ಮೆಡಿಕಲ್ ಪಾರ್ಸೆಲ್ ಡೆಲಿವರಿ. ದಿನಕ್ಕೆ ₹150 ಪೆಟ್ರೋಲ್ ಭತ್ಯೆ ಪ್ರತ್ಯೇಕ.',
    latLng: [12.9784, 77.6408],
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
    location: 'Jayanagar 9th Block, Bengaluru',
    areaTag: 'Jayanagar',
    distanceKm: 4.7,
    commuteNote: '15 min bus',
    pincode: '560069',
    employer: 'Sri Sai Interiors & Painting',
    ownerName: 'Mohan Rao',
    verifiedEmployer: true,
    phone: '+91 98445 77123',
    timeAgo: '55m ago',
    urgency: 'Tomorrow',
    paymentMode: 'Evening UPI',
    description: 'Interior wall putty, primer coat, and emulsion rolling for a 2BHK flat in Jayanagar. Paint & rollers provided.',
    descriptionKannada: 'ಜಯನಗರ. 2BHK ಮನೆಗೆ ಪುಟ್ಟಿ ಮತ್ತು ಪೇಂಟಿಂಗ್ ಕೆಲಸ. ಬಣ್ಣ ಮತ್ತು ಸಾಮಗ್ರಿ ಸ್ಥಳದಲ್ಲೇ ನೀಡಲಾಗುವುದು.',
    latLng: [12.9218, 77.5936],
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
    location: 'Majestic Avenue Road, Bengaluru',
    areaTag: 'Majestic',
    distanceKm: 1.3,
    commuteNote: '10 min walk',
    pincode: '560002',
    employer: 'Annapurna Wood Works',
    ownerName: 'Shankar Acharya',
    verifiedEmployer: true,
    phone: '+91 94482 99012',
    timeAgo: '1h ago',
    urgency: 'Immediate',
    paymentMode: 'Evening Cash',
    description: 'Door hinge alignment, cupboard lock fitting, and plywood shelf work for retail showroom.',
    descriptionKannada: 'ಬಾಗಿಲು ಜೋಡಣೆ, ಕಪಾಟು ಲಾಕ್ ಫಿಟ್ಟಿಂಗ್ ಮತ್ತು ಪ್ಲೈವುಡ್ ಕೆಲಸ. ಅನುಭವಿ ಬಡಗಿಗಳು ಬೇಕಾಗಿದ್ದಾರೆ.',
    latLng: [12.9688, 77.5746],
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
    location: 'Peenya 3rd Phase Gate, Bengaluru',
    areaTag: 'Peenya',
    distanceKm: 7.9,
    commuteNote: '18 min metro/bus',
    pincode: '560058',
    employer: 'Kaveri Agro Cold Storage',
    ownerName: 'Rajendra Prasad',
    verifiedEmployer: true,
    phone: '+91 98456 12098',
    timeAgo: '1h ago',
    urgency: 'Immediate',
    paymentMode: 'Weekly UPI',
    description: 'Gate entry register check and night watchman duty at Peenya cold storage complex. Tea & torch provided.',
    descriptionKannada: 'ಪೀಣ್ಯ ಕೈಗಾರಿಕಾ ಪ್ರದೇಶದ ಕೋಲ್ಡ್ ಸ್ಟೋರೇಜ್ ಗೇಟ್‌ನಲ್ಲಿ ರಾತ್ರಿ ಕಾವಲು ಕೆಲಸ. ವಾರಕ್ಕೊಮ್ಮೆ ಯುಪಿಐ ಪಾವತಿ.',
    latLng: [13.0212, 77.5150],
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
    location: 'Yeshwanthpur APMC Gate 2, Bengaluru',
    areaTag: 'Yeshwanthpur',
    distanceKm: 4.9,
    commuteNote: '15 min city bus',
    pincode: '560022',
    employer: 'Deccan Agro Packaging Hub',
    ownerName: 'Manoj Shetty',
    verifiedEmployer: true,
    phone: '+91 97390 88214',
    timeAgo: '2h ago',
    urgency: 'Tomorrow',
    paymentMode: 'Evening UPI',
    description: 'Carton box sealing, labeling, and loading small wholesale orders into tempo vans at Yeshwanthpur APMC.',
    descriptionKannada: 'ಯಶವಂತಪುರ ಎಪಿಎಂಸಿ ಮಾರ್ಕೆಟ್. ಬಾಕ್ಸ್ ಪ್ಯಾಕಿಂಗ್, ಲೇಬಲಿಂಗ್ ಮತ್ತು ಟೆಂಪೋ ಲೋಡಿಂಗ್ ಸಹಾಯಕ ಕೆಲಸ.',
    latLng: [13.0218, 77.5542],
  },
];

export const INITIAL_BENGALURU_WORKERS: Worker[] = [
  {
    id: 'w1',
    name: 'Ramesh Kumar',
    nameKannada: 'ರಮೇಶ್ ಕುಮಾರ್',
    skillKannada: 'ಗೌಂಡಿ ಮತ್ತು ಕಟ್ಟಡ ಕೆಲಸ',
    skillHindi: 'राजमिस्त्री और निर्माण कार्य',
    skillEnglish: 'Mason & Plastering',
    experience: '6 yrs exp',
    rating: 4.9,
    location: 'Jayanagar',
    distanceKm: 4.4,
    wageExpected: 800,
    phone: '+91 94480 11223',
    verified: true,
    availableToday: true,
    gigsCompleted: 142,
    audioNote: 'Namaskara, I am Ramesh from Jayanagar. 6 years experience in brickwork, concrete & centering.',
    audioNoteKannada: 'ನಮಸ್ಕಾರ, ನಾನು ಜಯನಗರದ ರಮೇಶ್. ಗೌಂಡಿ ಕೆಲಸ, ಪ್ಲಾಸ್ಟರಿಂಗ್ ಮತ್ತು ಸೆಂಟರಿಂಗ್‌ನಲ್ಲಿ 6 ವರ್ಷ ಅನುಭವ ಇದೆ.',
    latLng: [12.9315, 77.5825],
  },
  {
    id: 'w2',
    name: 'Lakshmiamma',
    nameKannada: 'ಲಕ್ಷ್ಮಮ್ಮ',
    skillKannada: 'ಅಡುಗೆ ಮತ್ತು ಕಲ್ಯಾಣ ಮಂಟಪ ಸಹಾಯಕಿ',
    skillHindi: 'रसोई और कैटरिंग सहायक',
    skillEnglish: 'Cook & Catering Helper',
    experience: '8 yrs exp',
    rating: 4.8,
    location: 'Majestic',
    distanceKm: 1.1,
    wageExpected: 650,
    phone: '+91 98860 33445',
    verified: true,
    availableToday: true,
    gigsCompleted: 215,
    audioNote: 'I handle home cooking, marriage hall vegetable cutting, and buffet serving across Bengaluru.',
    audioNoteKannada: 'ನಾನು ಬೆಂಗಳೂರಿನಲ್ಲಿ ಮನೆ ಅಡುಗೆ ಮತ್ತು ಕಲ್ಯಾಣ ಮಂಟಪದ ಅಡುಗೆ ಸಹಾಯಕಿಯಾಗಿ ಕೆಲಸ ಮಾಡುತ್ತೇನೆ.',
    latLng: [12.9752, 77.5735],
  },
  {
    id: 'w3',
    name: 'Manjunath Swamy',
    nameKannada: 'ಮಂಜುನಾಥ ಸ್ವಾಮಿ',
    skillKannada: 'ಎಲೆಕ್ಟ್ರಿಷಿಯನ್ ಮತ್ತು ಮೋಟಾರ್ ವೈಂಡಿಂಗ್',
    skillHindi: 'इलेक्ट्रीशियन और वायरिंग',
    skillEnglish: 'Electrician & Motor Tech',
    experience: '5 yrs exp',
    rating: 4.9,
    location: 'Chickpet',
    distanceKm: 1.5,
    wageExpected: 900,
    phone: '+91 97420 55667',
    verified: true,
    availableToday: true,
    gigsCompleted: 98,
    audioNote: 'Certified wireman for shops, borewell starters, and house wiring across Bengaluru.',
    audioNoteKannada: 'ಬೆಂಗಳೂರಿನಲ್ಲಿ ಅಂಗಡಿ ವೈರಿಂಗ್, ಬೋರ್‌ವೆಲ್ ಸ್ಟಾರ್ಟರ್ ಮತ್ತು ಮನೆ ಎಲೆಕ್ಟ್ರಿಕಲ್ ರಿಪೇರಿ ಕೆಲಸ ಮಾಡುತ್ತೇನೆ.',
    latLng: [12.9685, 77.5792],
  },
  {
    id: 'w4',
    name: 'Rafiq Ahmed',
    nameKannada: 'ರಫೀಕ್ ಅಹ್ಮದ್',
    skillKannada: 'ಆರ್ಕ್ ವೆಲ್ಡರ್ ಮತ್ತು ಲೋಡಿಂಗ್',
    skillHindi: 'आर्क वेल्डर और फैब्रिकेटर',
    skillEnglish: 'Arc Welder & Fabricator',
    experience: '7 yrs exp',
    rating: 4.7,
    location: 'Peenya',
    distanceKm: 7.2,
    wageExpected: 1000,
    phone: '+91 98451 77889',
    verified: true,
    availableToday: true,
    gigsCompleted: 164,
    audioNote: 'Experienced in rolling shutters, grill gates, and industrial shed welding in Peenya.',
    audioNoteKannada: 'ಪೀಣ್ಯದಲ್ಲಿ ರೋಲಿಂಗ್ ಶಟರ್, ಗ್ರಿಲ್ ಗೇಟ್ ಮತ್ತು ಶೆಡ್ ವೆಲ್ಡಿಂಗ್ ಕೆಲಸದಲ್ಲಿ 7 ವರ್ಷ ಅನುಭವ ಇದೆ.',
    latLng: [13.0260, 77.5220],
  },
];

export const INITIAL_PAYOUT_HISTORY: PayoutRecord[] = [
  {
    id: 'p1',
    employer: 'Sri Vinayaka Auto Garage',
    role: 'Garage Helper (Majestic)',
    date: 'Yesterday, 6:40 PM',
    amount: 850,
    mode: 'UPI',
    settled: true,
  },
  {
    id: 'p2',
    employer: 'Basaveshwara Grain Traders',
    role: 'Yeshwanthpur APMC Shift',
    date: '2 days ago, 1:15 PM',
    amount: 900,
    mode: 'Cash',
    settled: true,
  },
  {
    id: 'p3',
    employer: 'Mahalakshmi Hardwares',
    role: 'Stock Unloading (Chickpet)',
    date: '4 days ago, 7:10 PM',
    amount: 700,
    mode: 'UPI',
    settled: true,
  },
];

// ================= REAL SUPABASE BACKEND ADAPTERS =================

export async function fetchNearbyJobs(radiusKm: number = 10): Promise<Job[]> {
  if (!supabase) return INITIAL_BENGALURU_JOBS;

  const { data, error } = await supabase.rpc('nearby_jobs', {
    user_lat: 12.9766,
    user_lng: 77.5713,
    radius_km: radiusKm,
  });

  if (error || !data || data.length === 0) {
    return INITIAL_BENGALURU_JOBS;
  }

  return data.map((row: Record<string, unknown>) => ({
    id: String(row.id),
    titleKannada: String(row.title_kannada ?? row.title_english),
    titleHindi: String(row.title_hindi ?? row.title_english),
    titleEnglish: String(row.title_english),
    category: String(row.category),
    wage: Number(row.wage),
    wageUnit: String(row.wage_unit ?? '/day'),
    shiftTime: String(row.shift_time ?? '9:00 AM – 6:00 PM'),
    slotsLeft: Number(row.slots_left ?? 1),
    location: String(row.location),
    areaTag: String(row.area_tag),
    distanceKm: Number(row.distance_km ?? 1.5),
    commuteNote: String(row.commute_note ?? '10 min walk'),
    pincode: String(row.pincode ?? '560009'),
    employer: String(row.employer),
    ownerName: String(row.owner_name ?? 'Owner'),
    verifiedEmployer: Boolean(row.verified_employer ?? true),
    phone: String(row.phone),
    timeAgo: formatRelativeTime(row.created_at ? String(row.created_at) : undefined),
    urgency: (row.urgency as Job['urgency']) ?? 'Immediate',
    paymentMode: (row.payment_mode as Job['paymentMode']) ?? 'Evening UPI',
    description: String(row.description ?? ''),
    descriptionKannada: String(row.description_kannada ?? ''),
    latLng: [Number(row.lat), Number(row.lng)] as [number, number],
  }));
}

export async function createJobInSupabase(job: Omit<Job, 'id' | 'timeAgo'>): Promise<Job> {
  const localJob: Job = {
    ...job,
    id: `j-${Date.now()}`,
    timeAgo: 'Just now',
  };

  if (!supabase) return localJob;

  const { data, error } = await supabase
    .from('jobs')
    .insert({
      title_kannada: job.titleKannada,
      title_hindi: job.titleHindi,
      title_english: job.titleEnglish,
      category: job.category,
      wage: job.wage,
      wage_unit: job.wageUnit,
      shift_time: job.shiftTime,
      slots_left: job.slotsLeft,
      location: job.location,
      area_tag: job.areaTag,
      commute_note: job.commuteNote,
      pincode: job.pincode,
      employer: job.employer,
      owner_name: job.ownerName,
      verified_employer: job.verifiedEmployer,
      phone: job.phone,
      urgency: job.urgency,
      payment_mode: job.paymentMode,
      description: job.description,
      description_kannada: job.descriptionKannada,
      lat: job.latLng[0],
      lng: job.latLng[1],
    })
    .select()
    .single();

  if (error || !data) return localJob;

  return {
    ...localJob,
    id: String(data.id),
  };
}

const STORAGE_SHIFTS_PREFIX = 'kelsa_mitra_shifts_v1_';
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function normalizePhoneDigits(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : phone.trim();
}

function getLocalShifts(cleanPhone: string): ShiftApplication[] {
  if (!cleanPhone) return [];
  try {
    const raw = localStorage.getItem(`${STORAGE_SHIFTS_PREFIX}${cleanPhone}`);
    return raw ? (JSON.parse(raw) as ShiftApplication[]) : [];
  } catch {
    return [];
  }
}

function saveLocalShifts(cleanPhone: string, shifts: ShiftApplication[]): void {
  if (!cleanPhone) return;
  try {
    localStorage.setItem(`${STORAGE_SHIFTS_PREFIX}${cleanPhone}`, JSON.stringify(shifts));
  } catch {
    // Ignore storage errors
  }
}

function mapSupabaseJobRow(row: Record<string, unknown>): Job {
  const titleText = String(row.title || row.title_english || row.title_kannada || 'Local Work Opportunity');
  const rawLat = Number(row.lat ?? 12.9766);
  const rawLng = Number(row.lng ?? 77.5713);
  return {
    id: String(row.id),
    titleKannada: String(row.title_kannada ?? titleText),
    titleHindi: String(row.title_hindi ?? titleText),
    titleEnglish: String(row.title_english ?? titleText),
    category: String(row.category ?? 'General'),
    wage: Number(row.wage ?? 750),
    wageUnit: String(row.wage_unit ?? '/day'),
    shiftTime: String(row.shift_time ?? '9:00 AM – 6:00 PM'),
    slotsLeft: Number(row.workers_count ?? row.slots_left ?? 1),
    location: String(row.area || row.location || 'Majestic, Bengaluru'),
    areaTag: String(row.area_tag ?? 'Majestic'),
    distanceKm: Number(row.distance_km ?? 1.5),
    commuteNote: String(row.commute_note ?? '10 min walk'),
    pincode: String(row.pincode ?? '560009'),
    employer: String(row.employer_name || row.employer || 'Local Business'),
    ownerName: String(row.owner_name ?? 'Owner'),
    verifiedEmployer: Boolean(row.verified_employer ?? true),
    phone: String(row.employer_phone || row.phone || '+91 98450 55443'),
    timeAgo: formatRelativeTime(row.created_at ? String(row.created_at) : undefined),
    urgency: (row.urgency as Job['urgency']) ?? 'Immediate',
    paymentMode: (row.payment_mode as Job['paymentMode']) ?? 'Evening UPI',
    description: String(row.description ?? ''),
    descriptionKannada: String(row.description_kannada ?? ''),
    latLng: [rawLat, rawLng],
  };
}

export async function fetchUserShiftApplications(
  workerPhone: string,
  knownJobs: Job[] = INITIAL_BENGALURU_JOBS
): Promise<ShiftApplication[]> {
  const cleanPhone = normalizePhoneDigits(workerPhone);
  if (!cleanPhone) return [];

  const localShifts = getLocalShifts(cleanPhone);
  const remoteShifts: ShiftApplication[] = [];

  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('shift_applications')
        .select('id, job_id, status, created_at, jobs(*)')
        .ilike('worker_phone', `%${cleanPhone}`)
        .order('created_at', { ascending: false });

      if (!error && data) {
        for (const row of data as Array<Record<string, unknown>>) {
          const jobId = String(row.job_id || '');
          const joinedJobRaw = Array.isArray(row.jobs) ? row.jobs[0] : row.jobs;
          const resolvedJob =
            joinedJobRaw && typeof joinedJobRaw === 'object'
              ? mapSupabaseJobRow(joinedJobRaw as Record<string, unknown>)
              : knownJobs.find((j) => j.id === jobId) ||
                INITIAL_BENGALURU_JOBS.find((j) => j.id === jobId);

          if (!resolvedJob) continue;
          const rawStatus = String(row.status || 'Shift Confirmed');
          const status: ShiftApplication['status'] =
            rawStatus === 'Completed'
              ? 'Completed'
              : rawStatus === 'Call Initiated'
              ? 'Call Initiated'
              : 'Shift Confirmed';

          remoteShifts.push({
            id: String(row.id),
            job: resolvedJob,
            status,
            appliedAt: formatRelativeTime(row.created_at ? String(row.created_at) : undefined),
          });
        }
      }
    } catch {
      // Fallback gracefully to local shifts
    }
  }

  const seenJobIds = new Set(remoteShifts.map((s) => s.job.id));
  const merged = [...remoteShifts, ...localShifts.filter((s) => !seenJobIds.has(s.job.id))];
  saveLocalShifts(cleanPhone, merged);
  return merged;
}

export async function submitShiftApplication(
  jobOrId: Job | string,
  workerPhone: string
): Promise<ShiftApplication | null> {
  const cleanPhone = normalizePhoneDigits(workerPhone);
  if (!cleanPhone) return null;

  const jobObj =
    typeof jobOrId === 'string'
      ? INITIAL_BENGALURU_JOBS.find((j) => j.id === jobOrId) || null
      : jobOrId;
  const jobId = typeof jobOrId === 'string' ? jobOrId : jobOrId.id;

  let persistedId = `app-${Date.now()}`;

  // Only insert into Supabase shift_applications when job_id is a real UUID row in public.jobs
  if (supabase && UUID_REGEX.test(jobId)) {
    try {
      const { data, error } = await supabase
        .from('shift_applications')
        .insert({
          job_id: jobId,
          worker_phone: cleanPhone,
          status: 'Shift Confirmed',
        })
        .select('id')
        .single();

      if (!error && data?.id) {
        persistedId = String(data.id);
      }
    } catch {
      // Local storage persistence still preserves the shift below
    }
  }

  if (!jobObj) return null;

  const newApplication: ShiftApplication = {
    id: persistedId,
    job: jobObj,
    status: 'Shift Confirmed',
    appliedAt: 'Just now',
  };

  const existing = getLocalShifts(cleanPhone);
  const deduped = [newApplication, ...existing.filter((s) => s.job.id !== jobObj.id)];
  saveLocalShifts(cleanPhone, deduped);
  return newApplication;
}

export async function fetchWorkersFromSupabase(): Promise<Worker[]> {
  if (!supabase) return INITIAL_BENGALURU_WORKERS;

  const { data, error } = await supabase
    .from('workers')
    .select('*')
    .order('gigs_completed', { ascending: false });

  if (error || !data || data.length === 0) {
    return INITIAL_BENGALURU_WORKERS;
  }

  return data.map((row: Record<string, unknown>, idx: number) => {
    const rawLoc = String(row.location || 'Majestic, Bengaluru');
    const rawLat = Number(row.lat ?? 12.9766);
    const rawLng = Number(row.lng ?? 77.5713);
    const isLegacyTumakuru =
      /tumakuru|tumkur|kyathsandra|vasanthnarasapura|b\.h\.\s*road/i.test(rawLoc) ||
      rawLat > 13.18 ||
      rawLng < 77.3;

    const fallbackWorker = INITIAL_BENGALURU_WORKERS[idx % INITIAL_BENGALURU_WORKERS.length];
    const cleanLoc = isLegacyTumakuru
      ? fallbackWorker.location
      : rawLoc;
    const cleanLatLng: [number, number] = isLegacyTumakuru
      ? fallbackWorker.latLng
      : [rawLat, rawLng];

    return {
      id: String(row.id),
      name: String(row.name),
      nameKannada: String(row.name_kannada ?? row.name),
      skillKannada: String(row.skill_kannada),
      skillHindi: String(row.skill_hindi ?? row.skill_english),
      skillEnglish: String(row.skill_english),
      experience: String(row.experience),
      rating: Number(row.rating ?? 4.8),
      location: cleanLoc,
      distanceKm: isLegacyTumakuru ? fallbackWorker.distanceKm : 2.0,
      wageExpected: Number(row.wage_expected),
      phone: String(row.phone),
      verified: Boolean(row.verified ?? true),
      availableToday: Boolean(row.available_today ?? true),
      gigsCompleted: Number(row.gigs_completed ?? 0),
      audioNote: String(row.audio_note ?? ''),
      audioNoteKannada: String(row.audio_note_kannada ?? ''),
      latLng: cleanLatLng,
    };
  });
}

// ================= WEIGHTED JOB RECOMMENDATION ENGINE (100-POINT MODEL) =================
export function calculateJobMatchScore(job: Job, workerSkillQuery: string = ''): number {
  let score = 0;

  // 1. Skill Match (Max 40 pts)
  const q = workerSkillQuery.trim().toLowerCase();
  const haystack = `${job.titleEnglish} ${job.titleKannada} ${job.category} ${job.description}`.toLowerCase();
  if (!q || q === 'all') {
    score += 35; // Default strong match when no specific search query
  } else if (haystack.includes(q)) {
    score += 40; // Exact skill match
  } else {
    score += 20; // Partial general match
  }

  // 2. Distance Score (Max 30 pts: <= 2km gets 30pts)
  const dist = job.distanceKm ?? 1.5;
  if (dist <= 2.0) {
    score += 30;
  } else {
    const penalty = Math.round((dist - 2.0) * 4);
    score += Math.max(5, 30 - penalty);
  }

  // 3. Payment Score (Max 15 pts: scaled by wage benchmark ₹800)
  const wage = job.wage ?? 750;
  if (wage >= 850) {
    score += 15;
  } else if (wage >= 650) {
    score += 12;
  } else {
    score += 8;
  }

  // 4. Trust & Urgency (Max 15 pts)
  let trustUrgencyPts = 0;
  if (job.verifiedEmployer) {
    trustUrgencyPts += 5;
  }
  if (job.urgency === 'Immediate') {
    trustUrgencyPts += 10;
  } else if (job.urgency === 'Tomorrow') {
    trustUrgencyPts += 7;
  } else {
    trustUrgencyPts += 5;
  }
  score += Math.min(15, trustUrgencyPts);

  return Math.min(100, Math.max(35, score));
}

