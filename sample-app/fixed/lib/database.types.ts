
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
            "bookings": {
                  Row: {
                    "access_token": string,"confirmation_sent_at": string | null,"created_at": string,"customer_email": string | null,"customer_id": string | null,"customer_name": string,"customer_phone": string,"deposit": number | null,"ends_at": string,"id": string,"note": string | null,"paid_at": string | null,"price": number,"service_id": string,"staff_id": string,"starts_at": string,"status": string,"stripe_payment_id": string | null,"stripe_session_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "access_token"?: string,"confirmation_sent_at"?: string | null,"created_at"?: string,"customer_email"?: string | null,"customer_id"?: string | null,"customer_name": string,"customer_phone": string,"deposit"?: number | null,"ends_at": string,"id"?: string,"note"?: string | null,"paid_at"?: string | null,"price": number,"service_id": string,"staff_id": string,"starts_at": string,"status"?: string,"stripe_payment_id"?: string | null,"stripe_session_id"?: string | null
                  }
                  Update: {
                    "access_token"?: string,"confirmation_sent_at"?: string | null,"created_at"?: string,"customer_email"?: string | null,"customer_id"?: string | null,"customer_name"?: string,"customer_phone"?: string,"deposit"?: number | null,"ends_at"?: string,"id"?: string,"note"?: string | null,"paid_at"?: string | null,"price"?: number,"service_id"?: string,"staff_id"?: string,"starts_at"?: string,"status"?: string,"stripe_payment_id"?: string | null,"stripe_session_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "bookings_service_id_fkey"
      columns: ["service_id"]
isOneToOne: false
      referencedRelation: "services"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bookings_staff_id_fkey"
      columns: ["staff_id"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id"]
    }
                  ]
                },"customer_notes": {
                  Row: {
                    "author_id": string | null,"author_name": string,"body": string,"created_at": string,"id": string,"phone_key": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id"?: string | null,"author_name": string,"body": string,"created_at"?: string,"id"?: string,"phone_key": string
                  }
                  Update: {
                    "author_id"?: string | null,"author_name"?: string,"body"?: string,"created_at"?: string,"id"?: string,"phone_key"?: string
                  }
                  Relationships: [
                    
                  ]
                },"reviews": {
                  Row: {
                    "active": boolean,"author_name": string,"body": string,"booking_id": string,"created_at": string,"id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"author_name": string,"body": string,"booking_id": string,"created_at"?: string,"id"?: string
                  }
                  Update: {
                    "active"?: boolean,"author_name"?: string,"body"?: string,"booking_id"?: string,"created_at"?: string,"id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reviews_booking_id_fkey"
      columns: ["booking_id"]
isOneToOne: true
      referencedRelation: "bookings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reviews_booking_id_fkey"
      columns: ["booking_id"]
isOneToOne: true
      referencedRelation: "upcoming_appointments"
      referencedColumns: ["id"]
    }
                  ]
                },"services": {
                  Row: {
                    "active": boolean,"category": string,"description": string,"duration_minutes": number,"id": string,"name": string,"photo_url": string,"price": number,"slug": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"category": string,"description"?: string,"duration_minutes": number,"id"?: string,"name": string,"photo_url": string,"price": number,"slug": string,"sort_order"?: number
                  }
                  Update: {
                    "active"?: boolean,"category"?: string,"description"?: string,"duration_minutes"?: number,"id"?: string,"name"?: string,"photo_url"?: string,"price"?: number,"slug"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    
                  ]
                },"staff": {
                  Row: {
                    "active": boolean,"id": string,"name": string,"photo_url": string | null,"role": string,"slug": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"id"?: string,"name": string,"photo_url"?: string | null,"role"?: string,"slug": string,"sort_order"?: number
                  }
                  Update: {
                    "active"?: boolean,"id"?: string,"name"?: string,"photo_url"?: string | null,"role"?: string,"slug"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    
                  ]
                },"staff_hours": {
                  Row: {
                    "ends": string,"id": string,"staff_id": string,"starts": string,"weekday": number
                  }
                  ComputedFields: never
                  Insert: {
                    "ends": string,"id"?: string,"staff_id": string,"starts": string,"weekday": number
                  }
                  Update: {
                    "ends"?: string,"id"?: string,"staff_id"?: string,"starts"?: string,"weekday"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "staff_hours_staff_id_fkey"
      columns: ["staff_id"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id"]
    }
                  ]
                },"staff_services": {
                  Row: {
                    "service_id": string,"staff_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "service_id": string,"staff_id": string
                  }
                  Update: {
                    "service_id"?: string,"staff_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "staff_services_service_id_fkey"
      columns: ["service_id"]
isOneToOne: false
      referencedRelation: "services"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "staff_services_staff_id_fkey"
      columns: ["staff_id"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id"]
    }
                  ]
                },"studio_settings": {
                  Row: {
                    "address": string | null,"currency": string,"deposit_percent": number,"email": string | null,"id": boolean,"instagram": string | null,"max_days_ahead": number,"min_notice_minutes": number,"name": string,"phone": string | null,"slot_minutes": number,"timezone": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"currency"?: string,"deposit_percent"?: number,"email"?: string | null,"id"?: boolean,"instagram"?: string | null,"max_days_ahead"?: number,"min_notice_minutes"?: number,"name": string,"phone"?: string | null,"slot_minutes"?: number,"timezone"?: string
                  }
                  Update: {
                    "address"?: string | null,"currency"?: string,"deposit_percent"?: number,"email"?: string | null,"id"?: boolean,"instagram"?: string | null,"max_days_ahead"?: number,"min_notice_minutes"?: number,"name"?: string,"phone"?: string | null,"slot_minutes"?: number,"timezone"?: string
                  }
                  Relationships: [
                    
                  ]
                },"team_logins": {
                  Row: {
                    "email": string,"role": string,"staff_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "email": string,"role"?: string,"staff_id"?: string | null
                  }
                  Update: {
                    "email"?: string,"role"?: string,"staff_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "team_logins_staff_id_fkey"
      columns: ["staff_id"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id"]
    }
                  ]
                },"time_off": {
                  Row: {
                    "ends_at": string,"id": string,"note": string | null,"staff_id": string,"starts_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ends_at": string,"id"?: string,"note"?: string | null,"staff_id": string,"starts_at": string
                  }
                  Update: {
                    "ends_at"?: string,"id"?: string,"note"?: string | null,"staff_id"?: string,"starts_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "time_off_staff_id_fkey"
      columns: ["staff_id"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "upcoming_appointments": {
                  Row: {
                    "customer_email": string | null,"customer_name": string,"customer_phone": string,"deposit": number | null,"deposit_status": string | null,"id": string,"note": string | null,"price": number,"service": string,"until": string | null,"when": string | null,"with": string
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                }
          }
          Functions: {
            "add_customer_note":
{ Args: { "p_body": string,"p_booking": string }; Returns: boolean
                           },
"available_days":
{ Args: { "p_service_id": string,"p_staff_id"?: string }; Returns: {
              "day": string,"slots": (string)[]
            }[]
                           },
"book_appointment":
{ Args: { "p_email"?: string,"p_name": string,"p_note"?: string,"p_phone": string,"p_service_id": string,"p_staff_id"?: string,"p_starts_at": string }; Returns: {
              "booking_id": string,"booking_token": string
            }[]
                           },
"cancel_my_booking":
{ Args: { "p_id": string }; Returns: boolean
                           },
"count_chat_question":
{ Args: { "p_visitor": string }; Returns: boolean
                           },
"customer_notes_for":
{ Args: { "p_booking": string }; Returns: {
              "author_name": string,"body": string,"can_delete": boolean,"created_at": string,"id": string
            }[]
                           },
"booking_files":
{ Args: { "p_booking": string }; Returns: {
              "mime_type": string,"name": string,"path": string
            }[]
                           },
"delete_customer_note":
{ Args: { "p_id": string }; Returns: boolean
                           },
"export_customers":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"find_customers":
{ Args: { "p_query": string }; Returns: {
              "booking_id": string,"booking_notes": (string)[],"last_visit": string,"name": string,"next_visit": string,"other_names": (string)[],"phone": string,"team_notes": (string)[],"visits": number
            }[]
                           },
"get_booking":
{ Args: { "p_id": string,"p_token"?: string }; Returns: {
              "can_change": boolean,"can_manage": boolean,"can_review": boolean,"customer_name": string,"customer_phone": string,"deposit": number,"deposit_paid": boolean,"ends_at": string,"note": string,"price": number,"review": string,"service_name": string,"service_photo_url": string,"staff_name": string,"starts_at": string,"status": string
            }[]
                           },
"latest_reviews":
{ Args: Record<PropertyKey, never>; Returns: {
              "author_name": string,"body": string,"id": string,"service_name": string,"staff_name": string
            }[]
                           },
"leave_review":
{ Args: { "p_body": string,"p_id": string,"p_name": string }; Returns: boolean
                           },
"move_booking":
{ Args: { "p_id": string,"p_starts_at": string }; Returns: undefined
                           },
"move_times":
{ Args: { "p_id": string }; Returns: {
              "day": string,"slots": (string)[]
            }[]
                           },
"my_account":
{ Args: Record<PropertyKey, never>; Returns: {
              "email": string,"role": string,"staff_name": string
            }[]
                           },
"my_bookings":
{ Args: Record<PropertyKey, never>; Returns: {
              "can_cancel": boolean,"can_review": boolean,"ends_at": string,"id": string,"price": number,"service_name": string,"service_photo_url": string,"staff_name": string,"starts_at": string,"status": string
            }[]
                           },
"revenue_by_staff":
{ Args: { "p_from": string,"p_to": string }; Returns: {
              "revenue": number,"staff_id": string,"staff_name": string,"visits": number
            }[]
                           },
"schedule":
{ Args: { "p_days"?: number,"p_from": string }; Returns: {
              "customer_name": string,"customer_phone": string,"day": string,"deposit_paid": boolean,"design_photos": number,"ends_at": string,"id": string,"kind": string,"note": string,"service_name": string,"staff_name": string,"starts_at": string,"status": string,"team_notes": (string)[]
            }[]
                           },
"visits_by_day":
{ Args: { "p_from": string,"p_to": string }; Returns: {
              "day": string,"visits": number
            }[]
                           }
          }
          Enums: {
            [_ in never]: never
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
            
          }
        }
} as const
