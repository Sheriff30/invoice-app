export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  billing: {
    Tables: {
      clients: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          email: string;
          phone: string;
          street: string;
          city: string;
          post_code: string;
          country: string;
          tax_id: string;
          currency: string;
          language: 'en' | 'ar';
          note: string;
          is_archived: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          name: string;
          email?: string;
          phone?: string;
          street?: string;
          city?: string;
          post_code?: string;
          country?: string;
          tax_id?: string;
          currency?: string;
          language?: 'en' | 'ar';
          note?: string;
          is_archived?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          email?: string;
          phone?: string;
          street?: string;
          city?: string;
          post_code?: string;
          country?: string;
          tax_id?: string;
          currency?: string;
          language?: 'en' | 'ar';
          note?: string;
          is_archived?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      documents: {
        Row: {
          id: string;
          user_id: string;
          kind: 'invoice' | 'quote' | 'credit';
          code: string;
          status: 'draft' | 'sent' | 'accepted' | 'declined' | 'void';
          client_id: string | null;
          client: Json;
          sender: Json;
          created_on: string;
          due_on: string;
          description: string;
          currency: string;
          rate: number;
          items: Json;
          discount: Json | null;
          notes: string;
          instalments: Json | null;
          language: 'en' | 'ar';
          token: string;
          source_id: string | null;
          schedule_id: string | null;
          schedule_on: string | null;
          answer: Json | null;
          sub: number;
          off: number;
          tax: number;
          total: number;
          paid: number;
          sent_at: string | null;
          viewed_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          kind?: 'invoice' | 'quote' | 'credit';
          code?: string;
          status?: 'draft' | 'sent' | 'accepted' | 'declined' | 'void';
          client_id?: string | null;
          client?: Json;
          sender?: Json;
          created_on: string;
          due_on: string;
          description?: string;
          currency?: string;
          rate?: number;
          items?: Json;
          discount?: Json | null;
          notes?: string;
          instalments?: Json | null;
          language?: 'en' | 'ar';
          token?: string;
          source_id?: string | null;
          schedule_id?: string | null;
          schedule_on?: string | null;
          answer?: Json | null;
          sub?: number;
          off?: number;
          tax?: number;
          total?: number;
          paid?: number;
          sent_at?: string | null;
          viewed_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          kind?: 'invoice' | 'quote' | 'credit';
          code?: string;
          status?: 'draft' | 'sent' | 'accepted' | 'declined' | 'void';
          client_id?: string | null;
          client?: Json;
          sender?: Json;
          created_on?: string;
          due_on?: string;
          description?: string;
          currency?: string;
          rate?: number;
          items?: Json;
          discount?: Json | null;
          notes?: string;
          instalments?: Json | null;
          language?: 'en' | 'ar';
          token?: string;
          source_id?: string | null;
          schedule_id?: string | null;
          schedule_on?: string | null;
          answer?: Json | null;
          sub?: number;
          off?: number;
          tax?: number;
          total?: number;
          paid?: number;
          sent_at?: string | null;
          viewed_at?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'documents_client_id_user_id_fkey';
            columns: ['user_id', 'client_id'];
            isOneToOne: false;
            referencedRelation: 'clients';
            referencedColumns: ['id', 'user_id'];
          },
          {
            foreignKeyName: 'documents_schedule_id_user_id_fkey';
            columns: ['user_id', 'schedule_id'];
            isOneToOne: false;
            referencedRelation: 'schedules';
            referencedColumns: ['id', 'user_id'];
          },
          {
            foreignKeyName: 'documents_source_id_user_id_fkey';
            columns: ['user_id', 'source_id'];
            isOneToOne: false;
            referencedRelation: 'documents';
            referencedColumns: ['id', 'user_id'];
          },
        ];
      };
      entries: {
        Row: {
          id: string;
          user_id: string;
          project_id: string;
          note: string;
          worked_on: string;
          minutes: number;
          started_at: string | null;
          document_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          project_id: string;
          note?: string;
          worked_on: string;
          minutes?: number;
          started_at?: string | null;
          document_id?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          project_id?: string;
          note?: string;
          worked_on?: string;
          minutes?: number;
          started_at?: string | null;
          document_id?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'entries_document_id_user_id_fkey';
            columns: ['user_id', 'document_id'];
            isOneToOne: false;
            referencedRelation: 'documents';
            referencedColumns: ['id', 'user_id'];
          },
          {
            foreignKeyName: 'entries_project_id_user_id_fkey';
            columns: ['user_id', 'project_id'];
            isOneToOne: false;
            referencedRelation: 'projects';
            referencedColumns: ['id', 'user_id'];
          },
        ];
      };
      events: {
        Row: {
          id: number;
          user_id: string;
          document_id: string;
          what: 'created' | 'sent' | 'viewed' | 'accepted' | 'declined' | 'paid' | 'reminded' | 'said_paid' | 'asked' | 'voided' | 'edited';
          detail: Json;
          is_theirs: boolean;
          is_seen: boolean;
          at: string;
        };
        Insert: {
          id?: number;
          user_id: string;
          document_id: string;
          what: 'created' | 'sent' | 'viewed' | 'accepted' | 'declined' | 'paid' | 'reminded' | 'said_paid' | 'asked' | 'voided' | 'edited';
          detail?: Json;
          is_theirs?: boolean;
          is_seen?: boolean;
          at?: string;
        };
        Update: {
          id?: number;
          user_id?: string;
          document_id?: string;
          what?:
            | 'created'
            | 'sent'
            | 'viewed'
            | 'accepted'
            | 'declined'
            | 'paid'
            | 'reminded'
            | 'said_paid'
            | 'asked'
            | 'voided'
            | 'edited';
          detail?: Json;
          is_theirs?: boolean;
          is_seen?: boolean;
          at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'events_document_id_user_id_fkey';
            columns: ['user_id', 'document_id'];
            isOneToOne: false;
            referencedRelation: 'documents';
            referencedColumns: ['id', 'user_id'];
          },
        ];
      };
      expenses: {
        Row: {
          id: string;
          user_id: string;
          spent_on: string;
          vendor: string;
          category: 'software' | 'equipment' | 'travel' | 'office' | 'people' | 'marketing' | 'fees' | 'other';
          amount: number;
          tax: number;
          currency: string;
          rate: number;
          note: string;
          client_id: string | null;
          is_billable: boolean;
          document_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          spent_on: string;
          vendor: string;
          category?: 'software' | 'equipment' | 'travel' | 'office' | 'people' | 'marketing' | 'fees' | 'other';
          amount: number;
          tax?: number;
          currency?: string;
          rate?: number;
          note?: string;
          client_id?: string | null;
          is_billable?: boolean;
          document_id?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          spent_on?: string;
          vendor?: string;
          category?: 'software' | 'equipment' | 'travel' | 'office' | 'people' | 'marketing' | 'fees' | 'other';
          amount?: number;
          tax?: number;
          currency?: string;
          rate?: number;
          note?: string;
          client_id?: string | null;
          is_billable?: boolean;
          document_id?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'expenses_client_id_user_id_fkey';
            columns: ['user_id', 'client_id'];
            isOneToOne: false;
            referencedRelation: 'clients';
            referencedColumns: ['id', 'user_id'];
          },
          {
            foreignKeyName: 'expenses_document_id_user_id_fkey';
            columns: ['user_id', 'document_id'];
            isOneToOne: false;
            referencedRelation: 'documents';
            referencedColumns: ['id', 'user_id'];
          },
        ];
      };
      payments: {
        Row: {
          id: string;
          user_id: string;
          document_id: string;
          paid_on: string;
          amount: number;
          method: 'transfer' | 'card' | 'cash' | 'cheque' | 'wallet' | 'credit';
          reference: string;
          credit_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          document_id: string;
          paid_on: string;
          amount: number;
          method?: 'transfer' | 'card' | 'cash' | 'cheque' | 'wallet' | 'credit';
          reference?: string;
          credit_id?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          document_id?: string;
          paid_on?: string;
          amount?: number;
          method?: 'transfer' | 'card' | 'cash' | 'cheque' | 'wallet' | 'credit';
          reference?: string;
          credit_id?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'payments_credit_id_user_id_fkey';
            columns: ['user_id', 'credit_id'];
            isOneToOne: false;
            referencedRelation: 'documents';
            referencedColumns: ['id', 'user_id'];
          },
          {
            foreignKeyName: 'payments_document_id_user_id_fkey';
            columns: ['user_id', 'document_id'];
            isOneToOne: false;
            referencedRelation: 'documents';
            referencedColumns: ['id', 'user_id'];
          },
        ];
      };
      products: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          price: number;
          tax: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          name: string;
          price?: number;
          tax?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          price?: number;
          tax?: number;
          created_at?: string;
        };
        Relationships: [];
      };
      projects: {
        Row: {
          id: string;
          user_id: string;
          client_id: string | null;
          name: string;
          rate: number;
          currency: string;
          color: number;
          budget_hours: number | null;
          is_done: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          client_id?: string | null;
          name: string;
          rate?: number;
          currency?: string;
          color?: number;
          budget_hours?: number | null;
          is_done?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          client_id?: string | null;
          name?: string;
          rate?: number;
          currency?: string;
          color?: number;
          budget_hours?: number | null;
          is_done?: boolean;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'projects_client_id_user_id_fkey';
            columns: ['user_id', 'client_id'];
            isOneToOne: false;
            referencedRelation: 'clients';
            referencedColumns: ['id', 'user_id'];
          },
        ];
      };
      schedules: {
        Row: {
          id: string;
          user_id: string;
          client_id: string | null;
          template: Json;
          every: 'week' | 'month' | 'quarter' | 'year';
          anchor: number;
          next_on: string;
          until_on: string | null;
          is_on: boolean;
          is_sent: boolean;
          made: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          client_id?: string | null;
          template: Json;
          every: 'week' | 'month' | 'quarter' | 'year';
          anchor?: number;
          next_on: string;
          until_on?: string | null;
          is_on?: boolean;
          is_sent?: boolean;
          made?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          client_id?: string | null;
          template?: Json;
          every?: 'week' | 'month' | 'quarter' | 'year';
          anchor?: number;
          next_on?: string;
          until_on?: string | null;
          is_on?: boolean;
          is_sent?: boolean;
          made?: number;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'schedules_client_id_user_id_fkey';
            columns: ['user_id', 'client_id'];
            isOneToOne: false;
            referencedRelation: 'clients';
            referencedColumns: ['id', 'user_id'];
          },
        ];
      };
      settings: {
        Row: {
          user_id: string;
          sender: Json;
          logo: string;
          color: string;
          paper: 'classic' | 'band' | 'ledger';
          currency: string;
          rates: Json;
          tax: number;
          terms: number;
          notes: string;
          numbering: 'letters' | 'year';
          next_numbers: Json;
          late_fee: number;
        };
        Insert: {
          user_id?: string;
          sender?: Json;
          logo?: string;
          color?: string;
          paper?: 'classic' | 'band' | 'ledger';
          currency?: string;
          rates?: Json;
          tax?: number;
          terms?: number;
          notes?: string;
          numbering?: 'letters' | 'year';
          next_numbers?: Json;
          late_fee?: number;
        };
        Update: {
          user_id?: string;
          sender?: Json;
          logo?: string;
          color?: string;
          paper?: 'classic' | 'band' | 'ledger';
          currency?: string;
          rates?: Json;
          tax?: number;
          terms?: number;
          notes?: string;
          numbering?: 'letters' | 'year';
          next_numbers?: Json;
          late_fee?: number;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      answer_document: {
        Args: { token: string; is_yes: boolean; name: string; signature: string; reason: string };
        Returns: undefined;
      };
      discount_ok: {
        Args: { d: Json };
        Returns: boolean;
      };
      instalments_ok: {
        Args: { p: Json };
        Returns: boolean;
      };
      lines_ok: {
        Args: { lines: Json; is_final: boolean };
        Returns: boolean;
      };
      make_mine: {
        Args: never;
        Returns: number;
      };
      mark: {
        Args: { document: string; what: string; detail?: Json };
        Returns: undefined;
      };
      open_document: {
        Args: { token: string };
        Returns: Json;
      };
      party_ok: {
        Args: { p: Json };
        Returns: boolean;
      };
      see_events: {
        Args: never;
        Returns: undefined;
      };
      sums: {
        Args: { lines: Json; discount: Json };
        Returns: number[];
      };
      tell_owner: {
        Args: { token: string; what: string; body: string; amount?: number };
        Returns: undefined;
      };
    };
    Enums: Record<never, never>;
    CompositeTypes: Record<never, never>;
  };
};
