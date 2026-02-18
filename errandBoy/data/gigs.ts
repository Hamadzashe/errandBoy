export type GigCategory =
  | 'Cleaning'
  | 'Repair'
  | 'Outdoor'
  | 'Professional'
  | 'Moving'
  | 'Other';

export type Gig = {
  id: string;
  title: string;
  price: number;
  category: GigCategory;
  rating: number;
  reviews: number;
  area: string;
  distanceKm: number;
  coordinates: {
    latitude: number;
    longitude: number;
  };
  duration: string;
  responseTime: string;
  status?: 'active' | 'completed' | 'pending';
  due?: string;
  client?: string;
  progress?: number;
  description?: string;
  professional?: boolean;
};

export const availableGigs: Gig[] = [
  {
    id: 'gig-1',
    title: 'Car Wash & Detail',
    price: 45,
    category: 'Cleaning',
    rating: 4.8,
    reviews: 124,
    area: 'Downtown',
    distanceKm: 0.8,
    coordinates: { latitude: -1.286389, longitude: 36.817223 },
    duration: '1-2 hours',
    responseTime: 'Within 20 min',
    description: 'Complete exterior and interior detailing for a compact SUV.',
  },
  {
    id: 'gig-2',
    title: 'Home Deep Cleaning',
    price: 80,
    category: 'Cleaning',
    rating: 4.9,
    reviews: 89,
    area: 'Westside',
    distanceKm: 1.2,
    coordinates: { latitude: -1.283253, longitude: 36.821945 },
    duration: '3-4 hours',
    responseTime: 'Within 30 min',
    description: 'Thorough cleaning for a 2-bedroom apartment including kitchen and bathroom.',
  },
  {
    id: 'gig-3',
    title: 'Gate Repair',
    price: 120,
    category: 'Repair',
    rating: 4.7,
    reviews: 56,
    area: 'Eastside',
    distanceKm: 2.1,
    coordinates: { latitude: -1.292066, longitude: 36.821945 },
    duration: '2-3 hours',
    responseTime: 'Within 45 min',
    description: 'Fix metallic hinges and repaint an automated gate system.',
  },
  {
    id: 'gig-4',
    title: 'Garden Maintenance',
    price: 60,
    category: 'Outdoor',
    rating: 4.6,
    reviews: 40,
    area: 'South Ridge',
    distanceKm: 1.5,
    coordinates: { latitude: -1.289, longitude: 36.814 },
    duration: '2-3 hours',
    responseTime: 'Within 1 hour',
    description: 'Trim hedges, mow the lawn, and clean debris for a medium garden.',
  },
  {
    id: 'gig-5',
    title: 'Marketing Manager',
    price: 5500,
    category: 'Professional',
    rating: 4.9,
    reviews: 12,
    area: 'City Center',
    distanceKm: 1.0,
    coordinates: { latitude: -1.2847, longitude: 36.8195 },
    duration: 'Full time',
    responseTime: 'Within 2 hours',
    description: 'Full-time marketing role for an upcoming tech startup.',
    professional: true,
  },
];

export const myGigs: Gig[] = [
  {
    id: 'my-1',
    title: 'Garden Maintenance',
    price: 60,
    category: 'Outdoor',
    status: 'active',
    client: 'Sarah Johnson',
    due: 'Tomorrow',
    progress: 65,
    duration: '2-3 hours',
    responseTime: 'Within 1 hour',
    coordinates: { latitude: -1.289, longitude: 36.814 },
    rating: 4.6,
    reviews: 40,
    area: 'South Ridge',
    distanceKm: 1.5,
  },
  {
    id: 'my-2',
    title: 'Office Cleaning',
    price: 95,
    category: 'Cleaning',
    status: 'active',
    client: 'ABC Corp',
    due: 'Dec 15',
    progress: 0,
    duration: '3-4 hours',
    responseTime: 'Within 2 hours',
    coordinates: { latitude: -1.29, longitude: 36.82 },
    rating: 4.8,
    reviews: 110,
    area: 'CBD',
    distanceKm: 2.4,
  },
  {
    id: 'my-3',
    title: 'Fence Repair',
    price: 120,
    category: 'Repair',
    status: 'completed',
    client: 'Mike Wilson',
    due: 'Nov 01',
    progress: 100,
    duration: '4 hours',
    responseTime: 'Within 30 min',
    coordinates: { latitude: -1.296, longitude: 36.82 },
    rating: 4.9,
    reviews: 64,
    area: 'North Ridge',
    distanceKm: 2.9,
  },
  {
    id: 'my-4',
    title: 'Moving Support',
    price: 150,
    category: 'Moving',
    status: 'pending',
    client: 'Linda Owino',
    due: 'Awaiting',
    progress: 10,
    duration: '6 hours',
    responseTime: 'Within 1 hour',
    coordinates: { latitude: -1.282, longitude: 36.815 },
    rating: 4.5,
    reviews: 38,
    area: 'South C',
    distanceKm: 3.1,
  },
];

export const professionalJobs = availableGigs.filter(gig => gig.professional);

export const allGigs: Gig[] = Array.from(
  new Map([...availableGigs, ...myGigs].map(gig => [gig.id, gig])).values(),
);

export function findGigById(id: string) {
  return allGigs.find(gig => gig.id === id);
}

