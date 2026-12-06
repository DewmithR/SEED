import type { GeoPoint, Timestamp } from 'firebase/firestore';

export type Role = 'grower' | 'officer';
export type Lang = 'en' | 'si' | 'ta';

// ---------- users/{uid} ----------
export interface UserPreferences {
  area_unit?: AreaUnit;
  notifications?: boolean;
  weather_auto?: boolean;
}

export interface UserProfile {
  id: string; // = Firebase auth uid
  full_name: string;
  username?: string;
  role: Role; // authoritative copy in Firebase custom claims, set server-side
  preferred_lang: Lang;
  district?: string;
  ds_division?: string; // Divisional Secretariat
  gn_division?: string; // Grama Niladhari
  nic?: string; // sensitive — confirm read scope with backend/security rules
  phone?: string;
  aga_office?: string;
  avatar_url?: string;
  preferences?: UserPreferences;
  created_at?: Timestamp;
  updated_at?: Timestamp;
}

// ---------- growing_spaces/{spaceId} ----------
export type AreaUnit = 'perches' | 'roods' | 'acres' | 'hectares' | 'sqft';
export type SpaceType = 'open_ground' | 'raised_bed' | 'grow_bags_pots' | 'net_house' | 'container';
export type GrowingPurpose = 'household_consumption' | 'commercial_sale';

export interface GrowingSpace {
  id: string;
  user_id: string;
  space_name: string;
  area_value: number; // original entered value
  area_unit: AreaUnit;
  area_perches: number; // normalized (1 rood = 40 perches; 1 acre = 160; 1 hectare ~= 395.4; sqft -> perches /1089)
  space_type: SpaceType;
  sunlight_hours: number;
  soil_type?: string;
  drainage?: string;
  water_source?: string;
  budget_lkr: number; // NUMBER, not a "Rs. 25,000" string
  purpose?: GrowingPurpose;
  experience_level?: 'beginner' | 'intermediate' | 'pro';
  weekly_hours?: number;
  // location
  lat?: number;
  lng?: number;
  geo?: GeoPoint;
  geohash?: string; // for Firestore geo queries (geofire-common); PostGIS replaced by server-side checks
  agro_zone_code?: string; // e.g. WL1a — resolved server-side from lat/lng against 46 sub-regions
  district?: string;
  ds_division?: string;
  gn_division?: string;
  created_at?: Timestamp;
  updated_at?: Timestamp;
}

// ---------- cultivation_plans/{planId} ----------
export type PlanStatus = 'planned' | 'active' | 'harvested' | 'cancelled';
export type VerificationStatus = 'unverified' | 'pending' | 'verified' | 'flagged';

export interface CultivationPlan {
  id: string;
  user_id: string;
  space_id: string;
  crop_id: string; // free-text crop name until crops_master is seeded
  status: PlanStatus;
  start_date?: Timestamp;
  expected_harvest_date?: Timestamp;
  total_cost_lkr?: number;
  verification_status: VerificationStatus;
  created_at?: Timestamp;
  updated_at?: Timestamp;
}

// ---------- plan_tasks/{taskId} (backend-generated schedules) ----------
export interface PlanTask {
  id: string;
  plan_id: string;
  phase: 'land_prep' | 'planting' | 'vegetative' | 'flowering' | 'harvest' | string;
  title: string;
  instructions: string;
  due_date?: Timestamp;
  is_completed: boolean;
  weather_adjusted_flag?: boolean;
  revision_reason?: string; // original baseline kept; revisions recorded, never deleted
}

// ---------- milestone_verifications/{id} ----------
export type MilestoneStage = 'prep' | 'vegetative' | 'flowering';
export type OfficerDecision = 'pending' | 'approved' | 'flagged';

export interface MilestoneVerification {
  id: string;
  plan_id: string;
  user_id: string;
  stage: MilestoneStage;
  photo_url: string; // Firebase Storage download URL; live-camera capture only
  captured_lat?: number;
  captured_lng?: number;
  captured_at?: Timestamp; // server timestamp
  distance_from_plot_m?: number; // computed SERVER-SIDE in production; client copy is UX only
  device_meta?: Record<string, unknown>;
  // Denormalized for the officer queue (no extra reads / joins).
  crop_name?: string;
  space_name?: string;
  district?: string;
  farmer_name?: string;
  notes?: string; // farmer note attached to the check-in
  ai_confidence?: number; // written by backend (Admin SDK), never client
  ai_notes?: string; // written by backend
  officer_decision?: OfficerDecision; // officer-only write
  officer_notes?: string;
  reviewed_by?: string;
  reviewed_at?: Timestamp;
}

// ---------- health_investigations/{id} ----------
export interface HealthInvestigation {
  id: string;
  plan_id?: string;
  user_id: string;
  photo_url: string;
  symptoms_detected: string[];
  possible_causes_json: Array<{ cause: string; confidence?: number; notes?: string }>;
  safe_actions: string[];
  escalated_to_officer: boolean;
  ai_confidence?: number;
  ai_notes?: string;
  lang?: Lang;
  notes?: string;
  created_at?: Timestamp;
}

// ---------- compost_batches/{id} ----------
export interface CompostBatch {
  id: string;
  user_id: string;
  method: string;
  start_date?: Timestamp;
  green_inputs: string[];
  brown_inputs: string[];
  status: string;
  estimated_waste_kg?: number;
}

// ---------- advisories/{id} ----------
export interface Advisory {
  id: string;
  title: string;
  body: string;
  district?: string;
  created_by: string;
  created_at?: Timestamp;
}
