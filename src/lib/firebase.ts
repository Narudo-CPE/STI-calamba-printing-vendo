/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// Mock implementations for Firebase since it was declined
export const db = {} as any;
export const auth = {
  currentUser: {
    uid: 'mock-user-id',
    email: 'admin@pastelprint.test',
    emailVerified: true,
    isAnonymous: false,
  },
  signOut: () => Promise.resolve(),
  signInWithPopup: () => Promise.resolve({ user: { email: 'admin@pastelprint.test', uid: 'mock-admin' } })
} as any;

export const onAuthStateChanged = (authObj: any, callback: any) => {
  callback({
    uid: 'mock-user-id',
    email: 'admin@pastelprint.test',
    emailVerified: true,
  });
  return () => {};
};

export const signInWithPopup = (auth: any, provider: any) => Promise.resolve({ user: { email: 'admin@pastelprint.test', uid: 'mock-admin' } });
export const signOut = (auth: any) => Promise.resolve();
export const GoogleAuthProvider = class {};

export const doc = (...args: any[]) => ({}) as any;
export const onSnapshot = (ref: any, callback: any) => {
  // Empty mock
  return () => {};
};
export const setDoc = (ref: any, data: any) => Promise.resolve();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  console.error(`Mock Firestore Error [${operationType}] on [${path}]:`, error);
}

export async function testConnection() {
  console.log("Mock Firebase: Connection OK (Local Mode)");
}
