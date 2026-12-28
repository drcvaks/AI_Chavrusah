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
    PostgrestVersion: "14.18"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      learning_sessions: {
        Row: {
          context_type: string
          daf: string | null
          depth_mode: Database["public"]["Enums"]["learning_depth_mode"]
          ended_at: string | null
          id: string
          mesechta: string | null
          parsha: string | null
          sefer: string | null
          started_at: string
          title: string
          topic: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          context_type?: string
          daf?: string | null
          depth_mode?: Database["public"]["Enums"]["learning_depth_mode"]
          ended_at?: string | null
          id?: string
          mesechta?: string | null
          parsha?: string | null
          sefer?: string | null
          started_at?: string
          title: string
          topic?: string | null
          user_id: string
        }
        Update: {
          context_type?: string
          daf?: string | null
          depth_mode?: Database["public"]["Enums"]["learning_depth_mode"]
          ended_at?: string | null
          id?: string
          mesechta?: string | null
          parsha?: string | null
          sefer?: string | null
          started_at?: string
          title?: string
          topic?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "learning_sessions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      library_approval_events: {
        Row: {
          admin_id: string | null
          admin_name: string
          approved: boolean
          created_at: string
          id: string
          revision: number
          work_id: string
        }
        ComputedFields: never
        Insert: {
          admin_id?: string | null
          admin_name: string
          approved: boolean
          created_at?: string
          id?: string
          revision: number
          work_id: string
        }
        Update: {
          admin_id?: string | null
          admin_name?: string
          approved?: boolean
          created_at?: string
          id?: string
          revision?: number
          work_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "library_approval_events_admin_id_fkey"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "library_approval_events_work_id_fkey"
            columns: ["work_id"]
            isOneToOne: false
            referencedRelation: "library_works"
            referencedColumns: ["id"]
          },
        ]
      }
      library_categories: {
        Row: {
          active: boolean
          he_title: string
          key: string
          parent_key: string | null
          path: string[]
          position: number
          title: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          he_title?: string
          key: string
          parent_key?: string | null
          path: string[]
          position: number
          title: string
        }
        Update: {
          active?: boolean
          he_title?: string
          key?: string
          parent_key?: string | null
          path?: string[]
          position?: number
          title?: string
        }
        Relationships: []
      }
      library_edition_events: {
        Row: {
          admin_id: string | null
          admin_name: string
          allowed: boolean
          created_at: string
          id: string
          preferred: boolean
          revision: number
          version_key: string
        }
        ComputedFields: never
        Insert: {
          admin_id?: string | null
          admin_name: string
          allowed: boolean
          created_at?: string
          id?: string
          preferred?: boolean
          revision: number
          version_key: string
        }
        Update: {
          admin_id?: string | null
          admin_name?: string
          allowed?: boolean
          created_at?: string
          id?: string
          preferred?: boolean
          revision?: number
          version_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "library_edition_events_admin_id_fkey"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "library_edition_events_version_key_fkey"
            columns: ["version_key"]
            isOneToOne: false
            referencedRelation: "library_editions"
            referencedColumns: ["version_key"]
          },
        ]
      }
      library_editions: {
        Row: {
          active: boolean
          current_selection_id: string | null
          fetched_at: string
          language: string
          language_family: string
          metadata: NonNullable<Json>
          version_key: string
          version_title: string
          work_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          current_selection_id?: string | null
          fetched_at?: string
          language: string
          language_family: string
          metadata: NonNullable<Json>
          version_key: string
          version_title: string
          work_id: string
        }
        Update: {
          active?: boolean
          current_selection_id?: string | null
          fetched_at?: string
          language?: string
          language_family?: string
          metadata?: NonNullable<Json>
          version_key?: string
          version_title?: string
          work_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "edition_current_selection"
            columns: ["version_key", "current_selection_id"]
            isOneToOne: false
            referencedRelation: "library_edition_events"
            referencedColumns: ["version_key", "id"]
          },
          {
            foreignKeyName: "library_editions_work_id_fkey"
            columns: ["work_id"]
            isOneToOne: false
            referencedRelation: "library_works"
            referencedColumns: ["id"]
          },
        ]
      }
      library_memberships: {
        Row: {
          category_key: string
          work_id: string
        }
        ComputedFields: never
        Insert: {
          category_key: string
          work_id: string
        }
        Update: {
          category_key?: string
          work_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "library_memberships_category_key_fkey"
            columns: ["category_key"]
            isOneToOne: false
            referencedRelation: "library_categories"
            referencedColumns: ["key"]
          },
          {
            foreignKeyName: "library_memberships_work_id_fkey"
            columns: ["work_id"]
            isOneToOne: false
            referencedRelation: "library_works"
            referencedColumns: ["id"]
          },
        ]
      }
      library_shortlist_snapshots: {
        Row: {
          actor_id: string
          data: NonNullable<Json>
          id: string
          observed_at: string
          work_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          data: NonNullable<Json>
          id?: string
          observed_at?: string
          work_id: string
        }
        Update: {
          actor_id?: string
          data?: NonNullable<Json>
          id?: string
          observed_at?: string
          work_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "library_shortlist_snapshots_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "library_shortlist_snapshots_work_id_fkey"
            columns: ["work_id"]
            isOneToOne: false
            referencedRelation: "library_works"
            referencedColumns: ["id"]
          },
        ]
      }
      library_sync_runs: {
        Row: {
          admin_id: string | null
          id: string
          new_count: number
          new_titles: NonNullable<Json>
          removed_count: number
          synced_at: string
          work_count: number
        }
        ComputedFields: never
        Insert: {
          admin_id?: string | null
          id?: string
          new_count: number
          new_titles: NonNullable<Json>
          removed_count: number
          synced_at?: string
          work_count: number
        }
        Update: {
          admin_id?: string | null
          id?: string
          new_count?: number
          new_titles?: NonNullable<Json>
          removed_count?: number
          synced_at?: string
          work_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "library_sync_runs_admin_id_fkey"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      library_works: {
        Row: {
          active: boolean
          authors: NonNullable<Json>
          current_approval_id: string | null
          editions_checked_at: string | null
          first_seen_at: string
          he_title: string
          id: string
          index_metadata: Json | null
          metadata: NonNullable<Json>
          metadata_fetched_at: string | null
          paths: NonNullable<Json>
          policy_category_keys: string[]
          synced_at: string
          title: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          authors?: NonNullable<Json>
          current_approval_id?: string | null
          editions_checked_at?: string | null
          first_seen_at?: string
          he_title?: string
          id?: string
          index_metadata?: Json | null
          metadata: NonNullable<Json>
          metadata_fetched_at?: string | null
          paths: NonNullable<Json>
          policy_category_keys: string[]
          synced_at?: string
          title: string
        }
        Update: {
          active?: boolean
          authors?: NonNullable<Json>
          current_approval_id?: string | null
          editions_checked_at?: string | null
          first_seen_at?: string
          he_title?: string
          id?: string
          index_metadata?: Json | null
          metadata?: NonNullable<Json>
          metadata_fetched_at?: string | null
          paths?: NonNullable<Json>
          policy_category_keys?: string[]
          synced_at?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "library_approval_same_work"
            columns: ["id", "current_approval_id"]
            isOneToOne: false
            referencedRelation: "library_approval_events"
            referencedColumns: ["work_id", "id"]
          },
          {
            foreignKeyName: "library_current_approval"
            columns: ["current_approval_id"]
            isOneToOne: false
            referencedRelation: "library_approval_events"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          created_at: string
          id: string
          metadata: NonNullable<Json>
          session_id: string
          speaker: string
          text: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          session_id: string
          speaker: string
          text: string
        }
        Update: {
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          session_id?: string
          speaker?: string
          text?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "learning_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      note_anchor_sources: {
        Row: {
          note_id: string
          rank: number
          reference_label: string
          source_hit_id: string | null
          verification_status: string
          why_central: string
        }
        ComputedFields: never
        Insert: {
          note_id: string
          rank: number
          reference_label: string
          source_hit_id?: string | null
          verification_status?: string
          why_central?: string
        }
        Update: {
          note_id?: string
          rank?: number
          reference_label?: string
          source_hit_id?: string | null
          verification_status?: string
          why_central?: string
        }
        Relationships: [
          {
            foreignKeyName: "note_anchor_sources_note_id_fkey"
            columns: ["note_id"]
            isOneToOne: false
            referencedRelation: "notes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "note_anchor_sources_source_hit_id_fkey"
            columns: ["source_hit_id"]
            isOneToOne: false
            referencedRelation: "source_hits"
            referencedColumns: ["id"]
          },
        ]
      }
      note_facets: {
        Row: {
          facet_type: string
          facet_value: string
          note_id: string
        }
        ComputedFields: never
        Insert: {
          facet_type: string
          facet_value: string
          note_id: string
        }
        Update: {
          facet_type?: string
          facet_value?: string
          note_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "note_facets_note_id_fkey"
            columns: ["note_id"]
            isOneToOne: false
            referencedRelation: "notes"
            referencedColumns: ["id"]
          },
        ]
      }
      note_sessions: {
        Row: {
          note_id: string
          session_id: string
        }
        ComputedFields: never
        Insert: {
          note_id: string
          session_id: string
        }
        Update: {
          note_id?: string
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "note_sessions_note_id_fkey"
            columns: ["note_id"]
            isOneToOne: false
            referencedRelation: "notes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "note_sessions_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "learning_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      note_sources: {
        Row: {
          claim_locator: string | null
          note_version_id: string
          source_hit_id: string
          usage_type: string
        }
        ComputedFields: never
        Insert: {
          claim_locator?: string | null
          note_version_id: string
          source_hit_id: string
          usage_type?: string
        }
        Update: {
          claim_locator?: string | null
          note_version_id?: string
          source_hit_id?: string
          usage_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "note_sources_note_version_id_fkey"
            columns: ["note_version_id"]
            isOneToOne: false
            referencedRelation: "note_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "note_sources_source_hit_id_fkey"
            columns: ["source_hit_id"]
            isOneToOne: false
            referencedRelation: "source_hits"
            referencedColumns: ["id"]
          },
        ]
      }
      note_versions: {
        Row: {
          author_display_name: string
          author_thesis_snapshot: string
          body: string
          change_reason: string
          created_at: string
          created_by: string
          id: string
          note_id: string
          parent_version_id: string | null
          summary: string
          title_snapshot: string
          version_number: number
        }
        ComputedFields: never
        Insert: {
          author_display_name: string
          author_thesis_snapshot: string
          body: string
          change_reason: string
          created_at?: string
          created_by: string
          id?: string
          note_id: string
          parent_version_id?: string | null
          summary?: string
          title_snapshot: string
          version_number: number
        }
        Update: {
          author_display_name?: string
          author_thesis_snapshot?: string
          body?: string
          change_reason?: string
          created_at?: string
          created_by?: string
          id?: string
          note_id?: string
          parent_version_id?: string | null
          summary?: string
          title_snapshot?: string
          version_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "note_versions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "note_versions_note_id_fkey"
            columns: ["note_id"]
            isOneToOne: false
            referencedRelation: "notes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "note_versions_note_id_parent_version_id_fkey"
            columns: ["note_id", "parent_version_id"]
            isOneToOne: false
            referencedRelation: "note_versions"
            referencedColumns: ["note_id", "id"]
          },
        ]
      }
      notes: {
        Row: {
          author_display_name: string
          author_thesis: string
          created_at: string
          current_version_id: string
          id: string
          owner_user_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_display_name: string
          author_thesis: string
          created_at?: string
          current_version_id: string
          id?: string
          owner_user_id: string
          title: string
          updated_at?: string
        }
        Update: {
          author_display_name?: string
          author_thesis?: string
          created_at?: string
          current_version_id?: string
          id?: string
          owner_user_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "current_version_same_note"
            columns: ["id", "current_version_id"]
            isOneToOne: false
            referencedRelation: "note_versions"
            referencedColumns: ["note_id", "id"]
          },
          {
            foreignKeyName: "notes_owner_user_id_fkey"
            columns: ["owner_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          default_depth_mode: Database["public"]["Enums"]["learning_depth_mode"]
          display_name: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          default_depth_mode?: Database["public"]["Enums"]["learning_depth_mode"]
          display_name: string
          id: string
          role?: Database["public"]["Enums"]["app_role"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          default_depth_mode?: Database["public"]["Enums"]["learning_depth_mode"]
          display_name?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          updated_at?: string
        }
        Relationships: []
      }
      questions: {
        Row: {
          created_at: string
          id: string
          note_id: string | null
          owner_user_id: string
          question_text: string
          session_id: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          note_id?: string | null
          owner_user_id: string
          question_text: string
          session_id?: string | null
          status?: string
        }
        Update: {
          created_at?: string
          id?: string
          note_id?: string | null
          owner_user_id?: string
          question_text?: string
          session_id?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "questions_note_id_fkey"
            columns: ["note_id"]
            isOneToOne: false
            referencedRelation: "notes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "questions_owner_user_id_fkey"
            columns: ["owner_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "questions_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "learning_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      source_authorizations: {
        Row: {
          confirmed_at: string
          expires_at: string
          id: string
          policy_revision: number
          policy_rule_id: string
          revoked_at: string | null
          session_id: string
          source_key: string
          user_id: string
          version_key: string
        }
        ComputedFields: never
        Insert: {
          confirmed_at?: string
          expires_at: string
          id?: string
          policy_revision: number
          policy_rule_id: string
          revoked_at?: string | null
          session_id: string
          source_key: string
          user_id: string
          version_key: string
        }
        Update: {
          confirmed_at?: string
          expires_at?: string
          id?: string
          policy_revision?: number
          policy_rule_id?: string
          revoked_at?: string | null
          session_id?: string
          source_key?: string
          user_id?: string
          version_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "source_authorizations_policy_rule_id_fkey"
            columns: ["policy_rule_id"]
            isOneToOne: false
            referencedRelation: "source_policy_rules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "source_authorizations_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "learning_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "source_authorizations_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      source_hits: {
        Row: {
          author_keys: string[]
          authorization_id: string | null
          canonical_ref: string
          categories: string[]
          he_title: string | null
          id: string
          is_mock: boolean
          language: string
          library_approval_id: string | null
          library_work_id: string | null
          policy_decision: string
          policy_rule_id: string | null
          policy_snapshot: NonNullable<Json>
          provenance_metadata: NonNullable<Json>
          provider: string
          retrieved_at: string
          retrieved_text: string
          session_id: string
          source_key: string
          title: string
          user_id: string
          version_key: string
          version_title: string
          work_key: string
        }
        ComputedFields: never
        Insert: {
          author_keys: string[]
          authorization_id?: string | null
          canonical_ref: string
          categories: string[]
          he_title?: string | null
          id?: string
          is_mock: boolean
          language: string
          library_approval_id?: string | null
          library_work_id?: string | null
          policy_decision: string
          policy_rule_id?: string | null
          policy_snapshot: NonNullable<Json>
          provenance_metadata: NonNullable<Json>
          provider: string
          retrieved_at?: string
          retrieved_text: string
          session_id: string
          source_key: string
          title: string
          user_id: string
          version_key: string
          version_title: string
          work_key: string
        }
        Update: {
          author_keys?: string[]
          authorization_id?: string | null
          canonical_ref?: string
          categories?: string[]
          he_title?: string | null
          id?: string
          is_mock?: boolean
          language?: string
          library_approval_id?: string | null
          library_work_id?: string | null
          policy_decision?: string
          policy_rule_id?: string | null
          policy_snapshot?: NonNullable<Json>
          provenance_metadata?: NonNullable<Json>
          provider?: string
          retrieved_at?: string
          retrieved_text?: string
          session_id?: string
          source_key?: string
          title?: string
          user_id?: string
          version_key?: string
          version_title?: string
          work_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "source_hit_library_authority"
            columns: ["library_work_id", "library_approval_id"]
            isOneToOne: false
            referencedRelation: "library_approval_events"
            referencedColumns: ["work_id", "id"]
          },
          {
            foreignKeyName: "source_hits_authorization_id_fkey"
            columns: ["authorization_id"]
            isOneToOne: false
            referencedRelation: "source_authorizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "source_hits_library_approval_id_fkey"
            columns: ["library_approval_id"]
            isOneToOne: false
            referencedRelation: "library_approval_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "source_hits_library_work_id_fkey"
            columns: ["library_work_id"]
            isOneToOne: false
            referencedRelation: "library_works"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "source_hits_policy_rule_id_fkey"
            columns: ["policy_rule_id"]
            isOneToOne: false
            referencedRelation: "source_policy_rules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "source_hits_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "learning_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "source_hits_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      source_policy_rules: {
        Row: {
          active: boolean
          admin_display_name: string
          created_at: string
          created_by_admin: string | null
          id: string
          reason: string
          retired_at: string | null
          retired_by_admin: string | null
          retired_by_display_name: string | null
          retirement_reason: string | null
          retirement_revision: number | null
          revision: number
          scope_key: string
          scope_type: string
          state: string
          supersedes_rule_id: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          admin_display_name: string
          created_at?: string
          created_by_admin?: string | null
          id?: string
          reason?: string
          retired_at?: string | null
          retired_by_admin?: string | null
          retired_by_display_name?: string | null
          retirement_reason?: string | null
          retirement_revision?: number | null
          revision: number
          scope_key: string
          scope_type: string
          state: string
          supersedes_rule_id?: string | null
        }
        Update: {
          active?: boolean
          admin_display_name?: string
          created_at?: string
          created_by_admin?: string | null
          id?: string
          reason?: string
          retired_at?: string | null
          retired_by_admin?: string | null
          retired_by_display_name?: string | null
          retirement_reason?: string | null
          retirement_revision?: number | null
          revision?: number
          scope_key?: string
          scope_type?: string
          state?: string
          supersedes_rule_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "source_policy_rules_created_by_admin_fkey"
            columns: ["created_by_admin"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "source_policy_rules_retired_by_admin_fkey"
            columns: ["retired_by_admin"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "source_policy_rules_supersedes_rule_id_fkey"
            columns: ["supersedes_rule_id"]
            isOneToOne: false
            referencedRelation: "source_policy_rules"
            referencedColumns: ["id"]
          },
        ]
      }
      source_sheets: {
        Row: {
          created_at: string
          entries: NonNullable<Json>
          id: string
          introduction: string
          owner_id: string
          revision: number
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entries?: NonNullable<Json>
          id?: string
          introduction?: string
          owner_id: string
          revision?: number
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          entries?: NonNullable<Json>
          id?: string
          introduction?: string
          owner_id?: string
          revision?: number
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "source_sheets_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      authorize_source_once: {
        Args: { p_session_id: string; p_source_key: string }
        Returns: string
      }
      is_global_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      library_allowed_editions: {
        Args: { p_actor: string; p_session: string; p_work: string }
        Returns: Json
      }
      library_apply_edition: {
        Args: {
          p_category: string
          p_default?: boolean
          p_expected_revision: number
          p_version: string
          p_work_ids: string[]
        }
        Returns: Json
      }
      library_available: { Args: Record<PropertyKey, never>; Returns: Json }
      library_bulk_edition_targets: {
        Args: { p_category: string; p_version: string }
        Returns: Json
      }
      library_category_selection: {
        Args: { p_category: string }
        Returns: Json
      }
      library_decide: {
        Args: {
          p_actor: string
          p_session: string
          p_version?: string
          p_work: string
        }
        Returns: Json
      }
      library_edition_config: {
        Args: { p_actor: string; p_work: string }
        Returns: Json
      }
      library_edition_export_import: {
        Args: {
          p_actor: string
          p_exported_at: string
          p_final?: boolean
          p_rows: Json
        }
        Returns: number
      }
      library_edition_index_claim: { Args: { p_token: string }; Returns: Json }
      library_edition_index_finish: {
        Args: { p_editions?: Json; p_lease: string; p_work: string }
        Returns: boolean
      }
      library_edition_index_request: {
        Args: { p_category?: string; p_force?: boolean; p_version?: string }
        Returns: Json
      }
      library_edition_index_status: {
        Args: { p_category?: string }
        Returns: Json
      }
      library_get_work: { Args: { p_id: string }; Returns: Json }
      library_import: {
        Args: { p_actor: string; p_catalog: Json }
        Returns: Json
      }
      library_link_candidates: {
        Args: { p_actor: string; p_session: string; p_titles: string[] }
        Returns: Json
      }
      library_metadata: {
        Args: { p_actor: string; p_id: string; p_metadata: Json }
        Returns: undefined
      }
      library_overview: { Args: Record<PropertyKey, never>; Returns: Json }
      library_page: {
        Args: {
          p_category?: string
          p_offset?: number
          p_query?: string
          p_status?: string
        }
        Returns: Json
      }
      library_preview_permitted: {
        Args: { p_actor: string; p_version: string; p_work: string }
        Returns: boolean
      }
      library_publish: {
        Args: {
          p_actor: string
          p_data: Json
          p_session: string
          p_work: string
        }
        Returns: Json
      }
      library_register_editions: {
        Args: { p_actor: string; p_editions: Json; p_work: string }
        Returns: undefined
      }
      library_review_permissions: {
        Args: { p_actor: string; p_versions: string[]; p_work: string }
        Returns: Json
      }
      library_save: {
        Args: { p_changes: Json; p_expected_revision: number }
        Returns: undefined
      }
      library_save_editions: {
        Args: { p_choices: Json; p_expected_revision: number; p_work: string }
        Returns: undefined
      }
      library_shortlist_snapshot: {
        Args: { p_actor: string; p_data?: Json; p_work: string }
        Returns: Json
      }
      library_sync_batch: {
        Args: {
          p_actor: string
          p_run: string
          p_sequence: number
          p_works: Json
        }
        Returns: undefined
      }
      library_sync_cancel: {
        Args: { p_actor: string; p_run: string }
        Returns: undefined
      }
      library_sync_commit: {
        Args: { p_actor: string; p_count: number; p_run: string }
        Returns: Json
      }
      library_sync_start: {
        Args: { p_actor: string; p_categories: Json }
        Returns: string
      }
      library_tree_works: {
        Args: { p_category: string; p_offset?: number; p_status?: string }
        Returns: Json
      }
      library_work_server: {
        Args: { p_actor: string; p_admin_only?: boolean; p_id: string }
        Returns: Json
      }
      manage_source_policy: {
        Args: {
          p_expected_revision: number
          p_id: string
          p_reason: string
          p_scope_key: string
          p_scope_type: string
          p_state: string
        }
        Returns: string
      }
      restore_learning_note: {
        Args: {
          p_expected_version_id: string
          p_note_id: string
          p_version_id: string
        }
        Returns: string
      }
      revoke_source_authorization: {
        Args: { p_authorization_id: string }
        Returns: undefined
      }
      save_learning_note: {
        Args: {
          p_anchors: Json
          p_author_thesis: string
          p_body: string
          p_change_reason: string
          p_expected_version_id: string
          p_facets: Json
          p_note_id: string
          p_session_ids: string[]
          p_summary: string
          p_title: string
        }
        Returns: string
      }
      source_gateway_catalog: {
        Args: { p_actor: string; p_session_id: string }
        Returns: Json
      }
      source_gateway_decide: {
        Args: { p_actor: string; p_session_id: string; p_source_key: string }
        Returns: Json
      }
      source_gateway_descriptor: {
        Args: { p_actor: string; p_source_key: string }
        Returns: Json
      }
      source_gateway_history: {
        Args: { p_actor: string; p_session_id: string }
        Returns: Json
      }
      source_gateway_mock_text: {
        Args: { p_actor: string; p_source_key: string }
        Returns: string
      }
      source_gateway_open: {
        Args: { p_actor: string; p_hit_id: string; p_session_id: string }
        Returns: Json
      }
      source_gateway_publish: {
        Args: {
          p_actor: string
          p_session_id: string
          p_source_key: string
          p_text: string
        }
        Returns: Json
      }
      source_policy_configuration: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      source_sheet_list: { Args: Record<PropertyKey, never>; Returns: Json }
      source_sheet_open: { Args: { p_id: string }; Returns: Json }
      source_sheet_save: {
        Args: {
          p_entries: Json
          p_id: string
          p_introduction: string
          p_revision: number
          p_title: string
        }
        Returns: Json
      }
    }
    Enums: {
      app_role: "USER" | "GLOBAL_ADMIN"
      learning_depth_mode: "READING" | "BE_IYUN"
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      app_role: ["USER", "GLOBAL_ADMIN"],
      learning_depth_mode: ["READING", "BE_IYUN"],
    },
  },
} as const
