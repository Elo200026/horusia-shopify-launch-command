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
      audit_log: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          entity_id: string
          entity_type: string
          id: string
          new_value: Json | null
          old_value: Json | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          entity_id: string
          entity_type: string
          id?: string
          new_value?: Json | null
          old_value?: Json | null
          workspace_id: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          entity_id?: string
          entity_type?: string
          id?: string
          new_value?: Json | null
          old_value?: Json | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_log_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audit_log_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      connector_secrets: {
        Row: {
          connector_id: string
          created_at: string
          created_by: string
          id: string
          key_version: number
          updated_at: string
          vault_secret_name: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          connector_id: string
          created_at?: string
          created_by: string
          id?: string
          key_version?: number
          updated_at?: string
          vault_secret_name: string
          workspace_id: string
        }
        Update: {
          connector_id?: string
          created_at?: string
          created_by?: string
          id?: string
          key_version?: number
          updated_at?: string
          vault_secret_name?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "connector_secrets_connector_id_fkey"
            columns: ["connector_id"]
            isOneToOne: true
            referencedRelation: "project_connectors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "connector_secrets_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "connector_secrets_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      export_jobs: {
        Row: {
          bundle_storage_path: string | null
          completed_at: string | null
          created_at: string
          error_message: string | null
          id: string
          include_openapi: boolean
          include_sdk: boolean
          project_ids: string[]
          requested_by: string
          scope: Database["public"]["Enums"]["export_job_scope"]
          status: Database["public"]["Enums"]["export_job_status"]
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          bundle_storage_path?: string | null
          completed_at?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          include_openapi?: boolean
          include_sdk?: boolean
          project_ids: string[]
          requested_by: string
          scope?: Database["public"]["Enums"]["export_job_scope"]
          status?: Database["public"]["Enums"]["export_job_status"]
          workspace_id: string
        }
        Update: {
          bundle_storage_path?: string | null
          completed_at?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          include_openapi?: boolean
          include_sdk?: boolean
          project_ids?: string[]
          requested_by?: string
          scope?: Database["public"]["Enums"]["export_job_scope"]
          status?: Database["public"]["Enums"]["export_job_status"]
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "export_jobs_requested_by_fkey"
            columns: ["requested_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "export_jobs_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      horusia_agent_runs: {
        Row: {
          created_at: string
          created_by: string
          error_message: string | null
          id: string
          input_context: string
          model: string
          result: Json | null
          review_status: string
          status: string
          updated_at: string
          workflow_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          error_message?: string | null
          id?: string
          input_context?: string
          model?: string
          result?: Json | null
          review_status?: string
          status?: string
          updated_at?: string
          workflow_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          error_message?: string | null
          id?: string
          input_context?: string
          model?: string
          result?: Json | null
          review_status?: string
          status?: string
          updated_at?: string
          workflow_id?: string
        }
        Relationships: []
      }
      horusia_phase_gates: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          decision_note: string
          phase_id: number
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          decision_note?: string
          phase_id: number
          status?: string
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          decision_note?: string
          phase_id?: number
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      horusia_task_states: {
        Row: {
          note: string
          phase_id: number
          status: string
          task_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          note?: string
          phase_id: number
          status?: string
          task_id: string
          updated_at?: string
        }
        Update: {
          note?: string
          phase_id?: number
          status?: string
          task_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "horusia_task_states_phase_id_fkey"
            columns: ["phase_id"]
            isOneToOne: false
            referencedRelation: "horusia_phase_gates"
            referencedColumns: ["phase_id"]
          },
        ]
      }
      kb_chunks: {
        Row: {
          chunk_index: number
          content: string
          content_tsv: unknown
          created_at: string
          document_id: string
          embedding: string | null
          id: string
          metadata: NonNullable<Json>
          project_id: string | null
          section_ref: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          chunk_index: number
          content: string
          content_tsv?: never
          created_at?: string
          document_id: string
          embedding?: string | null
          id?: string
          metadata?: NonNullable<Json>
          project_id?: string | null
          section_ref?: string | null
          workspace_id: string
        }
        Update: {
          chunk_index?: number
          content?: string
          content_tsv?: never
          created_at?: string
          document_id?: string
          embedding?: string | null
          id?: string
          metadata?: NonNullable<Json>
          project_id?: string | null
          section_ref?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "kb_chunks_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "kb_documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kb_chunks_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kb_chunks_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      kb_documents: {
        Row: {
          created_at: string
          created_by: string
          id: string
          project_id: string | null
          scope_level: Database["public"]["Enums"]["kb_scope_level"]
          source_type: string
          status: Database["public"]["Enums"]["kb_doc_status"]
          storage_path: string | null
          title: string
          updated_at: string
          version_tag: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          project_id?: string | null
          scope_level?: Database["public"]["Enums"]["kb_scope_level"]
          source_type: string
          status?: Database["public"]["Enums"]["kb_doc_status"]
          storage_path?: string | null
          title: string
          updated_at?: string
          version_tag?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          project_id?: string | null
          scope_level?: Database["public"]["Enums"]["kb_scope_level"]
          source_type?: string
          status?: Database["public"]["Enums"]["kb_doc_status"]
          storage_path?: string | null
          title?: string
          updated_at?: string
          version_tag?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "kb_documents_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kb_documents_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kb_documents_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      kb_retrieval_logs: {
        Row: {
          created_at: string
          grounded_status: string
          id: string
          project_id: string | null
          query_text: string
          requested_by: string | null
          retrieved_chunk_ids: string[]
          top_score: number | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          grounded_status?: string
          id?: string
          project_id?: string | null
          query_text: string
          requested_by?: string | null
          retrieved_chunk_ids?: string[]
          top_score?: number | null
          workspace_id: string
        }
        Update: {
          created_at?: string
          grounded_status?: string
          id?: string
          project_id?: string | null
          query_text?: string
          requested_by?: string | null
          retrieved_chunk_ids?: string[]
          top_score?: number | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "kb_retrieval_logs_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kb_retrieval_logs_requested_by_fkey"
            columns: ["requested_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kb_retrieval_logs_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_templates: {
        Row: {
          created_at: string
          created_by: string
          description: string | null
          id: string
          lint_report: NonNullable<Json>
          reviewed_at: string | null
          reviewed_by: string | null
          sanitized_payload: NonNullable<Json>
          slug: string
          source_project_id: string | null
          status: Database["public"]["Enums"]["marketplace_template_status"]
          title: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          description?: string | null
          id?: string
          lint_report?: NonNullable<Json>
          reviewed_at?: string | null
          reviewed_by?: string | null
          sanitized_payload: NonNullable<Json>
          slug: string
          source_project_id?: string | null
          status?: Database["public"]["Enums"]["marketplace_template_status"]
          title: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          description?: string | null
          id?: string
          lint_report?: NonNullable<Json>
          reviewed_at?: string | null
          reviewed_by?: string | null
          sanitized_payload?: NonNullable<Json>
          slug?: string
          source_project_id?: string | null
          status?: Database["public"]["Enums"]["marketplace_template_status"]
          title?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_templates_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_templates_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_templates_source_project_id_fkey"
            columns: ["source_project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_templates_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      master_programs: {
        Row: {
          created_at: string
          created_by: string
          description: string | null
          id: string
          name: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          description?: string | null
          id?: string
          name: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          description?: string | null
          id?: string
          name?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "master_programs_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "master_programs_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          email: string | null
          full_name: string | null
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          full_name?: string | null
          id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      project_categories: {
        Row: {
          created_at: string
          created_by: string
          id: string
          name: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          name: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          name?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_categories_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_categories_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      project_connectors: {
        Row: {
          auth_type: string
          connector_kind: Database["public"]["Enums"]["connector_kind"]
          created_at: string
          created_by: string
          endpoint_url: string | null
          health_status: Database["public"]["Enums"]["connector_health_status"]
          http_method: string
          id: string
          last_error: string | null
          last_ping_at: string | null
          project_id: string
          title: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          auth_type?: string
          connector_kind: Database["public"]["Enums"]["connector_kind"]
          created_at?: string
          created_by: string
          endpoint_url?: string | null
          health_status?: Database["public"]["Enums"]["connector_health_status"]
          http_method?: string
          id?: string
          last_error?: string | null
          last_ping_at?: string | null
          project_id: string
          title: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          auth_type?: string
          connector_kind?: Database["public"]["Enums"]["connector_kind"]
          created_at?: string
          created_by?: string
          endpoint_url?: string | null
          health_status?: Database["public"]["Enums"]["connector_health_status"]
          http_method?: string
          id?: string
          last_error?: string | null
          last_ping_at?: string | null
          project_id?: string
          title?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_connectors_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_connectors_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_connectors_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      project_evidences: {
        Row: {
          created_at: string
          file_size_bytes: number
          id: string
          mime_type: string
          note: string | null
          project_id: string
          storage_path: string
          uploaded_by: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_size_bytes: number
          id?: string
          mime_type: string
          note?: string | null
          project_id: string
          storage_path: string
          uploaded_by: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          file_size_bytes?: number
          id?: string
          mime_type?: string
          note?: string | null
          project_id?: string
          storage_path?: string
          uploaded_by?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_evidences_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_evidences_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_evidences_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      project_stages: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          decision_notes: string | null
          description: string | null
          gate_status: string
          id: string
          project_id: string
          stage_order: number
          title: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          decision_notes?: string | null
          description?: string | null
          gate_status?: string
          id?: string
          project_id: string
          stage_order: number
          title: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          decision_notes?: string | null
          description?: string | null
          gate_status?: string
          id?: string
          project_id?: string
          stage_order?: number
          title?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_stages_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_stages_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_stages_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      project_tasks: {
        Row: {
          assigned_to: string | null
          baseline_end_date: string | null
          baseline_start_date: string | null
          code: string
          created_at: string
          current_end_date: string
          current_start_date: string
          description: string | null
          duration_days: number
          id: string
          is_automated: boolean
          is_critical_path: boolean
          project_id: string
          stage_id: string
          status: string
          title: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          baseline_end_date?: string | null
          baseline_start_date?: string | null
          code: string
          created_at?: string
          current_end_date: string
          current_start_date: string
          description?: string | null
          duration_days?: number
          id?: string
          is_automated?: boolean
          is_critical_path?: boolean
          project_id: string
          stage_id: string
          status?: string
          title: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          assigned_to?: string | null
          baseline_end_date?: string | null
          baseline_start_date?: string | null
          code?: string
          created_at?: string
          current_end_date?: string
          current_start_date?: string
          description?: string | null
          duration_days?: number
          id?: string
          is_automated?: boolean
          is_critical_path?: boolean
          project_id?: string
          stage_id?: string
          status?: string
          title?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_tasks_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_tasks_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_tasks_stage_id_fkey"
            columns: ["stage_id"]
            isOneToOne: false
            referencedRelation: "project_stages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_tasks_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      projects: {
        Row: {
          baseline_end_date: string | null
          baseline_start_date: string | null
          category_id: string | null
          created_at: string
          created_by: string
          current_end_date: string | null
          current_start_date: string | null
          description: string | null
          id: string
          program_id: string | null
          slug: string
          status: string
          title: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          baseline_end_date?: string | null
          baseline_start_date?: string | null
          category_id?: string | null
          created_at?: string
          created_by: string
          current_end_date?: string | null
          current_start_date?: string | null
          description?: string | null
          id?: string
          program_id?: string | null
          slug: string
          status?: string
          title: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          baseline_end_date?: string | null
          baseline_start_date?: string | null
          category_id?: string | null
          created_at?: string
          created_by?: string
          current_end_date?: string | null
          current_start_date?: string | null
          description?: string | null
          id?: string
          program_id?: string | null
          slug?: string
          status?: string
          title?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "projects_category_same_workspace_fk"
            columns: ["category_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "project_categories"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "projects_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "master_programs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      task_dependencies: {
        Row: {
          created_at: string
          dependency_type: string
          id: string
          lag_days: number
          predecessor_id: string
          project_id: string
          successor_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dependency_type?: string
          id?: string
          lag_days?: number
          predecessor_id: string
          project_id: string
          successor_id: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          dependency_type?: string
          id?: string
          lag_days?: number
          predecessor_id?: string
          project_id?: string
          successor_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_dependencies_predecessor_id_fkey"
            columns: ["predecessor_id"]
            isOneToOne: false
            referencedRelation: "project_tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_dependencies_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_dependencies_successor_id_fkey"
            columns: ["successor_id"]
            isOneToOne: false
            referencedRelation: "project_tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_dependencies_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      template_review_reports: {
        Row: {
          created_at: string
          decision: Database["public"]["Enums"]["template_review_decision"]
          id: string
          reasons: NonNullable<Json>
          required_changes: NonNullable<Json>
          reviewed_by: string
          template_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          decision: Database["public"]["Enums"]["template_review_decision"]
          id?: string
          reasons?: NonNullable<Json>
          required_changes?: NonNullable<Json>
          reviewed_by: string
          template_id: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          decision?: Database["public"]["Enums"]["template_review_decision"]
          id?: string
          reasons?: NonNullable<Json>
          required_changes?: NonNullable<Json>
          reviewed_by?: string
          template_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "template_review_reports_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "template_review_reports_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "marketplace_templates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "template_review_reports_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      workspace_members: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["workspace_role"]
          updated_at: string
          user_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["workspace_role"]
          updated_at?: string
          user_id: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["workspace_role"]
          updated_at?: string
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workspace_members_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      workspace_storage_quotas: {
        Row: {
          quota_bytes: number
          updated_at: string
          used_bytes: number
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          quota_bytes?: number
          updated_at?: string
          used_bytes?: number
          workspace_id: string
        }
        Update: {
          quota_bytes?: number
          updated_at?: string
          used_bytes?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_storage_quotas_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: true
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      workspaces: {
        Row: {
          created_at: string
          created_by: string
          id: string
          name: string
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          name: string
          slug: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          name?: string
          slug?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspaces_created_by_fkey"
            columns: ["created_by"]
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
      add_workspace_member_by_email: {
        Args: {
          p_email: string
          p_role: Database["public"]["Enums"]["workspace_role"]
          p_workspace_id: string
        }
        Returns: {
          email: string
          full_name: string
          joined_at: string
          member_id: string
          role: Database["public"]["Enums"]["workspace_role"]
          user_id: string
        }[]
      }
      has_workspace_role: {
        Args: {
          p_roles: Database["public"]["Enums"]["workspace_role"][]
          p_user_id?: string
          p_workspace_id: string
        }
        Returns: boolean
      }
      is_horusia_owner: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_workspace_member: {
        Args: { p_user_id?: string; p_workspace_id: string }
        Returns: boolean
      }
      transfer_workspace_manager: {
        Args: { p_new_manager_user_id: string; p_workspace_id: string }
        Returns: undefined
      }
      workspace_member_directory: {
        Args: { p_workspace_id: string }
        Returns: {
          email: string
          full_name: string
          joined_at: string
          member_id: string
          role: Database["public"]["Enums"]["workspace_role"]
          user_id: string
        }[]
      }
    }
    Enums: {
      app_role: "owner"
      connector_health_status: "untested" | "healthy" | "failed"
      connector_kind:
        | "shopify"
        | "github"
        | "telegram"
        | "n8n"
        | "custom_webhook"
      export_job_scope: "single_project" | "multi_project"
      export_job_status: "queued" | "processing" | "completed" | "failed"
      kb_doc_status: "uploaded" | "chunked" | "indexed" | "failed"
      kb_scope_level: "workspace" | "project"
      marketplace_template_status:
        | "draft"
        | "pending_review"
        | "approved"
        | "rejected"
        | "archived"
      template_review_decision: "approved" | "rejected"
      workspace_role:
        | "manager"
        | "project_lead"
        | "developer"
        | "auditor"
        | "viewer"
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
      app_role: ["owner"],
      connector_health_status: ["untested", "healthy", "failed"],
      connector_kind: [
        "shopify",
        "github",
        "telegram",
        "n8n",
        "custom_webhook",
      ],
      export_job_scope: ["single_project", "multi_project"],
      export_job_status: ["queued", "processing", "completed", "failed"],
      kb_doc_status: ["uploaded", "chunked", "indexed", "failed"],
      kb_scope_level: ["workspace", "project"],
      marketplace_template_status: [
        "draft",
        "pending_review",
        "approved",
        "rejected",
        "archived",
      ],
      template_review_decision: ["approved", "rejected"],
      workspace_role: [
        "manager",
        "project_lead",
        "developer",
        "auditor",
        "viewer",
      ],
    },
  },
} as const
