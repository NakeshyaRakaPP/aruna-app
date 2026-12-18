export type Priority = 'High' | 'Medium' | 'Low';
export type TaskStatus = 'Todo' | 'In Progress' | 'Done';

export interface Profile {
  id: string;
  name: string;
  email: string;
  avatar_url: string | null;
  // Penanda seed demo sudah pernah jalan (null = belum pernah).
  // Setelah terisi, akun demo yang menghapus semua tugasnya tetap
  // kosong dan tidak di-seed ulang.
  demo_seeded_at?: string | null;
  created_at?: string;
}

export interface Category {
  id: string;
  user_id: string;
  name: string;
  color: string;
  created_at?: string;
}

export interface Task {
  id: string;
  user_id: string;
  category_id: string | null;
  title: string;
  description: string | null;
  priority: Priority;
  status: TaskStatus;
  due_date: string; // yyyy-mm-dd
  completed_at: string | null;
  created_at: string;
  updated_at?: string;
  categories?: { name: string; color: string } | null;
}
