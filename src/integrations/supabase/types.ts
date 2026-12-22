export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1";
  };
  public: {
    Tables: {
      cc_ai_messages: {
        Row: {
          article_ids: NonNullable<Json>;
          content: string;
          created_at: string;
          id: string;
          profile_id: string;
          role: string;
          safety_rule_id: string | null;
          sandbox_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          article_ids?: NonNullable<Json>;
          content: string;
          created_at?: string;
          id: string;
          profile_id: string;
          role: string;
          safety_rule_id?: string | null;
          sandbox_id: string;
          updated_at?: string;
        };
        Update: {
          article_ids?: NonNullable<Json>;
          content?: string;
          created_at?: string;
          id?: string;
          profile_id?: string;
          role?: string;
          safety_rule_id?: string | null;
          sandbox_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "cc_ai_messages_sandbox_id_fkey";
            columns: ["sandbox_id"];
            isOneToOne: false;
            referencedRelation: "cc_sandboxes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cc_ai_messages_sandbox_id_profile_id_fkey";
            columns: ["sandbox_id", "profile_id"];
            isOneToOne: false;
            referencedRelation: "cc_profiles";
            referencedColumns: ["sandbox_id", "id"];
          },
        ];
      };
      cc_alert_events: {
        Row: {
          actor_id: string | null;
          alert_id: string;
          created_at: string;
          event: string;
          id: string;
          occurred_at: string;
          sandbox_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          actor_id?: string | null;
          alert_id: string;
          created_at?: string;
          event: string;
          id: string;
          occurred_at: string;
          sandbox_id: string;
          updated_at?: string;
        };
        Update: {
          actor_id?: string | null;
          alert_id?: string;
          created_at?: string;
          event?: string;
          id?: string;
          occurred_at?: string;
          sandbox_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "cc_alert_events_sandbox_id_actor_id_fkey";
            columns: ["sandbox_id", "actor_id"];
            isOneToOne: false;
            referencedRelation: "cc_profiles";
            referencedColumns: ["sandbox_id", "id"];
          },
          {
            foreignKeyName: "cc_alert_events_sandbox_id_alert_id_fkey";
            columns: ["sandbox_id", "alert_id"];
            isOneToOne: false;
            referencedRelation: "cc_alerts";
            referencedColumns: ["sandbox_id", "id"];
          },
          {
            foreignKeyName: "cc_alert_events_sandbox_id_fkey";
            columns: ["sandbox_id"];
            isOneToOne: false;
            referencedRelation: "cc_sandboxes";
            referencedColumns: ["id"];
          },
        ];
      };
      cc_alerts: {
        Row: {
          acknowledged_at: string | null;
          backup_id: string;
          closed_at: string | null;
          created_at: string;
          due_at: string;
          id: string;
          outcome: string | null;
          owner_id: string;
          report_id: string;
          sandbox_id: string;
          status: string;
          updated_at: string;
          urgency: string;
        };
        ComputedFields: never;
        Insert: {
          acknowledged_at?: string | null;
          backup_id: string;
          closed_at?: string | null;
          created_at?: string;
          due_at: string;
          id: string;
          outcome?: string | null;
          owner_id: string;
          report_id: string;
          sandbox_id: string;
          status: string;
          updated_at?: string;
          urgency: string;
        };
        Update: {
          acknowledged_at?: string | null;
          backup_id?: string;
          closed_at?: string | null;
          created_at?: string;
          due_at?: string;
          id?: string;
          outcome?: string | null;
          owner_id?: string;
          report_id?: string;
          sandbox_id?: string;
          status?: string;
          updated_at?: string;
          urgency?: string;
        };
        Relationships: [
          {
            foreignKeyName: "cc_alerts_sandbox_id_backup_id_fkey";
            columns: ["sandbox_id", "backup_id"];
            isOneToOne: false;
            referencedRelation: "cc_profiles";
            referencedColumns: ["sandbox_id", "id"];
          },
          {
            foreignKeyName: "cc_alerts_sandbox_id_fkey";
            columns: ["sandbox_id"];
            isOneToOne: false;
            referencedRelation: "cc_sandboxes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cc_alerts_sandbox_id_owner_id_fkey";
            columns: ["sandbox_id", "owner_id"];
            isOneToOne: false;
            referencedRelation: "cc_profiles";
            referencedColumns: ["sandbox_id", "id"];
          },
          {
            foreignKeyName: "cc_alerts_sandbox_id_report_id_fkey";
            columns: ["sandbox_id", "report_id"];
            isOneToOne: false;
            referencedRelation: "cc_symptom_reports";
            referencedColumns: ["sandbox_id", "id"];
          },
        ];
      };
      cc_appointments: {
        Row: {
          child_id: string | null;
          confirmed_for: string | null;
          created_at: string;
          handled_by: string | null;
          id: string;
          location: string | null;
          patient_id: string;
          request_key: string;
          requested_for: string;
          sandbox_id: string;
          status: string;
          status_reason: string | null;
          type: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          child_id?: string | null;
          confirmed_for?: string | null;
          created_at?: string;
          handled_by?: string | null;
          id: string;
          location?: string | null;
          patient_id: string;
          request_key: string;
          requested_for: string;
          sandbox_id: string;
          status: string;
          status_reason?: string | null;
          type: string;
          updated_at?: string;
        };
        Update: {
          child_id?: string | null;
          confirmed_for?: string | null;
          created_at?: string;
          handled_by?: string | null;
          id?: string;
          location?: string | null;
          patient_id?: string;
          request_key?: string;
          requested_for?: string;
          sandbox_id?: string;
          status?: string;
          status_reason?: string | null;
          type?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "cc_appointments_sandbox_id_child_id_fkey";
            columns: ["sandbox_id", "child_id"];
            isOneToOne: false;
            referencedRelation: "cc_children";
            referencedColumns: ["sandbox_id", "id"];
          },
          {
            foreignKeyName: "cc_appointments_sandbox_id_fkey";
            columns: ["sandbox_id"];
            isOneToOne: false;
            referencedRelation: "cc_sandboxes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cc_appointments_sandbox_id_handled_by_fkey";
            columns: ["sandbox_id", "handled_by"];
            isOneToOne: false;
            referencedRelation: "cc_profiles";
            referencedColumns: ["sandbox_id", "id"];
          },
          {
            foreignKeyName: "cc_appointments_sandbox_id_patient_id_fkey";
            columns: ["sandbox_id", "patient_id"];
            isOneToOne: false;
            referencedRelation: "cc_profiles";
            referencedColumns: ["sandbox_id", "id"];
          },
        ];
      };
      cc_articles: {
        Row: {
          body: string;
          created_at: string;
          id: string;
          published_in_demo: boolean;
          review_due: string | null;
          review_status: string;
          reviewed_by: string | null;
          source_url: string | null;
          title: string;
          updated_at: string;
          version: number;
        };
        ComputedFields: never;
        Insert: {
          body: string;
          created_at?: string;
          id: string;
          published_in_demo?: boolean;
          review_due?: string | null;
          review_status: string;
          reviewed_by?: string | null;
          source_url?: string | null;
          title: string;
          updated_at?: string;
          version: number;
        };
        Update: {
          body?: string;
          created_at?: string;
          id?: string;
          published_in_demo?: boolean;
          review_due?: string | null;
          review_status?: string;
          reviewed_by?: string | null;
          source_url?: string | null;
          title?: string;
          updated_at?: string;
          version?: number;
        };
        Relationships: [];
      };
      cc_audit_log: {
        Row: {
          action: string;
          actor_id: string | null;
          after_data: Json | null;
          before_data: Json | null;
          created_at: string;
          entity: string;
          entity_id: string;
          id: string;
          occurred_at: string;
          sandbox_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor_id?: string | null;
          after_data?: Json | null;
          before_data?: Json | null;
          created_at?: string;
          entity: string;
          entity_id: string;
          id: string;
          occurred_at: string;
          sandbox_id: string;
          updated_at?: string;
        };
        Update: {
          action?: string;
          actor_id?: string | null;
          after_data?: Json | null;
          before_data?: Json | null;
          created_at?: string;
          entity?: string;
          entity_id?: string;
          id?: string;
          occurred_at?: string;
          sandbox_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "cc_audit_log_sandbox_id_actor_id_fkey";
            columns: ["sandbox_id", "actor_id"];
            isOneToOne: false;
            referencedRelation: "cc_profiles";
            referencedColumns: ["sandbox_id", "id"];
          },
          {
            foreignKeyName: "cc_audit_log_sandbox_id_fkey";
            columns: ["sandbox_id"];
            isOneToOne: false;
            referencedRelation: "cc_sandboxes";
            referencedColumns: ["id"];
          },
        ];
      };
      cc_birth_events: {
        Row: {
          accepted_by: string | null;
          created_at: string;
          delivery_type: string;
          handover_status: string;
          id: string;
          occurred_at: string;
          outcome: string;
          pregnancy_id: string;
          recorded_by: string;
          sandbox_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          accepted_by?: string | null;
          created_at?: string;
          delivery_type: string;
          handover_status: string;
          id: string;
          occurred_at: string;
          outcome: string;
          pregnancy_id: string;
          recorded_by: string;
          sandbox_id: string;
          updated_at?: string;
        };
        Update: {
          accepted_by?: string | null;
          created_at?: string;
          delivery_type?: string;
          handover_status?: string;
          id?: string;
          occurred_at?: string;
          outcome?: string;
          pregnancy_id?: string;
          recorded_by?: string;
          sandbox_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "cc_birth_events_sandbox_id_accepted_by_fkey";
            columns: ["sandbox_id", "accepted_by"];
            isOneToOne: false;
            referencedRelation: "cc_profiles";
            referencedColumns: ["sandbox_id", "id"];
          },
          {
            foreignKeyName: "cc_birth_events_sandbox_id_fkey";
            columns: ["sandbox_id"];
            isOneToOne: false;
            referencedRelation: "cc_sandboxes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cc_birth_events_sandbox_id_pregnancy_id_fkey";
            columns: ["sandbox_id", "pregnancy_id"];
            isOneToOne: false;
            referencedRelation: "cc_pregnancies";
            referencedColumns: ["sandbox_id", "id"];
          },
          {
            foreignKeyName: "cc_birth_events_sandbox_id_recorded_by_fkey";
            columns: ["sandbox_id", "recorded_by"];
            isOneToOne: false;
            referencedRelation: "cc_profiles";
            referencedColumns: ["sandbox_id", "id"];
          },
        ];
      };
      cc_care_assignments: {
        Row: {
          active: boolean;
          assignment_role: string;
          child_id: string | null;
          created_at: string;
          id: string;
          patient_id: string | null;
          sandbox_id: string;
          staff_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          assignment_role: string;
          child_id?: string | null;
          created_at?: string;
          id: string;
          patient_id?: string | null;
          sandbox_id: string;
          staff_id: string;
          updated_at?: string;
        };
        Update: {
          active?: boolean;
          assignment_role?: string;
          child_id?: string | null;
          created_at?: string;
          id?: string;
          patient_id?: string | null;
          sandbox_id?: string;
          staff_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "cc_care_assignments_sandbox_id_child_id_fkey";
            columns: ["sandbox_id", "child_id"];
            isOneToOne: false;
            referencedRelation: "cc_children";
            referencedColumns: ["sandbox_id", "id"];
          },
          {
            foreignKeyName: "cc_care_assignments_sandbox_id_fkey";
            columns: ["sandbox_id"];
            isOneToOne: false;
            referencedRelation: "cc_sandboxes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cc_care_assignments_sandbox_id_patient_id_fkey";
            columns: ["sandbox_id", "patient_id"];
            isOneToOne: false;
            referencedRelation: "cc_profiles";
            referencedColumns: ["sandbox_id", "id"];
          },
          {
            foreignKeyName: "cc_care_assignments_sandbox_id_staff_id_fkey";
            columns: ["sandbox_id", "staff_id"];
            isOneToOne: false;
            referencedRelation: "cc_profiles";
            referencedColumns: ["sandbox_id", "id"];
          },
        ];
      };
      cc_care_links: {
        Row: {
          caregiver_id: string;
          created_at: string;
          id: string;
          patient_id: string;
          relationship: string;
          sandbox_id: string;
          status: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          caregiver_id: string;
          created_at?: string;
          id: string;
          patient_id: string;
          relationship: string;
          sandbox_id: string;
          status: string;
          updated_at?: string;
        };
        Update: {
          caregiver_id?: string;
          created_at?: string;
          id?: string;
          patient_id?: string;
          relationship?: string;
          sandbox_id?: string;
          status?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "cc_care_links_sandbox_id_caregiver_id_fkey";
            columns: ["sandbox_id", "caregiver_id"];
            isOneToOne: false;
            referencedRelation: "cc_profiles";
            referencedColumns: ["sandbox_id", "id"];
          },
          {
            foreignKeyName: "cc_care_links_sandbox_id_fkey";
            columns: ["sandbox_id"];
            isOneToOne: false;
            referencedRelation: "cc_sandboxes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cc_care_links_sandbox_id_patient_id_fkey";
            columns: ["sandbox_id", "patient_id"];
            isOneToOne: false;
            referencedRelation: "cc_profiles";
            referencedColumns: ["sandbox_id", "id"];
          },
        ];
      };
      cc_care_plans: {
        Row: {
          approver_id: string | null;
          author_id: string;
          child_id: string | null;
          created_at: string;
          id: string;
          patient_id: string;
          published_at: string | null;
          sandbox_id: string;
          status: string;
          updated_at: string;
          version: number;
        };
        ComputedFields: never;
        Insert: {
          approver_id?: string | null;
          author_id: string;
          child_id?: string | null;
          created_at?: string;
          id: string;
          patient_id: string;
          published_at?: string | null;
          sandbox_id: string;
          status: string;
          updated_at?: string;
          version: number;
        };
        Update: {
          approver_id?: string | null;
          author_id?: string;
          child_id?: string | null;
          created_at?: string;
          id?: string;
          patient_id?: string;
          published_at?: string | null;
          sandbox_id?: string;
          status?: string;
          updated_at?: string;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "cc_care_plans_sandbox_id_approver_id_fkey";
            columns: ["sandbox_id", "approver_id"];
            isOneToOne: false;
            referencedRelation: "cc_profiles";
            referencedColumns: ["sandbox_id", "id"];
          },
          {
            foreignKeyName: "cc_care_plans_sandbox_id_author_id_fkey";
            columns: ["sandbox_id", "author_id"];
            isOneToOne: false;
            referencedRelation: "cc_profiles";
            referencedColumns: ["sandbox_id", "id"];
          },
          {
            foreignKeyName: "cc_care_plans_sandbox_id_child_id_fkey";
            columns: ["sandbox_id", "child_id"];
            isOneToOne: false;
            referencedRelation: "cc_children";
            referencedColumns: ["sandbox_id", "id"];
          },
          {
            foreignKeyName: "cc_care_plans_sandbox_id_fkey";
            columns: ["sandbox_id"];
            isOneToOne: false;
            referencedRelation: "cc_sandboxes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cc_care_plans_sandbox_id_patient_id_fkey";
            columns: ["sandbox_id", "patient_id"];
            isOneToOne: false;
            referencedRelation: "cc_profiles";
            referencedColumns: ["sandbox_id", "id"];
          },
        ];
      };
      cc_care_step_templates: {
        Row: {
          created_at: string;
          due_end_day: number;
          due_start_day: number;
          id: string;
          reason: string;
          stage: string;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          due_end_day: number;
          due_start_day: number;
          id: string;
          reason: string;
          stage: string;
          title: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          due_end_day?: number;
          due_start_day?: number;
          id?: string;
          reason?: string;
          stage?: string;
          title?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      cc_care_steps: {
        Row: {
          completed_at: string | null;
          confirmation_source: string | null;
          confirmed_by: string | null;
          created_at: string;
          due_end: string;
          due_start: string;
          id: string;
          owner_id: string;
          plan_id: string;
          reason: string;
          sandbox_id: string;
          status: string;
          template_code: string;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          completed_at?: string | null;
          confirmation_source?: string | null;
          confirmed_by?: string | null;
          created_at?: string;
          due_end: string;
          due_start: string;
          id: string;
          owner_id: string;
          plan_id: string;
          reason: string;
          sandbox_id: string;
          status: string;
          template_code: string;
          title: string;
          updated_at?: string;
        };
        Update: {
          completed_at?: string | null;
          confirmation_source?: string | null;
          confirmed_by?: string | null;
          created_at?: string;
          due_end?: string;
          due_start?: string;
          id?: string;
          owner_id?: string;
          plan_id?: string;
          reason?: string;
          sandbox_id?: string;
          status?: string;
          template_code?: string;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "cc_care_steps_sandbox_id_confirmed_by_fkey";
            columns: ["sandbox_id", "confirmed_by"];
            isOneToOne: false;
            referencedRelation: "cc_profiles";
            referencedColumns: ["sandbox_id", "id"];
          },
          {
            foreignKeyName: "cc_care_steps_sandbox_id_fkey";
            columns: ["sandbox_id"];
            isOneToOne: false;
            referencedRelation: "cc_sandboxes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cc_care_steps_sandbox_id_owner_id_fkey";
            columns: ["sandbox_id", "owner_id"];
            isOneToOne: false;
            referencedRelation: "cc_profiles";
            referencedColumns: ["sandbox_id", "id"];
          },
          {
            foreignKeyName: "cc_care_steps_sandbox_id_plan_id_fkey";
            columns: ["sandbox_id", "plan_id"];
            isOneToOne: false;
            referencedRelation: "cc_care_plans";
            referencedColumns: ["sandbox_id", "id"];
          },
        ];
      };
      cc_child_vaccinations: {
        Row: {
          child_id: string;
          created_at: string;
          given_on: string | null;
          id: string;
          recorded_by: string | null;
          sandbox_id: string;
          source: string | null;
          status: string;
          updated_at: string;
          vaccine_code: string;
        };
        ComputedFields: never;
        Insert: {
          child_id: string;
          created_at?: string;
          given_on?: string | null;
          id: string;
          recorded_by?: string | null;
          sandbox_id: string;
          source?: string | null;
          status: string;
          updated_at?: string;
          vaccine_code: string;
        };
        Update: {
          child_id?: string;
          created_at?: string;
          given_on?: string | null;
          id?: string;
          recorded_by?: string | null;
          sandbox_id?: string;
          source?: string | null;
          status?: string;
          updated_at?: string;
          vaccine_code?: string;
        };
        Relationships: [
          {
            foreignKeyName: "cc_child_vaccinations_sandbox_id_child_id_fkey";
            columns: ["sandbox_id", "child_id"];
            isOneToOne: false;
            referencedRelation: "cc_children";
            referencedColumns: ["sandbox_id", "id"];
          },
          {
            foreignKeyName: "cc_child_vaccinations_sandbox_id_fkey";
            columns: ["sandbox_id"];
            isOneToOne: false;
            referencedRelation: "cc_sandboxes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cc_child_vaccinations_sandbox_id_recorded_by_fkey";
            columns: ["sandbox_id", "recorded_by"];
            isOneToOne: false;
            referencedRelation: "cc_profiles";
            referencedColumns: ["sandbox_id", "id"];
          },
        ];
      };
      cc_children: {
        Row: {
          birth_date: string;
          birth_event_id: string;
          birth_order: number;
          care_path: string;
          created_at: string;
          gestation_at_birth_weeks: number;
          id: string;
          mother_id: string;
          name: string;
          sandbox_id: string;
          sex: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          birth_date: string;
          birth_event_id: string;
          birth_order: number;
          care_path?: string;
          created_at?: string;
          gestation_at_birth_weeks: number;
          id: string;
          mother_id: string;
          name: string;
          sandbox_id: string;
          sex: string;
          updated_at?: string;
        };
        Update: {
          birth_date?: string;
          birth_event_id?: string;
          birth_order?: number;
          care_path?: string;
          created_at?: string;
          gestation_at_birth_weeks?: number;
          id?: string;
          mother_id?: string;
          name?: string;
          sandbox_id?: string;
          sex?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "cc_children_sandbox_id_birth_event_id_fkey";
            columns: ["sandbox_id", "birth_event_id"];
            isOneToOne: false;
            referencedRelation: "cc_birth_events";
            referencedColumns: ["sandbox_id", "id"];
          },
          {
            foreignKeyName: "cc_children_sandbox_id_fkey";
            columns: ["sandbox_id"];
            isOneToOne: false;
            referencedRelation: "cc_sandboxes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cc_children_sandbox_id_mother_id_fkey";
            columns: ["sandbox_id", "mother_id"];
            isOneToOne: false;
            referencedRelation: "cc_profiles";
            referencedColumns: ["sandbox_id", "id"];
          },
        ];
      };
      cc_clinic_settings: {
        Row: {
          closing_time: string;
          created_at: string;
          id: string;
          milestone_label: string;
          name: string;
          opening_days: string;
          opening_time: string;
          routine_minutes: number;
          same_day_minutes: number;
          updated_at: string;
          urgent_minutes: number;
          vaccine_label: string;
        };
        ComputedFields: never;
        Insert: {
          closing_time: string;
          created_at?: string;
          id: string;
          milestone_label: string;
          name: string;
          opening_days: string;
          opening_time: string;
          routine_minutes: number;
          same_day_minutes: number;
          updated_at?: string;
          urgent_minutes: number;
          vaccine_label: string;
        };
        Update: {
          closing_time?: string;
          created_at?: string;
          id?: string;
          milestone_label?: string;
          name?: string;
          opening_days?: string;
          opening_time?: string;
          routine_minutes?: number;
          same_day_minutes?: number;
          updated_at?: string;
          urgent_minutes?: number;
          vaccine_label?: string;
        };
        Relationships: [];
      };
      cc_consents: {
        Row: {
          category: string;
          created_at: string;
          granted_at: string | null;
          grantee_id: string;
          id: string;
          patient_id: string;
          sandbox_id: string;
          status: string;
          updated_at: string;
          version: number;
          withdrawn_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          category: string;
          created_at?: string;
          granted_at?: string | null;
          grantee_id: string;
          id: string;
          patient_id: string;
          sandbox_id: string;
          status: string;
          updated_at?: string;
          version: number;
          withdrawn_at?: string | null;
        };
        Update: {
          category?: string;
          created_at?: string;
          granted_at?: string | null;
          grantee_id?: string;
          id?: string;
          patient_id?: string;
          sandbox_id?: string;
          status?: string;
          updated_at?: string;
          version?: number;
          withdrawn_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "cc_consents_sandbox_id_fkey";
            columns: ["sandbox_id"];
            isOneToOne: false;
            referencedRelation: "cc_sandboxes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cc_consents_sandbox_id_grantee_id_fkey";
            columns: ["sandbox_id", "grantee_id"];
            isOneToOne: false;
            referencedRelation: "cc_profiles";
            referencedColumns: ["sandbox_id", "id"];
          },
          {
            foreignKeyName: "cc_consents_sandbox_id_patient_id_fkey";
            columns: ["sandbox_id", "patient_id"];
            isOneToOne: false;
            referencedRelation: "cc_profiles";
            referencedColumns: ["sandbox_id", "id"];
          },
        ];
      };
      cc_contact_attempts: {
        Row: {
          actor_id: string;
          channel: string;
          created_at: string;
          id: string;
          note: string | null;
          result: string;
          sandbox_id: string;
          task_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          actor_id: string;
          channel: string;
          created_at?: string;
          id: string;
          note?: string | null;
          result: string;
          sandbox_id: string;
          task_id: string;
          updated_at?: string;
        };
        Update: {
          actor_id?: string;
          channel?: string;
          created_at?: string;
          id?: string;
          note?: string | null;
          result?: string;
          sandbox_id?: string;
          task_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "cc_contact_attempts_sandbox_id_actor_id_fkey";
            columns: ["sandbox_id", "actor_id"];
            isOneToOne: false;
            referencedRelation: "cc_profiles";
            referencedColumns: ["sandbox_id", "id"];
          },
          {
            foreignKeyName: "cc_contact_attempts_sandbox_id_fkey";
            columns: ["sandbox_id"];
            isOneToOne: false;
            referencedRelation: "cc_sandboxes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cc_contact_attempts_sandbox_id_task_id_fkey";
            columns: ["sandbox_id", "task_id"];
            isOneToOne: false;
            referencedRelation: "cc_tasks";
            referencedColumns: ["sandbox_id", "id"];
          },
        ];
      };
      cc_demo_sessions: {
        Row: {
          active_profile_id: string;
          auth_user_id: string | null;
          created_at: string;
          id: string;
          sandbox_id: string;
          token_hash: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          active_profile_id?: string;
          auth_user_id?: string | null;
          created_at?: string;
          id?: string;
          sandbox_id: string;
          token_hash: string;
          updated_at?: string;
        };
        Update: {
          active_profile_id?: string;
          auth_user_id?: string | null;
          created_at?: string;
          id?: string;
          sandbox_id?: string;
          token_hash?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "cc_demo_sessions_sandbox_id_active_profile_id_fkey";
            columns: ["sandbox_id", "active_profile_id"];
            isOneToOne: false;
            referencedRelation: "cc_profiles";
            referencedColumns: ["sandbox_id", "id"];
          },
          {
            foreignKeyName: "cc_demo_sessions_sandbox_id_fkey";
            columns: ["sandbox_id"];
            isOneToOne: true;
            referencedRelation: "cc_sandboxes";
            referencedColumns: ["id"];
          },
        ];
      };
      cc_feeding_logs: {
        Row: {
          amount_ml: number | null;
          child_id: string;
          created_at: string;
          duration_min: number | null;
          feed_type: string;
          id: string;
          logged_at: string;
          recorded_by: string;
          sandbox_id: string;
          updated_at: string;
          wet_nappies: number | null;
        };
        ComputedFields: never;
        Insert: {
          amount_ml?: number | null;
          child_id: string;
          created_at?: string;
          duration_min?: number | null;
          feed_type: string;
          id: string;
          logged_at: string;
          recorded_by: string;
          sandbox_id: string;
          updated_at?: string;
          wet_nappies?: number | null;
        };
        Update: {
          amount_ml?: number | null;
          child_id?: string;
          created_at?: string;
          duration_min?: number | null;
          feed_type?: string;
          id?: string;
          logged_at?: string;
          recorded_by?: string;
          sandbox_id?: string;
          updated_at?: string;
          wet_nappies?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "cc_feeding_logs_sandbox_id_child_id_fkey";
            columns: ["sandbox_id", "child_id"];
            isOneToOne: false;
            referencedRelation: "cc_children";
            referencedColumns: ["sandbox_id", "id"];
          },
          {
            foreignKeyName: "cc_feeding_logs_sandbox_id_fkey";
            columns: ["sandbox_id"];
            isOneToOne: false;
            referencedRelation: "cc_sandboxes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cc_feeding_logs_sandbox_id_recorded_by_fkey";
            columns: ["sandbox_id", "recorded_by"];
            isOneToOne: false;
            referencedRelation: "cc_profiles";
            referencedColumns: ["sandbox_id", "id"];
          },
        ];
      };
      cc_growth_entries: {
        Row: {
          child_id: string;
          created_at: string;
          head_cm: number | null;
          id: string;
          length_cm: number;
          measured_on: string;
          recorded_by: string;
          sandbox_id: string;
          source: string;
          updated_at: string;
          weight_kg: number;
        };
        ComputedFields: never;
        Insert: {
          child_id: string;
          created_at?: string;
          head_cm?: number | null;
          id: string;
          length_cm: number;
          measured_on: string;
          recorded_by: string;
          sandbox_id: string;
          source: string;
          updated_at?: string;
          weight_kg: number;
        };
        Update: {
          child_id?: string;
          created_at?: string;
          head_cm?: number | null;
          id?: string;
          length_cm?: number;
          measured_on?: string;
          recorded_by?: string;
          sandbox_id?: string;
          source?: string;
          updated_at?: string;
          weight_kg?: number;
        };
        Relationships: [
          {
            foreignKeyName: "cc_growth_entries_sandbox_id_child_id_fkey";
            columns: ["sandbox_id", "child_id"];
            isOneToOne: false;
            referencedRelation: "cc_children";
            referencedColumns: ["sandbox_id", "id"];
          },
          {
            foreignKeyName: "cc_growth_entries_sandbox_id_fkey";
            columns: ["sandbox_id"];
            isOneToOne: false;
            referencedRelation: "cc_sandboxes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cc_growth_entries_sandbox_id_recorded_by_fkey";
            columns: ["sandbox_id", "recorded_by"];
            isOneToOne: false;
            referencedRelation: "cc_profiles";
            referencedColumns: ["sandbox_id", "id"];
          },
        ];
      };
      cc_message_templates: {
        Row: {
          body: string;
          created_at: string;
          id: string;
          language: string;
          title: string;
          updated_at: string;
          version: number;
        };
        ComputedFields: never;
        Insert: {
          body: string;
          created_at?: string;
          id: string;
          language?: string;
          title: string;
          updated_at?: string;
          version?: number;
        };
        Update: {
          body?: string;
          created_at?: string;
          id?: string;
          language?: string;
          title?: string;
          updated_at?: string;
          version?: number;
        };
        Relationships: [];
      };
      cc_milestone_observations: {
        Row: {
          child_id: string;
          created_at: string;
          id: string;
          milestone_code: string;
          note: string | null;
          observed: boolean;
          observed_on: string | null;
          recorded_by: string;
          sandbox_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          child_id: string;
          created_at?: string;
          id: string;
          milestone_code: string;
          note?: string | null;
          observed: boolean;
          observed_on?: string | null;
          recorded_by: string;
          sandbox_id: string;
          updated_at?: string;
        };
        Update: {
          child_id?: string;
          created_at?: string;
          id?: string;
          milestone_code?: string;
          note?: string | null;
          observed?: boolean;
          observed_on?: string | null;
          recorded_by?: string;
          sandbox_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "cc_milestone_observations_sandbox_id_child_id_fkey";
            columns: ["sandbox_id", "child_id"];
            isOneToOne: false;
            referencedRelation: "cc_children";
            referencedColumns: ["sandbox_id", "id"];
          },
          {
            foreignKeyName: "cc_milestone_observations_sandbox_id_fkey";
            columns: ["sandbox_id"];
            isOneToOne: false;
            referencedRelation: "cc_sandboxes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cc_milestone_observations_sandbox_id_recorded_by_fkey";
            columns: ["sandbox_id", "recorded_by"];
            isOneToOne: false;
            referencedRelation: "cc_profiles";
            referencedColumns: ["sandbox_id", "id"];
          },
        ];
      };
      cc_milestones: {
        Row: {
          age_months: number;
          created_at: string;
          description: string;
          id: string;
          review_due: string | null;
          review_status: string;
          reviewed_by: string | null;
          source_url: string | null;
          updated_at: string;
          version: number;
        };
        ComputedFields: never;
        Insert: {
          age_months: number;
          created_at?: string;
          description: string;
          id: string;
          review_due?: string | null;
          review_status: string;
          reviewed_by?: string | null;
          source_url?: string | null;
          updated_at?: string;
          version: number;
        };
        Update: {
          age_months?: number;
          created_at?: string;
          description?: string;
          id?: string;
          review_due?: string | null;
          review_status?: string;
          reviewed_by?: string | null;
          source_url?: string | null;
          updated_at?: string;
          version?: number;
        };
        Relationships: [];
      };
      cc_notifications: {
        Row: {
          channel: string;
          created_at: string;
          delivered_at: string | null;
          id: string;
          message_key: string;
          profile_id: string;
          read_at: string | null;
          sandbox_id: string;
          sent_at: string | null;
          status: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          channel: string;
          created_at?: string;
          delivered_at?: string | null;
          id: string;
          message_key: string;
          profile_id: string;
          read_at?: string | null;
          sandbox_id: string;
          sent_at?: string | null;
          status: string;
          updated_at?: string;
        };
        Update: {
          channel?: string;
          created_at?: string;
          delivered_at?: string | null;
          id?: string;
          message_key?: string;
          profile_id?: string;
          read_at?: string | null;
          sandbox_id?: string;
          sent_at?: string | null;
          status?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "cc_notifications_sandbox_id_fkey";
            columns: ["sandbox_id"];
            isOneToOne: false;
            referencedRelation: "cc_sandboxes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cc_notifications_sandbox_id_profile_id_fkey";
            columns: ["sandbox_id", "profile_id"];
            isOneToOne: false;
            referencedRelation: "cc_profiles";
            referencedColumns: ["sandbox_id", "id"];
          },
        ];
      };
      cc_pregnancies: {
        Row: {
          confirmed_by: string | null;
          created_at: string;
          dating_source: string | null;
          dating_status: string;
          due_date: string | null;
          id: string;
          patient_id: string;
          risk_level: string | null;
          risk_set_by: string | null;
          sandbox_id: string;
          status: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          confirmed_by?: string | null;
          created_at?: string;
          dating_source?: string | null;
          dating_status: string;
          due_date?: string | null;
          id: string;
          patient_id: string;
          risk_level?: string | null;
          risk_set_by?: string | null;
          sandbox_id: string;
          status: string;
          updated_at?: string;
        };
        Update: {
          confirmed_by?: string | null;
          created_at?: string;
          dating_source?: string | null;
          dating_status?: string;
          due_date?: string | null;
          id?: string;
          patient_id?: string;
          risk_level?: string | null;
          risk_set_by?: string | null;
          sandbox_id?: string;
          status?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "cc_pregnancies_sandbox_id_confirmed_by_fkey";
            columns: ["sandbox_id", "confirmed_by"];
            isOneToOne: false;
            referencedRelation: "cc_profiles";
            referencedColumns: ["sandbox_id", "id"];
          },
          {
            foreignKeyName: "cc_pregnancies_sandbox_id_fkey";
            columns: ["sandbox_id"];
            isOneToOne: false;
            referencedRelation: "cc_sandboxes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cc_pregnancies_sandbox_id_patient_id_fkey";
            columns: ["sandbox_id", "patient_id"];
            isOneToOne: false;
            referencedRelation: "cc_profiles";
            referencedColumns: ["sandbox_id", "id"];
          },
          {
            foreignKeyName: "cc_pregnancies_sandbox_id_risk_set_by_fkey";
            columns: ["sandbox_id", "risk_set_by"];
            isOneToOne: false;
            referencedRelation: "cc_profiles";
            referencedColumns: ["sandbox_id", "id"];
          },
        ];
      };
      cc_product_events: {
        Row: {
          created_at: string;
          id: string;
          name: string;
          occurred_at: string;
          properties: NonNullable<Json>;
          sandbox_id: string;
          updated_at: string;
          user_role: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id: string;
          name: string;
          occurred_at: string;
          properties?: NonNullable<Json>;
          sandbox_id: string;
          updated_at?: string;
          user_role?: string | null;
        };
        Update: {
          created_at?: string;
          id?: string;
          name?: string;
          occurred_at?: string;
          properties?: NonNullable<Json>;
          sandbox_id?: string;
          updated_at?: string;
          user_role?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "cc_product_events_sandbox_id_fkey";
            columns: ["sandbox_id"];
            isOneToOne: false;
            referencedRelation: "cc_sandboxes";
            referencedColumns: ["id"];
          },
        ];
      };
      cc_profiles: {
        Row: {
          contact_preference: string;
          created_at: string;
          full_name: string;
          has_smartphone: boolean;
          id: string;
          language: string;
          phone: string | null;
          sandbox_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          contact_preference?: string;
          created_at?: string;
          full_name: string;
          has_smartphone?: boolean;
          id: string;
          language?: string;
          phone?: string | null;
          sandbox_id: string;
          updated_at?: string;
        };
        Update: {
          contact_preference?: string;
          created_at?: string;
          full_name?: string;
          has_smartphone?: boolean;
          id?: string;
          language?: string;
          phone?: string | null;
          sandbox_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "cc_profiles_sandbox_id_fkey";
            columns: ["sandbox_id"];
            isOneToOne: false;
            referencedRelation: "cc_sandboxes";
            referencedColumns: ["id"];
          },
        ];
      };
      cc_results: {
        Row: {
          created_at: string;
          id: string;
          patient_id: string;
          resulted_on: string;
          review_status: string;
          reviewed_by: string | null;
          sandbox_id: string;
          source: string;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id: string;
          patient_id: string;
          resulted_on: string;
          review_status: string;
          reviewed_by?: string | null;
          sandbox_id: string;
          source: string;
          title: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          patient_id?: string;
          resulted_on?: string;
          review_status?: string;
          reviewed_by?: string | null;
          sandbox_id?: string;
          source?: string;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "cc_results_sandbox_id_fkey";
            columns: ["sandbox_id"];
            isOneToOne: false;
            referencedRelation: "cc_sandboxes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cc_results_sandbox_id_patient_id_fkey";
            columns: ["sandbox_id", "patient_id"];
            isOneToOne: false;
            referencedRelation: "cc_profiles";
            referencedColumns: ["sandbox_id", "id"];
          },
          {
            foreignKeyName: "cc_results_sandbox_id_reviewed_by_fkey";
            columns: ["sandbox_id", "reviewed_by"];
            isOneToOne: false;
            referencedRelation: "cc_profiles";
            referencedColumns: ["sandbox_id", "id"];
          },
        ];
      };
      cc_safety_rules: {
        Row: {
          active: boolean;
          created_at: string;
          id: string;
          review_due: string | null;
          review_status: string;
          reviewed_by: string | null;
          severity: string;
          source_url: string | null;
          symptom_code: string;
          updated_at: string;
          urgency: string;
          version: number;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          created_at?: string;
          id: string;
          review_due?: string | null;
          review_status: string;
          reviewed_by?: string | null;
          severity: string;
          source_url?: string | null;
          symptom_code: string;
          updated_at?: string;
          urgency: string;
          version: number;
        };
        Update: {
          active?: boolean;
          created_at?: string;
          id?: string;
          review_due?: string | null;
          review_status?: string;
          reviewed_by?: string | null;
          severity?: string;
          source_url?: string | null;
          symptom_code?: string;
          updated_at?: string;
          urgency?: string;
          version?: number;
        };
        Relationships: [];
      };
      cc_sandboxes: {
        Row: {
          created_at: string;
          expires_at: string;
          id: string;
          is_template: boolean;
          last_reset_at: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          expires_at?: string;
          id?: string;
          is_template?: boolean;
          last_reset_at?: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          expires_at?: string;
          id?: string;
          is_template?: boolean;
          last_reset_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      cc_saved_questions: {
        Row: {
          answer: string | null;
          answered_by: string | null;
          created_at: string;
          id: string;
          patient_id: string;
          question: string;
          sandbox_id: string;
          status: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          answer?: string | null;
          answered_by?: string | null;
          created_at?: string;
          id: string;
          patient_id: string;
          question: string;
          sandbox_id: string;
          status: string;
          updated_at?: string;
        };
        Update: {
          answer?: string | null;
          answered_by?: string | null;
          created_at?: string;
          id?: string;
          patient_id?: string;
          question?: string;
          sandbox_id?: string;
          status?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "cc_saved_questions_sandbox_id_answered_by_fkey";
            columns: ["sandbox_id", "answered_by"];
            isOneToOne: false;
            referencedRelation: "cc_profiles";
            referencedColumns: ["sandbox_id", "id"];
          },
          {
            foreignKeyName: "cc_saved_questions_sandbox_id_fkey";
            columns: ["sandbox_id"];
            isOneToOne: false;
            referencedRelation: "cc_sandboxes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cc_saved_questions_sandbox_id_patient_id_fkey";
            columns: ["sandbox_id", "patient_id"];
            isOneToOne: false;
            referencedRelation: "cc_profiles";
            referencedColumns: ["sandbox_id", "id"];
          },
        ];
      };
      cc_symptom_catalog: {
        Row: {
          created_at: string;
          id: string;
          label: string;
          population: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id: string;
          label: string;
          population: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          label?: string;
          population?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      cc_symptom_reports: {
        Row: {
          child_id: string | null;
          created_at: string;
          id: string;
          matched_rule_id: string | null;
          note: string | null;
          patient_id: string;
          reported_by: string;
          request_key: string;
          sandbox_id: string;
          severity: string;
          started_at: string;
          symptom_code: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          child_id?: string | null;
          created_at?: string;
          id: string;
          matched_rule_id?: string | null;
          note?: string | null;
          patient_id: string;
          reported_by: string;
          request_key: string;
          sandbox_id: string;
          severity: string;
          started_at: string;
          symptom_code: string;
          updated_at?: string;
        };
        Update: {
          child_id?: string | null;
          created_at?: string;
          id?: string;
          matched_rule_id?: string | null;
          note?: string | null;
          patient_id?: string;
          reported_by?: string;
          request_key?: string;
          sandbox_id?: string;
          severity?: string;
          started_at?: string;
          symptom_code?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "cc_symptom_reports_sandbox_id_child_id_fkey";
            columns: ["sandbox_id", "child_id"];
            isOneToOne: false;
            referencedRelation: "cc_children";
            referencedColumns: ["sandbox_id", "id"];
          },
          {
            foreignKeyName: "cc_symptom_reports_sandbox_id_fkey";
            columns: ["sandbox_id"];
            isOneToOne: false;
            referencedRelation: "cc_sandboxes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cc_symptom_reports_sandbox_id_patient_id_fkey";
            columns: ["sandbox_id", "patient_id"];
            isOneToOne: false;
            referencedRelation: "cc_profiles";
            referencedColumns: ["sandbox_id", "id"];
          },
          {
            foreignKeyName: "cc_symptom_reports_sandbox_id_reported_by_fkey";
            columns: ["sandbox_id", "reported_by"];
            isOneToOne: false;
            referencedRelation: "cc_profiles";
            referencedColumns: ["sandbox_id", "id"];
          },
        ];
      };
      cc_tasks: {
        Row: {
          child_id: string | null;
          created_at: string;
          due_at: string;
          id: string;
          outcome: string | null;
          owner_id: string;
          patient_id: string;
          sandbox_id: string;
          status: string;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          child_id?: string | null;
          created_at?: string;
          due_at: string;
          id: string;
          outcome?: string | null;
          owner_id: string;
          patient_id: string;
          sandbox_id: string;
          status: string;
          title: string;
          updated_at?: string;
        };
        Update: {
          child_id?: string | null;
          created_at?: string;
          due_at?: string;
          id?: string;
          outcome?: string | null;
          owner_id?: string;
          patient_id?: string;
          sandbox_id?: string;
          status?: string;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "cc_tasks_sandbox_id_child_id_fkey";
            columns: ["sandbox_id", "child_id"];
            isOneToOne: false;
            referencedRelation: "cc_children";
            referencedColumns: ["sandbox_id", "id"];
          },
          {
            foreignKeyName: "cc_tasks_sandbox_id_fkey";
            columns: ["sandbox_id"];
            isOneToOne: false;
            referencedRelation: "cc_sandboxes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cc_tasks_sandbox_id_owner_id_fkey";
            columns: ["sandbox_id", "owner_id"];
            isOneToOne: false;
            referencedRelation: "cc_profiles";
            referencedColumns: ["sandbox_id", "id"];
          },
          {
            foreignKeyName: "cc_tasks_sandbox_id_patient_id_fkey";
            columns: ["sandbox_id", "patient_id"];
            isOneToOne: false;
            referencedRelation: "cc_profiles";
            referencedColumns: ["sandbox_id", "id"];
          },
        ];
      };
      cc_user_roles: {
        Row: {
          created_at: string;
          id: string;
          profile_id: string;
          role: string;
          sandbox_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id: string;
          profile_id: string;
          role: string;
          sandbox_id: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          profile_id?: string;
          role?: string;
          sandbox_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "cc_user_roles_sandbox_id_fkey";
            columns: ["sandbox_id"];
            isOneToOne: false;
            referencedRelation: "cc_sandboxes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cc_user_roles_sandbox_id_profile_id_fkey";
            columns: ["sandbox_id", "profile_id"];
            isOneToOne: false;
            referencedRelation: "cc_profiles";
            referencedColumns: ["sandbox_id", "id"];
          },
        ];
      };
      cc_vaccine_schedule: {
        Row: {
          created_at: string;
          due_end_day: number;
          due_start_day: number;
          id: string;
          review_due: string | null;
          review_status: string;
          reviewed_by: string | null;
          source_url: string | null;
          updated_at: string;
          vaccine_code: string;
          version: number;
          where_applicable: boolean;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          due_end_day: number;
          due_start_day: number;
          id: string;
          review_due?: string | null;
          review_status: string;
          reviewed_by?: string | null;
          source_url?: string | null;
          updated_at?: string;
          vaccine_code: string;
          version: number;
          where_applicable?: boolean;
        };
        Update: {
          created_at?: string;
          due_end_day?: number;
          due_start_day?: number;
          id?: string;
          review_due?: string | null;
          review_status?: string;
          reviewed_by?: string | null;
          source_url?: string | null;
          updated_at?: string;
          vaccine_code?: string;
          version?: number;
          where_applicable?: boolean;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          created_at: string;
          display_name: string | null;
          id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          display_name?: string | null;
          id: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          display_name?: string | null;
          id?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      user_roles: {
        Row: {
          id: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Update: {
          id?: string;
          role?: Database["public"]["Enums"]["app_role"];
          user_id?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      cc_after_clone: { Args: { p_sid: string }; Returns: undefined };
      cc_assigned: {
        Args: { patient: string; s: string; staff: string };
        Returns: boolean;
      };
      cc_care: {
        Args: { p_action?: string; p_payload?: Json; p_token: string };
        Returns: Json;
      };
      cc_demo: {
        Args: { p_action?: string; p_profile?: string; p_token: string };
        Returns: Json;
      };
      cc_impact: { Args: { p_token: string }; Returns: Json };
      cc_log: {
        Args: {
          p_action: string;
          p_actor: string;
          p_entity: string;
          p_id: string;
          p_sid: string;
        };
        Returns: undefined;
      };
      cc_more: {
        Args: { p_action?: string; p_payload?: Json; p_token: string };
        Returns: Json;
      };
      cc_shared: {
        Args: { caregiver: string; cat: string; patient: string; s: string };
        Returns: boolean;
      };
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"];
          _user_id: string;
        };
        Returns: boolean;
      };
    };
    Enums: {
      app_role: "patient" | "care_team";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      app_role: ["patient", "care_team"],
    },
  },
} as const;
