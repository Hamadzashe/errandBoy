// Database types for Supabase
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export interface Database {
  public: {
    Tables: {
      users: {
        Row: {
          id: string;
          email: string;
          full_name: string | null;
          avatar_url: string | null;
          phone: string | null;
          location: string | null;
          bio: string | null;
          rating: number;
          total_reviews: number;
          completed_gigs: number;
          total_earned: number;
          verified: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          email: string;
          full_name?: string | null;
          avatar_url?: string | null;
          phone?: string | null;
          location?: string | null;
          bio?: string | null;
          rating?: number;
          total_reviews?: number;
          completed_gigs?: number;
          total_earned?: number;
          verified?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          email?: string;
          full_name?: string | null;
          avatar_url?: string | null;
          phone?: string | null;
          location?: string | null;
          bio?: string | null;
          rating?: number;
          total_reviews?: number;
          completed_gigs?: number;
          total_earned?: number;
          verified?: boolean;
          created_at?: string;
          updated_at?: string;
        };
      };
      gigs: {
        Row: {
          id: string;
          creator_id: string;
          title: string;
          description: string;
          category: string;
          price: number;
          location: Json; // { latitude: number, longitude: number, address: string, area: string }
          distance_km: number | null;
          duration: string;
          response_time: string;
          status: 'available' | 'pending' | 'accepted' | 'in_progress' | 'completed' | 'cancelled';
          professional: boolean;
          images: string[] | null;
          created_at: string;
          updated_at: string;
          expires_at: string | null;
        };
        Insert: {
          id?: string;
          creator_id: string;
          title: string;
          description: string;
          category: string;
          price: number;
          location: Json;
          distance_km?: number | null;
          duration: string;
          response_time: string;
          status?: 'available' | 'pending' | 'accepted' | 'in_progress' | 'completed' | 'cancelled';
          professional?: boolean;
          images?: string[] | null;
          created_at?: string;
          updated_at?: string;
          expires_at?: string | null;
        };
        Update: {
          id?: string;
          creator_id?: string;
          title?: string;
          description?: string;
          category?: string;
          price?: number;
          location?: Json;
          distance_km?: number | null;
          duration?: string;
          response_time?: string;
          status?: 'available' | 'pending' | 'accepted' | 'in_progress' | 'completed' | 'cancelled';
          professional?: boolean;
          images?: string[] | null;
          created_at?: string;
          updated_at?: string;
          expires_at?: string | null;
        };
      };
      applications: {
        Row: {
          id: string;
          gig_id: string;
          applicant_id: string;
          proposed_price: number | null;
          message: string | null;
          status: 'pending' | 'accepted' | 'rejected' | 'withdrawn';
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          gig_id: string;
          applicant_id: string;
          proposed_price?: number | null;
          message?: string | null;
          status?: 'pending' | 'accepted' | 'rejected' | 'withdrawn';
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          gig_id?: string;
          applicant_id?: string;
          proposed_price?: number | null;
          message?: string | null;
          status?: 'pending' | 'accepted' | 'rejected' | 'withdrawn';
          created_at?: string;
          updated_at?: string;
        };
      };
      messages: {
        Row: {
          id: string;
          conversation_id: string;
          sender_id: string;
          receiver_id: string;
          content: string;
          read: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          conversation_id: string;
          sender_id: string;
          receiver_id: string;
          content: string;
          read?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          conversation_id?: string;
          sender_id?: string;
          receiver_id?: string;
          content?: string;
          read?: boolean;
          created_at?: string;
        };
      };
      conversations: {
        Row: {
          id: string;
          user1_id: string;
          user2_id: string;
          gig_id: string | null;
          last_message_at: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user1_id: string;
          user2_id: string;
          gig_id?: string | null;
          last_message_at?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          user1_id?: string;
          user2_id?: string;
          gig_id?: string | null;
          last_message_at?: string;
          created_at?: string;
        };
      };
      reviews: {
        Row: {
          id: string;
          gig_id: string;
          reviewer_id: string;
          reviewee_id: string;
          rating: number;
          comment: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          gig_id: string;
          reviewer_id: string;
          reviewee_id: string;
          rating: number;
          comment?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          gig_id?: string;
          reviewer_id?: string;
          reviewee_id?: string;
          rating?: number;
          comment?: string | null;
          created_at?: string;
        };
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      [_ in never]: never;
    };
    Enums: {
      gig_status: 'available' | 'pending' | 'accepted' | 'in_progress' | 'completed' | 'cancelled';
      application_status: 'pending' | 'accepted' | 'rejected' | 'withdrawn';
      gig_category: 'Cleaning' | 'Repair' | 'Outdoor' | 'Professional' | 'Moving' | 'Other';
    };
  };
}

