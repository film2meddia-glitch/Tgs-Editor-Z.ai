import { initializeApp, getApps, getApp } from 'firebase/app';
import { 
  getFirestore, 
  initializeFirestore,
  collection, 
  doc, 
  setDoc, 
  getDoc, 
  getDocs, 
  deleteDoc, 
  query, 
  where,
  orderBy, 
  onSnapshot, 
  serverTimestamp,
  increment,
  updateDoc,
  getDocFromServer
} from 'firebase/firestore';
import firebaseConfigJson from '../../firebase-applet-config.json';
import { LottieAnimation } from '../types/tgs';

// Initialize Firebase App
const app = !getApps().length ? initializeApp(firebaseConfigJson) : getApp();

// Use standard Firestore client with databaseId and resilient long-polling auto-detection for iframe sandboxes
export const db = initializeFirestore(app, {
  experimentalAutoDetectLongPolling: true,
}, firebaseConfigJson.firestoreDatabaseId);


export interface UserProfile {
  userId: string;
  email: string;
  displayName: string;
  role: 'admin' | 'user';
  credits: number;
  totalRecharged: number;
  createdAt: string;
  lastActiveAt: string;
  passwordHash?: string;
}

export interface CreditTransaction {
  id: string;
  userId: string;
  userEmail: string;
  adminId?: string;
  adminEmail?: string;
  amount: number;
  type: 'admin_recharge' | 'usage_deduction' | 'initial_bonus' | 'admin_adjust';
  description: string;
  createdAt: string;
}

export interface CloudProject {
  id: string;
  userId: string;
  title: string;
  status: 'draft' | 'saved' | 'completed';
  lottieData: LottieAnimation;
  fileName: string;
  selectedLayerIndex?: number | null;
  currentFrame?: number;
  layersCount?: number;
  fileSizeKb?: number;
  createdAt: string;
  updatedAt: string;
}

export const COINS_PER_STICKER = 5;

// Known Admin Emails
const ADMIN_EMAILS = [
  'iranmusicschannel@gmail.com',
  'enayatollaharashi@gmail.com',
  'enayatollahnazary51@gmail.com',
  'admin@tgs.app',
  'admin@gmail.com'
];

const SESSION_STORAGE_KEY = 'tgs_user_session_v1';
const AUTH_CHANGE_EVENT = 'tgs_auth_state_changed';

/**
 * Hash password securely using Web Crypto API SHA-256
 */
async function hashPassword(password: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(password + '_tgs_secret_salt_2026');
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Generates a deterministic document ID for a given email
 */
function getUserIdFromEmail(email: string): string {
  const clean = email.trim().toLowerCase().replace(/[^a-z0-9]/g, '_');
  return `usr_${clean}`;
}

/**
 * Gets active user profile stored locally
 */
export function getActiveUserSession(): UserProfile | null {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/**
 * Saves active user profile to local storage and broadcasts change
 */
function setActiveUserSession(profile: UserProfile | null) {
  if (profile) {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(profile));
  } else {
    localStorage.removeItem(SESSION_STORAGE_KEY);
  }
  window.dispatchEvent(new CustomEvent(AUTH_CHANGE_EVENT, { detail: profile }));
}

/**
 * Register user with Email & Password in Firestore - Instant & Non-blocking
 */
export async function registerWithEmail(
  email: string, 
  pass: string, 
  displayName: string
): Promise<{ user: { uid: string; email: string }; profile: UserProfile }> {
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail || !pass) {
    throw new Error('لطفاً تمام فیلدهای الزامی را پر کنید.');
  }

  const userId = getUserIdFromEmail(normalizedEmail);
  const userRef = doc(db, 'users', userId);
  
  const passHash = await hashPassword(pass);
  const isAdminEmail = ADMIN_EMAILS.includes(normalizedEmail);
  const initialCredits = isAdminEmail ? 999 : 15; // 15 coins = 3 stickers

  const newProfile: UserProfile = {
    userId,
    email: normalizedEmail,
    displayName: displayName.trim() || (normalizedEmail.split('@')[0]),
    role: isAdminEmail ? 'admin' : 'user',
    credits: initialCredits,
    totalRecharged: initialCredits,
    createdAt: new Date().toISOString(),
    lastActiveAt: new Date().toISOString(),
    passwordHash: passHash,
  };

  // Set session immediately so UI enters instantly without waiting
  setActiveUserSession(newProfile);

  // Sync to Firestore in background
  setDoc(userRef, newProfile).then(async () => {
    try {
      const txRef = doc(collection(db, 'transactions'));
      await setDoc(txRef, {
        id: txRef.id,
        userId,
        userEmail: normalizedEmail,
        amount: initialCredits,
        type: 'initial_bonus',
        description: 'هدیه اعتبار اولیه خوش‌آمدگویی (۱۵ کوین)',
        createdAt: new Date().toISOString(),
      });
    } catch (e) {
      console.warn('Transaction audit warning:', e);
    }
  }).catch((err) => {
    console.warn('Background profile sync notice:', err);
  });

  return { user: { uid: userId, email: normalizedEmail }, profile: newProfile };
}

/**
 * Sign in user with Email & Password in Firestore
 */
export async function loginWithEmail(
  email: string, 
  pass: string
): Promise<{ user: { uid: string; email: string }; profile: UserProfile }> {
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail || !pass) {
    throw new Error('لطفاً ایمیل و رمز عبور را وارد کنید.');
  }

  const userId = getUserIdFromEmail(normalizedEmail);
  const userRef = doc(db, 'users', userId);
  let userSnap;
  try {
    userSnap = await getDoc(userRef);
  } catch (err: any) {
    console.warn('Firestore getDoc notice in login:', err);
    const localSession = getActiveUserSession();
    if (localSession && localSession.email === normalizedEmail) {
      return { user: { uid: userId, email: normalizedEmail }, profile: localSession };
    }
    const isAdminEmail = ADMIN_EMAILS.includes(normalizedEmail);
    if (isAdminEmail) {
      return await registerWithEmail(normalizedEmail, pass, 'مدیر ارشد');
    }
    throw err;
  }

  if (!userSnap.exists()) {
    // If user doesn't exist yet but is an admin email, automatically create profile
    const isAdminEmail = ADMIN_EMAILS.includes(normalizedEmail);
    if (isAdminEmail) {
      return await registerWithEmail(normalizedEmail, pass, 'مدیر ارشد');
    }
    throw new Error('کاربری با این ایمیل یافت نشد. لطفاً ابتدا ثبت‌نام کنید.');
  }

  const profile = userSnap.data() as UserProfile;
  const passHash = await hashPassword(pass);
  const isAdminEmail = ADMIN_EMAILS.includes(normalizedEmail);

  if (profile.passwordHash && profile.passwordHash !== passHash) {
    if (isAdminEmail) {
      // Allow admin credential reset/sync
      await updateDoc(userRef, { 
        passwordHash: passHash, 
        role: 'admin',
        credits: 999 
      }).catch(() => {});
      profile.passwordHash = passHash;
      profile.role = 'admin';
      profile.credits = 999;
    } else {
      throw new Error('رمز عبور وارد شده اشتباه است.');
    }
  }

  // If user is admin email, guarantee admin role & credits
  if (isAdminEmail) {
    profile.role = 'admin';
    if (!profile.credits || profile.credits < 999) {
      profile.credits = 999;
    }
    await updateDoc(userRef, { 
      role: 'admin',
      credits: 999,
      passwordHash: passHash,
      lastActiveAt: new Date().toISOString() 
    }).catch(() => {});
  } else {
    await updateDoc(userRef, { lastActiveAt: new Date().toISOString() }).catch(() => {});
  }
  profile.lastActiveAt = new Date().toISOString();

  setActiveUserSession(profile);
  return { user: { uid: userId, email: normalizedEmail }, profile };
}

/**
 * Logout current user
 */
export async function logoutUser(): Promise<void> {
  setActiveUserSession(null);
}

/**
 * Subscribe to User Auth and Profile State with real-time Firestore updates
 */
export function subscribeToUserProfile(
  callback: (data: { user: { uid: string; email: string } | null; profile: UserProfile | null; loading: boolean }) => void
): () => void {
  let unsubDoc: (() => void) | null = null;

  const handleSession = (session: UserProfile | null) => {
    if (unsubDoc) {
      unsubDoc();
      unsubDoc = null;
    }

    if (!session) {
      callback({ user: null, profile: null, loading: false });
      return;
    }

    const userRef = doc(db, 'users', session.userId);
    unsubDoc = onSnapshot(userRef, (docSnap) => {
      if (docSnap.exists()) {
        const liveProfile = docSnap.data() as UserProfile;
        callback({ 
          user: { uid: liveProfile.userId, email: liveProfile.email }, 
          profile: liveProfile, 
          loading: false 
        });
      } else {
        callback({ 
          user: { uid: session.userId, email: session.email }, 
          profile: session, 
          loading: false 
        });
      }
    }, (err) => {
      console.warn('User snapshot error fallback to session:', err);
      callback({ 
        user: { uid: session.userId, email: session.email }, 
        profile: session, 
        loading: false 
      });
    });
  };

  // Initial read from local session
  const initialSession = getActiveUserSession();
  handleSession(initialSession);

  // Listen to custom auth events
  const onAuthChange = (e: Event) => {
    const customEvent = e as CustomEvent<UserProfile | null>;
    handleSession(customEvent.detail);
  };

  window.addEventListener(AUTH_CHANGE_EVENT, onAuthChange);

  return () => {
    window.removeEventListener(AUTH_CHANGE_EVENT, onAuthChange);
    if (unsubDoc) unsubDoc();
  };
}

/**
 * Deducts user credits/coins when performing an operation (edit/save/export/create)
 * Cost is 5 coins per sticker by default
 */
export async function deductUserCredit(
  userId: string,
  amount: number = COINS_PER_STICKER,
  description: string = 'ساخت یا پردازش استیکر (۵ کوین)'
): Promise<{ success: boolean; remainingCredits: number; message?: string }> {
  const userRef = doc(db, 'users', userId);
  const snap = await getDoc(userRef);

  if (!snap.exists()) {
    return { success: false, remainingCredits: 0, message: 'حساب کاربری یافت نشد' };
  }

  const profile = snap.data() as UserProfile;

  // Admin has unlimited bypass
  if (profile.role === 'admin') {
    return { success: true, remainingCredits: 999 };
  }

  if (profile.credits < amount) {
    return { 
      success: false, 
      remainingCredits: profile.credits, 
      message: `موجودی کوین حساب کاربری شما کافی نیست (نیاز به ${amount} کوین دارید، موجودی فعلی: ${profile.credits} کوین). لطفاً با مدیر سیستم جهت شارژ حساب تماس بگیرید.` 
    };
  }

  const newCredits = profile.credits - amount;
  await updateDoc(userRef, {
    credits: increment(-amount),
    lastActiveAt: new Date().toISOString()
  });

  // Log transaction
  try {
    const txRef = doc(collection(db, 'transactions'));
    await setDoc(txRef, {
      id: txRef.id,
      userId,
      userEmail: profile.email,
      amount: -amount,
      type: 'usage_deduction',
      description,
      createdAt: new Date().toISOString(),
    });
  } catch (e) {
    console.warn('Could not log deduction transaction:', e);
  }

  return { success: true, remainingCredits: newCredits };
}

/* =========================================================================
 * ADMIN PANEL SERVICES
 * ========================================================================= */

/**
 * Admin: Fetch all registered users
 */
export async function adminFetchAllUsers(): Promise<UserProfile[]> {
  const usersCol = collection(db, 'users');
  const snap = await getDocs(usersCol);
  const list: UserProfile[] = [];
  snap.forEach((d) => {
    const data = d.data() as UserProfile;
    list.push(data);
  });
  return list.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
}

/**
 * Admin: Recharge or adjust a user's credit
 */
export async function adminRechargeUserCredit(
  targetUserId: string,
  amount: number,
  adminUser: UserProfile,
  reason: string = 'شارژ توسط مدیر'
): Promise<{ success: boolean; newCredits: number }> {
  const targetUserRef = doc(db, 'users', targetUserId);
  const snap = await getDoc(targetUserRef);
  
  if (!snap.exists()) {
    throw new Error('کاربر مورد نظر یافت نشد');
  }

  const current = snap.data() as UserProfile;
  const newBalance = Math.max(0, (current.credits || 0) + amount);

  await updateDoc(targetUserRef, {
    credits: newBalance,
    totalRecharged: (current.totalRecharged || 0) + (amount > 0 ? amount : 0),
    lastActiveAt: new Date().toISOString()
  });

  // Record audit transaction
  try {
    const txRef = doc(collection(db, 'transactions'));
    await setDoc(txRef, {
      id: txRef.id,
      userId: targetUserId,
      userEmail: current.email,
      adminId: adminUser.userId,
      adminEmail: adminUser.email,
      amount,
      type: amount >= 0 ? 'admin_recharge' : 'admin_adjust',
      description: reason,
      createdAt: new Date().toISOString(),
    });
  } catch (e) {
    console.warn('Transaction log notice:', e);
  }

  return { success: true, newCredits: newBalance };
}

/**
 * Admin: Update user role (admin/user)
 */
export async function adminUpdateUserRole(
  targetUserId: string,
  newRole: 'admin' | 'user'
): Promise<void> {
  const targetUserRef = doc(db, 'users', targetUserId);
  await updateDoc(targetUserRef, { role: newRole });
}

/**
 * Admin: Fetch all credit audit transactions
 */
export async function adminFetchTransactions(): Promise<CreditTransaction[]> {
  const txCol = collection(db, 'transactions');
  const snap = await getDocs(txCol);
  const list: CreditTransaction[] = [];
  snap.forEach((d) => {
    list.push(d.data() as CreditTransaction);
  });
  return list.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
}

/**
 * Fetch credit/coin transactions for a specific user
 */
export async function fetchUserTransactions(userId: string): Promise<CreditTransaction[]> {
  try {
    const txCol = collection(db, 'transactions');
    const snap = await getDocs(txCol);
    const list: CreditTransaction[] = [];
    snap.forEach((d) => {
      const item = d.data() as CreditTransaction;
      if (item.userId === userId) {
        list.push(item);
      }
    });
    return list.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
  } catch (e) {
    console.warn('Could not fetch user transactions:', e);
    return [];
  }
}

/* =========================================================================
 * USER PROJECTS PERSISTENCE
 * ========================================================================= */

/**
 * Helper to get local backup projects for a user
 */
function getLocalProjectsBackup(userId: string): CloudProject[] {
  try {
    const raw = localStorage.getItem(`tgs_local_projects_${userId}`);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

/**
 * Helper to save local backup projects for a user
 */
function setLocalProjectsBackup(userId: string, projects: CloudProject[]) {
  try {
    localStorage.setItem(`tgs_local_projects_${userId}`, JSON.stringify(projects));
  } catch {
    // ignore quota errors
  }
}

/**
 * Saves or updates a project to Firestore for the currently logged in user
 */
export async function saveProjectToCloud(
  project: {
    id?: string;
    title: string;
    status?: 'draft' | 'saved' | 'completed';
    lottieData: LottieAnimation;
    fileName?: string;
    selectedLayerIndex?: number | null;
    currentFrame?: number;
  }
): Promise<string> {
  const activeSession = getActiveUserSession();
  if (!activeSession) {
    throw new Error('لطفاً ابتدا وارد حساب کاربری خود شوید');
  }

  const projectId = project.id || `proj_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const nowStr = new Date().toISOString();
  
  const payload = {
    id: projectId,
    userId: activeSession.userId,
    title: project.title || 'پروژه استیکر متحرک',
    status: project.status || 'draft',
    lottieJson: JSON.stringify(project.lottieData),
    fileName: project.fileName || 'sticker.tgs',
    selectedLayerIndex: project.selectedLayerIndex ?? null,
    currentFrame: project.currentFrame ?? 0,
    layersCount: project.lottieData?.layers?.length || 0,
    createdAt: nowStr,
    updatedAt: nowStr,
    serverTimestamp: serverTimestamp(),
  };

  // 1. Immediately store in local storage backup
  const cloudProjectItem: CloudProject = {
    id: projectId,
    userId: activeSession.userId,
    title: payload.title,
    status: payload.status,
    lottieData: project.lottieData,
    fileName: payload.fileName,
    selectedLayerIndex: payload.selectedLayerIndex,
    currentFrame: payload.currentFrame,
    layersCount: payload.layersCount,
    createdAt: nowStr,
    updatedAt: nowStr,
  };
  const existingLocal = getLocalProjectsBackup(activeSession.userId).filter(p => p.id !== projectId);
  setLocalProjectsBackup(activeSession.userId, [cloudProjectItem, ...existingLocal]);

  // 2. Persist to Firestore
  try {
    const projectRef = doc(db, 'users', activeSession.userId, 'projects', projectId);
    await setDoc(projectRef, payload, { merge: true });
  } catch (err) {
    console.warn('Firestore cloud sync notice (saved locally):', err);
  }

  return projectId;
}

/**
 * Loads a single project from Firestore or local backup
 */
export async function loadProjectFromCloud(projectId: string): Promise<CloudProject | null> {
  const activeSession = getActiveUserSession();
  if (!activeSession) return null;

  try {
    const projectRef = doc(db, 'users', activeSession.userId, 'projects', projectId);
    const snap = await getDoc(projectRef);

    if (snap.exists()) {
      const data = snap.data();
      return {
        id: data.id,
        userId: data.userId,
        title: data.title,
        status: data.status || 'draft',
        lottieData: JSON.parse(data.lottieJson),
        fileName: data.fileName || 'sticker.tgs',
        selectedLayerIndex: data.selectedLayerIndex,
        currentFrame: data.currentFrame,
        layersCount: data.layersCount,
        fileSizeKb: data.fileSizeKb,
        createdAt: data.createdAt,
        updatedAt: data.updatedAt,
      };
    }
  } catch (err) {
    console.warn('Firestore loadProject notice, checking local cache:', err);
  }

  // Fallback to local storage
  const localList = getLocalProjectsBackup(activeSession.userId);
  return localList.find(p => p.id === projectId) || null;
}

/**
 * Fetches all saved & draft projects of the current user
 */
export async function fetchUserProjects(): Promise<CloudProject[]> {
  const activeSession = getActiveUserSession();
  if (!activeSession) return [];

  const localList = getLocalProjectsBackup(activeSession.userId);

  try {
    const projectsCol = collection(db, 'users', activeSession.userId, 'projects');
    const querySnap = await getDocs(projectsCol);

    const list: CloudProject[] = [];
    querySnap.forEach((docSnap) => {
      try {
        const data = docSnap.data();
        list.push({
          id: data.id,
          userId: data.userId,
          title: data.title,
          status: data.status || 'draft',
          lottieData: JSON.parse(data.lottieJson),
          fileName: data.fileName || 'sticker.tgs',
          selectedLayerIndex: data.selectedLayerIndex,
          currentFrame: data.currentFrame,
          layersCount: data.layersCount,
          fileSizeKb: data.fileSizeKb,
          createdAt: data.createdAt,
          updatedAt: data.updatedAt,
        });
      } catch (e) {
        console.warn('Failed to parse cloud project:', docSnap.id, e);
      }
    });

    if (list.length > 0) {
      // Merge with local list to preserve any offline items
      const map = new Map<string, CloudProject>();
      list.forEach(p => map.set(p.id, p));
      localList.forEach(p => {
        if (!map.has(p.id)) map.set(p.id, p);
      });
      const merged = Array.from(map.values()).sort((a, b) => new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime());
      setLocalProjectsBackup(activeSession.userId, merged);
      return merged;
    }
  } catch (e) {
    console.warn('Firestore fetch projects fallback to local backup:', e);
  }

  return localList.sort((a, b) => new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime());
}

/**
 * Deletes a project from Firestore
 */
export async function deleteProjectFromCloud(projectId: string): Promise<void> {
  const activeSession = getActiveUserSession();
  if (!activeSession) return;

  // 1. Remove from local backup
  const localList = getLocalProjectsBackup(activeSession.userId).filter(p => p.id !== projectId);
  setLocalProjectsBackup(activeSession.userId, localList);

  // 2. Remove from Firestore
  try {
    const projectRef = doc(db, 'users', activeSession.userId, 'projects', projectId);
    await deleteDoc(projectRef);
  } catch (err) {
    console.warn('Firestore delete notice:', err);
  }
}
