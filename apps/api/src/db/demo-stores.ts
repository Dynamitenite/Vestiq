import type { StoreInput } from '@vestiq/shared';

/** Real Coimbatore pincodes. The positions are approximate: good enough to compare distances. */
export const DEMO_PINCODES = [
  { pincode: '641001', lat: 10.995, lng: 76.961 }, // Town Hall
  { pincode: '641002', lat: 11.01, lng: 76.95 }, // RS Puram
  { pincode: '641003', lat: 11.013, lng: 76.935 }, // Lawley Road
  { pincode: '641004', lat: 11.027, lng: 77.003 }, // Peelamedu
  { pincode: '641005', lat: 10.999, lng: 77.029 }, // Singanallur
  { pincode: '641006', lat: 11.038, lng: 76.978 }, // Ganapathy
  { pincode: '641011', lat: 11.025, lng: 76.943 }, // Saibaba Colony
  { pincode: '641012', lat: 11.018, lng: 76.968 }, // Gandhipuram
  { pincode: '641014', lat: 11.03, lng: 77.04 }, // Airport
  { pincode: '641018', lat: 11.0, lng: 76.975 }, // Race Course
  { pincode: '641021', lat: 10.945, lng: 76.97 }, // Kurichi
  { pincode: '641028', lat: 11.003, lng: 77.005 }, // Sowripalayam
  { pincode: '641035', lat: 11.079, lng: 77.002 }, // Saravanampatti
  { pincode: '641041', lat: 11.026, lng: 76.905 }, // Vadavalli
  { pincode: '641045', lat: 10.996, lng: 76.992 }, // Ramanathapuram
];

const store = (code: string, name: string, address: string, pincode: string): StoreInput => ({
  code,
  name,
  type: 'STORE',
  address,
  pincode,
  phone: null,
  canShip: true,
  canPickup: true,
});

/** Made-up shops. Every pincode here must also be in DEMO_PINCODES. */
export const DEMO_STORES: StoreInput[] = [
  store('RSP', 'RS Puram', '12 DB Road, RS Puram', '641002'),
  store('GDP', 'Gandhipuram', '48 Cross Cut Road, Gandhipuram', '641012'),
  store('PLM', 'Peelamedu', '210 Avinashi Road, Peelamedu', '641004'),
  store('SBC', 'Saibaba Colony', '35 NSR Road, Saibaba Colony', '641011'),
  store('SGN', 'Singanallur', '96 Trichy Road, Singanallur', '641005'),
  {
    ...store('CWH', 'Coimbatore Warehouse', '7 SIDCO Industrial Estate, Kurichi', '641021'),
    type: 'WAREHOUSE',
    canPickup: false,
  },
];
