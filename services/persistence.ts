
import { ExcelData } from '../types';
import { logger } from './logger';

const DB_NAME = 'Inductors_Pro_V6';
const STORE_NAME = 'excel_sessions';
const LAST_SESSION_KEY = 'inductors_last_session_id';

/**
 * Mètode segur per interactuar amb la DB assegurant el tancament de la connexió
 */
const withDB = async <T>(callback: (db: IDBDatabase) => Promise<T>): Promise<T> => {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);

    request.onupgradeneeded = (e: any) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };

    request.onsuccess = async () => {
      const db = request.result;
      try {
        const result = await callback(db);
        db.close();
        resolve(result);
      } catch (err) {
        db.close();
        reject(err);
      }
    };

    request.onerror = () => reject(request.error);
    request.onblocked = () => logger.add("Base de dades bloquejada. Tanca altres pestanyes.", "error");
  });
};

export const saveData = async (data: ExcelData): Promise<void> => {
  return withDB(async (db) => {
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.put(data);
      
      transaction.oncomplete = () => {
        localStorage.setItem(LAST_SESSION_KEY, data.id);
        logger.add(`Sessió desada: ${data.fileName}`, "success");
        resolve();
      };
      transaction.onerror = () => reject(transaction.error);
    });
  });
};

export const getAllSessions = async (): Promise<ExcelData[]> => {
  return withDB(async (db) => {
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readonly');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.getAll();

      request.onsuccess = () => {
        const results = request.result as ExcelData[];
        resolve(results.sort((a, b) => b.uploadTimestamp - a.uploadTimestamp));
      };
      request.onerror = () => reject(request.error);
    });
  });
};

export const deleteSession = async (id: string): Promise<void> => {
  return withDB(async (db) => {
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.delete(id);

      transaction.oncomplete = () => {
        if (localStorage.getItem(LAST_SESSION_KEY) === id) {
          localStorage.removeItem(LAST_SESSION_KEY);
        }
        logger.add("Fitxer eliminat de l'emmagatzematge local", "success");
        resolve();
      };
      transaction.onerror = () => reject(transaction.error);
    });
  });
};

export const clearAllData = async (): Promise<void> => {
  return withDB(async (db) => {
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      store.clear();

      transaction.oncomplete = () => {
        localStorage.removeItem(LAST_SESSION_KEY);
        logger.add("Històric purgat completament", "success");
        resolve();
      };
      transaction.onerror = () => reject(transaction.error);
    });
  });
};

export const getLastSessionId = (): string | null => localStorage.getItem(LAST_SESSION_KEY);
export const setLastSessionId = (id: string): void => localStorage.setItem(LAST_SESSION_KEY, id);
