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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      app_settings: {
        Row: {
          key: string
          updated_at: string
          value: number
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value: number
        }
        Update: {
          key?: string
          updated_at?: string
          value?: number
        }
        Relationships: []
      }
      attendance: {
        Row: {
          event_id: string
          id: string
          points_awarded: number
          scanned_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          event_id: string
          id?: string
          points_awarded?: number
          scanned_at?: string
          user_id: string
        }
        Update: {
          event_id?: string
          id?: string
          points_awarded?: number
          scanned_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      donation_settings: {
        Row: {
          created_at: string | null
          id: string
          key: string
          updated_at: string | null
          value: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          key: string
          updated_at?: string | null
          value?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          key?: string
          updated_at?: string | null
          value?: string | null
        }
        Relationships: []
      }
      event_position_pricing: {
        Row: {
          created_at: string | null
          description: string | null
          event_id: string
          id: string
          is_active: boolean | null
          max_slots: number | null
          position: string
          price: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          description?: string | null
          event_id: string
          id?: string
          is_active?: boolean | null
          max_slots?: number | null
          position: string
          price?: number
        }
        Update: {
          created_at?: string | null
          description?: string | null
          event_id?: string
          id?: string
          is_active?: boolean | null
          max_slots?: number | null
          position?: string
          price?: number
        }
        Relationships: [
          {
            foreignKeyName: "event_position_pricing_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      event_types: {
        Row: {
          created_at: string
          default_registration_type: string
          is_active: boolean
          label: string
          sort_order: number
          updated_at: string
          value: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          default_registration_type?: string
          is_active?: boolean
          label: string
          sort_order?: number
          updated_at?: string
          value: string
        }
        Update: {
          created_at?: string
          default_registration_type?: string
          is_active?: boolean
          label?: string
          sort_order?: number
          updated_at?: string
          value?: string
        }
        Relationships: []
      }
      events: {
        Row: {
          allow_group_registration: boolean
          city: string | null
          created_at: string
          created_by: string | null
          description: string | null
          ends_at: string | null
          episode_count: number
          episode_youtube_urls: NonNullable<Json>
          event_type: string | null
          gender: Database["public"]["Enums"]["event_gender"]
          google_pixel_id: string | null
          group_link: string | null
          id: string
          is_online: boolean
          is_pinned: boolean
          is_recurring: boolean
          max_infaq: number | null
          max_participants: number | null
          min_infaq: number | null
          payment_category_id: string | null
          points_reward: number
          poster_url: string | null
          price: number | null
          program_id: string | null
          qr_token: string
          qris_method_id: string | null
          recurring_days: number[]
          recurring_end_time: string | null
          recurring_start_time: string | null
          recurring_until: string | null
          registration_link: string | null
          registration_type: string | null
          speaker: string | null
          starts_at: string
          status: Database["public"]["Enums"]["event_status"]
          success_message: string | null
          title: string
          updated_at: string
          venue: string
          youtube_url: string | null
        }
        ComputedFields: never
        Insert: {
          allow_group_registration?: boolean
          city?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          ends_at?: string | null
          episode_count?: number
          episode_youtube_urls?: NonNullable<Json>
          event_type?: string | null
          gender?: Database["public"]["Enums"]["event_gender"]
          google_pixel_id?: string | null
          group_link?: string | null
          id?: string
          is_online?: boolean
          is_pinned?: boolean
          is_recurring?: boolean
          max_infaq?: number | null
          max_participants?: number | null
          min_infaq?: number | null
          payment_category_id?: string | null
          points_reward?: number
          poster_url?: string | null
          price?: number | null
          program_id?: string | null
          qr_token?: string
          qris_method_id?: string | null
          recurring_days?: number[]
          recurring_end_time?: string | null
          recurring_start_time?: string | null
          recurring_until?: string | null
          registration_link?: string | null
          registration_type?: string | null
          speaker?: string | null
          starts_at: string
          status?: Database["public"]["Enums"]["event_status"]
          success_message?: string | null
          title: string
          updated_at?: string
          venue: string
          youtube_url?: string | null
        }
        Update: {
          allow_group_registration?: boolean
          city?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          ends_at?: string | null
          episode_count?: number
          episode_youtube_urls?: NonNullable<Json>
          event_type?: string | null
          gender?: Database["public"]["Enums"]["event_gender"]
          google_pixel_id?: string | null
          group_link?: string | null
          id?: string
          is_online?: boolean
          is_pinned?: boolean
          is_recurring?: boolean
          max_infaq?: number | null
          max_participants?: number | null
          min_infaq?: number | null
          payment_category_id?: string | null
          points_reward?: number
          poster_url?: string | null
          price?: number | null
          program_id?: string | null
          qr_token?: string
          qris_method_id?: string | null
          recurring_days?: number[]
          recurring_end_time?: string | null
          recurring_start_time?: string | null
          recurring_until?: string | null
          registration_link?: string | null
          registration_type?: string | null
          speaker?: string | null
          starts_at?: string
          status?: Database["public"]["Enums"]["event_status"]
          success_message?: string | null
          title?: string
          updated_at?: string
          venue?: string
          youtube_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "events_payment_category_id_fkey"
            columns: ["payment_category_id"]
            isOneToOne: false
            referencedRelation: "payment_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "programs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_qris_method_id_fkey"
            columns: ["qris_method_id"]
            isOneToOne: false
            referencedRelation: "qris_methods"
            referencedColumns: ["id"]
          },
        ]
      }
      hero_slides: {
        Row: {
          created_at: string
          cta_href: string | null
          cta_label: string | null
          id: string
          image_url: string
          is_active: boolean
          sort_order: number
          subtitle: string | null
          title: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          cta_href?: string | null
          cta_label?: string | null
          id?: string
          image_url: string
          is_active?: boolean
          sort_order?: number
          subtitle?: string | null
          title?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          cta_href?: string | null
          cta_label?: string | null
          id?: string
          image_url?: string
          is_active?: boolean
          sort_order?: number
          subtitle?: string | null
          title?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      login_events: {
        Row: {
          created_at: string
          id: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "login_events_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      password_resets: {
        Row: {
          created_at: string
          delivered: boolean
          delivery_error: string | null
          id: string
          message: string | null
          phone: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          delivered?: boolean
          delivery_error?: string | null
          id?: string
          message?: string | null
          phone: string
          user_id: string
        }
        Update: {
          created_at?: string
          delivered?: boolean
          delivery_error?: string | null
          id?: string
          message?: string | null
          phone?: string
          user_id?: string
        }
        Relationships: []
      }
      payment_categories: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          is_system: boolean
          name: string
          order_index: number
          slug: string
          updated_at: string
          whatsapp_number: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          is_system?: boolean
          name: string
          order_index?: number
          slug: string
          updated_at?: string
          whatsapp_number?: string | null
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          is_system?: boolean
          name?: string
          order_index?: number
          slug?: string
          updated_at?: string
          whatsapp_number?: string | null
        }
        Relationships: []
      }
      payment_methods: {
        Row: {
          account_name: string | null
          account_number: string | null
          bank_name: string | null
          created_at: string | null
          description: string | null
          id: string
          is_active: boolean | null
          name: string
          order: number | null
          qr_url: string | null
          type: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          account_name?: string | null
          account_number?: string | null
          bank_name?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          order?: number | null
          qr_url?: string | null
          type: string
          updated_at?: string | null
        }
        Update: {
          account_name?: string | null
          account_number?: string | null
          bank_name?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          order?: number | null
          qr_url?: string | null
          type?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      point_transactions: {
        Row: {
          amount: number
          created_at: string
          id: string
          reason: string
          ref_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          id?: string
          reason: string
          ref_id?: string | null
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          reason?: string
          ref_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "point_transactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          address: string | null
          age: number | null
          app_role: Database["public"]["Enums"]["app_role"] | null
          avatar_url: string | null
          birth_date: string | null
          bonus_awarded: boolean
          city: string | null
          country_code: string | null
          country_name: string | null
          created_at: string
          district_code: string | null
          district_name: string | null
          email: string | null
          full_name: string | null
          gender: Database["public"]["Enums"]["gender"] | null
          hobi: string | null
          id: string
          instansi: string | null
          is_complete: boolean
          occupation: string | null
          phone: string
          points: number
          province_code: string | null
          province_name: string | null
          regency_code: string | null
          regency_name: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          age?: number | null
          app_role?: Database["public"]["Enums"]["app_role"] | null
          avatar_url?: string | null
          birth_date?: string | null
          bonus_awarded?: boolean
          city?: string | null
          country_code?: string | null
          country_name?: string | null
          created_at?: string
          district_code?: string | null
          district_name?: string | null
          email?: string | null
          full_name?: string | null
          gender?: Database["public"]["Enums"]["gender"] | null
          hobi?: string | null
          id: string
          instansi?: string | null
          is_complete?: boolean
          occupation?: string | null
          phone: string
          points?: number
          province_code?: string | null
          province_name?: string | null
          regency_code?: string | null
          regency_name?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          age?: number | null
          app_role?: Database["public"]["Enums"]["app_role"] | null
          avatar_url?: string | null
          birth_date?: string | null
          bonus_awarded?: boolean
          city?: string | null
          country_code?: string | null
          country_name?: string | null
          created_at?: string
          district_code?: string | null
          district_name?: string | null
          email?: string | null
          full_name?: string | null
          gender?: Database["public"]["Enums"]["gender"] | null
          hobi?: string | null
          id?: string
          instansi?: string | null
          is_complete?: boolean
          occupation?: string | null
          phone?: string
          points?: number
          province_code?: string | null
          province_name?: string | null
          regency_code?: string | null
          regency_name?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      programs: {
        Row: {
          category: string
          code: string
          created_at: string
          description: string | null
          gender_restriction: Database["public"]["Enums"]["gender"] | null
          id: string
          name: string
          qr_token: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          code: string
          created_at?: string
          description?: string | null
          gender_restriction?: Database["public"]["Enums"]["gender"] | null
          id?: string
          name: string
          qr_token?: string
          updated_at?: string
        }
        Update: {
          category?: string
          code?: string
          created_at?: string
          description?: string | null
          gender_restriction?: Database["public"]["Enums"]["gender"] | null
          id?: string
          name?: string
          qr_token?: string
          updated_at?: string
        }
        Relationships: []
      }
      qris_methods: {
        Row: {
          category: string
          category_id: string | null
          created_at: string | null
          description: string | null
          id: string
          is_active: boolean | null
          name: string
          order_index: number | null
          qr_url: string
          updated_at: string | null
          whatsapp_number: string | null
        }
        ComputedFields: never
        Insert: {
          category: string
          category_id?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          order_index?: number | null
          qr_url: string
          updated_at?: string | null
          whatsapp_number?: string | null
        }
        Update: {
          category?: string
          category_id?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          order_index?: number | null
          qr_url?: string
          updated_at?: string | null
          whatsapp_number?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "qris_methods_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "payment_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      redemptions: {
        Row: {
          cost_points: number
          created_at: string
          id: string
          reward_id: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cost_points: number
          created_at?: string
          id?: string
          reward_id: string
          status?: string
          user_id: string
        }
        Update: {
          cost_points?: number
          created_at?: string
          id?: string
          reward_id?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "redemptions_reward_id_fkey"
            columns: ["reward_id"]
            isOneToOne: false
            referencedRelation: "rewards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "redemptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      registrations: {
        Row: {
          amount_paid: number | null
          attendance_mode: string | null
          created_at: string
          donor_message: string | null
          event_id: string
          guest_gender: string | null
          guest_name: string | null
          guest_phone: string | null
          id: string
          paid_at: string | null
          payment_proof_url: string | null
          payment_status: string | null
          position: string | null
          registered_by: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount_paid?: number | null
          attendance_mode?: string | null
          created_at?: string
          donor_message?: string | null
          event_id: string
          guest_gender?: string | null
          guest_name?: string | null
          guest_phone?: string | null
          id?: string
          paid_at?: string | null
          payment_proof_url?: string | null
          payment_status?: string | null
          position?: string | null
          registered_by?: string | null
          user_id?: string | null
        }
        Update: {
          amount_paid?: number | null
          attendance_mode?: string | null
          created_at?: string
          donor_message?: string | null
          event_id?: string
          guest_gender?: string | null
          guest_name?: string | null
          guest_phone?: string | null
          id?: string
          paid_at?: string | null
          payment_proof_url?: string | null
          payment_status?: string | null
          position?: string | null
          registered_by?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "registrations_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "registrations_registered_by_fkey"
            columns: ["registered_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "registrations_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      rewards: {
        Row: {
          cost_points: number
          created_at: string
          description: string | null
          id: string
          image_url: string | null
          is_active: boolean
          name: string
          stock: number
        }
        ComputedFields: never
        Insert: {
          cost_points: number
          created_at?: string
          description?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          name: string
          stock?: number
        }
        Update: {
          cost_points?: number
          created_at?: string
          description?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          name?: string
          stock?: number
        }
        Relationships: []
      }
      sheet_sync_config: {
        Row: {
          id: number
          last_error: string | null
          last_synced_at: string | null
          spreadsheet_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: number
          last_error?: string | null
          last_synced_at?: string | null
          spreadsheet_id?: string | null
          updated_at?: string
        }
        Update: {
          id?: number
          last_error?: string | null
          last_synced_at?: string | null
          spreadsheet_id?: string | null
          updated_at?: string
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
      staff_payment_queue: {
        Row: {
          amount_paid: number | null
          created_at: string | null
          donor_message: string | null
          event_id: string | null
          event_title: string | null
          guest_gender: string | null
          guest_name: string | null
          guest_phone: string | null
          id: string | null
          paid_at: string | null
          payment_proof_url: string | null
          payment_status: string | null
          position: string | null
          profile_city: string | null
          profile_email: string | null
          profile_full_name: string | null
          profile_gender: Database["public"]["Enums"]["gender"] | null
          profile_phone: string | null
          registered_by: string | null
          user_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "registrations_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "registrations_registered_by_fkey"
            columns: ["registered_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "registrations_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_redemption_queue: {
        Row: {
          cost_points: number | null
          created_at: string | null
          id: string | null
          profile_full_name: string | null
          profile_phone: string | null
          reward_id: string | null
          reward_name: string | null
          status: string | null
          user_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "redemptions_reward_id_fkey"
            columns: ["reward_id"]
            isOneToOne: false
            referencedRelation: "rewards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "redemptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      admin_get_event_qr: { Args: { _id: string }; Returns: string }
      admin_get_program_qr: { Args: { _id: string }; Returns: string }
      admin_set_user_role: {
        Args: { _role: string; _user_id: string }
        Returns: undefined
      }
      archive_old_events: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      can_access_staff_tools: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      check_is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      event_position_count: {
        Args: { _event_id: string; _position: string }
        Returns: number
      }
      event_registration_count: { Args: { _event_id: string }; Returns: number }
      find_active_event_by_program_token: {
        Args: { _token: string }
        Returns: string
      }
      get_event_donors: {
        Args: { _event_id: string }
        Returns: {
          amount_paid: number
          donor_message: string
          full_name: string
          id: string
          paid_at: string
        }[]
      }
      has_role:
        | {
            Args: {
              _role: Database["public"]["Enums"]["app_role"]
              _user_id: string
            }
            Returns: boolean
          }
        | {
            Args: {
              _role: Database["public"]["Enums"]["app_role"]
              _user_id: string
            }
            Returns: boolean
          }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      record_attendance: {
        Args: { _event_id: string; _token: string }
        Returns: string
      }
      staff_clear_payment_proof: {
        Args: { _registration_id: string }
        Returns: undefined
      }
      staff_record_attendance: {
        Args: { _event_id: string; _user_id: string }
        Returns: string
      }
      staff_update_payment: {
        Args: { _registration_id: string; _status: string }
        Returns: undefined
      }
      staff_update_redemption: {
        Args: { _redemption_id: string; _status: string }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user" | "staff" | "cashier"
      event_gender: "ALL" | "L" | "P"
      event_status: "active" | "finished" | "archived"
      gender: "L" | "P"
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
      app_role: ["admin", "moderator", "user", "staff", "cashier"],
      event_gender: ["ALL", "L", "P"],
      event_status: ["active", "finished", "archived"],
      gender: ["L", "P"],
    },
  },
} as const
