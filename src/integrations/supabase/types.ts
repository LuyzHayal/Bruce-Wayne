export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      bruce_ratings: {
        Row: {
          comment: string | null
          created_at: string
          id: string
          stars: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          created_at?: string
          id?: string
          stars: number
          updated_at?: string
          user_id: string
        }
        Update: {
          comment?: string | null
          created_at?: string
          id?: string
          stars?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      bw_conversations: {
        Row: {
          id: string
          msgs: NonNullable<Json>
          title: string
          updated_ms: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id: string
          msgs?: NonNullable<Json>
          title?: string
          updated_ms?: number
          user_id: string
        }
        Update: {
          id?: string
          msgs?: NonNullable<Json>
          title?: string
          updated_ms?: number
          user_id?: string
        }
        Relationships: []
      }
      bw_notes: {
        Row: {
          body: string
          created_ms: number
          id: string
          title: string
          updated_ms: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          created_ms?: number
          id: string
          title?: string
          updated_ms?: number
          user_id: string
        }
        Update: {
          body?: string
          created_ms?: number
          id?: string
          title?: string
          updated_ms?: number
          user_id?: string
        }
        Relationships: []
      }
      bw_pages: {
        Row: {
          area: string
          body: string
          cards: NonNullable<Json>
          cat: string
          created_ms: number
          example: boolean
          id: string
          parent_id: string
          title: string
          updated_ms: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          area?: string
          body?: string
          cards?: NonNullable<Json>
          cat?: string
          created_ms?: number
          example?: boolean
          id: string
          parent_id?: string
          title?: string
          updated_ms?: number
          user_id: string
        }
        Update: {
          area?: string
          body?: string
          cards?: NonNullable<Json>
          cat?: string
          created_ms?: number
          example?: boolean
          id?: string
          parent_id?: string
          title?: string
          updated_ms?: number
          user_id?: string
        }
        Relationships: []
      }
      bw_records: {
        Row: {
          cat: string
          date: string
          dur: number | null
          id: string
          notes: string
          sec: string
          tipo: string
          title: string
          updated_ms: number
          user_id: string
          val: number | null
        }
        ComputedFields: never
        Insert: {
          cat?: string
          date?: string
          dur?: number | null
          id: string
          notes?: string
          sec?: string
          tipo?: string
          title?: string
          updated_ms?: number
          user_id: string
          val?: number | null
        }
        Update: {
          cat?: string
          date?: string
          dur?: number | null
          id?: string
          notes?: string
          sec?: string
          tipo?: string
          title?: string
          updated_ms?: number
          user_id?: string
          val?: number | null
        }
        Relationships: []
      }
      bw_routines: {
        Row: {
          date: string
          days: NonNullable<Json>
          done: boolean
          id: string
          notes: string
          title: string
          type: string
          updated_ms: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          date?: string
          days?: NonNullable<Json>
          done?: boolean
          id: string
          notes?: string
          title?: string
          type?: string
          updated_ms?: number
          user_id: string
        }
        Update: {
          date?: string
          days?: NonNullable<Json>
          done?: boolean
          id?: string
          notes?: string
          title?: string
          type?: string
          updated_ms?: number
          user_id?: string
        }
        Relationships: []
      }
      bw_user_config: {
        Row: {
          meta: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          meta?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          meta?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      enterprise_admin_items: {
        Row: {
          assignee_email: string
          assignee_name: string
          company_id: string
          created_at: string
          created_by: string
          department: string
          due_date: string | null
          id: string
          kind: string
          notes: string
          priority: string
          progress_pct: number
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assignee_email?: string
          assignee_name?: string
          company_id: string
          created_at?: string
          created_by: string
          department?: string
          due_date?: string | null
          id?: string
          kind: string
          notes?: string
          priority?: string
          progress_pct?: number
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          assignee_email?: string
          assignee_name?: string
          company_id?: string
          created_at?: string
          created_by?: string
          department?: string
          due_date?: string | null
          id?: string
          kind?: string
          notes?: string
          priority?: string
          progress_pct?: number
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "enterprise_admin_items_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "enterprise_companies"
            referencedColumns: ["id"]
          },
        ]
      }
      enterprise_audit_logs: {
        Row: {
          action: string
          actor_email: string
          actor_user_id: string
          company_id: string
          created_at: string
          details: NonNullable<Json>
          entity_id: string
          entity_type: string
          id: string
          module: string
          source: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_email?: string
          actor_user_id: string
          company_id: string
          created_at?: string
          details?: NonNullable<Json>
          entity_id?: string
          entity_type?: string
          id?: string
          module: string
          source?: string
        }
        Update: {
          action?: string
          actor_email?: string
          actor_user_id?: string
          company_id?: string
          created_at?: string
          details?: NonNullable<Json>
          entity_id?: string
          entity_type?: string
          id?: string
          module?: string
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "enterprise_audit_logs_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "enterprise_companies"
            referencedColumns: ["id"]
          },
        ]
      }
      enterprise_commercial_items: {
        Row: {
          account_name: string
          company_id: string
          contact_email: string
          contact_name: string
          contact_phone: string
          created_at: string
          created_by: string
          due_date: string | null
          id: string
          kind: string
          notes: string
          owner_name: string
          probability_pct: number
          stage: string
          status: string
          title: string
          updated_at: string
          value_cents: number
        }
        ComputedFields: never
        Insert: {
          account_name?: string
          company_id: string
          contact_email?: string
          contact_name?: string
          contact_phone?: string
          created_at?: string
          created_by: string
          due_date?: string | null
          id?: string
          kind: string
          notes?: string
          owner_name?: string
          probability_pct?: number
          stage?: string
          status?: string
          title: string
          updated_at?: string
          value_cents?: number
        }
        Update: {
          account_name?: string
          company_id?: string
          contact_email?: string
          contact_name?: string
          contact_phone?: string
          created_at?: string
          created_by?: string
          due_date?: string | null
          id?: string
          kind?: string
          notes?: string
          owner_name?: string
          probability_pct?: number
          stage?: string
          status?: string
          title?: string
          updated_at?: string
          value_cents?: number
        }
        Relationships: [
          {
            foreignKeyName: "enterprise_commercial_items_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "enterprise_companies"
            referencedColumns: ["id"]
          },
        ]
      }
      enterprise_companies: {
        Row: {
          created_at: string
          document: string
          id: string
          name: string
          owner_user_id: string
          segment: string
          settings: NonNullable<Json>
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          document?: string
          id?: string
          name: string
          owner_user_id: string
          segment?: string
          settings?: NonNullable<Json>
          slug: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          document?: string
          id?: string
          name?: string
          owner_user_id?: string
          segment?: string
          settings?: NonNullable<Json>
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      enterprise_finance_entries: {
        Row: {
          amount_cents: number
          category: string
          company_id: string
          counterparty: string
          created_at: string
          created_by: string
          due_date: string | null
          id: string
          kind: string
          notes: string
          paid_at: string | null
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number
          category?: string
          company_id: string
          counterparty?: string
          created_at?: string
          created_by: string
          due_date?: string | null
          id?: string
          kind: string
          notes?: string
          paid_at?: string | null
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          amount_cents?: number
          category?: string
          company_id?: string
          counterparty?: string
          created_at?: string
          created_by?: string
          due_date?: string | null
          id?: string
          kind?: string
          notes?: string
          paid_at?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "enterprise_finance_entries_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "enterprise_companies"
            referencedColumns: ["id"]
          },
        ]
      }
      enterprise_invites: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          company_id: string
          created_at: string
          crm_access_enabled: boolean
          department: string
          email: string
          expires_at: string
          id: string
          invited_by: string
          job_title: string
          module_permissions: NonNullable<Json>
          role: Database["public"]["Enums"]["enterprise_role"]
          status: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          company_id: string
          created_at?: string
          crm_access_enabled?: boolean
          department?: string
          email: string
          expires_at?: string
          id?: string
          invited_by: string
          job_title?: string
          module_permissions?: NonNullable<Json>
          role?: Database["public"]["Enums"]["enterprise_role"]
          status?: string
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          company_id?: string
          created_at?: string
          crm_access_enabled?: boolean
          department?: string
          email?: string
          expires_at?: string
          id?: string
          invited_by?: string
          job_title?: string
          module_permissions?: NonNullable<Json>
          role?: Database["public"]["Enums"]["enterprise_role"]
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "enterprise_invites_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "enterprise_companies"
            referencedColumns: ["id"]
          },
        ]
      }
      enterprise_memberships: {
        Row: {
          company_id: string
          created_at: string
          crm_access_enabled: boolean
          department: string
          display_name: string
          id: string
          is_active: boolean
          job_title: string
          module_permissions: NonNullable<Json>
          revoked_at: string | null
          revoked_by: string | null
          role: Database["public"]["Enums"]["enterprise_role"]
          updated_at: string
          user_email: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          crm_access_enabled?: boolean
          department?: string
          display_name?: string
          id?: string
          is_active?: boolean
          job_title?: string
          module_permissions?: NonNullable<Json>
          revoked_at?: string | null
          revoked_by?: string | null
          role?: Database["public"]["Enums"]["enterprise_role"]
          updated_at?: string
          user_email?: string
          user_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          crm_access_enabled?: boolean
          department?: string
          display_name?: string
          id?: string
          is_active?: boolean
          job_title?: string
          module_permissions?: NonNullable<Json>
          revoked_at?: string | null
          revoked_by?: string | null
          role?: Database["public"]["Enums"]["enterprise_role"]
          updated_at?: string
          user_email?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "enterprise_memberships_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "enterprise_companies"
            referencedColumns: ["id"]
          },
        ]
      }
      enterprise_operations_items: {
        Row: {
          category: string
          company_id: string
          created_at: string
          created_by: string
          due_date: string | null
          id: string
          kind: string
          min_quantity: number
          notes: string
          partner_name: string
          quantity: number
          status: string
          title: string
          total_cents: number
          unit_price_cents: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          company_id: string
          created_at?: string
          created_by: string
          due_date?: string | null
          id?: string
          kind: string
          min_quantity?: number
          notes?: string
          partner_name?: string
          quantity?: number
          status?: string
          title: string
          total_cents?: number
          unit_price_cents?: number
          updated_at?: string
        }
        Update: {
          category?: string
          company_id?: string
          created_at?: string
          created_by?: string
          due_date?: string | null
          id?: string
          kind?: string
          min_quantity?: number
          notes?: string
          partner_name?: string
          quantity?: number
          status?: string
          title?: string
          total_cents?: number
          unit_price_cents?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "enterprise_operations_items_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "enterprise_companies"
            referencedColumns: ["id"]
          },
        ]
      }
      pix_payment_orders: {
        Row: {
          amount_brl: number
          approved_at: string | null
          approved_by: string | null
          brcode: string
          created_at: string
          cycle: string
          environment: string
          id: string
          payer_note: string | null
          pix_key: string
          plan_key: string
          reported_at: string | null
          status: string
          txid: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_brl: number
          approved_at?: string | null
          approved_by?: string | null
          brcode: string
          created_at?: string
          cycle: string
          environment?: string
          id?: string
          payer_note?: string | null
          pix_key: string
          plan_key: string
          reported_at?: string | null
          status?: string
          txid: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount_brl?: number
          approved_at?: string | null
          approved_by?: string | null
          brcode?: string
          created_at?: string
          cycle?: string
          environment?: string
          id?: string
          payer_note?: string | null
          pix_key?: string
          plan_key?: string
          reported_at?: string | null
          status?: string
          txid?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          cancel_at_period_end: boolean
          created_at: string
          current_period_end: string | null
          current_period_start: string | null
          environment: string
          id: string
          paddle_customer_id: string
          paddle_subscription_id: string
          price_id: string
          product_id: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cancel_at_period_end?: boolean
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          environment?: string
          id?: string
          paddle_customer_id: string
          paddle_subscription_id: string
          price_id: string
          product_id: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          cancel_at_period_end?: boolean
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          environment?: string
          id?: string
          paddle_customer_id?: string
          paddle_subscription_id?: string
          price_id?: string
          product_id?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      enterprise_has_crm_access: {
        Args: { _company_id: string; _user_id: string }
        Returns: boolean
      }
      enterprise_has_module_access: {
        Args: { _company_id: string; _module: string; _user_id: string }
        Returns: boolean
      }
      enterprise_is_owner: {
        Args: { _company_id: string; _user_id: string }
        Returns: boolean
      }
      enterprise_is_site_admin: { Args: { _user_id: string }; Returns: boolean }
      has_active_subscription: {
        Args: { check_env?: string; user_uuid: string }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "owner" | "admin" | "user"
      enterprise_role: "owner" | "admin" | "manager" | "employee" | "user"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["owner", "admin", "user"],
      enterprise_role: ["owner", "admin", "manager", "employee", "user"],
    },
  },
} as const
