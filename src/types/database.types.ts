/** The part of the shared Supabase project that belongs to this app: the `invoices` schema. */
type Written = {
  status: string;
  created_on: string;
  terms: number;
  currency: string;
  description: string;
  sender_street: string;
  sender_city: string;
  sender_post_code: string;
  sender_country: string;
  client_name: string;
  client_email: string;
  client_street: string;
  client_city: string;
  client_post_code: string;
  client_country: string;
  items: { name: string; quantity: number; price: number }[];
};

type Tables = {
  invoices: {
    Row: Written & { id: string; code: string; due_on: string; total: number; created_at: string };
    Insert: Written & { code: string };
    Update: Partial<Written>;
    Relationships: [];
  };
};

export type Database = {
  invoices: {
    Tables: Tables;
    Views: Record<never, never>;
    Functions: Record<never, never>;
    Enums: Record<never, never>;
    CompositeTypes: Record<never, never>;
  };
};
