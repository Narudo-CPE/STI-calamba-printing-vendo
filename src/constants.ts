import { KioskSettings } from './types';

export const DEFAULT_SETTINGS: KioskSettings = {
    paperCost: 1.0, // PHP 1.00 per sheet
    inkCostFullBlack: 1.35, // PHP 1.35 for 100% black coverage
    inkCostFullColor: 3.50, // PHP 3.50 for 100% color coverage
    transactionFee: 2.0, // Small transaction fee
    kioskId: 'KIOSK-001',
    adminEmail: 'admin@printingkiosk.com',
    status: 'online',
    inkLevel: 1.0
};

export const PAYMENT_METHODS = [
    { id: 'coins', label: 'Coins', icon: 'Coins' },
    { id: 'bills', label: 'Bills (up to 200)', icon: 'Banknote' },
    { id: 'qr', label: 'QR Code (Instapay/GCash)', icon: 'QrCode' }
];

export const PRINTER_STATES = {
    online: { label: 'Online', color: 'text-green-500' },
    offline: { label: 'Offline', color: 'text-gray-500' },
    'out-of-paper': { label: 'Out of Paper', color: 'text-orange-500' },
    error: { label: 'Error', color: 'text-red-500' }
};
