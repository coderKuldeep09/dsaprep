export type Difficulty = "EASY" | "MEDIUM" | "HARD";
export type Timeframe = "30d" | "3m" | "6m" | "gt6m" | "all";
export type ProgressStatus = "todo" | "attempted" | "solved";

export interface Company {
  id: number;
  slug: string;
  name: string;
  problem_count: number;
  thirty_days_count: number;
  is_featured: boolean;
}

export interface Problem {
  id: number;
  slug: string;
  title: string;
  difficulty: Difficulty;
  acceptance_rate: number;
  leetcode_url: string;
  topics: string[];
}

export interface CompanyProblemItem extends Problem {
  frequency: number;
  timeframe: Timeframe;
  status: ProgressStatus;
  is_bookmarked: boolean;
  notes: string;
  solved_at: string | null;
}

export interface TopProblemItem extends Problem {
  company_count: number;
  avg_frequency: number;
  top_companies: string[];
  status: ProgressStatus;
  is_bookmarked: boolean;
  notes: string;
  solved_at: string | null;
}

export interface AllProblemItem extends Problem {
  company_count: number;
  avg_frequency: number;
  max_frequency: number;
  timeframes: Timeframe[];
  featured_companies: string[];
  all_companies: string[];
  status: ProgressStatus;
  is_bookmarked: boolean;
  notes: string;
  solved_at: string | null;
}

export interface UserProfile {
  id: string;
  email: string | null;
  full_name: string | null;
  username: string | null;
  target_role: string;
  daily_goal: number;
  leetcode_username: string | null;
  leetcode_auto_sync: boolean;
  leetcode_last_synced_at: string | null;
}

export interface UserApiKey {
  id: string;
  name: string;
  key_prefix: string;
  scopes: string[];
  last_used_at: string | null;
  revoked_at: string | null;
  created_at: string;
}
