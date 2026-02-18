import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { BrandColors, Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useAuth } from '@/hooks/use-auth';
import {
  getConversationMessages,
  sendMessage,
  getOrCreateConversation,
} from '@/lib/services/messages';
import { getUserProfile } from '@/lib/services/users';
import { supabase } from '@/lib/supabase';
import { Database } from '@/types/database';

type Message = Database['public']['Tables']['messages']['Row'];

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colorScheme = useColorScheme() ?? 'light';
  const palette = Colors[colorScheme];
  const router = useRouter();
  const { user } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [otherUser, setOtherUser] = useState<any>(null);
  const [messageText, setMessageText] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const flatListRef = useRef<FlatList>(null);

  useEffect(() => {
    if (user && id) {
      loadChat();
      // Set up real-time subscription for new messages
      const subscription = supabase
        .channel(`conversation:${id}`)
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'messages',
            filter: `conversation_id=eq.${id}`,
          },
          (payload) => {
            const newMessage = payload.new as Message;
            setMessages((prev) => [...prev, newMessage]);
            // Scroll to bottom when new message arrives
            setTimeout(() => {
              flatListRef.current?.scrollToEnd({ animated: true });
            }, 100);
          },
        )
        .subscribe();

      return () => {
        subscription.unsubscribe();
      };
    }
  }, [user, id]);

  const loadChat = async () => {
    if (!user || !id) return;

    setLoading(true);
    try {
      // Load messages
      const { data: messagesData, error: messagesError } = await getConversationMessages(
        id as string,
      );
      if (messagesError) {
        console.error('Error loading messages:', messagesError);
      } else if (messagesData) {
        setMessages(messagesData);
      }

      // Load conversation to get other user
      const { data: conversation } = await supabase
        .from('conversations')
        .select('user1_id, user2_id')
        .eq('id', id)
        .single();

      if (conversation) {
        const otherUserId = conversation.user1_id === user.id ? conversation.user2_id : conversation.user1_id;
        const { data: otherUserData } = await getUserProfile(otherUserId);
        if (otherUserData) {
          setOtherUser(otherUserData);
        }
      }
    } catch (error) {
      console.error('Error loading chat:', error);
    } finally {
      setLoading(false);
      // Scroll to bottom after loading
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: false });
      }, 100);
    }
  };

  const handleSendMessage = async () => {
    if (!messageText.trim() || !user || !id || !otherUser) return;

    setSending(true);
    try {
      const { error } = await sendMessage({
        conversation_id: id as string,
        sender_id: user.id,
        receiver_id: otherUser.id,
        content: messageText.trim(),
        read: false,
      });

      if (error) {
        throw error;
      }

      setMessageText('');
      // Scroll to bottom after sending
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
    } catch (error: any) {
      console.error('Error sending message:', error);
      Alert.alert('Error', error.message || 'Failed to send message. Please try again.');
    } finally {
      setSending(false);
    }
  };

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const isToday = date.toDateString() === now.toDateString();
    const isYesterday = date.toDateString() === new Date(now.getTime() - 86400000).toDateString();

    if (isToday) return 'Today';
    if (isYesterday) return 'Yesterday';

    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
    });
  };

  if (!user) {
    return (
      <View style={styles.root}>
        <LinearGradient colors={['#002F64', '#001F42']} style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="chevron-back" size={22} color={BrandColors.white} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Chat</Text>
          <View style={{ width: 38 }} />
        </LinearGradient>
        <View style={[styles.content, { backgroundColor: palette.background }]}>
          <View style={styles.emptyState}>
            <Text style={styles.emptyTitle}>Please log in to view messages</Text>
            <TouchableOpacity
              style={styles.primaryButton}
              onPress={() => router.push('/auth/login')}>
              <Text style={styles.primaryLabel}>Login</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  }

  if (loading) {
    return (
      <View style={styles.root}>
        <LinearGradient colors={['#002F64', '#001F42']} style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="chevron-back" size={22} color={BrandColors.white} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Chat</Text>
          <View style={{ width: 38 }} />
        </LinearGradient>
        <View style={[styles.content, { backgroundColor: palette.background }]}>
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={BrandColors.primary} />
            <Text style={styles.loadingText}>Loading messages...</Text>
          </View>
        </View>
      </View>
    );
  }

  const otherUserName = otherUser?.full_name || 'Unknown User';
  const initials = otherUserName
    .split(' ')
    .map((n: string) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  return (
    <View style={styles.root}>
      <LinearGradient colors={['#002F64', '#001F42']} style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="chevron-back" size={22} color={BrandColors.white} />
        </TouchableOpacity>
        <View style={styles.headerUser}>
          <View style={styles.headerAvatar}>
            <Text style={styles.headerAvatarInitials}>{initials}</Text>
          </View>
          <Text style={styles.headerTitle}>{otherUserName}</Text>
        </View>
        <View style={{ width: 38 }} />
      </LinearGradient>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}>
        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.messagesList}
          renderItem={({ item, index }) => {
            const isMe = item.sender_id === user.id;
            const prevMessage = index > 0 ? messages[index - 1] : null;
            const showDate =
              !prevMessage ||
              new Date(item.created_at).toDateString() !==
                new Date(prevMessage.created_at).toDateString();

            return (
              <>
                {showDate && (
                  <View style={styles.dateSeparator}>
                    <Text style={styles.dateSeparatorText}>{formatDate(item.created_at)}</Text>
                  </View>
                )}
                <MessageBubble message={item} isMe={isMe} formatTime={formatTime} />
              </>
            );
          }}
          ListEmptyComponent={
            <View style={styles.emptyMessages}>
              <Ionicons name="chatbubble-outline" size={48} color="#A3ADC6" />
              <Text style={styles.emptyMessagesText}>No messages yet</Text>
              <Text style={styles.emptyMessagesSubtext}>Start the conversation!</Text>
            </View>
          }
        />

        <View style={styles.inputContainer}>
          <TextInput
            style={styles.input}
            placeholder="Type a message..."
            placeholderTextColor="#A3ADC6"
            value={messageText}
            onChangeText={setMessageText}
            multiline
            maxLength={500}
          />
          <TouchableOpacity
            style={[styles.sendButton, !messageText.trim() && styles.sendButtonDisabled]}
            onPress={handleSendMessage}
            disabled={!messageText.trim() || sending}>
            {sending ? (
              <ActivityIndicator size="small" color={BrandColors.white} />
            ) : (
              <Ionicons name="send" size={20} color={BrandColors.white} />
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

function MessageBubble({
  message,
  isMe,
  formatTime,
}: {
  message: Message;
  isMe: boolean;
  formatTime: (date: string) => string;
}) {
  return (
    <View style={[styles.messageContainer, isMe && styles.messageContainerMe]}>
      <View style={[styles.messageBubble, isMe ? styles.messageBubbleMe : styles.messageBubbleOther]}>
        <Text style={[styles.messageText, isMe && styles.messageTextMe]}>{message.content}</Text>
        <Text style={[styles.messageTime, isMe && styles.messageTimeMe]}>
          {formatTime(message.created_at)}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: BrandColors.white,
  },
  header: {
    paddingTop: 52,
    paddingBottom: 20,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerUser: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    justifyContent: 'center',
  },
  headerAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: BrandColors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerAvatarInitials: {
    fontSize: 14,
    fontWeight: '600',
    color: BrandColors.primary,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: BrandColors.white,
  },
  content: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 60,
    gap: 12,
  },
  loadingText: {
    fontSize: 16,
    color: '#7A849D',
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 60,
    paddingHorizontal: 20,
    gap: 20,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#232A41',
    textAlign: 'center',
  },
  primaryButton: {
    backgroundColor: BrandColors.primary,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 32,
    alignItems: 'center',
  },
  primaryLabel: {
    color: BrandColors.white,
    fontSize: 16,
    fontWeight: '600',
  },
  messagesList: {
    padding: 16,
    paddingBottom: 20,
  },
  dateSeparator: {
    alignItems: 'center',
    marginVertical: 16,
  },
  dateSeparatorText: {
    fontSize: 12,
    color: '#7A849D',
    backgroundColor: '#F5F6F8',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    fontWeight: '500',
  },
  messageContainer: {
    flexDirection: 'row',
    marginBottom: 8,
    alignItems: 'flex-end',
  },
  messageContainerMe: {
    justifyContent: 'flex-end',
  },
  messageBubble: {
    maxWidth: '75%',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 18,
    gap: 4,
  },
  messageBubbleMe: {
    backgroundColor: BrandColors.primary,
    borderBottomRightRadius: 4,
  },
  messageBubbleOther: {
    backgroundColor: '#E2E6EE',
    borderBottomLeftRadius: 4,
  },
  messageText: {
    fontSize: 15,
    color: '#232A41',
    lineHeight: 20,
  },
  messageTextMe: {
    color: BrandColors.white,
  },
  messageTime: {
    fontSize: 11,
    color: '#7A849D',
    alignSelf: 'flex-end',
  },
  messageTimeMe: {
    color: 'rgba(255, 255, 255, 0.8)',
  },
  emptyMessages: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    gap: 12,
  },
  emptyMessagesText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#232A41',
  },
  emptyMessagesSubtext: {
    fontSize: 14,
    color: '#7A849D',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    padding: 16,
    paddingBottom: Platform.select({ ios: 32, android: 16 }),
    backgroundColor: BrandColors.white,
    borderTopWidth: 1,
    borderTopColor: '#E2E6EE',
    gap: 10,
  },
  input: {
    flex: 1,
    backgroundColor: '#F5F6F8',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 15,
    color: '#232A41',
    maxHeight: 100,
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: BrandColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendButtonDisabled: {
    opacity: 0.5,
  },
});

