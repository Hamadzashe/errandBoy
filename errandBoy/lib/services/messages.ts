import { supabase } from '../supabase';
import { Database } from '@/types/database';
import { notifyNewMessage } from './notifications';

type Conversation = Database['public']['Tables']['conversations']['Row'];
type Message = Database['public']['Tables']['messages']['Row'];
type ConversationInsert = Database['public']['Tables']['conversations']['Insert'];
type MessageInsert = Database['public']['Tables']['messages']['Insert'];

export interface ConversationWithUser extends Conversation {
  otherUser: {
    id: string;
    full_name: string | null;
    avatar_url: string | null;
  };
  lastMessage: Message | null;
}

/**
 * Get or create a conversation between two users
 */
export async function getOrCreateConversation(
  user1Id: string,
  user2Id: string,
  gigId?: string,
) {
  try {
    // Try to find existing conversation
    let query = supabase
      .from('conversations')
      .select('*')
      .or(`and(user1_id.eq.${user1Id},user2_id.eq.${user2Id}),and(user1_id.eq.${user2Id},user2_id.eq.${user1Id})`);
    
    if (gigId) {
      query = query.eq('gig_id', gigId);
    } else {
      query = query.is('gig_id', null);
    }
    
    const { data: existing, error: findError } = await query.maybeSingle();

    if (findError && findError.code !== 'PGRST116') {
      throw findError;
    }

    if (existing) {
      return { data: existing, error: null };
    }

    // Create new conversation
    const { data: newConv, error: createError } = await supabase
      .from('conversations')
      .insert({
        user1_id: user1Id,
        user2_id: user2Id,
        gig_id: gigId || null,
      })
      .select()
      .single();

    if (createError) throw createError;

    return { data: newConv, error: null };
  } catch (error) {
    console.error('Error getting/creating conversation:', error);
    return { data: null, error: error as Error };
  }
}

/**
 * Send a message
 */
export async function sendMessage(message: MessageInsert) {
  try {
    const { data, error } = await supabase
      .from('messages')
      .insert(message)
      .select()
      .single();

    if (error) throw error;

    // Update conversation last_message_at
    await supabase
      .from('conversations')
      .update({ last_message_at: new Date().toISOString() })
      .eq('id', message.conversation_id);

    // Create notification for receiver
    await notifyNewMessage(
      message.receiver_id,
      message.sender_id,
      message.conversation_id,
      message.content.length > 50 ? message.content.substring(0, 50) + '...' : message.content,
    );

    return { data: data as Message, error: null };
  } catch (error) {
    console.error('Error sending message:', error);
    return { data: null, error: error as Error };
  }
}

/**
 * Get messages for a conversation
 */
export async function getConversationMessages(conversationId: string) {
  try {
    const { data, error } = await supabase
      .from('messages')
      .select('*')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: true });

    if (error) throw error;

    return { data: data as Message[], error: null };
  } catch (error) {
    console.error('Error fetching messages:', error);
    return { data: null, error: error as Error };
  }
}

/**
 * Get user's conversations with other user info and last message
 */
export async function getUserConversations(userId: string) {
  try {
    const { data: conversations, error } = await supabase
      .from('conversations')
      .select('*')
      .or(`user1_id.eq.${userId},user2_id.eq.${userId}`)
      .order('last_message_at', { ascending: false });

    if (error) throw error;

    if (!conversations) {
      return { data: [], error: null };
    }

    // Enrich conversations with other user info and last message
    const enrichedConversations = await Promise.all(
      conversations.map(async (conv) => {
        // Determine the other user
        const otherUserId = conv.user1_id === userId ? conv.user2_id : conv.user1_id;

        // Get other user info
        const { data: otherUser } = await supabase
          .from('users')
          .select('id, full_name, avatar_url')
          .eq('id', otherUserId)
          .single();

        // Get last message
        const { data: messagesData } = await supabase
          .from('messages')
          .select('*')
          .eq('conversation_id', conv.id)
          .order('created_at', { ascending: false })
          .limit(1);
        
        const lastMessage = messagesData && messagesData.length > 0 ? messagesData[0] : null;

        return {
          ...conv,
          otherUser: otherUser || { id: otherUserId, full_name: null, avatar_url: null },
          lastMessage: lastMessage,
        } as ConversationWithUser;
      }),
    );

    return { data: enrichedConversations, error: null };
  } catch (error) {
    console.error('Error fetching conversations:', error);
    return { data: null, error: error as Error };
  }
}

