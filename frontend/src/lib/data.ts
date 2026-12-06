import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type DocumentData,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { db, firebaseConfigured, storage } from '../firebase';
import { devPreviewEnabled } from './devPreview';
import type {
  CultivationPlan,
  GrowingSpace,
  HealthInvestigation,
  MilestoneVerification,
  OfficerDecision,
  UserProfile,
} from '../types';

// Demo mode is used for local UI review while Firebase has no .env config.
// It never runs in a production build and it never touches the AI backend.
export const demoDataMode = devPreviewEnabled;
export const DEMO_UID = 'demo-grower';
export const DEMO_OFFICER_UID = 'demo-officer';

const DEMO_KEY = 'seed.demo.v2';

export type NewGrowingSpace = Omit<GrowingSpace, 'id' | 'created_at' | 'updated_at'>;
export type NewCultivationPlan = Omit<CultivationPlan, 'id' | 'created_at' | 'updated_at'>;
export type NewHealthInvestigation = Omit<HealthInvestigation, 'id' | 'photo_url' | 'created_at'>;
export type NewMilestoneVerification = Omit<
  MilestoneVerification,
  | 'id'
  | 'photo_url'
  | 'captured_at'
  | 'officer_decision'
  | 'officer_notes'
  | 'reviewed_by'
  | 'reviewed_at'
>;

interface DemoStore {
  profiles: Record<string, UserProfile>;
  growing_spaces: GrowingSpace[];
  cultivation_plans: CultivationPlan[];
  health_investigations: HealthInvestigation[];
  milestone_verifications: MilestoneVerification[];
}

let memoryStore: DemoStore | null = null;

function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function ts(ms: number): Timestamp {
  return Timestamp.fromMillis(ms);
}

function seedDemoStore(): DemoStore {
  const now = Date.now();
  const day = 86_400_000;

  const demoGrower: UserProfile = {
    id: DEMO_UID,
    full_name: 'Nimal Perera',
    username: 'nimal',
    role: 'grower',
    preferred_lang: 'en',
    district: 'Kalutara',
    ds_division: 'Horana',
    gn_division: 'Horana East',
    phone: '+94 77 123 4567',
    aga_office: 'Horana AGA Office',
    preferences: { area_unit: 'perches', notifications: true, weather_auto: true },
    created_at: ts(now - 120 * day),
    updated_at: ts(now - 2 * day),
  };

  const secondFarmer: UserProfile = {
    id: 'demo-farmer-2',
    full_name: 'Kamal Silva',
    username: 'kamal',
    role: 'grower',
    preferred_lang: 'en',
    district: 'Kurunegala',
    ds_division: 'Kurunegala',
    gn_division: 'Mallawapitiya',
    phone: '+94 71 555 8899',
    aga_office: 'Kurunegala AGA Office',
    preferences: { area_unit: 'perches', notifications: true, weather_auto: true },
    created_at: ts(now - 200 * day),
    updated_at: ts(now - 20 * day),
  };

  const officer: UserProfile = {
    id: DEMO_OFFICER_UID,
    full_name: 'S. Fernando',
    username: 'officer',
    role: 'officer',
    preferred_lang: 'en',
    district: 'Kalutara',
    ds_division: 'Horana',
    gn_division: 'Horana East',
    aga_office: 'Horana AGA Office',
    preferences: { area_unit: 'perches', notifications: true, weather_auto: true },
    created_at: ts(now - 300 * day),
    updated_at: ts(now - 10 * day),
  };

  const spaces: GrowingSpace[] = [
    {
      id: 'demo-space-1',
      user_id: DEMO_UID,
      space_name: 'Home paddy plot',
      area_value: 40,
      area_unit: 'perches',
      area_perches: 40,
      space_type: 'open_ground',
      sunlight_hours: 7,
      soil_type: 'Clay loam',
      drainage: 'Well drained',
      water_source: 'Canal',
      budget_lkr: 45_000,
      purpose: 'commercial_sale',
      experience_level: 'intermediate',
      weekly_hours: 18,
      lat: 6.7156,
      lng: 80.0626,
      district: 'Kalutara',
      ds_division: 'Horana',
      gn_division: 'Horana East',
      created_at: ts(now - 90 * day),
      updated_at: ts(now - 3 * day),
    },
    {
      id: 'demo-space-2',
      user_id: DEMO_UID,
      space_name: 'Backyard raised beds',
      area_value: 12,
      area_unit: 'perches',
      area_perches: 12,
      space_type: 'raised_bed',
      sunlight_hours: 5,
      soil_type: 'Loam',
      drainage: 'Good',
      water_source: 'Tap',
      budget_lkr: 12_000,
      purpose: 'household_consumption',
      experience_level: 'beginner',
      weekly_hours: 6,
      lat: 6.7141,
      lng: 80.0602,
      district: 'Kalutara',
      ds_division: 'Horana',
      gn_division: 'Horana East',
      created_at: ts(now - 50 * day),
      updated_at: ts(now - 6 * day),
    },
    {
      id: 'demo-space-3',
      user_id: 'demo-farmer-2',
      space_name: 'Kurunegala field',
      area_value: 1,
      area_unit: 'acres',
      area_perches: 160,
      space_type: 'open_ground',
      sunlight_hours: 8,
      soil_type: 'Sandy loam',
      drainage: 'Moderate',
      water_source: 'Tank',
      budget_lkr: 120_000,
      purpose: 'commercial_sale',
      experience_level: 'pro',
      weekly_hours: 30,
      lat: 7.4863,
      lng: 80.3659,
      district: 'Kurunegala',
      ds_division: 'Kurunegala',
      gn_division: 'Mallawapitiya',
      created_at: ts(now - 160 * day),
      updated_at: ts(now - 12 * day),
    },
  ];

  const plans: CultivationPlan[] = [
    {
      id: 'demo-plan-1',
      user_id: DEMO_UID,
      space_id: 'demo-space-1',
      crop_id: 'Nadu rice (BG 300)',
      status: 'active',
      start_date: ts(now - 42 * day),
      expected_harvest_date: ts(now + 58 * day),
      total_cost_lkr: 38_500,
      verification_status: 'pending',
      created_at: ts(now - 42 * day),
      updated_at: ts(now - 2 * day),
    },
    {
      id: 'demo-plan-2',
      user_id: DEMO_UID,
      space_id: 'demo-space-2',
      crop_id: 'Tomato (Thilina)',
      status: 'active',
      start_date: ts(now - 21 * day),
      expected_harvest_date: ts(now + 44 * day),
      total_cost_lkr: 8_400,
      verification_status: 'unverified',
      created_at: ts(now - 21 * day),
      updated_at: ts(now - 1 * day),
    },
    {
      id: 'demo-plan-3',
      user_id: 'demo-farmer-2',
      space_id: 'demo-space-3',
      crop_id: 'Maize (Ruwan)',
      status: 'active',
      start_date: ts(now - 56 * day),
      expected_harvest_date: ts(now + 19 * day),
      total_cost_lkr: 96_000,
      verification_status: 'pending',
      created_at: ts(now - 56 * day),
      updated_at: ts(now - 4 * day),
    },
  ];

  const health: HealthInvestigation[] = [
    {
      id: 'demo-health-1',
      plan_id: 'demo-plan-1',
      user_id: DEMO_UID,
      photo_url: '/images/sri-lanka-paddy.jpg',
      symptoms_detected: ['Yellowing leaves', 'Stunted growth'],
      possible_causes_json: [],
      safe_actions: [],
      escalated_to_officer: false,
      notes: 'Lower leaves turning yellow after heavy rain.',
      lang: 'en',
      created_at: ts(now - 3 * day),
    },
    {
      id: 'demo-health-2',
      plan_id: 'demo-plan-3',
      user_id: 'demo-farmer-2',
      photo_url: '/images/sri-lanka-paddy.jpg',
      symptoms_detected: ['Brown spots'],
      possible_causes_json: [],
      safe_actions: [],
      escalated_to_officer: true,
      notes: 'Brown spots spreading on the older leaves.',
      lang: 'en',
      created_at: ts(now - 1 * day),
    },
  ];

  const milestones: MilestoneVerification[] = [
    {
      id: 'demo-ms-1',
      plan_id: 'demo-plan-3',
      user_id: 'demo-farmer-2',
      stage: 'vegetative',
      photo_url: '/images/sri-lanka-paddy.jpg',
      captured_lat: 7.4861,
      captured_lng: 80.3655,
      captured_at: ts(now - 1 * day),
      distance_from_plot_m: 42,
      crop_name: 'Maize (Ruwan)',
      space_name: 'Kurunegala field',
      district: 'Kurunegala',
      farmer_name: 'Kamal Silva',
      officer_decision: 'pending',
    },
    {
      id: 'demo-ms-2',
      plan_id: 'demo-plan-1',
      user_id: DEMO_UID,
      stage: 'flowering',
      photo_url: '/images/sri-lanka-paddy.jpg',
      captured_lat: 6.7157,
      captured_lng: 80.0624,
      captured_at: ts(now - 2 * day),
      distance_from_plot_m: 18,
      crop_name: 'Nadu rice (BG 300)',
      space_name: 'Home paddy plot',
      district: 'Kalutara',
      farmer_name: 'Nimal Perera',
      officer_decision: 'pending',
    },
    {
      id: 'demo-ms-3',
      plan_id: 'demo-plan-2',
      user_id: DEMO_UID,
      stage: 'prep',
      photo_url: '/images/sri-lanka-paddy.jpg',
      captured_lat: 6.7142,
      captured_lng: 80.0603,
      captured_at: ts(now - 20 * day),
      distance_from_plot_m: 9,
      crop_name: 'Tomato (Thilina)',
      space_name: 'Backyard raised beds',
      district: 'Kalutara',
      farmer_name: 'Nimal Perera',
      officer_decision: 'approved',
      officer_notes: 'Plot prepared correctly.',
      reviewed_by: DEMO_OFFICER_UID,
      reviewed_at: ts(now - 19 * day),
    },
  ];

  return {
    profiles: {
      [DEMO_UID]: demoGrower,
      'demo-farmer-2': secondFarmer,
      [DEMO_OFFICER_UID]: officer,
    },
    growing_spaces: spaces,
    cultivation_plans: plans,
    health_investigations: health,
    milestone_verifications: milestones,
  };
}

function serializeDemo(value: DemoStore): string {
  return JSON.stringify(value, (_key, raw) => {
    if (
      raw &&
      typeof raw === 'object' &&
      'seconds' in raw &&
      'nanoseconds' in raw &&
      !('latitude' in raw)
    ) {
      const stamp = raw as { seconds: number; nanoseconds: number };
      return { __ts: stamp.seconds * 1000 + Math.floor(stamp.nanoseconds / 1_000_000) };
    }
    return raw;
  });
}

function reviveDemo(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(reviveDemo);
  if (value && typeof value === 'object') {
    const object = value as Record<string, unknown>;
    if (typeof object.__ts === 'number') return Timestamp.fromMillis(object.__ts);
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(object)) out[key] = reviveDemo(item);
    return out;
  }
  return value;
}

function store(): DemoStore {
  if (memoryStore) return memoryStore;
  try {
    const raw = localStorage.getItem(DEMO_KEY);
    if (raw) {
      memoryStore = reviveDemo(JSON.parse(raw)) as DemoStore;
      return memoryStore;
    }
  } catch {
    // fall through to a fresh seed
  }
  memoryStore = seedDemoStore();
  persistStore();
  return memoryStore;
}

function persistStore(): void {
  if (!memoryStore) return;
  try {
    localStorage.setItem(DEMO_KEY, serializeDemo(memoryStore));
  } catch {
    // storage can be full or unavailable; in-memory data still works
  }
}

export function resetDemoData(): void {
  memoryStore = seedDemoStore();
  persistStore();
}

function fromDoc<T>(snapshot: QueryDocumentSnapshot<DocumentData> | { id: string; data: () => DocumentData | undefined }): T {
  return { id: snapshot.id, ...(snapshot.data() ?? {}) } as T;
}

function byNewest<T extends { created_at?: Timestamp; captured_at?: Timestamp }>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const aTime = a.captured_at?.toMillis() ?? a.created_at?.toMillis() ?? 0;
    const bTime = b.captured_at?.toMillis() ?? b.created_at?.toMillis() ?? 0;
    return bTime - aTime;
  });
}

function firebaseReady(uid?: string): boolean {
  return firebaseConfigured && !!uid && !demoDataMode;
}

// ---------------- profile ----------------

export async function fetchProfile(uid: string): Promise<UserProfile | null> {
  if (!uid) return null;
  if (demoDataMode) return store().profiles[uid] ?? store().profiles[DEMO_UID] ?? null;
  if (!firebaseConfigured) return null;
  const snapshot = await getDoc(doc(db, 'users', uid));
  return snapshot.exists() ? ({ id: snapshot.id, ...snapshot.data() } as UserProfile) : null;
}

export async function saveProfile(uid: string, patch: Partial<UserProfile>): Promise<void> {
  if (!uid) return;
  if (demoDataMode) {
    const current = store().profiles[uid] ?? store().profiles[DEMO_UID];
    if (current) {
      store().profiles[current.id] = { ...current, ...patch, updated_at: Timestamp.now() };
      persistStore();
    }
    return;
  }
  const ref = doc(db, 'users', uid);
  const existing = await getDoc(ref);
  if (existing.exists()) {
    await updateDoc(ref, { ...patch, updated_at: serverTimestamp() });
  } else {
    await setDoc(ref, {
      full_name: '',
      preferred_lang: 'en',
      role: 'grower',
      ...patch,
      created_at: serverTimestamp(),
      updated_at: serverTimestamp(),
    });
  }
}

// ---------------- growing spaces ----------------

export async function fetchGrowingSpaces(uid: string): Promise<GrowingSpace[]> {
  if (!uid) return [];
  if (demoDataMode) return byNewest(store().growing_spaces.filter((space) => space.user_id === uid));
  if (!firebaseConfigured) return [];
  const snapshot = await getDocs(query(collection(db, 'growing_spaces'), where('user_id', '==', uid)));
  return byNewest(snapshot.docs.map((item) => fromDoc<GrowingSpace>(item)));
}

export async function createGrowingSpace(input: NewGrowingSpace): Promise<string> {
  const id = newId();
  if (demoDataMode) {
    store().growing_spaces.unshift({
      ...input,
      id,
      created_at: Timestamp.now(),
      updated_at: Timestamp.now(),
    });
    persistStore();
    return id;
  }
  await setDoc(doc(db, 'growing_spaces', id), {
    ...input,
    created_at: serverTimestamp(),
    updated_at: serverTimestamp(),
  });
  return id;
}

export async function updateGrowingSpace(
  id: string,
  patch: Partial<Omit<GrowingSpace, 'id' | 'user_id' | 'created_at'>>,
): Promise<void> {
  if (demoDataMode) {
    const current = store().growing_spaces.find((space) => space.id === id);
    if (current) {
      Object.assign(current, patch, { updated_at: Timestamp.now() });
      persistStore();
    }
    return;
  }
  await updateDoc(doc(db, 'growing_spaces', id), { ...patch, updated_at: serverTimestamp() });
}

export async function deleteGrowingSpace(id: string, uid: string): Promise<void> {
  if (demoDataMode) {
    const data = store();
    data.growing_spaces = data.growing_spaces.filter((space) => space.id !== id);
    const planIds = data.cultivation_plans
      .filter((plan) => plan.space_id === id && plan.user_id === uid)
      .map((plan) => plan.id);
    data.cultivation_plans = data.cultivation_plans.filter((plan) => !planIds.includes(plan.id));
    data.milestone_verifications = data.milestone_verifications.filter(
      (item) => !planIds.includes(item.plan_id),
    );
    persistStore();
    return;
  }
  const plans = await fetchPlans(uid);
  await Promise.all(plans.filter((plan) => plan.space_id === id).map((plan) => deletePlan(plan.id)));
  await deleteDoc(doc(db, 'growing_spaces', id));
}

// ---------------- cultivation plans ----------------

export async function fetchPlans(uid: string): Promise<CultivationPlan[]> {
  if (!uid) return [];
  if (demoDataMode) return byNewest(store().cultivation_plans.filter((plan) => plan.user_id === uid));
  if (!firebaseConfigured) return [];
  const snapshot = await getDocs(query(collection(db, 'cultivation_plans'), where('user_id', '==', uid)));
  return byNewest(snapshot.docs.map((item) => fromDoc<CultivationPlan>(item)));
}

export async function createPlan(input: NewCultivationPlan): Promise<string> {
  const id = newId();
  if (demoDataMode) {
    store().cultivation_plans.unshift({
      ...input,
      id,
      created_at: Timestamp.now(),
      updated_at: Timestamp.now(),
    });
    persistStore();
    return id;
  }
  await setDoc(doc(db, 'cultivation_plans', id), {
    ...input,
    created_at: serverTimestamp(),
    updated_at: serverTimestamp(),
  });
  return id;
}

export async function updatePlan(
  id: string,
  patch: Partial<Omit<CultivationPlan, 'id' | 'user_id' | 'created_at'>>,
): Promise<void> {
  if (demoDataMode) {
    const current = store().cultivation_plans.find((plan) => plan.id === id);
    if (current) {
      Object.assign(current, patch, { updated_at: Timestamp.now() });
      persistStore();
    }
    return;
  }
  await updateDoc(doc(db, 'cultivation_plans', id), { ...patch, updated_at: serverTimestamp() });
}

export async function deletePlan(id: string): Promise<void> {
  if (demoDataMode) {
    const data = store();
    data.cultivation_plans = data.cultivation_plans.filter((plan) => plan.id !== id);
    data.milestone_verifications = data.milestone_verifications.filter((item) => item.plan_id !== id);
    persistStore();
    return;
  }
  await deleteDoc(doc(db, 'cultivation_plans', id));
}

// ---------------- photos ----------------

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read that image.'));
    reader.readAsDataURL(file);
  });
}

function loadImage(source: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Could not open that image.'));
    image.src = source;
  });
}

async function preparePhoto(file: File): Promise<{ blob: Blob; dataUrl: string }> {
  const original = await readAsDataUrl(file);
  try {
    const image = await loadImage(original);
    const max = 1280;
    const scale = Math.min(1, max / Math.max(image.width, image.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext('2d');
    if (!context) return { blob: file, dataUrl: original };
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
    const blob = await (await fetch(dataUrl)).blob();
    return { blob, dataUrl };
  } catch {
    return { blob: file, dataUrl: original };
  }
}

async function uploadPhoto(folder: string, uid: string, file: File, id: string): Promise<string> {
  const prepared = await preparePhoto(file);
  if (demoDataMode || !firebaseConfigured) return prepared.dataUrl;
  const storageRef = ref(storage, `${folder}/${uid}/${id}.jpg`);
  await uploadBytes(storageRef, prepared.blob, { contentType: 'image/jpeg' });
  return getDownloadURL(storageRef);
}

// ---------------- plant health ----------------

export async function fetchHealthInvestigations(uid: string): Promise<HealthInvestigation[]> {
  if (!uid) return [];
  if (demoDataMode) {
    return byNewest(store().health_investigations.filter((item) => item.user_id === uid));
  }
  if (!firebaseConfigured) return [];
  const snapshot = await getDocs(
    query(collection(db, 'health_investigations'), where('user_id', '==', uid)),
  );
  return byNewest(snapshot.docs.map((item) => fromDoc<HealthInvestigation>(item)));
}

export async function createHealthInvestigation(
  input: NewHealthInvestigation,
  file?: File | null,
): Promise<string> {
  const id = newId();
  const photoUrl = file ? await uploadPhoto('health', input.user_id, file, id) : '';
  const record: Omit<HealthInvestigation, 'id' | 'created_at'> = {
    ...input,
    photo_url: photoUrl,
  };
  if (demoDataMode) {
    store().health_investigations.unshift({ ...record, id, created_at: Timestamp.now() });
    persistStore();
    return id;
  }
  await setDoc(doc(db, 'health_investigations', id), {
    ...record,
    created_at: serverTimestamp(),
  });
  return id;
}

// ---------------- milestones ----------------

export async function fetchMilestones(uid: string): Promise<MilestoneVerification[]> {
  if (!uid) return [];
  if (demoDataMode) {
    return byNewest(store().milestone_verifications.filter((item) => item.user_id === uid));
  }
  if (!firebaseConfigured) return [];
  const snapshot = await getDocs(
    query(collection(db, 'milestone_verifications'), where('user_id', '==', uid)),
  );
  return byNewest(snapshot.docs.map((item) => fromDoc<MilestoneVerification>(item)));
}

export async function fetchMilestoneQueue(): Promise<MilestoneVerification[]> {
  if (demoDataMode) return byNewest(store().milestone_verifications);
  if (!firebaseConfigured) return [];
  const snapshot = await getDocs(query(collection(db, 'milestone_verifications'), limit(200)));
  return byNewest(snapshot.docs.map((item) => fromDoc<MilestoneVerification>(item)));
}

export async function createMilestoneVerification(
  input: NewMilestoneVerification,
  file: File,
): Promise<string> {
  const id = newId();
  const photoUrl = await uploadPhoto('milestones', input.user_id, file, id);
  const record = {
    ...input,
    photo_url: photoUrl,
    officer_decision: 'pending' as OfficerDecision,
  };
  if (demoDataMode) {
    store().milestone_verifications.unshift({
      ...record,
      id,
      captured_at: Timestamp.now(),
    });
    persistStore();
    return id;
  }
  await setDoc(doc(db, 'milestone_verifications', id), {
    ...record,
    captured_at: serverTimestamp(),
  });
  return id;
}

export async function reviewMilestone(
  id: string,
  decision: Exclude<OfficerDecision, 'pending'>,
  notes: string,
  officerUid: string,
  officerName: string,
): Promise<void> {
  if (demoDataMode) {
    const current = store().milestone_verifications.find((item) => item.id === id);
    if (current) {
      current.officer_decision = decision;
      current.officer_notes = notes;
      current.reviewed_by = officerUid;
      current.reviewed_at = Timestamp.now();
      if (!current.farmer_name && officerName) current.farmer_name = current.farmer_name ?? '';
      persistStore();
    }
    return;
  }
  await updateDoc(doc(db, 'milestone_verifications', id), {
    officer_decision: decision,
    officer_notes: notes,
    reviewed_by: officerUid,
    reviewed_at: serverTimestamp(),
  });
}

export async function fetchProfiles(uids: string[]): Promise<Record<string, UserProfile>> {
  const unique = [...new Set(uids.filter(Boolean))];
  if (!unique.length) return {};
  if (demoDataMode) {
    const out: Record<string, UserProfile> = {};
    for (const uid of unique) {
      const profile = store().profiles[uid];
      if (profile) out[uid] = profile;
    }
    return out;
  }
  if (!firebaseConfigured) return {};
  const pairs = await Promise.all(
    unique.map(async (uid) => {
      const snapshot = await getDoc(doc(db, 'users', uid));
      return snapshot.exists()
        ? ([uid, { id: snapshot.id, ...snapshot.data() } as UserProfile] as const)
        : null;
    }),
  );
  return Object.fromEntries(pairs.filter((pair): pair is readonly [string, UserProfile] => !!pair));
}

export { firebaseReady };
