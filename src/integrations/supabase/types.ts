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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      admin_activity: {
        Row: {
          action: string
          actor_discord_id: string | null
          actor_id: string | null
          created_at: string
          id: string
          metadata: NonNullable<Json>
          target_id: string | null
          target_type: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_discord_id?: string | null
          actor_id?: string | null
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          target_id?: string | null
          target_type?: string | null
        }
        Update: {
          action?: string
          actor_discord_id?: string | null
          actor_id?: string | null
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          target_id?: string | null
          target_type?: string | null
        }
        Relationships: []
      }
      audit_logs: {
        Row: {
          actor_id: string | null
          created_at: string
          event_type: string
          id: string
          ip_address: string | null
          metadata: NonNullable<Json>
          result: string
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          event_type: string
          id?: string
          ip_address?: string | null
          metadata?: NonNullable<Json>
          result?: string
          user_agent?: string | null
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          event_type?: string
          id?: string
          ip_address?: string | null
          metadata?: NonNullable<Json>
          result?: string
          user_agent?: string | null
        }
        Relationships: []
      }
      bot_events: {
        Row: {
          attempts: number
          channel: string
          claimed_by: string | null
          claimed_until: string | null
          created_at: string
          dedupe_key: string | null
          delivered_at: string | null
          discord_message_id: string | null
          event_type: string
          id: string
          last_error: string | null
          next_attempt_at: string
          payload: NonNullable<Json>
          status: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          channel: string
          claimed_by?: string | null
          claimed_until?: string | null
          created_at?: string
          dedupe_key?: string | null
          delivered_at?: string | null
          discord_message_id?: string | null
          event_type: string
          id?: string
          last_error?: string | null
          next_attempt_at?: string
          payload?: NonNullable<Json>
          status?: string
        }
        Update: {
          attempts?: number
          channel?: string
          claimed_by?: string | null
          claimed_until?: string | null
          created_at?: string
          dedupe_key?: string | null
          delivered_at?: string | null
          discord_message_id?: string | null
          event_type?: string
          id?: string
          last_error?: string | null
          next_attempt_at?: string
          payload?: NonNullable<Json>
          status?: string
        }
        Relationships: []
      }
      bot_request_nonces: {
        Row: {
          created_at: string
          nonce: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          nonce: string
        }
        Update: {
          created_at?: string
          nonce?: string
        }
        Relationships: []
      }
      bot_settings: {
        Row: {
          admin_channel_id: string
          authorized_role_ids: string[]
          bot_avatar_url: string | null
          bot_guild_count: number | null
          bot_latency_ms: number | null
          bot_name: string
          bot_user: string | null
          bot_version: string | null
          fraud_channel_id: string
          guild_id: string
          guild_name: string
          id: boolean
          last_delivery_at: string | null
          last_heartbeat_at: string | null
          login_channel_id: string
          payment_channel_id: string
          support_channel_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_channel_id?: string
          authorized_role_ids?: string[]
          bot_avatar_url?: string | null
          bot_guild_count?: number | null
          bot_latency_ms?: number | null
          bot_name?: string
          bot_user?: string | null
          bot_version?: string | null
          fraud_channel_id?: string
          guild_id?: string
          guild_name?: string
          id?: boolean
          last_delivery_at?: string | null
          last_heartbeat_at?: string | null
          login_channel_id?: string
          payment_channel_id?: string
          support_channel_id?: string
          updated_at?: string
        }
        Update: {
          admin_channel_id?: string
          authorized_role_ids?: string[]
          bot_avatar_url?: string | null
          bot_guild_count?: number | null
          bot_latency_ms?: number | null
          bot_name?: string
          bot_user?: string | null
          bot_version?: string | null
          fraud_channel_id?: string
          guild_id?: string
          guild_name?: string
          id?: boolean
          last_delivery_at?: string | null
          last_heartbeat_at?: string | null
          login_channel_id?: string
          payment_channel_id?: string
          support_channel_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      categories: {
        Row: {
          created_at: string
          description: string
          id: string
          name: string
          slug: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string
          id?: string
          name: string
          slug: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          name?: string
          slug?: string
          sort_order?: number
        }
        Relationships: []
      }
      digital_deliveries: {
        Row: {
          created_at: string
          delivered_at: string | null
          delivered_by: string | null
          delivery_method: string
          file_path: string | null
          id: string
          instructions: string
          license_key: string | null
          order_id: string
          order_item_id: string
          product_id: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          delivered_at?: string | null
          delivered_by?: string | null
          delivery_method?: string
          file_path?: string | null
          id?: string
          instructions?: string
          license_key?: string | null
          order_id: string
          order_item_id: string
          product_id?: string | null
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          delivered_at?: string | null
          delivered_by?: string | null
          delivery_method?: string
          file_path?: string | null
          id?: string
          instructions?: string
          license_key?: string | null
          order_id?: string
          order_item_id?: string
          product_id?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "digital_deliveries_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "digital_deliveries_order_item_id_fkey"
            columns: ["order_item_id"]
            isOneToOne: false
            referencedRelation: "order_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "digital_deliveries_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      faqs: {
        Row: {
          answer: string
          created_at: string
          id: string
          question: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          answer: string
          created_at?: string
          id?: string
          question: string
          sort_order?: number
        }
        Update: {
          answer?: string
          created_at?: string
          id?: string
          question?: string
          sort_order?: number
        }
        Relationships: []
      }
      fraud_alerts: {
        Row: {
          created_at: string
          handled_at: string | null
          handled_by: string | null
          handled_by_discord_id: string | null
          id: string
          metadata: NonNullable<Json>
          order_id: string | null
          reason: string
          recommended_steps: string
          severity: string
          status: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          handled_at?: string | null
          handled_by?: string | null
          handled_by_discord_id?: string | null
          id?: string
          metadata?: NonNullable<Json>
          order_id?: string | null
          reason: string
          recommended_steps?: string
          severity: string
          status?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          handled_at?: string | null
          handled_by?: string | null
          handled_by_discord_id?: string | null
          id?: string
          metadata?: NonNullable<Json>
          order_id?: string | null
          reason?: string
          recommended_steps?: string
          severity?: string
          status?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fraud_alerts_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      gamepass_claims: {
        Row: {
          created_at: string
          gamepass_id: number
          order_item_id: string
          roblox_user_id: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          gamepass_id: number
          order_item_id: string
          roblox_user_id: number
        }
        Update: {
          created_at?: string
          gamepass_id?: number
          order_item_id?: string
          roblox_user_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "gamepass_claims_order_item_id_fkey"
            columns: ["order_item_id"]
            isOneToOne: false
            referencedRelation: "order_items"
            referencedColumns: ["id"]
          },
        ]
      }
      license_keys: {
        Row: {
          assigned_at: string | null
          assigned_order_item_id: string | null
          created_at: string
          id: string
          key_value: string
          product_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_at?: string | null
          assigned_order_item_id?: string | null
          created_at?: string
          id?: string
          key_value: string
          product_id: string
        }
        Update: {
          assigned_at?: string | null
          assigned_order_item_id?: string | null
          created_at?: string
          id?: string
          key_value?: string
          product_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "license_keys_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          gamepass_id: number | null
          gamepass_url: string | null
          id: string
          order_id: string
          paid_at: string | null
          product_id: string | null
          product_name: string
          quantity: number
          robux_price: number | null
          unit_price_cents: number
        }
        ComputedFields: never
        Insert: {
          gamepass_id?: number | null
          gamepass_url?: string | null
          id?: string
          order_id: string
          paid_at?: string | null
          product_id?: string | null
          product_name: string
          quantity?: number
          robux_price?: number | null
          unit_price_cents: number
        }
        Update: {
          gamepass_id?: number | null
          gamepass_url?: string | null
          id?: string
          order_id?: string
          paid_at?: string | null
          product_id?: string | null
          product_name?: string
          quantity?: number
          robux_price?: number | null
          unit_price_cents?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          created_at: string
          currency: string
          customer_email: string
          id: string
          order_number: string
          roblox_user_id: number | null
          roblox_username: string | null
          status: string
          total_cents: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          currency?: string
          customer_email?: string
          id?: string
          order_number?: string
          roblox_user_id?: number | null
          roblox_username?: string | null
          status?: string
          total_cents: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          currency?: string
          customer_email?: string
          id?: string
          order_number?: string
          roblox_user_id?: number | null
          roblox_username?: string | null
          status?: string
          total_cents?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      payment_settings: {
        Row: {
          enabled: boolean
          mode: string
          provider: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          enabled?: boolean
          mode?: string
          provider: string
          updated_at?: string
        }
        Update: {
          enabled?: boolean
          mode?: string
          provider?: string
          updated_at?: string
        }
        Relationships: []
      }
      payments: {
        Row: {
          amount_cents: number
          created_at: string
          currency: string
          id: string
          order_id: string
          provider: string
          status: string
          transaction_ref: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          created_at?: string
          currency?: string
          id?: string
          order_id: string
          provider: string
          status?: string
          transaction_ref?: string | null
          updated_at?: string
        }
        Update: {
          amount_cents?: number
          created_at?: string
          currency?: string
          id?: string
          order_id?: string
          provider?: string
          status?: string
          transaction_ref?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      product_delivery: {
        Row: {
          delivery_method: string
          delivery_type: string
          file_path: string | null
          instructions: string
          product_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          delivery_method?: string
          delivery_type?: string
          file_path?: string | null
          instructions?: string
          product_id: string
          updated_at?: string
        }
        Update: {
          delivery_method?: string
          delivery_type?: string
          file_path?: string | null
          instructions?: string
          product_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_delivery_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: true
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          category_id: string | null
          created_at: string
          currency: string
          description: string
          gamepass_id: number | null
          gamepass_url: string | null
          id: string
          image_url: string | null
          is_featured: boolean
          is_published: boolean
          name: string
          price_cents: number
          short_description: string
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category_id?: string | null
          created_at?: string
          currency?: string
          description?: string
          gamepass_id?: number | null
          gamepass_url?: string | null
          id?: string
          image_url?: string | null
          is_featured?: boolean
          is_published?: boolean
          name: string
          price_cents: number
          short_description?: string
          slug: string
          updated_at?: string
        }
        Update: {
          category_id?: string | null
          created_at?: string
          currency?: string
          description?: string
          gamepass_id?: number | null
          gamepass_url?: string | null
          id?: string
          image_url?: string | null
          is_featured?: boolean
          is_published?: boolean
          name?: string
          price_cents?: number
          short_description?: string
          slug?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string
          id: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      store_settings: {
        Row: {
          about: string
          accent_color: string
          announcement: string
          announcement_enabled: boolean
          default_currency: string
          hero_subtitle: string
          hero_title: string
          id: boolean
          logo_url: string | null
          maintenance_mode: boolean
          social_links: NonNullable<Json>
          store_name: string
          support_email: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          about?: string
          accent_color?: string
          announcement?: string
          announcement_enabled?: boolean
          default_currency?: string
          hero_subtitle?: string
          hero_title?: string
          id?: boolean
          logo_url?: string | null
          maintenance_mode?: boolean
          social_links?: NonNullable<Json>
          store_name?: string
          support_email?: string
          updated_at?: string
        }
        Update: {
          about?: string
          accent_color?: string
          announcement?: string
          announcement_enabled?: boolean
          default_currency?: string
          hero_subtitle?: string
          hero_title?: string
          id?: boolean
          logo_url?: string | null
          maintenance_mode?: boolean
          social_links?: NonNullable<Json>
          store_name?: string
          support_email?: string
          updated_at?: string
        }
        Relationships: []
      }
      support_messages: {
        Row: {
          author_id: string
          body: string
          created_at: string
          id: string
          is_staff_reply: boolean
          ticket_id: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string
          body: string
          created_at?: string
          id?: string
          is_staff_reply?: boolean
          ticket_id: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          is_staff_reply?: boolean
          ticket_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_messages_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "support_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      support_tickets: {
        Row: {
          assigned_to: string | null
          category: string
          created_at: string
          id: string
          priority: string
          status: string
          subject: string
          ticket_number: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          category?: string
          created_at?: string
          id?: string
          priority?: string
          status?: string
          subject: string
          ticket_number?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          assigned_to?: string | null
          category?: string
          created_at?: string
          id?: string
          priority?: string
          status?: string
          subject?: string
          ticket_number?: string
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
      admin_dashboard_stats: { Args: Record<PropertyKey, never>; Returns: Json }
      claim_bot_events: {
        Args: { _lease_seconds: number; _limit: number; _worker: string }
        Returns: {
          attempts: number
          channel: string
          claimed_by: string | null
          claimed_until: string | null
          created_at: string
          dedupe_key: string | null
          delivered_at: string | null
          discord_message_id: string | null
          event_type: string
          id: string
          last_error: string | null
          next_attempt_at: string
          payload: NonNullable<Json>
          status: string
        }[]
        SetofOptions: {
          from: "*"
          to: "bot_events"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_admin: { Args: { _user_id: string }; Returns: boolean }
      is_staff: { Args: { _user_id: string }; Returns: boolean }
    }
    Enums: {
      app_role: "owner" | "administrator" | "moderator" | "support" | "customer"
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
      app_role: ["owner", "administrator", "moderator", "support", "customer"],
    },
  },
} as const
