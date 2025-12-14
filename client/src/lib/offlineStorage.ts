import { openDB, DBSchema, IDBPDatabase } from 'idb';

interface OfflineInvoiceDraft {
  id: string;
  clientId?: string;
  clientName?: string;
  items: Array<{
    itemId?: string;
    description: string;
    quantity: number;
    rate: string;
    amount: string;
  }>;
  subtotal: string;
  tax: string;
  total: string;
  notes?: string;
  dueDate?: string;
  createdAt: string;
  updatedAt: string;
  synced: boolean;
}

interface CachedClient {
  id: string;
  name: string;
  email?: string;
  phone?: string;
}

interface CachedItem {
  id: string;
  name: string;
  description?: string;
  rate: string;
  unit?: string;
}

interface PendingSync {
  id: string;
  type: 'invoice' | 'payment' | 'expense';
  action: 'create' | 'update' | 'delete';
  data: any;
  createdAt: string;
  retryCount: number;
}

interface NexircleDB extends DBSchema {
  'invoice-drafts': {
    key: string;
    value: OfflineInvoiceDraft;
    indexes: { 'by-updated': string };
  };
  'cached-clients': {
    key: string;
    value: CachedClient;
    indexes: { 'by-name': string };
  };
  'cached-items': {
    key: string;
    value: CachedItem;
    indexes: { 'by-name': string };
  };
  'pending-sync': {
    key: string;
    value: PendingSync;
    indexes: { 'by-type': string };
  };
}

const DB_NAME = 'nexircle-offline';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<NexircleDB>> | null = null;

async function getDB(): Promise<IDBPDatabase<NexircleDB>> {
  if (!dbPromise) {
    dbPromise = openDB<NexircleDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('invoice-drafts')) {
          const draftsStore = db.createObjectStore('invoice-drafts', { keyPath: 'id' });
          draftsStore.createIndex('by-updated', 'updatedAt');
        }
        if (!db.objectStoreNames.contains('cached-clients')) {
          const clientsStore = db.createObjectStore('cached-clients', { keyPath: 'id' });
          clientsStore.createIndex('by-name', 'name');
        }
        if (!db.objectStoreNames.contains('cached-items')) {
          const itemsStore = db.createObjectStore('cached-items', { keyPath: 'id' });
          itemsStore.createIndex('by-name', 'name');
        }
        if (!db.objectStoreNames.contains('pending-sync')) {
          const syncStore = db.createObjectStore('pending-sync', { keyPath: 'id' });
          syncStore.createIndex('by-type', 'type');
        }
      },
    });
  }
  return dbPromise;
}

export const offlineStorage = {
  async saveInvoiceDraft(draft: Omit<OfflineInvoiceDraft, 'id' | 'createdAt' | 'updatedAt' | 'synced'>): Promise<OfflineInvoiceDraft> {
    const db = await getDB();
    const now = new Date().toISOString();
    const fullDraft: OfflineInvoiceDraft = {
      ...draft,
      id: `draft-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      createdAt: now,
      updatedAt: now,
      synced: false,
    };
    await db.put('invoice-drafts', fullDraft);
    return fullDraft;
  },

  async updateInvoiceDraft(id: string, updates: Partial<OfflineInvoiceDraft>): Promise<OfflineInvoiceDraft | undefined> {
    const db = await getDB();
    const existing = await db.get('invoice-drafts', id);
    if (!existing) return undefined;
    
    const updated: OfflineInvoiceDraft = {
      ...existing,
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    await db.put('invoice-drafts', updated);
    return updated;
  },

  async getInvoiceDraft(id: string): Promise<OfflineInvoiceDraft | undefined> {
    const db = await getDB();
    return db.get('invoice-drafts', id);
  },

  async getAllInvoiceDrafts(): Promise<OfflineInvoiceDraft[]> {
    const db = await getDB();
    return db.getAllFromIndex('invoice-drafts', 'by-updated');
  },

  async deleteInvoiceDraft(id: string): Promise<void> {
    const db = await getDB();
    await db.delete('invoice-drafts', id);
  },

  async cacheClients(clients: CachedClient[]): Promise<void> {
    const db = await getDB();
    const tx = db.transaction('cached-clients', 'readwrite');
    await Promise.all([
      ...clients.map(client => tx.store.put(client)),
      tx.done,
    ]);
  },

  async getCachedClients(): Promise<CachedClient[]> {
    const db = await getDB();
    return db.getAll('cached-clients');
  },

  async cacheItems(items: CachedItem[]): Promise<void> {
    const db = await getDB();
    const tx = db.transaction('cached-items', 'readwrite');
    await Promise.all([
      ...items.map(item => tx.store.put(item)),
      tx.done,
    ]);
  },

  async getCachedItems(): Promise<CachedItem[]> {
    const db = await getDB();
    return db.getAll('cached-items');
  },

  async addPendingSync(pending: Omit<PendingSync, 'id' | 'createdAt' | 'retryCount'>): Promise<PendingSync> {
    const db = await getDB();
    const fullPending: PendingSync = {
      ...pending,
      id: `sync-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      createdAt: new Date().toISOString(),
      retryCount: 0,
    };
    await db.put('pending-sync', fullPending);
    return fullPending;
  },

  async getPendingSyncs(): Promise<PendingSync[]> {
    const db = await getDB();
    return db.getAll('pending-sync');
  },

  async removePendingSync(id: string): Promise<void> {
    const db = await getDB();
    await db.delete('pending-sync', id);
  },

  async updatePendingSyncRetry(id: string): Promise<void> {
    const db = await getDB();
    const existing = await db.get('pending-sync', id);
    if (existing) {
      existing.retryCount += 1;
      await db.put('pending-sync', existing);
    }
  },

  async clearAllData(): Promise<void> {
    const db = await getDB();
    await Promise.all([
      db.clear('invoice-drafts'),
      db.clear('cached-clients'),
      db.clear('cached-items'),
      db.clear('pending-sync'),
    ]);
  },
};

export type { OfflineInvoiceDraft, CachedClient, CachedItem, PendingSync };
