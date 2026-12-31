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
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      admin_actions: {
        Row: {
          action_type: string
          admin_user_id: string
          created_at: string
          details: Json | null
          id: string
          target_id: string
          target_type: string
        }
        ComputedFields: never
        Insert: {
          action_type: string
          admin_user_id: string
          created_at?: string
          details?: Json | null
          id?: string
          target_id: string
          target_type: string
        }
        Update: {
          action_type?: string
          admin_user_id?: string
          created_at?: string
          details?: Json | null
          id?: string
          target_id?: string
          target_type?: string
        }
        Relationships: []
      }
      admin_settings: {
        Row: {
          key: string
          updated_at: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      app_config: {
        Row: {
          description: string | null
          key: string
          updated_at: string
          updated_by: string | null
          updated_reason: string | null
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          description?: string | null
          key: string
          updated_at?: string
          updated_by?: string | null
          updated_reason?: string | null
          value: NonNullable<Json>
        }
        Update: {
          description?: string | null
          key?: string
          updated_at?: string
          updated_by?: string | null
          updated_reason?: string | null
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      app_config_audit: {
        Row: {
          changed_at: string
          changed_by: string | null
          id: string
          key: string
          new_value: Json | null
          old_value: Json | null
          reason: string | null
        }
        ComputedFields: never
        Insert: {
          changed_at?: string
          changed_by?: string | null
          id?: string
          key: string
          new_value?: Json | null
          old_value?: Json | null
          reason?: string | null
        }
        Update: {
          changed_at?: string
          changed_by?: string | null
          id?: string
          key?: string
          new_value?: Json | null
          old_value?: Json | null
          reason?: string | null
        }
        Relationships: []
      }
      auth_rate_limits: {
        Row: {
          action: string
          attempt_count: number | null
          blocked_until: string | null
          created_at: string | null
          id: string
          identifier: string
          window_start: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          attempt_count?: number | null
          blocked_until?: string | null
          created_at?: string | null
          id?: string
          identifier: string
          window_start?: string | null
        }
        Update: {
          action?: string
          attempt_count?: number | null
          blocked_until?: string | null
          created_at?: string | null
          id?: string
          identifier?: string
          window_start?: string | null
        }
        Relationships: []
      }
      cached_photos: {
        Row: {
          cache_quality_score: number | null
          cached_url: string
          content_type: string | null
          created_at: string | null
          entity_id: string | null
          expires_at: string | null
          fetch_count: number | null
          file_size: number | null
          height: number | null
          id: string
          is_primary: boolean | null
          last_accessed_at: string | null
          max_width: number | null
          original_reference: string | null
          original_url: string | null
          quality_level: string | null
          source: string
          thumbnail_url: string | null
          updated_at: string | null
          width: number | null
        }
        ComputedFields: never
        Insert: {
          cache_quality_score?: number | null
          cached_url: string
          content_type?: string | null
          created_at?: string | null
          entity_id?: string | null
          expires_at?: string | null
          fetch_count?: number | null
          file_size?: number | null
          height?: number | null
          id?: string
          is_primary?: boolean | null
          last_accessed_at?: string | null
          max_width?: number | null
          original_reference?: string | null
          original_url?: string | null
          quality_level?: string | null
          source: string
          thumbnail_url?: string | null
          updated_at?: string | null
          width?: number | null
        }
        Update: {
          cache_quality_score?: number | null
          cached_url?: string
          content_type?: string | null
          created_at?: string | null
          entity_id?: string | null
          expires_at?: string | null
          fetch_count?: number | null
          file_size?: number | null
          height?: number | null
          id?: string
          is_primary?: boolean | null
          last_accessed_at?: string | null
          max_width?: number | null
          original_reference?: string | null
          original_url?: string | null
          quality_level?: string | null
          source?: string
          thumbnail_url?: string | null
          updated_at?: string | null
          width?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "cached_photos_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cached_photos_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "entity_stats_v2"
            referencedColumns: ["entity_id"]
          },
        ]
      }
      cached_products: {
        Row: {
          api_ref: string | null
          api_source: string
          created_at: string
          description: string | null
          id: string
          image_url: string | null
          metadata: NonNullable<Json>
          name: string
          query_id: string
          updated_at: string
          venue: string | null
        }
        ComputedFields: never
        Insert: {
          api_ref?: string | null
          api_source: string
          created_at?: string
          description?: string | null
          id?: string
          image_url?: string | null
          metadata?: NonNullable<Json>
          name: string
          query_id: string
          updated_at?: string
          venue?: string | null
        }
        Update: {
          api_ref?: string | null
          api_source?: string
          created_at?: string
          description?: string | null
          id?: string
          image_url?: string | null
          metadata?: NonNullable<Json>
          name?: string
          query_id?: string
          updated_at?: string
          venue?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cached_products_query_id_fkey"
            columns: ["query_id"]
            isOneToOne: false
            referencedRelation: "cached_queries"
            referencedColumns: ["id"]
          },
        ]
      }
      cached_queries: {
        Row: {
          created_at: string
          id: string
          last_fetched: string
          query: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          last_fetched?: string
          query: string
        }
        Update: {
          created_at?: string
          id?: string
          last_fetched?: string
          query?: string
        }
        Relationships: []
      }
      categories: {
        Row: {
          created_at: string
          description: string | null
          entity_type: Database["public"]["Enums"]["entity_type"] | null
          id: string
          name: string
          parent_id: string | null
          slug: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          entity_type?: Database["public"]["Enums"]["entity_type"] | null
          id?: string
          name: string
          parent_id?: string | null
          slug?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          entity_type?: Database["public"]["Enums"]["entity_type"] | null
          id?: string
          name?: string
          parent_id?: string | null
          slug?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      collection_entities: {
        Row: {
          collection_id: string
          created_at: string | null
          entity_id: string
          id: string
          position: number | null
        }
        ComputedFields: never
        Insert: {
          collection_id: string
          created_at?: string | null
          entity_id: string
          id?: string
          position?: number | null
        }
        Update: {
          collection_id?: string
          created_at?: string | null
          entity_id?: string
          id?: string
          position?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "collection_entities_collection_id_fkey"
            columns: ["collection_id"]
            isOneToOne: false
            referencedRelation: "entity_collections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collection_entities_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collection_entities_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "entity_stats_v2"
            referencedColumns: ["entity_id"]
          },
        ]
      }
      comment_likes: {
        Row: {
          comment_id: string
          comment_type: string
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comment_id: string
          comment_type: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          comment_id?: string
          comment_type?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      comment_mentions: {
        Row: {
          comment_id: string
          comment_type: string
          created_at: string
          id: string
          mentioned_user_id: string
          mentioner_user_id: string
        }
        ComputedFields: never
        Insert: {
          comment_id: string
          comment_type: string
          created_at?: string
          id?: string
          mentioned_user_id: string
          mentioner_user_id: string
        }
        Update: {
          comment_id?: string
          comment_type?: string
          created_at?: string
          id?: string
          mentioned_user_id?: string
          mentioner_user_id?: string
        }
        Relationships: []
      }
      content_flags: {
        Row: {
          content_id: string
          content_type: string
          created_at: string
          description: string | null
          flag_type: Database["public"]["Enums"]["flag_type"]
          flagger_user_id: string
          id: string
          moderator_id: string | null
          moderator_notes: string | null
          priority_score: number | null
          reason: string | null
          resolved_at: string | null
          status: Database["public"]["Enums"]["flag_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          content_id: string
          content_type: string
          created_at?: string
          description?: string | null
          flag_type: Database["public"]["Enums"]["flag_type"]
          flagger_user_id: string
          id?: string
          moderator_id?: string | null
          moderator_notes?: string | null
          priority_score?: number | null
          reason?: string | null
          resolved_at?: string | null
          status?: Database["public"]["Enums"]["flag_status"]
          updated_at?: string
        }
        Update: {
          content_id?: string
          content_type?: string
          created_at?: string
          description?: string | null
          flag_type?: Database["public"]["Enums"]["flag_type"]
          flagger_user_id?: string
          id?: string
          moderator_id?: string | null
          moderator_notes?: string | null
          priority_score?: number | null
          reason?: string | null
          resolved_at?: string | null
          status?: Database["public"]["Enums"]["flag_status"]
          updated_at?: string
        }
        Relationships: []
      }
      conversation_messages: {
        Row: {
          content: string
          conversation_id: string
          created_at: string
          id: string
          is_deleted: boolean
          metadata: Json | null
          role: string
        }
        ComputedFields: never
        Insert: {
          content: string
          conversation_id: string
          created_at?: string
          id?: string
          is_deleted?: boolean
          metadata?: Json | null
          role: string
        }
        Update: {
          content?: string
          conversation_id?: string
          created_at?: string
          id?: string
          is_deleted?: boolean
          metadata?: Json | null
          role?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversation_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          created_at: string
          id: string
          metadata: Json | null
          title: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          metadata?: Json | null
          title?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          metadata?: Json | null
          title?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversations_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      deleted_entities_log: {
        Row: {
          api_ref: string | null
          api_source: string | null
          id: string | null
          name: string | null
          photo_reference: string | null
          post_entity_count: number | null
          recommendation_count: number | null
          review_count: number | null
          type: Database["public"]["Enums"]["entity_type"] | null
        }
        ComputedFields: never
        Insert: {
          api_ref?: string | null
          api_source?: string | null
          id?: string | null
          name?: string | null
          photo_reference?: string | null
          post_entity_count?: number | null
          recommendation_count?: number | null
          review_count?: number | null
          type?: Database["public"]["Enums"]["entity_type"] | null
        }
        Update: {
          api_ref?: string | null
          api_source?: string | null
          id?: string | null
          name?: string | null
          photo_reference?: string | null
          post_entity_count?: number | null
          recommendation_count?: number | null
          review_count?: number | null
          type?: Database["public"]["Enums"]["entity_type"] | null
        }
        Relationships: []
      }
      duplicate_entities: {
        Row: {
          created_at: string
          detection_method: string
          entity_a_id: string
          entity_b_id: string
          id: string
          merged_at: string | null
          notes: string | null
          reported_by_user_id: string | null
          reviewed_at: string | null
          reviewed_by_admin_id: string | null
          similarity_score: number
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          detection_method?: string
          entity_a_id: string
          entity_b_id: string
          id?: string
          merged_at?: string | null
          notes?: string | null
          reported_by_user_id?: string | null
          reviewed_at?: string | null
          reviewed_by_admin_id?: string | null
          similarity_score: number
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          detection_method?: string
          entity_a_id?: string
          entity_b_id?: string
          id?: string
          merged_at?: string | null
          notes?: string | null
          reported_by_user_id?: string | null
          reviewed_at?: string | null
          reviewed_by_admin_id?: string | null
          similarity_score?: number
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      embedding_trigger_log: {
        Row: {
          content_length: number | null
          content_type: string
          created_at: string | null
          id: string
          record_id: string
          skip_reason: string | null
          skipped: boolean | null
          table_name: string
        }
        ComputedFields: never
        Insert: {
          content_length?: number | null
          content_type: string
          created_at?: string | null
          id?: string
          record_id: string
          skip_reason?: string | null
          skipped?: boolean | null
          table_name: string
        }
        Update: {
          content_length?: number | null
          content_type?: string
          created_at?: string | null
          id?: string
          record_id?: string
          skip_reason?: string | null
          skipped?: boolean | null
          table_name?: string
        }
        Relationships: []
      }
      entities: {
        Row: {
          about_source: string | null
          about_updated_at: string | null
          ai_dynamic_review_summary: string | null
          ai_dynamic_review_summary_last_generated_at: string | null
          ai_dynamic_review_summary_model_used: string | null
          api_ref: string | null
          api_source: string | null
          approval_status: string
          approved_at: string | null
          approved_by: string | null
          authors: string[] | null
          cast_crew: Json | null
          category_id: string | null
          created_at: string
          created_by: string | null
          data_quality_score: number | null
          description: string | null
          enrichment_source: string | null
          external_rating: number | null
          external_rating_count: number | null
          external_ratings: Json | null
          geographic_boost: number | null
          id: string
          image_url: string | null
          ingredients: string[] | null
          is_claimed: boolean
          is_deleted: boolean
          is_verified: boolean | null
          isbn: string | null
          languages: string[] | null
          last_enriched_at: string | null
          last_trending_update: string | null
          metadata: Json | null
          name: string
          nutritional_info: Json | null
          open_graph_data: Json | null
          parent_id: string | null
          photo_reference: string | null
          popularity_score: number | null
          price_info: Json | null
          publication_year: number | null
          recent_likes_24h: number | null
          recent_recommendations_24h: number | null
          recent_views_24h: number | null
          rejected_at: string | null
          rejected_by: string | null
          rejection_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          seasonal_boost: number | null
          slug: string | null
          specifications: Json | null
          stored_photo_urls: Json | null
          trending_score_v2: number
          type: Database["public"]["Enums"]["entity_type"]
          updated_at: string
          user_created: boolean | null
          venue: string | null
          verification_date: string | null
          view_velocity: number | null
          website_url: string | null
        }
        ComputedFields: never
        Insert: {
          about_source?: string | null
          about_updated_at?: string | null
          ai_dynamic_review_summary?: string | null
          ai_dynamic_review_summary_last_generated_at?: string | null
          ai_dynamic_review_summary_model_used?: string | null
          api_ref?: string | null
          api_source?: string | null
          approval_status?: string
          approved_at?: string | null
          approved_by?: string | null
          authors?: string[] | null
          cast_crew?: Json | null
          category_id?: string | null
          created_at?: string
          created_by?: string | null
          data_quality_score?: number | null
          description?: string | null
          enrichment_source?: string | null
          external_rating?: number | null
          external_rating_count?: number | null
          external_ratings?: Json | null
          geographic_boost?: number | null
          id?: string
          image_url?: string | null
          ingredients?: string[] | null
          is_claimed?: boolean
          is_deleted?: boolean
          is_verified?: boolean | null
          isbn?: string | null
          languages?: string[] | null
          last_enriched_at?: string | null
          last_trending_update?: string | null
          metadata?: Json | null
          name: string
          nutritional_info?: Json | null
          open_graph_data?: Json | null
          parent_id?: string | null
          photo_reference?: string | null
          popularity_score?: number | null
          price_info?: Json | null
          publication_year?: number | null
          recent_likes_24h?: number | null
          recent_recommendations_24h?: number | null
          recent_views_24h?: number | null
          rejected_at?: string | null
          rejected_by?: string | null
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          seasonal_boost?: number | null
          slug?: string | null
          specifications?: Json | null
          stored_photo_urls?: Json | null
          trending_score_v2?: number
          type: Database["public"]["Enums"]["entity_type"]
          updated_at?: string
          user_created?: boolean | null
          venue?: string | null
          verification_date?: string | null
          view_velocity?: number | null
          website_url?: string | null
        }
        Update: {
          about_source?: string | null
          about_updated_at?: string | null
          ai_dynamic_review_summary?: string | null
          ai_dynamic_review_summary_last_generated_at?: string | null
          ai_dynamic_review_summary_model_used?: string | null
          api_ref?: string | null
          api_source?: string | null
          approval_status?: string
          approved_at?: string | null
          approved_by?: string | null
          authors?: string[] | null
          cast_crew?: Json | null
          category_id?: string | null
          created_at?: string
          created_by?: string | null
          data_quality_score?: number | null
          description?: string | null
          enrichment_source?: string | null
          external_rating?: number | null
          external_rating_count?: number | null
          external_ratings?: Json | null
          geographic_boost?: number | null
          id?: string
          image_url?: string | null
          ingredients?: string[] | null
          is_claimed?: boolean
          is_deleted?: boolean
          is_verified?: boolean | null
          isbn?: string | null
          languages?: string[] | null
          last_enriched_at?: string | null
          last_trending_update?: string | null
          metadata?: Json | null
          name?: string
          nutritional_info?: Json | null
          open_graph_data?: Json | null
          parent_id?: string | null
          photo_reference?: string | null
          popularity_score?: number | null
          price_info?: Json | null
          publication_year?: number | null
          recent_likes_24h?: number | null
          recent_recommendations_24h?: number | null
          recent_views_24h?: number | null
          rejected_at?: string | null
          rejected_by?: string | null
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          seasonal_boost?: number | null
          slug?: string | null
          specifications?: Json | null
          stored_photo_urls?: Json | null
          trending_score_v2?: number
          type?: Database["public"]["Enums"]["entity_type"]
          updated_at?: string
          user_created?: boolean | null
          venue?: string | null
          verification_date?: string | null
          view_velocity?: number | null
          website_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "entities_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entities_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entities_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entities_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "entity_stats_v2"
            referencedColumns: ["entity_id"]
          },
        ]
      }
      entities_backup: {
        Row: {
          api_ref: string | null
          api_source: string | null
          category_id: string | null
          created_at: string | null
          created_by: string | null
          description: string | null
          id: string | null
          image_url: string | null
          is_deleted: boolean | null
          is_verified: boolean | null
          metadata: Json | null
          name: string | null
          open_graph_data: Json | null
          popularity_score: number | null
          slug: string | null
          type: Database["public"]["Enums"]["entity_type"] | null
          updated_at: string | null
          venue: string | null
          verification_date: string | null
          website_url: string | null
        }
        ComputedFields: never
        Insert: {
          api_ref?: string | null
          api_source?: string | null
          category_id?: string | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          id?: string | null
          image_url?: string | null
          is_deleted?: boolean | null
          is_verified?: boolean | null
          metadata?: Json | null
          name?: string | null
          open_graph_data?: Json | null
          popularity_score?: number | null
          slug?: string | null
          type?: Database["public"]["Enums"]["entity_type"] | null
          updated_at?: string | null
          venue?: string | null
          verification_date?: string | null
          website_url?: string | null
        }
        Update: {
          api_ref?: string | null
          api_source?: string | null
          category_id?: string | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          id?: string | null
          image_url?: string | null
          is_deleted?: boolean | null
          is_verified?: boolean | null
          metadata?: Json | null
          name?: string | null
          open_graph_data?: Json | null
          popularity_score?: number | null
          slug?: string | null
          type?: Database["public"]["Enums"]["entity_type"] | null
          updated_at?: string | null
          venue?: string | null
          verification_date?: string | null
          website_url?: string | null
        }
        Relationships: []
      }
      entity_collections: {
        Row: {
          category: string | null
          created_at: string | null
          description: string | null
          id: string
          is_active: boolean | null
          metadata: Json | null
          name: string
          priority: number | null
          type: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          metadata?: Json | null
          name: string
          priority?: number | null
          type: string
          updated_at?: string | null
        }
        Update: {
          category?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          metadata?: Json | null
          name?: string
          priority?: number | null
          type?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      entity_enrichment_queue: {
        Row: {
          created_at: string | null
          entity_id: string | null
          error_message: string | null
          id: string
          priority: number | null
          processed_at: string | null
          requested_by: string
          retry_count: number | null
          status: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          entity_id?: string | null
          error_message?: string | null
          id?: string
          priority?: number | null
          processed_at?: string | null
          requested_by?: string
          retry_count?: number | null
          status?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          entity_id?: string | null
          error_message?: string | null
          id?: string
          priority?: number | null
          processed_at?: string | null
          requested_by?: string
          retry_count?: number | null
          status?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "entity_enrichment_queue_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: true
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entity_enrichment_queue_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: true
            referencedRelation: "entity_stats_v2"
            referencedColumns: ["entity_id"]
          },
        ]
      }
      entity_follows: {
        Row: {
          created_at: string | null
          entity_id: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          entity_id: string
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          entity_id?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "entity_follows_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entity_follows_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "entity_stats_v2"
            referencedColumns: ["entity_id"]
          },
          {
            foreignKeyName: "entity_follows_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      entity_photos: {
        Row: {
          alt_text: string | null
          caption: string | null
          category: string
          content_type: string | null
          created_at: string
          entity_id: string
          file_size: number | null
          height: number | null
          id: string
          moderated_at: string | null
          moderated_by: string | null
          moderation_reason: string | null
          moderation_status: string
          status: string
          updated_at: string
          url: string
          user_id: string
          width: number | null
        }
        ComputedFields: never
        Insert: {
          alt_text?: string | null
          caption?: string | null
          category?: string
          content_type?: string | null
          created_at?: string
          entity_id: string
          file_size?: number | null
          height?: number | null
          id?: string
          moderated_at?: string | null
          moderated_by?: string | null
          moderation_reason?: string | null
          moderation_status?: string
          status?: string
          updated_at?: string
          url: string
          user_id: string
          width?: number | null
        }
        Update: {
          alt_text?: string | null
          caption?: string | null
          category?: string
          content_type?: string | null
          created_at?: string
          entity_id?: string
          file_size?: number | null
          height?: number | null
          id?: string
          moderated_at?: string | null
          moderated_by?: string | null
          moderation_reason?: string | null
          moderation_status?: string
          status?: string
          updated_at?: string
          url?: string
          user_id?: string
          width?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "entity_photos_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entity_photos_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "entity_stats_v2"
            referencedColumns: ["entity_id"]
          },
        ]
      }
      entity_products: {
        Row: {
          buy_link: string | null
          created_at: string | null
          description: string | null
          entity_id: string
          id: string
          image_url: string | null
          name: string
          price: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          buy_link?: string | null
          created_at?: string | null
          description?: string | null
          entity_id: string
          id?: string
          image_url?: string | null
          name: string
          price?: string | null
          updated_at?: string | null
        }
        Update: {
          buy_link?: string | null
          created_at?: string | null
          description?: string | null
          entity_id?: string
          id?: string
          image_url?: string | null
          name?: string
          price?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "entity_products_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entity_products_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "entity_stats_v2"
            referencedColumns: ["entity_id"]
          },
        ]
      }
      entity_saves: {
        Row: {
          created_at: string
          entity_id: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entity_id: string
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string
          entity_id?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "entity_saves_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entity_saves_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "entity_stats_v2"
            referencedColumns: ["entity_id"]
          },
        ]
      }
      entity_slug_history: {
        Row: {
          created_at: string | null
          entity_id: string
          id: string
          old_slug: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          entity_id: string
          id?: string
          old_slug: string
        }
        Update: {
          created_at?: string | null
          entity_id?: string
          id?: string
          old_slug?: string
        }
        Relationships: [
          {
            foreignKeyName: "entity_slug_history_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entity_slug_history_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "entity_stats_v2"
            referencedColumns: ["entity_id"]
          },
        ]
      }
      entity_suggestions: {
        Row: {
          admin_notes: string | null
          applied_at: string | null
          context: string | null
          created_at: string
          duplicate_of_entity_id: string | null
          entity_id: string
          id: string
          is_business_closed: boolean | null
          is_duplicate: boolean | null
          priority_score: number | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["suggestion_status"]
          suggested_changes: NonNullable<Json>
          suggested_images: Json | null
          updated_at: string
          user_id: string
          user_is_owner: boolean | null
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          applied_at?: string | null
          context?: string | null
          created_at?: string
          duplicate_of_entity_id?: string | null
          entity_id: string
          id?: string
          is_business_closed?: boolean | null
          is_duplicate?: boolean | null
          priority_score?: number | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["suggestion_status"]
          suggested_changes?: NonNullable<Json>
          suggested_images?: Json | null
          updated_at?: string
          user_id: string
          user_is_owner?: boolean | null
        }
        Update: {
          admin_notes?: string | null
          applied_at?: string | null
          context?: string | null
          created_at?: string
          duplicate_of_entity_id?: string | null
          entity_id?: string
          id?: string
          is_business_closed?: boolean | null
          is_duplicate?: boolean | null
          priority_score?: number | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["suggestion_status"]
          suggested_changes?: NonNullable<Json>
          suggested_images?: Json | null
          updated_at?: string
          user_id?: string
          user_is_owner?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "entity_suggestions_duplicate_of_entity_id_fkey"
            columns: ["duplicate_of_entity_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entity_suggestions_duplicate_of_entity_id_fkey"
            columns: ["duplicate_of_entity_id"]
            isOneToOne: false
            referencedRelation: "entity_stats_v2"
            referencedColumns: ["entity_id"]
          },
          {
            foreignKeyName: "entity_suggestions_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entity_suggestions_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "entity_stats_v2"
            referencedColumns: ["entity_id"]
          },
          {
            foreignKeyName: "entity_suggestions_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entity_suggestions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      entity_tags: {
        Row: {
          created_at: string | null
          created_by: string | null
          entity_id: string
          id: string
          tag_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          created_by?: string | null
          entity_id: string
          id?: string
          tag_id: string
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          entity_id?: string
          id?: string
          tag_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "entity_tags_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entity_tags_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "entity_stats_v2"
            referencedColumns: ["entity_id"]
          },
          {
            foreignKeyName: "entity_tags_tag_id_fkey"
            columns: ["tag_id"]
            isOneToOne: false
            referencedRelation: "tags"
            referencedColumns: ["id"]
          },
        ]
      }
      entity_views: {
        Row: {
          created_at: string | null
          entity_id: string
          id: string
          interaction_type: string | null
          metadata: Json | null
          session_id: string | null
          user_id: string | null
          view_duration: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          entity_id: string
          id?: string
          interaction_type?: string | null
          metadata?: Json | null
          session_id?: string | null
          user_id?: string | null
          view_duration?: number | null
        }
        Update: {
          created_at?: string | null
          entity_id?: string
          id?: string
          interaction_type?: string | null
          metadata?: Json | null
          session_id?: string | null
          user_id?: string | null
          view_duration?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "entity_views_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entity_views_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "entity_stats_v2"
            referencedColumns: ["entity_id"]
          },
        ]
      }
      follows: {
        Row: {
          created_at: string
          follower_id: string
          following_id: string
          id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          follower_id: string
          following_id: string
          id?: string
        }
        Update: {
          created_at?: string
          follower_id?: string
          following_id?: string
          id?: string
        }
        Relationships: []
      }
      hashtags: {
        Row: {
          created_at: string | null
          id: string
          name_norm: string
          name_original: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          name_norm: string
          name_original: string
        }
        Update: {
          created_at?: string | null
          id?: string
          name_norm?: string
          name_original?: string
        }
        Relationships: []
      }
      image_enrich_rate_limits: {
        Row: {
          count: number
          user_id: string
          window_start: string
        }
        ComputedFields: never
        Insert: {
          count?: number
          user_id: string
          window_start: string
        }
        Update: {
          count?: number
          user_id?: string
          window_start?: string
        }
        Relationships: []
      }
      image_health_results: {
        Row: {
          checked_at: string
          consecutive_failures: number
          created_at: string
          entity_id: string
          error_type: string | null
          id: string
          image_url: string
          is_healthy: boolean
          session_id: string | null
        }
        ComputedFields: never
        Insert: {
          checked_at?: string
          consecutive_failures?: number
          created_at?: string
          entity_id: string
          error_type?: string | null
          id?: string
          image_url: string
          is_healthy: boolean
          session_id?: string | null
        }
        Update: {
          checked_at?: string
          consecutive_failures?: number
          created_at?: string
          entity_id?: string
          error_type?: string | null
          id?: string
          image_url?: string
          is_healthy?: boolean
          session_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_health_results_session"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "image_health_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      image_health_sessions: {
        Row: {
          broken_count: number
          completed_at: string | null
          created_at: string
          error_breakdown: NonNullable<Json>
          healthy_count: number
          id: string
          started_at: string
          total_checked: number
        }
        ComputedFields: never
        Insert: {
          broken_count?: number
          completed_at?: string | null
          created_at?: string
          error_breakdown?: NonNullable<Json>
          healthy_count?: number
          id?: string
          started_at?: string
          total_checked?: number
        }
        Update: {
          broken_count?: number
          completed_at?: string | null
          created_at?: string
          error_breakdown?: NonNullable<Json>
          healthy_count?: number
          id?: string
          started_at?: string
          total_checked?: number
        }
        Relationships: []
      }
      image_migration_results: {
        Row: {
          created_at: string
          entity_id: string
          entity_name: string
          error_message: string | null
          id: string
          migrated_at: string
          new_url: string | null
          original_url: string
          session_id: string
          success: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entity_id: string
          entity_name: string
          error_message?: string | null
          id?: string
          migrated_at?: string
          new_url?: string | null
          original_url: string
          session_id: string
          success: boolean
        }
        Update: {
          created_at?: string
          entity_id?: string
          entity_name?: string
          error_message?: string | null
          id?: string
          migrated_at?: string
          new_url?: string | null
          original_url?: string
          session_id?: string
          success?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "fk_migration_results_session"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "image_migration_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      image_migration_sessions: {
        Row: {
          already_processed_count: number
          completed_at: string | null
          created_at: string
          failed_count: number
          id: string
          migrated_count: number
          skipped_count: number
          started_at: string
          status: string
          total_entities: number
        }
        ComputedFields: never
        Insert: {
          already_processed_count?: number
          completed_at?: string | null
          created_at?: string
          failed_count?: number
          id?: string
          migrated_count?: number
          skipped_count?: number
          started_at?: string
          status?: string
          total_entities?: number
        }
        Update: {
          already_processed_count?: number
          completed_at?: string | null
          created_at?: string
          failed_count?: number
          id?: string
          migrated_count?: number
          skipped_count?: number
          started_at?: string
          status?: string
          total_entities?: number
        }
        Relationships: []
      }
      media_cleanup_runs: {
        Row: {
          deleted: number
          errors: NonNullable<Json>
          finished_at: string | null
          id: string
          max_deletions: number | null
          mode: string
          referenced_path_count: number
          sample_deleted: string[]
          scanned: number
          skipped_referenced: number
          skipped_young: number
          started_at: string
          took_ms: number | null
          would_delete: number
        }
        ComputedFields: never
        Insert: {
          deleted?: number
          errors?: NonNullable<Json>
          finished_at?: string | null
          id?: string
          max_deletions?: number | null
          mode: string
          referenced_path_count?: number
          sample_deleted?: string[]
          scanned?: number
          skipped_referenced?: number
          skipped_young?: number
          started_at?: string
          took_ms?: number | null
          would_delete?: number
        }
        Update: {
          deleted?: number
          errors?: NonNullable<Json>
          finished_at?: string | null
          id?: string
          max_deletions?: number | null
          mode?: string
          referenced_path_count?: number
          sample_deleted?: string[]
          scanned?: number
          skipped_referenced?: number
          skipped_young?: number
          started_at?: string
          took_ms?: number | null
          would_delete?: number
        }
        Relationships: []
      }
      media_deletion_candidates: {
        Row: {
          attempts: number
          claim_token: string | null
          created_at: string
          id: string
          kept_checked_at: string | null
          last_error: string | null
          lease_until: string | null
          next_attempt_at: string
          path: string
          source_id: string | null
          source_table: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          claim_token?: string | null
          created_at?: string
          id?: string
          kept_checked_at?: string | null
          last_error?: string | null
          lease_until?: string | null
          next_attempt_at?: string
          path: string
          source_id?: string | null
          source_table?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          attempts?: number
          claim_token?: string | null
          created_at?: string
          id?: string
          kept_checked_at?: string | null
          last_error?: string | null
          lease_until?: string | null
          next_attempt_at?: string
          path?: string
          source_id?: string | null
          source_table?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      media_deletion_runs: {
        Row: {
          created_at: string
          error: string | null
          finished_at: string | null
          id: string
          ok: boolean
          report: Json | null
          started_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error?: string | null
          finished_at?: string | null
          id?: string
          ok?: boolean
          report?: Json | null
          started_at?: string
        }
        Update: {
          created_at?: string
          error?: string | null
          finished_at?: string | null
          id?: string
          ok?: boolean
          report?: Json | null
          started_at?: string
        }
        Relationships: []
      }
      media_views: {
        Row: {
          anon_session_id: string | null
          id: string
          ip_hash: string | null
          media_path: string
          source: string
          source_id: string
          tracker_version: string
          user_id: string | null
          viewed_at: string
          was_autoplay: boolean
          watch_ms: number
        }
        ComputedFields: never
        Insert: {
          anon_session_id?: string | null
          id?: string
          ip_hash?: string | null
          media_path: string
          source?: string
          source_id: string
          tracker_version?: string
          user_id?: string | null
          viewed_at?: string
          was_autoplay?: boolean
          watch_ms?: number
        }
        Update: {
          anon_session_id?: string | null
          id?: string
          ip_hash?: string | null
          media_path?: string
          source?: string
          source_id?: string
          tracker_version?: string
          user_id?: string | null
          viewed_at?: string
          was_autoplay?: boolean
          watch_ms?: number
        }
        Relationships: []
      }
      mux_cleanup_audit_logs: {
        Row: {
          action: string
          candidate_id: string | null
          created_at: string
          details: Json | null
          id: string
          mode: string
          mux_asset_id: string
          run_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          candidate_id?: string | null
          created_at?: string
          details?: Json | null
          id?: string
          mode: string
          mux_asset_id: string
          run_id: string
        }
        Update: {
          action?: string
          candidate_id?: string | null
          created_at?: string
          details?: Json | null
          id?: string
          mode?: string
          mux_asset_id?: string
          run_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mux_cleanup_audit_logs_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "mux_deletion_candidates"
            referencedColumns: ["id"]
          },
        ]
      }
      mux_cleanup_live_control: {
        Row: {
          id: number
          live_enabled: boolean
          target_candidate_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: number
          live_enabled?: boolean
          target_candidate_id?: string | null
          updated_at?: string
        }
        Update: {
          id?: number
          live_enabled?: boolean
          target_candidate_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mux_cleanup_live_control_target_candidate_id_fkey"
            columns: ["target_candidate_id"]
            isOneToOne: false
            referencedRelation: "mux_deletion_candidates"
            referencedColumns: ["id"]
          },
        ]
      }
      mux_cleanup_live_runs: {
        Row: {
          error_category: string | null
          finished_at: string | null
          id: string
          results: Json | null
          selected: number | null
          started_at: string
          status: string
          trigger_source: string
          worker_run_id: string
        }
        ComputedFields: never
        Insert: {
          error_category?: string | null
          finished_at?: string | null
          id?: string
          results?: Json | null
          selected?: number | null
          started_at?: string
          status?: string
          trigger_source: string
          worker_run_id: string
        }
        Update: {
          error_category?: string | null
          finished_at?: string | null
          id?: string
          results?: Json | null
          selected?: number | null
          started_at?: string
          status?: string
          trigger_source?: string
          worker_run_id?: string
        }
        Relationships: []
      }
      mux_cleanup_observations: {
        Row: {
          created_at: string
          details: Json | null
          id: string
          kind: string
          mux_asset_id: string | null
          mux_upload_id: string | null
          source_id: string | null
          source_kind: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details?: Json | null
          id?: string
          kind: string
          mux_asset_id?: string | null
          mux_upload_id?: string | null
          source_id?: string | null
          source_kind: string
        }
        Update: {
          created_at?: string
          details?: Json | null
          id?: string
          kind?: string
          mux_asset_id?: string | null
          mux_upload_id?: string | null
          source_id?: string | null
          source_kind?: string
        }
        Relationships: []
      }
      mux_cleanup_runs: {
        Row: {
          batch_limit: number | null
          error_message: string | null
          finished_at: string | null
          id: string
          kind: string
          result: Json | null
          started_at: string
          status: string
          trigger_source: string
          triggered_by: string | null
          worker_run_id: string | null
          mux_cleanup_run_json: Json | null
        }
        ComputedFields: "mux_cleanup_run_json"
        Insert: {
          batch_limit?: number | null
          error_message?: string | null
          finished_at?: string | null
          id?: string
          kind: string
          result?: Json | null
          started_at?: string
          status?: string
          trigger_source?: string
          triggered_by?: string | null
          worker_run_id?: string | null
        }
        Update: {
          batch_limit?: number | null
          error_message?: string | null
          finished_at?: string | null
          id?: string
          kind?: string
          result?: Json | null
          started_at?: string
          status?: string
          trigger_source?: string
          triggered_by?: string | null
          worker_run_id?: string | null
        }
        Relationships: []
      }
      mux_deletion_candidates: {
        Row: {
          claim_generation: number
          created_at: string
          destructive_claim_token: string | null
          destructive_claimed_at: string | null
          discovered_at: string
          eligible_at: string
          enqueue_reason: string
          error_details: Json | null
          id: string
          is_destructively_claimed: boolean
          last_check_result: string | null
          last_checked_at: string | null
          lifecycle_attempt: number
          mux_asset_id: string
          protection_reason: string | null
          retry_count: number
          source_kind: string
          status: string
          updated_at: string
          upload_record_id: string | null
          worker_lease_expires_at: string | null
          worker_lease_id: string | null
        }
        ComputedFields: never
        Insert: {
          claim_generation?: number
          created_at?: string
          destructive_claim_token?: string | null
          destructive_claimed_at?: string | null
          discovered_at?: string
          eligible_at?: string
          enqueue_reason: string
          error_details?: Json | null
          id?: string
          is_destructively_claimed?: boolean
          last_check_result?: string | null
          last_checked_at?: string | null
          lifecycle_attempt?: number
          mux_asset_id: string
          protection_reason?: string | null
          retry_count?: number
          source_kind: string
          status?: string
          updated_at?: string
          upload_record_id?: string | null
          worker_lease_expires_at?: string | null
          worker_lease_id?: string | null
        }
        Update: {
          claim_generation?: number
          created_at?: string
          destructive_claim_token?: string | null
          destructive_claimed_at?: string | null
          discovered_at?: string
          eligible_at?: string
          enqueue_reason?: string
          error_details?: Json | null
          id?: string
          is_destructively_claimed?: boolean
          last_check_result?: string | null
          last_checked_at?: string | null
          lifecycle_attempt?: number
          mux_asset_id?: string
          protection_reason?: string | null
          retry_count?: number
          source_kind?: string
          status?: string
          updated_at?: string
          upload_record_id?: string | null
          worker_lease_expires_at?: string | null
          worker_lease_id?: string | null
        }
        Relationships: []
      }
      mux_upload_mappings: {
        Row: {
          content_id: string
          content_type: string
          created_at: string
          id: string
          last_error: string | null
          media_id: string | null
          media_index: number
          mux_status_snapshot: string | null
          mux_upload_id: string
          patched_at: string | null
          retry_count: number
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content_id: string
          content_type: string
          created_at?: string
          id?: string
          last_error?: string | null
          media_id?: string | null
          media_index: number
          mux_status_snapshot?: string | null
          mux_upload_id: string
          patched_at?: string | null
          retry_count?: number
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          content_id?: string
          content_type?: string
          created_at?: string
          id?: string
          last_error?: string | null
          media_id?: string | null
          media_index?: number
          mux_status_snapshot?: string | null
          mux_upload_id?: string
          patched_at?: string | null
          retry_count?: number
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mux_upload_mappings_mux_upload_id_fkey"
            columns: ["mux_upload_id"]
            isOneToOne: true
            referencedRelation: "mux_uploads"
            referencedColumns: ["upload_id"]
          },
        ]
      }
      mux_uploads: {
        Row: {
          abandonment_reason: string | null
          aspect_ratio: string | null
          asset_id: string | null
          created_at: string
          duration: number | null
          duration_rule_applies: boolean
          error: string | null
          expires_at: string
          id: string
          is_abandoned: boolean
          is_test: boolean
          kind: string | null
          last_event_at: string | null
          max_resolution: string | null
          playback_id: string | null
          status: Database["public"]["Enums"]["mux_upload_status"]
          updated_at: string
          upload_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          abandonment_reason?: string | null
          aspect_ratio?: string | null
          asset_id?: string | null
          created_at?: string
          duration?: number | null
          duration_rule_applies?: boolean
          error?: string | null
          expires_at: string
          id?: string
          is_abandoned?: boolean
          is_test?: boolean
          kind?: string | null
          last_event_at?: string | null
          max_resolution?: string | null
          playback_id?: string | null
          status?: Database["public"]["Enums"]["mux_upload_status"]
          updated_at?: string
          upload_id: string
          user_id: string
        }
        Update: {
          abandonment_reason?: string | null
          aspect_ratio?: string | null
          asset_id?: string | null
          created_at?: string
          duration?: number | null
          duration_rule_applies?: boolean
          error?: string | null
          expires_at?: string
          id?: string
          is_abandoned?: boolean
          is_test?: boolean
          kind?: string | null
          last_event_at?: string | null
          max_resolution?: string | null
          playback_id?: string | null
          status?: Database["public"]["Enums"]["mux_upload_status"]
          updated_at?: string
          upload_id?: string
          user_id?: string
        }
        Relationships: []
      }
      mux_webhook_events: {
        Row: {
          asset_id: string | null
          event_id: string
          event_type: string
          received_at: string
          upload_id: string | null
        }
        ComputedFields: never
        Insert: {
          asset_id?: string | null
          event_id: string
          event_type: string
          received_at?: string
          upload_id?: string | null
        }
        Update: {
          asset_id?: string | null
          event_id?: string
          event_type?: string
          received_at?: string
          upload_id?: string | null
        }
        Relationships: []
      }
      notification_preferences: {
        Row: {
          comment_likes_enabled: boolean
          comments_enabled: boolean
          created_at: string
          follows_enabled: boolean
          id: string
          journey_notifications_enabled: boolean
          likes_enabled: boolean
          mentions_enabled: boolean
          replies_enabled: boolean
          updated_at: string
          user_id: string
          weekly_digest_enabled: boolean
        }
        ComputedFields: never
        Insert: {
          comment_likes_enabled?: boolean
          comments_enabled?: boolean
          created_at?: string
          follows_enabled?: boolean
          id?: string
          journey_notifications_enabled?: boolean
          likes_enabled?: boolean
          mentions_enabled?: boolean
          replies_enabled?: boolean
          updated_at?: string
          user_id: string
          weekly_digest_enabled?: boolean
        }
        Update: {
          comment_likes_enabled?: boolean
          comments_enabled?: boolean
          created_at?: string
          follows_enabled?: boolean
          id?: string
          journey_notifications_enabled?: boolean
          likes_enabled?: boolean
          mentions_enabled?: boolean
          replies_enabled?: boolean
          updated_at?: string
          user_id?: string
          weekly_digest_enabled?: boolean
        }
        Relationships: []
      }
      notifications: {
        Row: {
          action_url: string | null
          created_at: string
          entity_id: string | null
          entity_type: string | null
          id: string
          image_url: string | null
          is_read: boolean | null
          message: string
          metadata: Json | null
          retracted_at: string | null
          sender_id: string | null
          title: string
          type: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action_url?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          image_url?: string | null
          is_read?: boolean | null
          message: string
          metadata?: Json | null
          retracted_at?: string | null
          sender_id?: string | null
          title: string
          type: string
          updated_at?: string
          user_id: string
        }
        Update: {
          action_url?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          image_url?: string | null
          is_read?: boolean | null
          message?: string
          metadata?: Json | null
          retracted_at?: string | null
          sender_id?: string | null
          title?: string
          type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      photo_cache_sessions: {
        Row: {
          cache_errors: number | null
          completed_at: string | null
          entity_id: string
          id: string
          photos_cached: number | null
          session_status: string | null
          started_at: string | null
          total_photos_found: number | null
        }
        ComputedFields: never
        Insert: {
          cache_errors?: number | null
          completed_at?: string | null
          entity_id: string
          id?: string
          photos_cached?: number | null
          session_status?: string | null
          started_at?: string | null
          total_photos_found?: number | null
        }
        Update: {
          cache_errors?: number | null
          completed_at?: string | null
          entity_id?: string
          id?: string
          photos_cached?: number | null
          session_status?: string | null
          started_at?: string | null
          total_photos_found?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "photo_cache_sessions_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "photo_cache_sessions_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "entity_stats_v2"
            referencedColumns: ["entity_id"]
          },
        ]
      }
      photo_reports: {
        Row: {
          created_at: string
          description: string | null
          entity_id: string | null
          id: string
          photo_source: string
          photo_url: string
          reason: string
          resolution_reason: string | null
          resolved_at: string | null
          resolved_by: string | null
          review_id: string | null
          status: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          entity_id?: string | null
          id?: string
          photo_source: string
          photo_url: string
          reason: string
          resolution_reason?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          review_id?: string | null
          status?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          description?: string | null
          entity_id?: string | null
          id?: string
          photo_source?: string
          photo_url?: string
          reason?: string
          resolution_reason?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          review_id?: string | null
          status?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "photo_reports_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "photo_reports_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "entity_stats_v2"
            referencedColumns: ["entity_id"]
          },
          {
            foreignKeyName: "photo_reports_review_id_fkey"
            columns: ["review_id"]
            isOneToOne: false
            referencedRelation: "reviews"
            referencedColumns: ["id"]
          },
        ]
      }
      post_comments: {
        Row: {
          content: string
          created_at: string
          edited_at: string | null
          id: string
          is_deleted: boolean
          parent_id: string | null
          post_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          edited_at?: string | null
          id?: string
          is_deleted?: boolean
          parent_id?: string | null
          post_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          edited_at?: string | null
          id?: string
          is_deleted?: boolean
          parent_id?: string | null
          post_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_comments_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "post_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      post_entities: {
        Row: {
          created_at: string
          entity_id: string
          id: string
          post_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entity_id: string
          id?: string
          post_id: string
        }
        Update: {
          created_at?: string
          entity_id?: string
          id?: string
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_entities_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_entities_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "entity_stats_v2"
            referencedColumns: ["entity_id"]
          },
          {
            foreignKeyName: "post_entities_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      post_entities_backup: {
        Row: {
          created_at: string | null
          entity_id: string | null
          id: string | null
          post_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          entity_id?: string | null
          id?: string | null
          post_id?: string | null
        }
        Update: {
          created_at?: string | null
          entity_id?: string | null
          id?: string | null
          post_id?: string | null
        }
        Relationships: []
      }
      post_hashtags: {
        Row: {
          created_at: string | null
          hashtag_id: string
          post_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          hashtag_id: string
          post_id: string
        }
        Update: {
          created_at?: string | null
          hashtag_id?: string
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_hashtags_hashtag_id_fkey"
            columns: ["hashtag_id"]
            isOneToOne: false
            referencedRelation: "hashtags"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_hashtags_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      post_likes: {
        Row: {
          created_at: string
          id: string
          post_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_likes_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      post_recommendations: {
        Row: {
          created_at: string
          created_by: string
          display_order: number
          entity_id: string
          id: string
          post_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          display_order?: number
          entity_id: string
          id?: string
          post_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          display_order?: number
          entity_id?: string
          id?: string
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_recommendations_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_recommendations_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "entity_stats_v2"
            referencedColumns: ["entity_id"]
          },
          {
            foreignKeyName: "post_recommendations_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      post_saves: {
        Row: {
          created_at: string
          id: string
          post_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_saves_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      post_user_mentions: {
        Row: {
          created_at: string
          id: string
          mentioned_user_id: string
          post_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          mentioned_user_id: string
          post_id: string
        }
        Update: {
          created_at?: string
          id?: string
          mentioned_user_id?: string
          post_id?: string
        }
        Relationships: []
      }
      posts: {
        Row: {
          comment_count: number
          content: string | null
          created_at: string
          entity_id: string | null
          id: string
          is_deleted: boolean
          last_edited_at: string | null
          media: Json | null
          post_type: Database["public"]["Enums"]["post_type"]
          status: string | null
          structured_fields: Json | null
          tags: string[] | null
          title: string | null
          updated_at: string
          user_id: string
          view_count: number
          visibility: Database["public"]["Enums"]["recommendation_visibility"]
        }
        ComputedFields: never
        Insert: {
          comment_count?: number
          content?: string | null
          created_at?: string
          entity_id?: string | null
          id?: string
          is_deleted?: boolean
          last_edited_at?: string | null
          media?: Json | null
          post_type?: Database["public"]["Enums"]["post_type"]
          status?: string | null
          structured_fields?: Json | null
          tags?: string[] | null
          title?: string | null
          updated_at?: string
          user_id: string
          view_count?: number
          visibility?: Database["public"]["Enums"]["recommendation_visibility"]
        }
        Update: {
          comment_count?: number
          content?: string | null
          created_at?: string
          entity_id?: string | null
          id?: string
          is_deleted?: boolean
          last_edited_at?: string | null
          media?: Json | null
          post_type?: Database["public"]["Enums"]["post_type"]
          status?: string | null
          structured_fields?: Json | null
          tags?: string[] | null
          title?: string | null
          updated_at?: string
          user_id?: string
          view_count?: number
          visibility?: Database["public"]["Enums"]["recommendation_visibility"]
        }
        Relationships: [
          {
            foreignKeyName: "posts_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "posts_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "entity_stats_v2"
            referencedColumns: ["entity_id"]
          },
        ]
      }
      product_relationships: {
        Row: {
          avg_confidence: number | null
          category: string | null
          confidence_score: number | null
          confirmation_count: number | null
          consensus_count: number | null
          created_at: string | null
          discovered_from_user_id: string | null
          embedding: string | null
          entity_a_id: string
          entity_b_id: string
          evidence_text: string | null
          id: string
          last_confirmed_at: string | null
          metadata: Json | null
          rejection_count: number | null
          relationship_type: string
        }
        ComputedFields: never
        Insert: {
          avg_confidence?: number | null
          category?: string | null
          confidence_score?: number | null
          confirmation_count?: number | null
          consensus_count?: number | null
          created_at?: string | null
          discovered_from_user_id?: string | null
          embedding?: string | null
          entity_a_id: string
          entity_b_id: string
          evidence_text?: string | null
          id?: string
          last_confirmed_at?: string | null
          metadata?: Json | null
          rejection_count?: number | null
          relationship_type: string
        }
        Update: {
          avg_confidence?: number | null
          category?: string | null
          confidence_score?: number | null
          confirmation_count?: number | null
          consensus_count?: number | null
          created_at?: string | null
          discovered_from_user_id?: string | null
          embedding?: string | null
          entity_a_id?: string
          entity_b_id?: string
          evidence_text?: string | null
          id?: string
          last_confirmed_at?: string | null
          metadata?: Json | null
          rejection_count?: number | null
          relationship_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_relationships_discovered_from_user_id_fkey"
            columns: ["discovered_from_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_relationships_entity_a_id_fkey"
            columns: ["entity_a_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_relationships_entity_a_id_fkey"
            columns: ["entity_a_id"]
            isOneToOne: false
            referencedRelation: "entity_stats_v2"
            referencedColumns: ["entity_id"]
          },
          {
            foreignKeyName: "product_relationships_entity_b_id_fkey"
            columns: ["entity_b_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_relationships_entity_b_id_fkey"
            columns: ["entity_b_id"]
            isOneToOne: false
            referencedRelation: "entity_stats_v2"
            referencedColumns: ["entity_id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          bio: string | null
          cover_url: string | null
          created_at: string
          deleted_at: string | null
          embedding: string | null
          embedding_updated_at: string | null
          first_name: string | null
          id: string
          is_verified: boolean | null
          last_name: string | null
          location: string | null
          preferences: Json | null
          updated_at: string
          username: string | null
          username_changed_at: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          cover_url?: string | null
          created_at?: string
          deleted_at?: string | null
          embedding?: string | null
          embedding_updated_at?: string | null
          first_name?: string | null
          id: string
          is_verified?: boolean | null
          last_name?: string | null
          location?: string | null
          preferences?: Json | null
          updated_at?: string
          username?: string | null
          username_changed_at?: string | null
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          cover_url?: string | null
          created_at?: string
          deleted_at?: string | null
          embedding?: string | null
          embedding_updated_at?: string | null
          first_name?: string | null
          id?: string
          is_verified?: boolean | null
          last_name?: string | null
          location?: string | null
          preferences?: Json | null
          updated_at?: string
          username?: string | null
          username_changed_at?: string | null
        }
        Relationships: []
      }
      recommendation_explanations: {
        Row: {
          algorithm_used: string
          confidence_score: number
          created_at: string
          entity_id: string
          expires_at: string
          explanation_text: string
          explanation_type: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          algorithm_used: string
          confidence_score?: number
          created_at?: string
          entity_id: string
          expires_at?: string
          explanation_text: string
          explanation_type: string
          id?: string
          user_id: string
        }
        Update: {
          algorithm_used?: string
          confidence_score?: number
          created_at?: string
          entity_id?: string
          expires_at?: string
          explanation_text?: string
          explanation_type?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      recommendations_backup: {
        Row: {
          category:
            | Database["public"]["Enums"]["recommendation_category"]
            | null
          comment_count: number | null
          created_at: string | null
          description: string | null
          entity_id: string | null
          id: string | null
          image_url: string | null
          is_certified: boolean | null
          rating: number | null
          title: string | null
          updated_at: string | null
          user_id: string | null
          venue: string | null
          view_count: number | null
          visibility:
            | Database["public"]["Enums"]["recommendation_visibility"]
            | null
        }
        ComputedFields: never
        Insert: {
          category?:
            | Database["public"]["Enums"]["recommendation_category"]
            | null
          comment_count?: number | null
          created_at?: string | null
          description?: string | null
          entity_id?: string | null
          id?: string | null
          image_url?: string | null
          is_certified?: boolean | null
          rating?: number | null
          title?: string | null
          updated_at?: string | null
          user_id?: string | null
          venue?: string | null
          view_count?: number | null
          visibility?:
            | Database["public"]["Enums"]["recommendation_visibility"]
            | null
        }
        Update: {
          category?:
            | Database["public"]["Enums"]["recommendation_category"]
            | null
          comment_count?: number | null
          created_at?: string | null
          description?: string | null
          entity_id?: string | null
          id?: string | null
          image_url?: string | null
          is_certified?: boolean | null
          rating?: number | null
          title?: string | null
          updated_at?: string | null
          user_id?: string | null
          venue?: string | null
          view_count?: number | null
          visibility?:
            | Database["public"]["Enums"]["recommendation_visibility"]
            | null
        }
        Relationships: []
      }
      reserved_usernames: {
        Row: {
          created_at: string | null
          reason: string | null
          username: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          reason?: string | null
          username: string
        }
        Update: {
          created_at?: string | null
          reason?: string | null
          username?: string
        }
        Relationships: []
      }
      review_likes: {
        Row: {
          created_at: string
          id: string
          review_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          review_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          review_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "review_likes_review_id_fkey"
            columns: ["review_id"]
            isOneToOne: false
            referencedRelation: "reviews"
            referencedColumns: ["id"]
          },
        ]
      }
      review_saves: {
        Row: {
          created_at: string
          id: string
          review_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          review_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          review_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "review_saves_review_id_fkey"
            columns: ["review_id"]
            isOneToOne: false
            referencedRelation: "reviews"
            referencedColumns: ["id"]
          },
        ]
      }
      review_updates: {
        Row: {
          comment: string
          created_at: string
          id: string
          media: Json | null
          rating: number | null
          review_id: string
          updated_at: string
          user_id: string
          would_recommend: string | null
        }
        ComputedFields: never
        Insert: {
          comment: string
          created_at?: string
          id?: string
          media?: Json | null
          rating?: number | null
          review_id: string
          updated_at?: string
          user_id: string
          would_recommend?: string | null
        }
        Update: {
          comment?: string
          created_at?: string
          id?: string
          media?: Json | null
          rating?: number | null
          review_id?: string
          updated_at?: string
          user_id?: string
          would_recommend?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "review_updates_review_id_fkey"
            columns: ["review_id"]
            isOneToOne: false
            referencedRelation: "reviews"
            referencedColumns: ["id"]
          },
        ]
      }
      reviews: {
        Row: {
          ai_summary: string | null
          ai_summary_last_generated_at: string | null
          ai_summary_model_used: string | null
          category: string
          created_at: string
          description: string | null
          embedding: string | null
          embedding_updated_at: string | null
          entity_id: string | null
          experience_date: string | null
          has_timeline: boolean | null
          id: string
          image_url: string | null
          is_recommended: boolean | null
          is_verified: boolean | null
          latest_rating: number | null
          media: Json | null
          metadata: Json | null
          rating: number
          status: string
          subtitle: string | null
          timeline_count: number | null
          title: string
          trust_score: number | null
          updated_at: string
          user_id: string
          venue: string | null
          visibility: Database["public"]["Enums"]["recommendation_visibility"]
        }
        ComputedFields: never
        Insert: {
          ai_summary?: string | null
          ai_summary_last_generated_at?: string | null
          ai_summary_model_used?: string | null
          category: string
          created_at?: string
          description?: string | null
          embedding?: string | null
          embedding_updated_at?: string | null
          entity_id?: string | null
          experience_date?: string | null
          has_timeline?: boolean | null
          id?: string
          image_url?: string | null
          is_recommended?: boolean | null
          is_verified?: boolean | null
          latest_rating?: number | null
          media?: Json | null
          metadata?: Json | null
          rating: number
          status?: string
          subtitle?: string | null
          timeline_count?: number | null
          title: string
          trust_score?: number | null
          updated_at?: string
          user_id: string
          venue?: string | null
          visibility?: Database["public"]["Enums"]["recommendation_visibility"]
        }
        Update: {
          ai_summary?: string | null
          ai_summary_last_generated_at?: string | null
          ai_summary_model_used?: string | null
          category?: string
          created_at?: string
          description?: string | null
          embedding?: string | null
          embedding_updated_at?: string | null
          entity_id?: string | null
          experience_date?: string | null
          has_timeline?: boolean | null
          id?: string
          image_url?: string | null
          is_recommended?: boolean | null
          is_verified?: boolean | null
          latest_rating?: number | null
          media?: Json | null
          metadata?: Json | null
          rating?: number
          status?: string
          subtitle?: string | null
          timeline_count?: number | null
          title?: string
          trust_score?: number | null
          updated_at?: string
          user_id?: string
          venue?: string | null
          visibility?: Database["public"]["Enums"]["recommendation_visibility"]
        }
        Relationships: [
          {
            foreignKeyName: "reviews_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "entity_stats_v2"
            referencedColumns: ["entity_id"]
          },
        ]
      }
      reviews_backup: {
        Row: {
          category: string | null
          created_at: string | null
          description: string | null
          entity_id: string | null
          experience_date: string | null
          id: string | null
          image_url: string | null
          is_converted: boolean | null
          media: Json | null
          metadata: Json | null
          rating: number | null
          recommendation_id: string | null
          status: string | null
          subtitle: string | null
          title: string | null
          updated_at: string | null
          user_id: string | null
          venue: string | null
          visibility:
            | Database["public"]["Enums"]["recommendation_visibility"]
            | null
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string | null
          description?: string | null
          entity_id?: string | null
          experience_date?: string | null
          id?: string | null
          image_url?: string | null
          is_converted?: boolean | null
          media?: Json | null
          metadata?: Json | null
          rating?: number | null
          recommendation_id?: string | null
          status?: string | null
          subtitle?: string | null
          title?: string | null
          updated_at?: string | null
          user_id?: string | null
          venue?: string | null
          visibility?:
            | Database["public"]["Enums"]["recommendation_visibility"]
            | null
        }
        Update: {
          category?: string | null
          created_at?: string | null
          description?: string | null
          entity_id?: string | null
          experience_date?: string | null
          id?: string | null
          image_url?: string | null
          is_converted?: boolean | null
          media?: Json | null
          metadata?: Json | null
          rating?: number | null
          recommendation_id?: string | null
          status?: string | null
          subtitle?: string | null
          title?: string | null
          updated_at?: string | null
          user_id?: string | null
          venue?: string | null
          visibility?:
            | Database["public"]["Enums"]["recommendation_visibility"]
            | null
        }
        Relationships: []
      }
      saved_insights: {
        Row: {
          created_at: string
          entity_from_id: string | null
          entity_to_id: string | null
          id: string
          insight_data: NonNullable<Json>
          insight_type: string
          notes: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entity_from_id?: string | null
          entity_to_id?: string | null
          id?: string
          insight_data?: NonNullable<Json>
          insight_type: string
          notes?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          entity_from_id?: string | null
          entity_to_id?: string | null
          id?: string
          insight_data?: NonNullable<Json>
          insight_type?: string
          notes?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "saved_insights_entity_from_id_fkey"
            columns: ["entity_from_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saved_insights_entity_from_id_fkey"
            columns: ["entity_from_id"]
            isOneToOne: false
            referencedRelation: "entity_stats_v2"
            referencedColumns: ["entity_id"]
          },
          {
            foreignKeyName: "saved_insights_entity_to_id_fkey"
            columns: ["entity_to_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saved_insights_entity_to_id_fkey"
            columns: ["entity_to_id"]
            isOneToOne: false
            referencedRelation: "entity_stats_v2"
            referencedColumns: ["entity_id"]
          },
        ]
      }
      search_funnel_events: {
        Row: {
          candidate_index: number | null
          created_at: string
          diagnostics: NonNullable<Json>
          entity_type: string | null
          event: string
          id: string
          query_hash: string | null
          source: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          candidate_index?: number | null
          created_at?: string
          diagnostics?: NonNullable<Json>
          entity_type?: string | null
          event: string
          id?: string
          query_hash?: string | null
          source: string
          user_id: string
        }
        Update: {
          candidate_index?: number | null
          created_at?: string
          diagnostics?: NonNullable<Json>
          entity_type?: string | null
          event?: string
          id?: string
          query_hash?: string | null
          source?: string
          user_id?: string
        }
        Relationships: []
      }
      search_rate_limits: {
        Row: {
          count: number
          user_id: string
          window_start: string
        }
        ComputedFields: never
        Insert: {
          count?: number
          user_id: string
          window_start: string
        }
        Update: {
          count?: number
          user_id?: string
          window_start?: string
        }
        Relationships: []
      }
      social_influence_scores_v2: {
        Row: {
          canonical_type: Database["public"]["Enums"]["entity_type"]
          contribution_count: number
          created_at: string
          engagement_avg: number
          follower_count: number
          id: string
          influence_score: number
          last_calculated: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          canonical_type: Database["public"]["Enums"]["entity_type"]
          contribution_count?: number
          created_at?: string
          engagement_avg?: number
          follower_count?: number
          id?: string
          influence_score?: number
          last_calculated?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          canonical_type?: Database["public"]["Enums"]["entity_type"]
          contribution_count?: number
          created_at?: string
          engagement_avg?: number
          follower_count?: number
          id?: string
          influence_score?: number
          last_calculated?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "social_influence_scores_v2_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      suggestion_impressions: {
        Row: {
          created_at: string
          id: string
          seen_at: string
          suggested_id: string
          viewer_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          seen_at?: string
          suggested_id: string
          viewer_id: string
        }
        Update: {
          created_at?: string
          id?: string
          seen_at?: string
          suggested_id?: string
          viewer_id?: string
        }
        Relationships: []
      }
      tags: {
        Row: {
          created_at: string | null
          id: string
          name: string
          name_normalized: string
          updated_at: string | null
          usage_count: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          name: string
          name_normalized: string
          updated_at?: string | null
          usage_count?: number | null
        }
        Update: {
          created_at?: string | null
          id?: string
          name?: string
          name_normalized?: string
          updated_at?: string | null
          usage_count?: number | null
        }
        Relationships: []
      }
      user_activity_patterns: {
        Row: {
          activity_score: number | null
          category: string
          created_at: string | null
          day_of_week: number | null
          entity_type: string
          id: string
          interaction_velocity: number | null
          last_interaction: string | null
          time_of_day: number | null
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          activity_score?: number | null
          category: string
          created_at?: string | null
          day_of_week?: number | null
          entity_type: string
          id?: string
          interaction_velocity?: number | null
          last_interaction?: string | null
          time_of_day?: number | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          activity_score?: number | null
          category?: string
          created_at?: string | null
          day_of_week?: number | null
          entity_type?: string
          id?: string
          interaction_velocity?: number | null
          last_interaction?: string | null
          time_of_day?: number | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_behavior_patterns: {
        Row: {
          confidence_score: number
          created_at: string
          id: string
          last_updated: string
          pattern_data: NonNullable<Json>
          pattern_type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          confidence_score?: number
          created_at?: string
          id?: string
          last_updated?: string
          pattern_data?: NonNullable<Json>
          pattern_type: string
          user_id: string
        }
        Update: {
          confidence_score?: number
          created_at?: string
          id?: string
          last_updated?: string
          pattern_data?: NonNullable<Json>
          pattern_type?: string
          user_id?: string
        }
        Relationships: []
      }
      user_conversation_memory: {
        Row: {
          access_count: number | null
          created_at: string | null
          embedding: string | null
          id: string
          importance_score: number | null
          last_accessed_at: string | null
          last_conversation_id: string | null
          last_update_trigger: string | null
          memory_summary: string
          memory_type: string
          metadata: Json | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          access_count?: number | null
          created_at?: string | null
          embedding?: string | null
          id?: string
          importance_score?: number | null
          last_accessed_at?: string | null
          last_conversation_id?: string | null
          last_update_trigger?: string | null
          memory_summary: string
          memory_type: string
          metadata?: Json | null
          user_id: string
        }
        Update: {
          access_count?: number | null
          created_at?: string | null
          embedding?: string | null
          id?: string
          importance_score?: number | null
          last_accessed_at?: string | null
          last_conversation_id?: string | null
          last_update_trigger?: string | null
          memory_summary?: string
          memory_type?: string
          metadata?: Json | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_conversation_memory_source_conversation_id_fkey"
            columns: ["last_conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_conversation_memory_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_entity_journeys: {
        Row: {
          confidence: number | null
          created_at: string | null
          evidence_text: string | null
          from_category: string
          from_entity_id: string
          from_entity_type: string | null
          from_sentiment: number | null
          id: string
          source_review_id: string | null
          to_category: string
          to_entity_id: string
          to_entity_type: string | null
          to_sentiment: number | null
          transition_type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          confidence?: number | null
          created_at?: string | null
          evidence_text?: string | null
          from_category: string
          from_entity_id: string
          from_entity_type?: string | null
          from_sentiment?: number | null
          id?: string
          source_review_id?: string | null
          to_category: string
          to_entity_id: string
          to_entity_type?: string | null
          to_sentiment?: number | null
          transition_type: string
          user_id: string
        }
        Update: {
          confidence?: number | null
          created_at?: string | null
          evidence_text?: string | null
          from_category?: string
          from_entity_id?: string
          from_entity_type?: string | null
          from_sentiment?: number | null
          id?: string
          source_review_id?: string | null
          to_category?: string
          to_entity_id?: string
          to_entity_type?: string | null
          to_sentiment?: number | null
          transition_type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_entity_journeys_from_entity_id_fkey"
            columns: ["from_entity_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_entity_journeys_from_entity_id_fkey"
            columns: ["from_entity_id"]
            isOneToOne: false
            referencedRelation: "entity_stats_v2"
            referencedColumns: ["entity_id"]
          },
          {
            foreignKeyName: "user_entity_journeys_source_review_id_fkey"
            columns: ["source_review_id"]
            isOneToOne: false
            referencedRelation: "reviews"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_entity_journeys_to_entity_id_fkey"
            columns: ["to_entity_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_entity_journeys_to_entity_id_fkey"
            columns: ["to_entity_id"]
            isOneToOne: false
            referencedRelation: "entity_stats_v2"
            referencedColumns: ["entity_id"]
          },
          {
            foreignKeyName: "user_entity_journeys_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_interests: {
        Row: {
          category: string
          created_at: string | null
          entity_type: string
          id: string
          interaction_count: number | null
          interest_score: number | null
          last_interaction: string | null
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string | null
          entity_type: string
          id?: string
          interaction_count?: number | null
          interest_score?: number | null
          last_interaction?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          category?: string
          created_at?: string | null
          entity_type?: string
          id?: string
          interaction_count?: number | null
          interest_score?: number | null
          last_interaction?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_reputation: {
        Row: {
          accurate_reports_count: number | null
          community_standing: string | null
          contributions_count: number | null
          created_at: string
          helpful_flags_count: number | null
          id: string
          last_calculated_at: string | null
          overall_score: number | null
          quality_content_score: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accurate_reports_count?: number | null
          community_standing?: string | null
          contributions_count?: number | null
          created_at?: string
          helpful_flags_count?: number | null
          id?: string
          last_calculated_at?: string | null
          overall_score?: number | null
          quality_content_score?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          accurate_reports_count?: number | null
          community_standing?: string | null
          contributions_count?: number | null
          created_at?: string
          helpful_flags_count?: number | null
          id?: string
          last_calculated_at?: string | null
          overall_score?: number | null
          quality_content_score?: number | null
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
      user_routines: {
        Row: {
          category: string
          created_at: string | null
          description: string | null
          frequency: string | null
          id: string
          is_active: boolean | null
          routine_name: string
          steps: Json | null
          time_of_day: string | null
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string | null
          description?: string | null
          frequency?: string | null
          id?: string
          is_active?: boolean | null
          routine_name: string
          steps?: Json | null
          time_of_day?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          category?: string
          created_at?: string | null
          description?: string | null
          frequency?: string | null
          id?: string
          is_active?: boolean | null
          routine_name?: string
          steps?: Json | null
          time_of_day?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_routines_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_similarities: {
        Row: {
          category_overlap: number | null
          created_at: string
          id: string
          journey_alignment: number | null
          last_calculated: string
          lifestyle_score: number | null
          overall_score: number | null
          routines_similarity: Json | null
          similarity_score: number
          similarity_type: string
          stuff_overlap: Json | null
          user_a_id: string
          user_b_id: string
        }
        ComputedFields: never
        Insert: {
          category_overlap?: number | null
          created_at?: string
          id?: string
          journey_alignment?: number | null
          last_calculated?: string
          lifestyle_score?: number | null
          overall_score?: number | null
          routines_similarity?: Json | null
          similarity_score?: number
          similarity_type?: string
          stuff_overlap?: Json | null
          user_a_id: string
          user_b_id: string
        }
        Update: {
          category_overlap?: number | null
          created_at?: string
          id?: string
          journey_alignment?: number | null
          last_calculated?: string
          lifestyle_score?: number | null
          overall_score?: number | null
          routines_similarity?: Json | null
          similarity_score?: number
          similarity_type?: string
          stuff_overlap?: Json | null
          user_a_id?: string
          user_b_id?: string
        }
        Relationships: []
      }
      user_stuff: {
        Row: {
          category: string | null
          context: Json | null
          created_at: string | null
          entity_id: string
          entity_type: string | null
          id: string
          sentiment_score: number | null
          source: string
          source_reference_id: string | null
          started_using_at: string | null
          status: string
          stopped_using_at: string | null
          updated_at: string | null
          user_id: string
          watch_for_upgrades: boolean
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          context?: Json | null
          created_at?: string | null
          entity_id: string
          entity_type?: string | null
          id?: string
          sentiment_score?: number | null
          source?: string
          source_reference_id?: string | null
          started_using_at?: string | null
          status?: string
          stopped_using_at?: string | null
          updated_at?: string | null
          user_id: string
          watch_for_upgrades?: boolean
        }
        Update: {
          category?: string | null
          context?: Json | null
          created_at?: string | null
          entity_id?: string
          entity_type?: string | null
          id?: string
          sentiment_score?: number | null
          source?: string
          source_reference_id?: string | null
          started_using_at?: string | null
          status?: string
          stopped_using_at?: string | null
          updated_at?: string | null
          user_id?: string
          watch_for_upgrades?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "user_stuff_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_stuff_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "entity_stats_v2"
            referencedColumns: ["entity_id"]
          },
          {
            foreignKeyName: "user_stuff_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      username_history: {
        Row: {
          created_at: string | null
          id: string
          new_username: string
          old_username: string
          reason: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          new_username: string
          old_username: string
          reason?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          new_username?: string
          old_username?: string
          reason?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "username_history_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      eligible_product_relationships: {
        Row: {
          avg_confidence: number | null
          category: string | null
          confidence_score: number | null
          consensus_count: number | null
          created_at: string | null
          entity_a_id: string | null
          entity_b_id: string | null
          id: string | null
          last_confirmed_at: string | null
          relationship_type: string | null
        }
        ComputedFields: never
        Insert: {
          avg_confidence?: number | null
          category?: string | null
          confidence_score?: number | null
          consensus_count?: number | null
          created_at?: string | null
          entity_a_id?: string | null
          entity_b_id?: string | null
          id?: string | null
          last_confirmed_at?: string | null
          relationship_type?: string | null
        }
        Update: {
          avg_confidence?: number | null
          category?: string | null
          confidence_score?: number | null
          consensus_count?: number | null
          created_at?: string | null
          entity_a_id?: string | null
          entity_b_id?: string | null
          id?: string | null
          last_confirmed_at?: string | null
          relationship_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "product_relationships_entity_a_id_fkey"
            columns: ["entity_a_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_relationships_entity_a_id_fkey"
            columns: ["entity_a_id"]
            isOneToOne: false
            referencedRelation: "entity_stats_v2"
            referencedColumns: ["entity_id"]
          },
          {
            foreignKeyName: "product_relationships_entity_b_id_fkey"
            columns: ["entity_b_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_relationships_entity_b_id_fkey"
            columns: ["entity_b_id"]
            isOneToOne: false
            referencedRelation: "entity_stats_v2"
            referencedColumns: ["entity_id"]
          },
        ]
      }
      eligible_user_entity_journeys: {
        Row: {
          confidence: number | null
          created_at: string | null
          evidence_text: string | null
          from_category: string | null
          from_entity_id: string | null
          from_entity_type: string | null
          from_sentiment: number | null
          id: string | null
          source_review_id: string | null
          to_category: string | null
          to_entity_id: string | null
          to_entity_type: string | null
          to_sentiment: number | null
          transition_type: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          confidence?: number | null
          created_at?: string | null
          evidence_text?: string | null
          from_category?: string | null
          from_entity_id?: string | null
          from_entity_type?: string | null
          from_sentiment?: number | null
          id?: string | null
          source_review_id?: string | null
          to_category?: string | null
          to_entity_id?: string | null
          to_entity_type?: string | null
          to_sentiment?: number | null
          transition_type?: string | null
          user_id?: string | null
        }
        Update: {
          confidence?: number | null
          created_at?: string | null
          evidence_text?: string | null
          from_category?: string | null
          from_entity_id?: string | null
          from_entity_type?: string | null
          from_sentiment?: number | null
          id?: string | null
          source_review_id?: string | null
          to_category?: string | null
          to_entity_id?: string | null
          to_entity_type?: string | null
          to_sentiment?: number | null
          transition_type?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "user_entity_journeys_from_entity_id_fkey"
            columns: ["from_entity_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_entity_journeys_from_entity_id_fkey"
            columns: ["from_entity_id"]
            isOneToOne: false
            referencedRelation: "entity_stats_v2"
            referencedColumns: ["entity_id"]
          },
          {
            foreignKeyName: "user_entity_journeys_source_review_id_fkey"
            columns: ["source_review_id"]
            isOneToOne: false
            referencedRelation: "reviews"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_entity_journeys_to_entity_id_fkey"
            columns: ["to_entity_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_entity_journeys_to_entity_id_fkey"
            columns: ["to_entity_id"]
            isOneToOne: false
            referencedRelation: "entity_stats_v2"
            referencedColumns: ["entity_id"]
          },
          {
            foreignKeyName: "user_entity_journeys_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      entity_stats_v2: {
        Row: {
          average_rating: number | null
          entity_id: string | null
          recommendation_count: number | null
          review_count: number | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      add_comment: {
        Args: {
          p_content: string
          p_item_id: string
          p_item_type: string
          p_parent_id?: string
          p_user_id: string
        }
        Returns: boolean
      }
      add_journey_from_review: {
        Args: {
          p_confidence: number
          p_from_category: string
          p_from_sentiment: number
          p_quote: string
          p_review_id: string
          p_review_updated_at: string
          p_to_category: string
          p_to_entity_id: string
          p_to_sentiment: number
          p_transition_type: string
        }
        Returns: string
      }
      add_relationship_source: {
        Args: {
          p_category: string
          p_confidence: number
          p_entity_a_id: string
          p_entity_b_id: string
          p_extra?: Json
          p_quote: string
          p_relationship_type: string
          p_review_id: string
          p_review_updated_at: string
        }
        Returns: string
      }
      admin_delete_review_update: {
        Args: { p_update_id: string }
        Returns: Json
      }
      admin_get_mux_live_deletion: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_list_decision_phrase_blocks: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_list_media_deletion_candidates: {
        Args: { p_limit?: number; p_status?: string }
        Returns: {
          attempts: number
          claim_token: string | null
          created_at: string
          id: string
          kept_checked_at: string | null
          last_error: string | null
          lease_until: string | null
          next_attempt_at: string
          path: string
          source_id: string | null
          source_table: string | null
          status: string
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "media_deletion_candidates"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      admin_list_mux_candidates: {
        Args: {
          p_limit?: number
          p_offset?: number
          p_reason?: string
          p_search?: string
          p_source_kind?: string
          p_status?: string
        }
        Returns: Json
      }
      admin_list_mux_cleanup_runs: { Args: { p_limit?: number }; Returns: Json }
      admin_list_mux_live_runs: { Args: { p_limit?: number }; Returns: Json }
      admin_list_mux_observations: {
        Args: { p_kind?: string; p_limit?: number; p_offset?: number }
        Returns: Json
      }
      admin_media_deletion_status: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_moderate_entity: {
        Args: {
          _action: string
          _actor_id: string
          _entity_id: string
          _expected_status?: string
          _reason?: string
        }
        Returns: {
          about_source: string | null
          about_updated_at: string | null
          ai_dynamic_review_summary: string | null
          ai_dynamic_review_summary_last_generated_at: string | null
          ai_dynamic_review_summary_model_used: string | null
          api_ref: string | null
          api_source: string | null
          approval_status: string
          approved_at: string | null
          approved_by: string | null
          authors: string[] | null
          cast_crew: Json | null
          category_id: string | null
          created_at: string
          created_by: string | null
          data_quality_score: number | null
          description: string | null
          enrichment_source: string | null
          external_rating: number | null
          external_rating_count: number | null
          external_ratings: Json | null
          geographic_boost: number | null
          id: string
          image_url: string | null
          ingredients: string[] | null
          is_claimed: boolean
          is_deleted: boolean
          is_verified: boolean | null
          isbn: string | null
          languages: string[] | null
          last_enriched_at: string | null
          last_trending_update: string | null
          metadata: Json | null
          name: string
          nutritional_info: Json | null
          open_graph_data: Json | null
          parent_id: string | null
          photo_reference: string | null
          popularity_score: number | null
          price_info: Json | null
          publication_year: number | null
          recent_likes_24h: number | null
          recent_recommendations_24h: number | null
          recent_views_24h: number | null
          rejected_at: string | null
          rejected_by: string | null
          rejection_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          seasonal_boost: number | null
          slug: string | null
          specifications: Json | null
          stored_photo_urls: Json | null
          trending_score_v2: number
          type: Database["public"]["Enums"]["entity_type"]
          updated_at: string
          user_created: boolean | null
          venue: string | null
          verification_date: string | null
          view_velocity: number | null
          website_url: string | null
        }
        SetofOptions: {
          from: "*"
          to: "entities"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_mux_candidate_detail: { Args: { p_id: string }; Returns: Json }
      admin_mux_cleanup_overview: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_mux_cleanup_run_detail: {
        Args: { p_run_id: string }
        Returns: Json
      }
      admin_mux_live_status: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_pending_entity_count: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      admin_review_video_view_stats: {
        Args: { _source?: string; _source_id?: string }
        Returns: {
          anonymous_sessions: number
          qualified_views: number
          registered_viewers: number
          source: string
        }[]
      }
      admin_run_mux_dry_run: { Args: { p_batch?: number }; Returns: Json }
      admin_run_mux_sweep: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_set_decision_phrase_block: {
        Args: {
          p_blocked: boolean
          p_field?: string
          p_phrase: string
          p_reason?: string
        }
        Returns: boolean
      }
      admin_set_mux_live_deletion: {
        Args: { p_enabled: boolean }
        Returns: Json
      }
      calculate_entity_trending_score_v2: {
        Args: { p_entity_id: string }
        Returns: number
      }
      calculate_social_influence_components_v2: {
        Args: {
          p_canonical_type: Database["public"]["Enums"]["entity_type"]
          p_user_id: string
        }
        Returns: {
          contribution_count: number
          follower_count: number
          total_likes: number
        }[]
      }
      calculate_social_influence_score_v2: {
        Args: {
          p_canonical_type: Database["public"]["Enums"]["entity_type"]
          p_user_id: string
        }
        Returns: number
      }
      calculate_trending_hashtags:
        | {
            Args: { p_limit?: number }
            Returns: {
              created_at: string
              id: string
              name_norm: string
              name_original: string
              post_count: number
            }[]
          }
        | {
            Args: { result_limit?: number; time_window_hours?: number }
            Returns: {
              created_at: string
              id: string
              name_norm: string
              name_original: string
              post_count: number
              trending_score: number
            }[]
          }
      calculate_trust_score: { Args: { p_review_id: string }; Returns: number }
      calculate_user_reputation_v2: {
        Args: { p_user_id: string }
        Returns: number
      }
      calculate_user_similarity_v2: {
        Args: { p_user_a: string; p_user_b: string }
        Returns: number
      }
      check_admin_permission: {
        Args: { required_permission?: string }
        Returns: boolean
      }
      check_entity_save: {
        Args: { p_entity_id: string; p_user_id: string }
        Returns: boolean
      }
      check_post_like: {
        Args: { p_post_id: string; p_user_id: string }
        Returns: boolean
      }
      check_post_save: {
        Args: { p_post_id: string; p_user_id: string }
        Returns: boolean
      }
      claim_media_deletions: {
        Args: { p_lease_seconds?: number; p_limit?: number }
        Returns: {
          claim_token: string
          path: string
        }[]
      }
      cleanup_expired_cached_photos: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      cleanup_old_rate_limits: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      cleanup_spaced_hashtags: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      create_brand_and_entity_atomic: {
        Args: {
          _brand_description?: string
          _brand_image_url?: string
          _brand_name: string
          _brand_website_url?: string
          _entity_category_id?: string
          _entity_description?: string
          _entity_image_url?: string
          _entity_metadata?: Json
          _entity_name: string
          _entity_type: Database["public"]["Enums"]["entity_type"]
          _entity_website_url?: string
        }
        Returns: Json
      }
      create_entity_subject: {
        Args: {
          p_api_ref?: string
          p_api_source?: string
          p_metadata?: Json
          p_name: string
          p_parent_id?: string
          p_type: string
          p_website_url?: string
        }
        Returns: Json
      }
      create_storage_open_policy: {
        Args: { bucket_id: string }
        Returns: boolean
      }
      delete_comment: {
        Args: { p_comment_id: string; p_item_type: string; p_user_id: string }
        Returns: boolean
      }
      delete_latest_review_update: {
        Args: { p_expected_update_id: string; p_review_id: string }
        Returns: Json
      }
      delete_post_like: {
        Args: { p_post_id: string; p_user_id: string }
        Returns: undefined
      }
      delete_post_save: {
        Args: { p_post_id: string; p_user_id: string }
        Returns: undefined
      }
      delete_review_thread: { Args: { p_review_id: string }; Returns: Json }
      derived_clear_entity_summary: {
        Args: { p_entity_id: string }
        Returns: undefined
      }
      derived_clear_user_similarities: {
        Args: { p_user_id: string }
        Returns: undefined
      }
      derived_prune_relationship_sources: {
        Args: { p_review_id?: string }
        Returns: number
      }
      detect_potential_duplicates:
        | {
            Args: Record<PropertyKey, never>
            Returns: {
              detection_method: string
              entity_a_id: string
              entity_b_id: string
              similarity_score: number
            }[]
          }
        | { Args: { similarity_threshold?: number }; Returns: number }
      edit_latest_review_update: {
        Args: {
          p_comment: string
          p_media: Json
          p_rating: number
          p_review_id: string
          p_update_id: string
          p_would_recommend: string
        }
        Returns: Json
      }
      entity_slug_is_taken: {
        Args: { candidate: string; exclude_entity_id?: string }
        Returns: boolean
      }
      finish_media_deletion: {
        Args: {
          p_error?: string
          p_outcome: string
          p_path: string
          p_token: string
        }
        Returns: string
      }
      fix_duplicate_slugs: { Args: Record<PropertyKey, never>; Returns: number }
      fuzzy_match_entity: {
        Args: { target_name: string; threshold?: number }
        Returns: {
          id: string
          name: string
          similarity_score: number
          type: Database["public"]["Enums"]["entity_type"]
        }[]
      }
      generate_embedding_async: {
        Args: {
          content_text: string
          content_type: string
          record_id: string
          source?: Json
        }
        Returns: undefined
      }
      generate_entity_slug:
        | { Args: { name: string }; Returns: string }
        | { Args: { entity_id: string; name: string }; Returns: string }
      generate_entity_slug_v2: {
        Args: {
          current_entity_id?: string
          name: string
          parent_id?: string
          requested_slug?: string
        }
        Returns: string
      }
      get_admin_analytics: {
        Args: Record<PropertyKey, never>
        Returns: {
          entities_with_dynamic_reviews: number
          recent_ai_generations: number
          reviews_with_ai_summary: number
          total_entities: number
          total_reviews: number
        }[]
      }
      get_aggregated_network_recommendations_discovery:
        | {
            Args: { p_entity_id: string; p_limit?: number; p_user_id: string }
            Returns: {
              average_rating: number
              entity_id: string
              entity_image_url: string
              entity_name: string
              entity_slug: string
              entity_type: Database["public"]["Enums"]["entity_type"]
              latest_recommendation_date: string
              network_score: number
              parent_id: string
              parent_slug: string
              recommendation_count: number
              recommender_avatars: string[]
              recommender_user_ids: string[]
              recommender_usernames: string[]
            }[]
          }
        | {
            Args: {
              p_following_ids: string[]
              p_limit?: number
              p_user_id: string
            }
            Returns: {
              average_rating: number
              entity_id: string
              entity_image_url: string
              entity_name: string
              entity_type: Database["public"]["Enums"]["entity_type"]
              entity_venue: string
              recent_activity_count: number
              recommendation_count: number
              recommender_avatars: string[]
              recommender_user_ids: string[]
              recommender_usernames: string[]
            }[]
          }
      get_batch_mutual_counts: {
        Args: { target_user_ids: string[]; viewer_id: string }
        Returns: {
          mutual_count: number
          user_id: string
        }[]
      }
      get_batch_mutual_previews: {
        Args: { target_user_ids: string[]; viewer_id: string }
        Returns: {
          avatar_url: string
          first_name: string
          mutual_user_id: string
          target_user_id: string
          total_count: number
          username: string
        }[]
      }
      get_cached_products: {
        Args: { query_text: string }
        Returns: {
          api_ref: string | null
          api_source: string
          created_at: string
          description: string | null
          id: string
          image_url: string | null
          metadata: NonNullable<Json>
          name: string
          query_id: string
          updated_at: string
          venue: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "cached_products"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_canonical_endorsements_for_viewer: {
        Args: {
          p_entity_ids?: string[]
          p_limit?: number
          p_since?: string
          p_user_ids?: string[]
          p_viewer_id: string
        }
        Returns: {
          created_at: string
          effective_rating: number
          entity_id: string
          user_id: string
        }[]
      }
      get_canonical_endorsements_public: {
        Args: {
          p_entity_ids?: string[]
          p_limit?: number
          p_since?: string
          p_user_ids?: string[]
        }
        Returns: {
          created_at: string
          effective_rating: number
          entity_id: string
          user_id: string
        }[]
      }
      get_categories_by_parent: {
        Args: { parent_uuid?: string }
        Returns: {
          description: string
          id: string
          name: string
          parent_id: string
          slug: string
        }[]
      }
      get_category_hierarchy: {
        Args: Record<PropertyKey, never>
        Returns: {
          description: string
          id: string
          name: string
          parent_id: string
          parent_name: string
          slug: string
          subcategories: Json
        }[]
      }
      get_child_entities: {
        Args: { parent_uuid: string }
        Returns: {
          description: string
          id: string
          image_url: string
          name: string
          slug: string
          type: Database["public"]["Enums"]["entity_type"]
        }[]
      }
      get_child_entities_with_ratings: {
        Args: { parent_uuid: string }
        Returns: {
          average_rating: number
          description: string
          id: string
          image_url: string
          latest_review_date: string
          name: string
          price_info: Json
          review_count: number
          slug: string
          specifications: Json
          type: Database["public"]["Enums"]["entity_type"]
          venue: string
        }[]
      }
      get_circle_rating: {
        Args: { p_entity_id: string; p_user_id: string }
        Returns: number
      }
      get_circle_recommendation_count: {
        Args: { p_entity_id: string; p_user_id: string }
        Returns: number
      }
      get_circle_recommendation_counts_batch: {
        Args: { p_entity_ids: string[]; p_user_id: string }
        Returns: {
          circle_count: number
          entity_id: string
        }[]
      }
      get_comments_with_profiles:
        | {
            Args: {
              p_id_field: string
              p_item_id: string
              p_table_name: string
            }
            Returns: {
              avatar_url: string
              content: string
              created_at: string
              first_name: string
              id: string
              last_name: string
              user_id: string
              username: string
            }[]
          }
        | {
            Args: {
              p_current_user_id?: string
              p_id_field: string
              p_item_id: string
              p_table_name: string
            }
            Returns: {
              avatar_url: string
              content: string
              created_at: string
              edited_at: string
              first_name: string
              id: string
              is_from_circle: boolean
              is_liked: boolean
              last_name: string
              like_count: number
              parent_id: string
              reply_count: number
              user_id: string
              username: string
            }[]
          }
      get_dynamic_rating: { Args: { p_entity_id: string }; Returns: number }
      get_embedding_stats: {
        Args: Record<PropertyKey, never>
        Returns: {
          avg_embedding_age_hours: number
          embedding_coverage_percent: number
          rows_with_embeddings: number
          table_name: string
          total_rows: number
        }[]
      }
      get_entity_creation_quota_status: {
        Args: {
          _max_entities?: number
          _required_count?: number
          _user_id: string
          _window_hours?: number
        }
        Returns: Json
      }
      get_entity_decision_signals: {
        Args: { p_entity_id: string }
        Returns: Json
      }
      get_entity_follower_names: {
        Args: { follower_limit?: number; input_entity_id: string }
        Returns: {
          avatar_url: string
          first_name: string
          id: string
          last_name: string
          username: string
        }[]
      }
      get_entity_followers_count: {
        Args: { input_entity_id: string }
        Returns: number
      }
      get_entity_followers_with_context: {
        Args: {
          current_user_id?: string
          follower_limit?: number
          follower_offset?: number
          input_entity_id: string
          relationship_filter?: string
          search_query?: string
        }
        Returns: {
          avatar_url: string
          first_name: string
          followed_at: string
          id: string
          is_following: boolean
          is_mutual: boolean
          last_name: string
          username: string
        }[]
      }
      get_entity_live_stats: {
        Args: { p_entity_id: string }
        Returns: {
          average_rating: number
          recommendation_count: number
          review_count: number
        }[]
      }
      get_entity_recommenders: {
        Args: {
          p_entity_id: string
          p_limit?: number
          p_offset?: number
          p_relationship?: string
          p_search?: string
        }
        Returns: {
          avatar_url: string
          effective_rating: number
          first_name: string
          id: string
          is_following: boolean
          is_mutual: boolean
          last_name: string
          latest_rating: number
          rating: number
          recommended_at: string
          username: string
        }[]
      }
      get_entity_saves_count: { Args: { p_entity_id: string }; Returns: number }
      get_entity_suggestion_stats: {
        Args: { entity_uuid: string }
        Returns: {
          approved_count: number
          pending_count: number
          rejected_count: number
        }[]
      }
      get_fallback_entity_recommendations: {
        Args: {
          p_current_user_id?: string
          p_entity_id: string
          p_limit?: number
        }
        Returns: {
          avg_rating: number
          display_reason: string
          entity_id: string
          entity_image_url: string
          entity_name: string
          entity_slug: string
          entity_type: string
          recommendation_count: number
          trending_score: number
        }[]
      }
      get_follower_count_by_user_id: {
        Args: { user_id: string }
        Returns: number
      }
      get_followers_with_profiles: {
        Args: { current_user_id: string; profile_user_id: string }
        Returns: {
          avatar_url: string
          first_name: string
          id: string
          isFollowing: boolean
          last_name: string
          username: string
        }[]
      }
      get_following_count_by_user_id: {
        Args: { user_id: string }
        Returns: number
      }
      get_following_with_profiles: {
        Args: { current_user_id: string; profile_user_id: string }
        Returns: {
          avatar_url: string
          first_name: string
          id: string
          isFollowing: boolean
          last_name: string
          username: string
        }[]
      }
      get_moderation_metrics: {
        Args: Record<PropertyKey, never>
        Returns: {
          avg_user_reputation: number
          content_quality_score: number
          high_priority_flags_count: number
          pending_duplicates_count: number
          pending_flags_count: number
          resolved_flags_count: number
          total_users_with_reputation: number
        }[]
      }
      get_network_recommendations_discovery: {
        Args: {
          p_current_entity_id: string
          p_limit?: number
          p_user_id: string
        }
        Returns: {
          avatar_url: string
          created_at: string
          entity_id: string
          entity_image_url: string
          entity_name: string
          entity_type: Database["public"]["Enums"]["entity_type"]
          entity_venue: string
          rating: number
          review_count: number
          user_id: string
          username: string
        }[]
      }
      get_owner_review_likes_batch: {
        Args: { p_review_ids: string[] }
        Returns: {
          like_count: number
          review_id: string
        }[]
      }
      get_personalized_entities_v2: {
        Args: { p_limit?: number; p_user_id: string }
        Returns: {
          entity_id: string
          personalization_score: number
          reason: string
        }[]
      }
      get_post_likes_by_posts: {
        Args: { p_post_ids: string[] }
        Returns: {
          like_count: number
          post_id: string
        }[]
      }
      get_profile_mutual_connections: {
        Args: {
          profile_user_id: string
          result_limit?: number
          viewer_id: string
        }
        Returns: {
          avatar_url: string
          first_name: string
          id: string
          total_count: number
          username: string
        }[]
      }
      get_public_flags: { Args: Record<PropertyKey, never>; Returns: Json }
      get_recommendation_count: {
        Args: { p_entity_id: string }
        Returns: number
      }
      get_recommendation_counts_batch: {
        Args: { p_entity_ids: string[] }
        Returns: {
          entity_id: string
          recommendation_count: number
        }[]
      }
      get_review_likes_batch: {
        Args: { p_review_ids: string[] }
        Returns: {
          like_count: number
          review_id: string
        }[]
      }
      get_unread_notification_count: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      get_user_post_likes: {
        Args: { p_post_ids: string[]; p_user_id: string }
        Returns: {
          post_id: string
        }[]
      }
      get_user_post_saves: {
        Args: { p_post_ids: string[]; p_user_id: string }
        Returns: {
          post_id: string
        }[]
      }
      get_user_recommendation_counts_batch: {
        Args: { p_user_ids: string[] }
        Returns: {
          recommendation_count: number
          user_id: string
        }[]
      }
      get_user_review_likes: {
        Args: { p_review_ids: string[]; p_user_id?: string }
        Returns: {
          review_id: string
        }[]
      }
      get_user_review_saves: {
        Args: { p_review_ids: string[]; p_user_id: string }
        Returns: {
          review_id: string
        }[]
      }
      get_who_to_follow_v2: {
        Args: { p_limit?: number; p_user_id: string }
        Returns: {
          activity_count: number
          avatar_url: string
          first_name: string
          last_name: string
          mutuals: number
          profile_quality: number
          reason: string
          score: number
          source: string
          user_id: string
          username: string
        }[]
      }
      has_network_activity: {
        Args: { p_min_count?: number; p_user_id: string }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      increment_comment_count: {
        Args: { item_id: string; table_name: string }
        Returns: undefined
      }
      increment_image_enrich_rate_limit: {
        Args: { _user_id: string }
        Returns: number
      }
      increment_search_rate_limit: {
        Args: { _user_id: string }
        Returns: number
      }
      insert_post_entity: {
        Args: { p_entity_id: string; p_post_id: string }
        Returns: undefined
      }
      insert_post_like: {
        Args: { p_post_id: string; p_user_id: string }
        Returns: undefined
      }
      insert_post_save: {
        Args: { p_post_id: string; p_user_id: string }
        Returns: undefined
      }
      insert_user_mention: {
        Args: { mentioned_user_id: string; post_id: string }
        Returns: undefined
      }
      is_admin_user: { Args: { user_email: string }; Returns: boolean }
      is_current_user_admin: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      is_email_verified: { Args: { check_user_id: string }; Returns: boolean }
      is_non_admin_entity_creation_enabled: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      is_non_admin_search_to_draft_enabled: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      is_query_fresh: {
        Args: { query_text: string; ttl_hours?: number }
        Returns: boolean
      }
      is_search_brand_logo_lookup_enabled: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      is_search_image_cse_fallback_enabled: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      is_search_image_firecrawl_enabled: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      is_trusted_server_context: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      is_valid_embedding_request: {
        Args: {
          p_content_sha256: string
          p_content_type: string
          p_record_id: string
          p_signature: string
          p_timestamp: string
        }
        Returns: boolean
      }
      is_valid_influence_cron_secret: {
        Args: { p_presented: string }
        Returns: boolean
      }
      is_valid_mux_cleanup_cron_secret: {
        Args: { p_presented: string }
        Returns: boolean
      }
      is_valid_trending_cron_secret: {
        Args: { p_presented: string }
        Returns: boolean
      }
      list_kept_media_paths: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      log_admin_action: {
        Args: {
          p_action_type: string
          p_details?: Json
          p_target_id: string
          p_target_type: string
        }
        Returns: undefined
      }
      lookup_latest_recommendation_intent: {
        Args: { p_review_id: string }
        Returns: string
      }
      mark_all_notifications_as_read: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      mark_notifications_as_read: {
        Args: { notification_ids: string[] }
        Returns: string[]
      }
      match_entities_by_name: {
        Args: {
          _limit?: number
          _name: string
          _threshold?: number
          _type: string
        }
        Returns: {
          api_ref: string
          api_source: string
          id: string
          image_url: string
          metadata: Json
          name: string
          parent_id: string
          similarity: number
          slug: string
          type: string
          website_url: string
        }[]
      }
      match_product_relationships: {
        Args: {
          filter_entity_id?: string
          filter_relationship_type?: string
          match_count?: number
          match_threshold?: number
          min_confidence?: number
          query_embedding: string
        }
        Returns: {
          confidence_score: number
          confirmation_count: number
          entity_a_id: string
          entity_b_id: string
          evidence_text: string
          id: string
          related_entity_id: string
          relationship_type: string
          similarity: number
        }[]
      }
      match_profiles: {
        Args: {
          exclude_user_id?: string
          filter_location?: string
          match_count?: number
          match_threshold?: number
          query_embedding: string
        }
        Returns: {
          avatar_url: string
          bio: string
          first_name: string
          id: string
          last_name: string
          location: string
          similarity: number
          username: string
        }[]
      }
      match_reviews: {
        Args: {
          filter_category?: string
          filter_entity_id?: string
          filter_user_id?: string
          match_count?: number
          match_threshold?: number
          min_rating?: number
          query_embedding: string
        }
        Returns: {
          category: string
          created_at: string
          description: string
          entity_id: string
          id: string
          rating: number
          similarity: number
          title: string
          user_id: string
        }[]
      }
      match_user_memories: {
        Args: {
          filter_memory_type?: string
          match_count?: number
          match_threshold?: number
          min_importance?: number
          p_user_id: string
          query_embedding: string
        }
        Returns: {
          access_count: number
          content: string
          created_at: string
          id: string
          importance_score: number
          last_accessed_at: string
          memory_type: string
          similarity: number
        }[]
      }
      media_cleanup_processing_enabled: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      media_guard_added: {
        Args: { p_new: string[]; p_old: string[] }
        Returns: undefined
      }
      media_path_keep_count: { Args: { p: string }; Returns: number }
      media_path_lock: { Args: { p: string }; Returns: undefined }
      media_queue_removed: {
        Args: {
          p_id: string
          p_new: string[]
          p_old: string[]
          p_table: string
        }
        Returns: undefined
      }
      media_url_decode: { Args: { p: string }; Returns: string }
      migrate_to_hierarchical_slugs: {
        Args: { batch_size?: number }
        Returns: {
          entities_processed: string[]
          updated_count: number
        }[]
      }
      mux_abandon_composer_uploads: {
        Args: { p_reason: string; p_upload_ids: string[] }
        Returns: Json
      }
      mux_asset_reference_state: { Args: { p_asset_id: string }; Returns: Json }
      mux_cleanup_claim_live: {
        Args: { p_candidate_id?: string; p_run_id: string }
        Returns: Json
      }
      mux_cleanup_dry_run: { Args: { p_limit?: number }; Returns: Json }
      mux_cleanup_due_live: { Args: { p_limit?: number }; Returns: string[] }
      mux_cleanup_execute_run: {
        Args: {
          p_actor: string
          p_kind: string
          p_limit: number
          p_source: string
        }
        Returns: Json
      }
      mux_cleanup_finalize_live: {
        Args: {
          p_candidate_id: string
          p_http_status: number
          p_lease_id: string
          p_outcome: string
          p_run_id: string
        }
        Returns: Json
      }
      mux_cleanup_may_delete: {
        Args: { p_candidate_id: string; p_lease_id: string }
        Returns: boolean
      }
      mux_cleanup_mode: { Args: Record<PropertyKey, never>; Returns: string }
      mux_cleanup_require_admin: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      mux_cleanup_run_json: {
        Args: {
          r: Omit<
            Database["public"]["Tables"]["mux_cleanup_runs"]["Row"],
            Database["public"]["Tables"]["mux_cleanup_runs"]["ComputedFields"]
          >
        }
        Returns: Json
      }
      mux_cleanup_sweep: { Args: { p_limit?: number }; Returns: Json }
      mux_cleanup_try_run_lock: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      mux_enqueue_asset_locked: {
        Args: {
          p_asset_id: string
          p_reason: string
          p_source_id: string
          p_source_kind: string
          p_upload_record_id: string
        }
        Returns: undefined
      }
      mux_enqueue_removed_media: {
        Args: {
          p_new: Json
          p_old: Json
          p_reason: string
          p_source_id: string
          p_source_kind: string
        }
        Returns: undefined
      }
      mux_live_run_finish: {
        Args: {
          p_error_category?: string
          p_id: string
          p_results: Json
          p_selected: number
          p_status: string
        }
        Returns: undefined
      }
      mux_live_run_start: {
        Args: { p_trigger_source: string; p_worker_run_id: string }
        Returns: string
      }
      mux_lock_assets: { Args: { p_asset_ids: string[] }; Returns: undefined }
      mux_protect_historical_media: {
        Args: { p_media: Json; p_source_id: string }
        Returns: undefined
      }
      mux_reconcile_abandoned_uploads: {
        Args: { p_limit?: number }
        Returns: number
      }
      mux_reconcile_silently_abandoned_uploads: {
        Args: { p_limit?: number }
        Returns: number
      }
      mux_rescue_attached_media: { Args: { p_media: Json }; Returns: undefined }
      mux_resolve_media_assets: {
        Args: { p_media: Json }
        Returns: {
          embedded_asset_id: string
          mux_asset_id: string
          mux_upload_id: string
          upload_record_id: string
        }[]
      }
      mux_upload_saved_reference: {
        Args: { p_asset_id: string; p_upload_id: string }
        Returns: boolean
      }
      normalize_identity_name: { Args: { input_name: string }; Returns: string }
      normalize_owned_media_path: { Args: { p: string }; Returns: string }
      notification_allowed: {
        Args: { _category: string; _user_id: string }
        Returns: boolean
      }
      owned_media_paths_from_jsonb: { Args: { j: Json }; Returns: string[] }
      parse_comment_mentions: {
        Args: { p_author_id: string; p_content: string }
        Returns: {
          user_id: string
          username: string
        }[]
      }
      patch_content_media_from_mux: {
        Args: { p_mapping_id: string }
        Returns: string
      }
      patch_review_media_from_mux: {
        Args: { p_mapping_id: string }
        Returns: string
      }
      post_media_assign_ids: {
        Args: { p_new: Json; p_old: Json }
        Returns: Json
      }
      post_media_identity: { Args: { p_item: Json }; Returns: string }
      post_media_storage_key: { Args: { p_url: string }; Returns: string }
      post_media_video_count: { Args: { p_media: Json }; Returns: number }
      post_mux_link_items: {
        Args: { p_media: Json; p_post_id: string }
        Returns: Json
      }
      post_mux_patch_is_valid: {
        Args: { p_new: Json; p_old: Json }
        Returns: boolean
      }
      post_mux_strip: { Args: { p_item: Json }; Returns: Json }
      post_mux_truth_item: {
        Args: { p_item: Json; p_owner: string }
        Returns: Json
      }
      preview_hierarchical_migration: {
        Args: Record<PropertyKey, never>
        Returns: {
          current_slug: string
          entity_id: string
          entity_name: string
          entity_type: Database["public"]["Enums"]["entity_type"]
          new_slug: string
          parent_name: string
          would_change: boolean
        }[]
      }
      prune_image_enrich_rate_limits: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      prune_retracted_notifications: {
        Args: { p_limit?: number }
        Returns: number
      }
      prune_search_rate_limits: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      recheck_kept_media: { Args: { p_limit?: number }; Returns: number }
      recompute_review_timeline_state: {
        Args: { p_review_id: string }
        Returns: undefined
      }
      reconcile_post_mux_mappings: {
        Args: { p_post_id: string }
        Returns: Json
      }
      refresh_social_influence_scores_v2: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      relationship_sources_eligible: {
        Args: { p_metadata: Json }
        Returns: boolean
      }
      repair_hashtag_relationships: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      resolve_review_recommendation: {
        Args: {
          p_category: string
          p_effective_rating: number
          p_envelope: Json
          p_latest_intent: string
        }
        Returns: Json
      }
      review_cover_from_media: { Args: { p_media: Json }; Returns: string }
      review_media_only_trusted_mux_changes: {
        Args: { p_new: Json; p_old: Json; p_owner: string }
        Returns: boolean
      }
      review_media_video_count: { Args: { p_media: Json }; Returns: number }
      review_mux_patch_is_valid: {
        Args: { p_new: Json; p_old: Json }
        Returns: boolean
      }
      review_mux_truth_item: {
        Args: { p_item: Json; p_owner: string }
        Returns: Json
      }
      review_owned_paths: {
        Args: { p_image: string; p_media: Json }
        Returns: string[]
      }
      review_timeline_lock_key: {
        Args: { p_review_id: string }
        Returns: number
      }
      run_duplicate_detection: {
        Args: Record<PropertyKey, never>
        Returns: {
          duplicates_found: number
          duplicates_inserted: number
        }[]
      }
      search_all_content: {
        Args: {
          match_threshold?: number
          p_user_id?: string
          query_embedding: string
          results_per_type?: number
        }
        Returns: {
          content_id: string
          content_type: string
          description: string
          metadata: Json
          similarity: number
          title: string
        }[]
      }
      search_categories: {
        Args: { search_query: string }
        Returns: {
          description: string
          id: string
          match_type: string
          name: string
          parent_id: string
          parent_name: string
          slug: string
        }[]
      }
      select_trending_candidates_v2: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      set_app_flag: {
        Args: { _key: string; _reason?: string; _value: Json }
        Returns: Json
      }
      slugify_entity_name: { Args: { input_name: string }; Returns: string }
      store_entity_ai_summary: {
        Args: {
          p_entity_id: string
          p_model: string
          p_sources: Json
          p_summary: string
        }
        Returns: boolean
      }
      store_review_ai_summary: {
        Args: {
          p_model: string
          p_review_id: string
          p_review_updated_at: string
          p_summary: string
        }
        Returns: boolean
      }
      store_review_embedding: {
        Args: {
          p_description: string
          p_embedding: string
          p_review_id: string
          p_title: string
        }
        Returns: boolean
      }
      sync_mux_post_mappings: {
        Args: { p_content_id: string; p_items: Json }
        Returns: Json
      }
      sync_mux_post_mappings_core: {
        Args: { p_content_id: string; p_items: Json; p_patch: boolean }
        Returns: Json
      }
      sync_review_mux_mappings: {
        Args: { p_id: string; p_media: Json; p_type: string; p_user: string }
        Returns: undefined
      }
      toggle_comment_like: {
        Args: {
          p_comment_id: string
          p_comment_type: string
          p_user_id: string
        }
        Returns: boolean
      }
      toggle_entity_save: {
        Args: { p_entity_id: string; p_user_id: string }
        Returns: boolean
      }
      toggle_post_like: {
        Args: { p_post_id: string; p_user_id: string }
        Returns: boolean
      }
      toggle_post_save: {
        Args: { p_post_id: string; p_user_id: string }
        Returns: boolean
      }
      toggle_review_like: {
        Args: { p_review_id: string; p_user_id?: string }
        Returns: boolean
      }
      toggle_review_save: {
        Args: { p_review_id: string; p_user_id: string }
        Returns: boolean
      }
      update_all_trending_scores_v2: {
        Args: { p_bootstrap?: boolean }
        Returns: number
      }
      update_comment: {
        Args: {
          p_comment_id: string
          p_content: string
          p_item_type: string
          p_user_id: string
        }
        Returns: boolean
      }
      update_profile_preferences: {
        Args: { preferences: Json; user_id: string }
        Returns: boolean
      }
      user_has_pending_suggestion: {
        Args: { entity_uuid: string; user_uuid: string }
        Returns: boolean
      }
      validate_entity_http_url: {
        Args: { _field_name: string; _url: string }
        Returns: string
      }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user"
      entity_type:
        | "book"
        | "movie"
        | "place"
        | "product"
        | "food"
        | "tv_show"
        | "course"
        | "app"
        | "game"
        | "experience"
        | "brand"
        | "event"
        | "service"
        | "professional"
        | "others"
      flag_status: "pending" | "resolved" | "dismissed"
      flag_type:
        | "inappropriate_content"
        | "spam"
        | "misleading_information"
        | "copyright_violation"
        | "duplicate"
        | "other"
      mux_upload_status:
        | "waiting"
        | "asset_created"
        | "ready"
        | "errored"
        | "cancelled"
      post_type:
        | "experience"
        | "review"
        | "recommendation"
        | "comparison"
        | "question"
        | "tip"
      recommendation_category: "food" | "movie" | "product" | "book" | "place"
      recommendation_visibility: "public" | "private" | "circle_only"
      suggestion_status: "pending" | "approved" | "rejected" | "applied"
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
      app_role: ["admin", "moderator", "user"],
      entity_type: [
        "book",
        "movie",
        "place",
        "product",
        "food",
        "tv_show",
        "course",
        "app",
        "game",
        "experience",
        "brand",
        "event",
        "service",
        "professional",
        "others",
      ],
      flag_status: ["pending", "resolved", "dismissed"],
      flag_type: [
        "inappropriate_content",
        "spam",
        "misleading_information",
        "copyright_violation",
        "duplicate",
        "other",
      ],
      mux_upload_status: [
        "waiting",
        "asset_created",
        "ready",
        "errored",
        "cancelled",
      ],
      post_type: [
        "experience",
        "review",
        "recommendation",
        "comparison",
        "question",
        "tip",
      ],
      recommendation_category: ["food", "movie", "product", "book", "place"],
      recommendation_visibility: ["public", "private", "circle_only"],
      suggestion_status: ["pending", "approved", "rejected", "applied"],
    },
  },
} as const
