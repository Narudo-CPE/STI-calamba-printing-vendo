export type PrinterStatus = 'online' | 'offline' | 'out-of-paper' | 'error';

export type PrintMode = 'color' | 'grayscale';

export type PaperSize = 'a4' | 'short' | 'long';

export interface KioskSettings {
    paperCost: number;
    inkCostFullBlack: number;
    inkCostFullColor: number;
    transactionFee: number;
    kioskId: string;
    adminEmail: string;
    status: PrinterStatus;
    inkLevel: number;
    lastActive?: number;
}

export interface PrintJob {
    id: string;
    fileUrl: string;
    fileName: string;
    fileType: string;
    pages: number;
    copies: number;
    printMode: PrintMode;
    paperSize: PaperSize;
    collated: boolean;
    density: number;
    totalCost: number;
    status: 'pending' | 'paid' | 'printing' | 'completed' | 'cancelled';
    createdAt: number;
    userId: string;
}

export interface Transaction {
    id: string;
    printJobId: string;
    amount: number;
    fee: number;
    total: number;
    method: 'coins' | 'bills' | 'qr';
    status: 'success' | 'failed';
    timestamp: number;
}
