
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "admin_audit": {
                  Row: {
                    "action": string,"actor_user_id": string | null,"created_at": string,"detail": NonNullable<Json>,"id": number,"target_user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_user_id"?: string | null,"created_at"?: string,"detail"?: NonNullable<Json>,"id"?: never,"target_user_id"?: string | null
                  }
                  Update: {
                    "action"?: string,"actor_user_id"?: string | null,"created_at"?: string,"detail"?: NonNullable<Json>,"id"?: never,"target_user_id"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"challenges": {
                  Row: {
                    "challenger_id": string,"closed_at": string | null,"id": string,"issued_at": string,"opponent_id": string,"play_by": string,"status": Database["public"]['Enums']["challenge_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "challenger_id": string,"closed_at"?: string | null,"id"?: string,"issued_at"?: string,"opponent_id": string,"play_by": string,"status"?: Database["public"]['Enums']["challenge_status"]
                  }
                  Update: {
                    "challenger_id"?: string,"closed_at"?: string | null,"id"?: string,"issued_at"?: string,"opponent_id"?: string,"play_by"?: string,"status"?: Database["public"]['Enums']["challenge_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "challenges_challenger_id_fkey"
      columns: ["challenger_id"]
isOneToOne: false
      referencedRelation: "players"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "challenges_opponent_id_fkey"
      columns: ["opponent_id"]
isOneToOne: false
      referencedRelation: "players"
      referencedColumns: ["id"]
    }
                  ]
                },"ladder_events": {
                  Row: {
                    "challenge_id": string | null,"created_at": string,"from_position": number | null,"id": number,"match_id": string | null,"player_id": string,"reason": Database["public"]['Enums']["ladder_event_reason"],"to_position": number
                  }
                  ComputedFields: never
                  Insert: {
                    "challenge_id"?: string | null,"created_at"?: string,"from_position"?: number | null,"id"?: never,"match_id"?: string | null,"player_id": string,"reason": Database["public"]['Enums']["ladder_event_reason"],"to_position": number
                  }
                  Update: {
                    "challenge_id"?: string | null,"created_at"?: string,"from_position"?: number | null,"id"?: never,"match_id"?: string | null,"player_id"?: string,"reason"?: Database["public"]['Enums']["ladder_event_reason"],"to_position"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "ladder_events_challenge_id_fkey"
      columns: ["challenge_id"]
isOneToOne: false
      referencedRelation: "challenges"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ladder_events_match_id_fkey"
      columns: ["match_id"]
isOneToOne: false
      referencedRelation: "matches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ladder_events_player_id_fkey"
      columns: ["player_id"]
isOneToOne: false
      referencedRelation: "players"
      referencedColumns: ["id"]
    }
                  ]
                },"matches": {
                  Row: {
                    "challenge_id": string | null,"challenger_frames": number,"challenger_id": string,"confirm_by": string,"created_at": string,"id": string,"opponent_frames": number,"opponent_id": string,"played_at": string,"reported_by_staff": boolean,"reported_by_user": string | null,"resolved_at": string | null,"rules": Database["public"]['Enums']["match_rules"],"status": Database["public"]['Enums']["match_status"],"winner_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "challenge_id"?: string | null,"challenger_frames": number,"challenger_id": string,"confirm_by": string,"created_at"?: string,"id"?: string,"opponent_frames": number,"opponent_id": string,"played_at": string,"reported_by_staff"?: boolean,"reported_by_user"?: string | null,"resolved_at"?: string | null,"rules": Database["public"]['Enums']["match_rules"],"status"?: Database["public"]['Enums']["match_status"],"winner_id": string
                  }
                  Update: {
                    "challenge_id"?: string | null,"challenger_frames"?: number,"challenger_id"?: string,"confirm_by"?: string,"created_at"?: string,"id"?: string,"opponent_frames"?: number,"opponent_id"?: string,"played_at"?: string,"reported_by_staff"?: boolean,"reported_by_user"?: string | null,"resolved_at"?: string | null,"rules"?: Database["public"]['Enums']["match_rules"],"status"?: Database["public"]['Enums']["match_status"],"winner_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "matches_challenge_id_fkey"
      columns: ["challenge_id"]
isOneToOne: false
      referencedRelation: "challenges"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "matches_challenger_id_fkey"
      columns: ["challenger_id"]
isOneToOne: false
      referencedRelation: "players"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "matches_opponent_id_fkey"
      columns: ["opponent_id"]
isOneToOne: false
      referencedRelation: "players"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "matches_winner_id_fkey"
      columns: ["winner_id"]
isOneToOne: false
      referencedRelation: "players"
      referencedColumns: ["id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "attempts": number,"challenge_id": string | null,"created_at": string,"id": string,"kind": Database["public"]['Enums']["notification_kind"],"last_error": string | null,"match_id": string | null,"payload": NonNullable<Json>,"player_id": string,"send_after": string,"sent_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "attempts"?: number,"challenge_id"?: string | null,"created_at"?: string,"id"?: string,"kind": Database["public"]['Enums']["notification_kind"],"last_error"?: string | null,"match_id"?: string | null,"payload"?: NonNullable<Json>,"player_id": string,"send_after"?: string,"sent_at"?: string | null
                  }
                  Update: {
                    "attempts"?: number,"challenge_id"?: string | null,"created_at"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["notification_kind"],"last_error"?: string | null,"match_id"?: string | null,"payload"?: NonNullable<Json>,"player_id"?: string,"send_after"?: string,"sent_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_challenge_id_fkey"
      columns: ["challenge_id"]
isOneToOne: false
      referencedRelation: "challenges"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_match_id_fkey"
      columns: ["match_id"]
isOneToOne: false
      referencedRelation: "matches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_player_id_fkey"
      columns: ["player_id"]
isOneToOne: false
      referencedRelation: "players"
      referencedColumns: ["id"]
    }
                  ]
                },"players": {
                  Row: {
                    "active": boolean,"created_at": string,"display_name": string,"id": string,"kind": Database["public"]['Enums']["player_kind"],"last_match_at": string | null,"last_slipped_at": string | null,"position": number,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"display_name": string,"id"?: string,"kind": Database["public"]['Enums']["player_kind"],"last_match_at"?: string | null,"last_slipped_at"?: string | null,"position": number,"user_id"?: string | null
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"display_name"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["player_kind"],"last_match_at"?: string | null,"last_slipped_at"?: string | null,"position"?: number,"user_id"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"position_snapshots": {
                  Row: {
                    "player_id": string,"position": number,"snapshot_date": string
                  }
                  ComputedFields: never
                  Insert: {
                    "player_id": string,"position": number,"snapshot_date": string
                  }
                  Update: {
                    "player_id"?: string,"position"?: number,"snapshot_date"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "position_snapshots_player_id_fkey"
      columns: ["player_id"]
isOneToOne: false
      referencedRelation: "players"
      referencedColumns: ["id"]
    }
                  ]
                },"prize_cycles": {
                  Row: {
                    "ends_on": string | null,"id": string,"starts_on": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ends_on"?: string | null,"id"?: string,"starts_on": string
                  }
                  Update: {
                    "ends_on"?: string | null,"id"?: string,"starts_on"?: string
                  }
                  Relationships: [
                    
                  ]
                },"staff_members": {
                  Row: {
                    "created_at": string,"role": Database["public"]['Enums']["staff_role"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"role"?: Database["public"]['Enums']["staff_role"],"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"role"?: Database["public"]['Enums']["staff_role"],"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "_apply_moves":
{ Args: { "p_challenge_id": string,"p_match_id": string,"p_moves": Json,"p_reason": Database["public"]['Enums']["ladder_event_reason"] }; Returns: undefined
                           },
"_lock_ladder":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"apply_ladder_moves":
{ Args: { "p_moves": Json,"p_reason": Database["public"]['Enums']["ladder_event_reason"] }; Returns: undefined
                           },
"is_staff":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"join_ladder":
{ Args: { "p_display_name": string,"p_kind": Database["public"]['Enums']["player_kind"],"p_user_id"?: string }; Returns: string
                           },
"resolve_match":
{ Args: { "p_match_id": string,"p_moves"?: Json,"p_status": Database["public"]['Enums']["match_status"] }; Returns: undefined
                           },
"revise_settled_match":
{ Args: { "p_challenger_frames"?: number,"p_match_id": string,"p_moves"?: Json,"p_opponent_frames"?: number,"p_played_at"?: string,"p_rules"?: Database["public"]['Enums']["match_rules"],"p_void": boolean,"p_winner_id"?: string }; Returns: undefined
                           },
"set_staff_role":
{ Args: { "p_actor": string,"p_role": string,"p_target": string }; Returns: undefined
                           }
          }
          Enums: {
            "challenge_status": "open"|"played"|"forfeited"|"withdrawn","ladder_event_reason": "join"|"match"|"forfeit"|"slip"|"staff_edit","match_rules": "epa"|"international","match_status": "pending"|"confirmed"|"conceded"|"disputed"|"void","notification_kind": "result_confirm_request"|"result_confirm_reminder"|"result_auto_conceded"|"challenge_received"|"challenge_reminder"|"challenge_forfeited"|"slip_warning"|"slipped","player_kind": "self"|"managed","staff_role": "staff"|"super_admin"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "challenge_status": ["open", "played", "forfeited", "withdrawn"],"ladder_event_reason": ["join", "match", "forfeit", "slip", "staff_edit"],"match_rules": ["epa", "international"],"match_status": ["pending", "confirmed", "conceded", "disputed", "void"],"notification_kind": ["result_confirm_request", "result_confirm_reminder", "result_auto_conceded", "challenge_received", "challenge_reminder", "challenge_forfeited", "slip_warning", "slipped"],"player_kind": ["self", "managed"],"staff_role": ["staff", "super_admin"]
          }
        }
} as const
