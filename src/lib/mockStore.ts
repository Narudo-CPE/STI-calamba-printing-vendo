import { KioskSettings, PrintJob, Transaction } from '../types';

const DEFAULT_SETTINGS: KioskSettings = {
  kioskId: 'KIOSK-001',
  paperCost: 1.00,
  inkCostFullBlack: 1.35,
  inkCostFullColor: 3.50,
  transactionFee: 5.00,
  status: 'online',
  inkLevel: 0.85,
  adminEmail: 'admin@pastelprint.test'
};

// Use localStorage to persist data across refreshes
const getStorage = <T>(key: string, defaultValue: T): T => {
  const saved = localStorage.getItem(key);
  return saved ? JSON.parse(saved) : defaultValue;
};

const setStorage = (key: string, value: any) => {
  localStorage.setItem(key, JSON.stringify(value));
};

class LocalStore {
  settings: KioskSettings = { ...DEFAULT_SETTINGS, ...getStorage('kiosk_settings', DEFAULT_SETTINGS) };
  jobs: PrintJob[] = getStorage('kiosk_jobs', []);
  transactions: Transaction[] = getStorage('kiosk_transactions', []);
  
  listeners: (() => void)[] = [];

  subscribe(listener: () => void) {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }

  notify() {
    setStorage('kiosk_settings', this.settings);
    setStorage('kiosk_jobs', this.jobs);
    setStorage('kiosk_transactions', this.transactions);
    this.listeners.forEach(l => l());
  }

  updateSettings(newSettings: Partial<KioskSettings>) {
    this.settings = { ...this.settings, ...newSettings };
    this.notify();
  }

  addJob(job: Omit<PrintJob, 'id'>) {
    const newJob = { ...job, id: Math.random().toString(36).substring(7) };
    this.jobs = [newJob as PrintJob, ...this.jobs];
    this.notify();
    return newJob;
  }

  updateJob(id: string, updates: Partial<PrintJob>) {
    this.jobs = this.jobs.map(j => j.id === id ? { ...j, ...updates } : j);
    this.notify();
  }

  deleteJob(id: string) {
    this.jobs = this.jobs.filter(j => j.id !== id);
    this.notify();
  }

  addTransaction(tx: Omit<Transaction, 'id'>) {
    const newTx = { ...tx, id: Math.random().toString(36).substring(7) };
    this.transactions = [newTx as Transaction, ...this.transactions];
    this.notify();
  }
}

export const localStore = new LocalStore();
