import { initializeApp, FirebaseApp, getApps } from 'firebase/app';
import {
  getAuth,
  Auth,
  signInAnonymously,
  onAuthStateChanged,
  User,
  EmailAuthProvider,
  linkWithCredential,
  signInWithEmailAndPassword,
  updateProfile,
} from 'firebase/auth';
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  getFirestore,
  Firestore,
} from 'firebase/firestore';

const apiKey = import.meta.env.VITE_FIREBASE_API_KEY;
const authDomain = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN;
const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID;
const storageBucket = import.meta.env.VITE_FIREBASE_STORAGE_BUCKET;
const messagingSenderId = import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID;
const appId = import.meta.env.VITE_FIREBASE_APP_ID;
const forceLocal = import.meta.env.VITE_FORCE_LOCAL_MODE === 'true';

export const isFirebaseConfigured = Boolean(
  !forceLocal &&
    apiKey &&
    authDomain &&
    projectId &&
    appId &&
    !String(apiKey).startsWith('your_') &&
    !String(projectId).startsWith('your_')
);

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;

export function getFirebaseServices(): {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
} | null {
  if (!isFirebaseConfigured) return null;

  if (!app) {
    app =
      getApps().length > 0
        ? getApps()[0]
        : initializeApp({
            apiKey,
            authDomain,
            projectId,
            storageBucket,
            messagingSenderId,
            appId,
          });
  }

  if (!auth) {
    auth = getAuth(app);
  }

  if (!db) {
    try {
      db = initializeFirestore(app, {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      });
    } catch {
      db = getFirestore(app);
    }
  }

  return { app, auth, db };
}

export async function ensureFirebaseAuth(): Promise<User | null> {
  const services = getFirebaseServices();
  if (!services) return null;

  return new Promise((resolve) => {
    const unsubscribe = onAuthStateChanged(services.auth, async (user) => {
      unsubscribe();
      if (user) {
        resolve(user);
        return;
      }
      try {
        const cred = await signInAnonymously(services.auth);
        resolve(cred.user);
      } catch (err) {
        console.warn('RoomKhata: Anonymous Firebase auth unavailable, using local mode.', err);
        resolve(null);
      }
    });
  });
}

export async function upgradeAccountWithEmail(
  email: string,
  password: string,
  displayName?: string
): Promise<{ user: User | null; error?: string }> {
  const services = getFirebaseServices();
  if (!services) return { user: null, error: 'Firebase cloud sync is not configured.' };
  const current = services.auth.currentUser;
  try {
    if (current && current.isAnonymous) {
      const cred = EmailAuthProvider.credential(email, password);
      const res = await linkWithCredential(current, cred);
      if (displayName) {
        await updateProfile(res.user, { displayName });
      }
      return { user: res.user };
    }
    const res = await signInWithEmailAndPassword(services.auth, email, password);
    return { user: res.user };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unable to link email account.';
    return { user: null, error: msg };
  }
}

export async function signInWithEmailAccount(
  email: string,
  password: string
): Promise<{ user: User | null; error?: string }> {
  const services = getFirebaseServices();
  if (!services) return { user: null, error: 'Firebase cloud sync is not configured.' };
  try {
    const res = await signInWithEmailAndPassword(services.auth, email, password);
    return { user: res.user };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Invalid email or password.';
    return { user: null, error: msg };
  }
}
