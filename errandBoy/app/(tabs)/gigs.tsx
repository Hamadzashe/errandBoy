import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Modal, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import { BrandColors, Colors } from '@/constants/theme';
import { Gig, myGigs } from '@/data/gigs';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { getCategoryIcon } from '@/utils/categoryIcons';
import { useAuth } from '@/hooks/use-auth';
import { getUserGigs, getGigsByCreator, updateGig } from '@/lib/services/gigs';
import { getOrCreateConversation } from '@/lib/services/messages';

type GigStatus = 'active' | 'completed' | 'pending';

const statusLabels: Record<GigStatus, string> = {
  active: 'Active',
  completed: 'Completed',
  pending: 'Pending',
};

type GigWithCreator = Gig & {
  creatorId?: string;
  applicationId?: string;
  isCreator?: boolean;
  applicationStatus?: string;
  client?: string;
};

export default function MyGigsScreen() {
  const colorScheme = useColorScheme() ?? 'light';
  const palette = Colors[colorScheme];
  const router = useRouter();
  const { user } = useAuth();
  const [gigs, setGigs] = useState<GigWithCreator[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<GigStatus>('active');
  const [showProgressModal, setShowProgressModal] = useState(false);
  const [selectedGig, setSelectedGig] = useState<GigWithCreator | null>(null);
  const [progressValue, setProgressValue] = useState('');
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    if (user) {
      loadGigs();
    } else {
      setLoading(false);
    }
  }, [user]);

  const loadGigs = async () => {
    if (!user) return;

    setLoading(true);
    try {
      // Load user's gigs (as worker - applications)
      const { data: userGigsData } = await getUserGigs(user.id);
      
      // Load user's created gigs
      const { data: createdGigsData } = await getGigsByCreator(user.id);

      // Combine and convert to app format
      const allGigs: Gig[] = [];
      
      if (userGigsData) {
        userGigsData.forEach((app: any) => {
          if (app.gig) {
            allGigs.push({
              id: app.gig.id,
              title: app.gig.title,
              category: app.gig.category,
              price: typeof app.gig.price === 'number' ? app.gig.price : parseFloat(app.gig.price),
              coordinates: {
                latitude: (app.gig.location as any)?.latitude || -1.286389,
                longitude: (app.gig.location as any)?.longitude || 36.817223,
              },
              area: (app.gig.location as any)?.area || 'Location',
              distanceKm: 0,
              duration: app.gig.duration || 'Not specified',
              responseTime: app.gig.response_time || 'Not specified',
              rating: 4.5,
              reviews: 0,
              professional: app.gig.professional || false,
              status: app.status === 'accepted' ? 'active' : app.status === 'pending' ? 'pending' : app.status === 'completed' ? 'completed' : 'pending',
              creatorId: app.gig.creator_id || app.gig.creator?.id,
              applicationId: app.id,
              isCreator: false,
              progress: app.status === 'accepted' ? 0 : undefined,
              applicationStatus: app.status, // Store the actual application status
              client: app.status === 'pending' ? 'Approval Pending' : app.status === 'accepted' ? 'Assigned' : undefined,
            } as GigWithCreator);
          }
        });
      }

      if (createdGigsData) {
        createdGigsData.forEach((g: any) => {
          allGigs.push({
            id: g.id,
            title: g.title,
            category: g.category,
            price: typeof g.price === 'number' ? g.price : parseFloat(g.price),
            coordinates: {
              latitude: (g.location as any)?.latitude || -1.286389,
              longitude: (g.location as any)?.longitude || 36.817223,
            },
            area: (g.location as any)?.area || 'Location',
            distanceKm: 0,
            duration: g.duration || 'Not specified',
            responseTime: g.response_time || 'Not specified',
            rating: 4.5,
            reviews: 0,
            professional: g.professional || false,
            status: g.status === 'accepted' ? 'active' : g.status === 'completed' ? 'completed' : 'pending',
            creatorId: g.creator_id,
            isCreator: true,
            progress: g.status === 'accepted' ? 0 : undefined,
          } as GigWithCreator);
        });
      }

      if (allGigs.length > 0) {
        setGigs(allGigs);
      } else {
        // Fallback to mock data
        setGigs(myGigs);
      }
    } catch (error) {
      console.error('Error loading gigs:', error);
      // Fallback to mock data
      setGigs(myGigs);
    } finally {
      setLoading(false);
    }
  };

  const filtered = useMemo(() => {
    const sourceGigs = gigs.length > 0 ? gigs : myGigs;
    return sourceGigs.filter(gig => gig.status === tab);
  }, [tab, gigs]);

  const counts = useMemo(
    () => ({
      active: (gigs.length > 0 ? gigs : myGigs).filter(gig => gig.status === 'active').length,
      completed: (gigs.length > 0 ? gigs : myGigs).filter(gig => gig.status === 'completed').length,
      pending: (gigs.length > 0 ? gigs : myGigs).filter(gig => gig.status === 'pending').length,
    }),
    [gigs],
  );

  const handleOpenGig = (gig: GigWithCreator) => {
    router.push({ pathname: '/gig/[id]', params: { id: gig.id } });
  };

  const handleUpdateProgress = (gig: GigWithCreator) => {
    setSelectedGig(gig);
    setProgressValue(String(gig.progress || 0));
    setShowProgressModal(true);
  };

  const handleSaveProgress = async () => {
    if (!selectedGig || !user) return;

    const progress = parseInt(progressValue);
    if (isNaN(progress) || progress < 0 || progress > 100) {
      Alert.alert('Error', 'Please enter a valid progress value between 0 and 100.');
      return;
    }

    setUpdating(true);
    try {
      // Update gig status based on progress
      let newStatus = selectedGig.status;
      if (progress === 100) {
        newStatus = 'completed';
      } else if (progress > 0 && selectedGig.status === 'active') {
        newStatus = 'active'; // Keep as active
      }

      const { error } = await updateGig(selectedGig.id, {
        status: newStatus as any,
      });

      if (error) throw error;

      // Update local state
      setGigs((prev) =>
        prev.map((g) =>
          g.id === selectedGig.id ? { ...g, progress, status: newStatus as any } : g,
        ),
      );

      Alert.alert('Success', 'Progress updated successfully!');
      setShowProgressModal(false);
      setSelectedGig(null);
      setProgressValue('');
    } catch (error: any) {
      console.error('Error updating progress:', error);
      Alert.alert('Error', error.message || 'Failed to update progress. Please try again.');
    } finally {
      setUpdating(false);
    }
  };

  const handleContactClient = async (gig: GigWithCreator) => {
    if (!user || !gig.creatorId) {
      Alert.alert('Error', 'Unable to contact client. Creator information not available.');
      return;
    }

    // Don't allow messaging yourself
    if (gig.creatorId === user.id) {
      Alert.alert('Info', 'This is your own gig. You can view applications in the gig details.');
      router.push({ pathname: '/gig/[id]', params: { id: gig.id } });
      return;
    }

    try {
      // Get or create conversation
      const { data: conversation, error } = await getOrCreateConversation(
        user.id,
        gig.creatorId,
        gig.id,
      );

      if (error || !conversation) {
        throw error || new Error('Failed to create conversation');
      }

      // Navigate to chat
      router.push(`/messages/${conversation.id}`);
    } catch (error: any) {
      console.error('Error creating conversation:', error);
      Alert.alert('Error', error.message || 'Failed to start conversation. Please try again.');
    }
  };

  return (
    <View style={styles.root}>
      <LinearGradient colors={['#002F64', '#001F42']} style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="chevron-back" size={22} color={BrandColors.white} />
        </TouchableOpacity>
        <View>
          <Text style={styles.headerTitle}>My Gigs</Text>
          <Text style={styles.headerSubtitle}>Track your work and earnings</Text>
        </View>
      </LinearGradient>

      <View style={[styles.content, { backgroundColor: palette.background }]}>
        {!user ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyTitle}>Please log in to view your gigs</Text>
            <TouchableOpacity
              style={styles.primaryButton}
              onPress={() => router.push('/auth/login')}>
              <Text style={styles.primaryLabel}>Login</Text>
            </TouchableOpacity>
          </View>
        ) : loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={BrandColors.primary} />
            <Text style={styles.loadingText}>Loading your gigs...</Text>
          </View>
        ) : (
          <>
            <View style={styles.segmentContainer}>
              {(['active', 'completed', 'pending'] as GigStatus[]).map(status => {
                const isActive = tab === status;
                return (
                  <TouchableOpacity
                    key={status}
                    activeOpacity={0.85}
                    style={[styles.segmentButton, isActive && styles.segmentButtonActive]}
                    onPress={() => setTab(status)}>
                    <Text style={[styles.segmentLabel, isActive && styles.segmentLabelActive]}>
                      {statusLabels[status]} ({counts[status]})
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <FlatList
              data={filtered}
              keyExtractor={gig => gig.id}
              contentContainerStyle={styles.listContent}
              renderItem={({ item }) => (
                <GigRow
                  gig={item}
                  onOpen={() => handleOpenGig(item)}
                  onUpdateProgress={() => handleUpdateProgress(item)}
                  onContact={() => handleContactClient(item)}
                />
              )}
              showsVerticalScrollIndicator={false}
              ListEmptyComponent={
                <View style={styles.emptyState}>
                  <Ionicons name="calendar-outline" size={36} color="#A3ADC6" />
                  <Text style={styles.emptyTitle}>No {statusLabels[tab]} gigs</Text>
                  <Text style={styles.emptySubtitle}>
                    You don't have any {statusLabels[tab].toLowerCase()} gigs yet.
                  </Text>
                </View>
              }
            />

            {/* Progress Update Modal */}
            <Modal
              visible={showProgressModal}
              transparent
              animationType="slide"
              onRequestClose={() => setShowProgressModal(false)}>
              <View style={styles.modalOverlay}>
                <View style={styles.modalContent}>
                  <Text style={styles.modalTitle}>Update Progress</Text>
                  <Text style={styles.modalSubtitle}>
                    {selectedGig?.title}
                  </Text>
                  <View style={styles.inputGroup}>
                    <Text style={styles.label}>Progress (%)</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="Enter progress (0-100)"
                      placeholderTextColor="#A3ADC6"
                      value={progressValue}
                      onChangeText={setProgressValue}
                      keyboardType="numeric"
                      maxLength={3}
                    />
                  </View>
                  <View style={styles.modalActions}>
                    <TouchableOpacity
                      style={styles.modalCancelButton}
                      onPress={() => {
                        setShowProgressModal(false);
                        setSelectedGig(null);
                        setProgressValue('');
                      }}>
                      <Text style={styles.modalCancelText}>Cancel</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.modalSaveButton, updating && styles.modalSaveButtonDisabled]}
                      onPress={handleSaveProgress}
                      disabled={updating}>
                      {updating ? (
                        <ActivityIndicator size="small" color={BrandColors.white} />
                      ) : (
                        <Text style={styles.modalSaveText}>Save</Text>
                      )}
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            </Modal>
          </>
        )}
      </View>
    </View>
  );
}

type GigRowProps = {
  gig: GigWithCreator;
  onOpen: () => void;
  onUpdateProgress: () => void;
  onContact: () => void;
};

function GigRow({ gig, onOpen, onUpdateProgress, onContact }: GigRowProps) {
  return (
    <View style={styles.gigCard}>
      <View style={styles.gigIcon}>
        <Ionicons name={getCategoryIcon(gig.category)} size={22} color={BrandColors.primary} />
      </View>
      <View style={styles.gigInfo}>
        <View style={styles.titleRow}>
          <Text style={styles.gigTitle}>{gig.title}</Text>
          <Text style={styles.gigPrice}>${gig.price}</Text>
        </View>
        <Text style={styles.gigClient}>
          {gig.isCreator ? 'Client: Assigned soon' : gig.client || (gig.applicationStatus === 'pending' ? 'Approval Pending' : 'Assigned soon')}
        </Text>
        <View style={styles.metaRow}>
          <View style={styles.metaItem}>
            <Ionicons name="time-outline" size={16} color={BrandColors.primary} />
            <Text style={styles.metaLabel}>Due: {gig.due ?? 'Not set'}</Text>
          </View>
          <View style={styles.metaItem}>
            <Ionicons name="navigate-outline" size={16} color={BrandColors.primary} />
            <Text style={styles.metaLabel}>{gig.distanceKm.toFixed(1)} km</Text>
          </View>
        </View>
        <View style={styles.progressRow}>
          <Text style={styles.progressLabel}>Progress</Text>
          <Text style={styles.progressValue}>{gig.progress?.toFixed(0) ?? 0}%</Text>
        </View>
        <View style={styles.progressTrack}>
          <View style={[styles.progressBar, { width: `${gig.progress ?? 0}%` }]} />
        </View>
        <View style={styles.actionRow}>
          {gig.status === 'active' && (
            <TouchableOpacity style={styles.secondaryButton} onPress={onUpdateProgress}>
              <Text style={styles.secondaryLabel}>Update Progress</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity style={styles.primaryButton} onPress={gig.isCreator ? onOpen : onContact}>
            <Text style={styles.primaryLabel}>{gig.isCreator ? 'View Applications' : 'Contact Client'}</Text>
          </TouchableOpacity>
        </View>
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
    paddingBottom: 24,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    color: BrandColors.white,
    fontSize: 22,
    fontWeight: '700',
  },
  headerSubtitle: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 15,
    marginTop: 4,
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  segmentContainer: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 18,
    backgroundColor: '#ECEFF6',
    borderRadius: 22,
    padding: 6,
  },
  segmentButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 16,
    alignItems: 'center',
  },
  segmentButtonActive: {
    backgroundColor: BrandColors.white,
    shadowColor: '#1E2651',
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 6 },
    elevation: 5,
  },
  segmentLabel: {
    fontSize: 14,
    color: '#748199',
    fontWeight: '600',
  },
  segmentLabelActive: {
    color: '#232A41',
  },
  listContent: {
    paddingBottom: 140,
    gap: 16,
  },
  gigCard: {
    flexDirection: 'row',
    backgroundColor: BrandColors.white,
    borderRadius: 22,
    padding: 16,
    gap: 14,
    shadowColor: '#1F2550',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 6,
  },
  gigIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: BrandColors.primaryVeryLight,
  },
  gigInfo: {
    flex: 1,
    gap: 10,
  },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  gigTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#232A41',
    flex: 1,
    marginRight: 10,
  },
  gigPrice: {
    fontSize: 18,
    fontWeight: '700',
    color: '#232A41',
  },
  gigClient: {
    fontSize: 13,
    color: '#7A849D',
  },
  metaRow: {
    flexDirection: 'row',
    gap: 16,
  },
  metaItem: {
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
  },
  metaLabel: {
    fontSize: 12,
    color: '#434B63',
  },
  progressRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  progressLabel: {
    fontSize: 13,
    color: '#7A849D',
  },
  progressValue: {
    fontSize: 13,
    color: '#232A41',
    fontWeight: '600',
  },
  progressTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: '#E3E7F2',
  },
  progressBar: {
    height: 8,
    borderRadius: 4,
    backgroundColor: BrandColors.primary,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 6,
  },
  primaryButton: {
    flex: 1,
    backgroundColor: BrandColors.black,
    paddingVertical: 10,
    borderRadius: 14,
    alignItems: 'center',
  },
  primaryLabel: {
    color: BrandColors.white,
    fontSize: 14,
    fontWeight: '600',
  },
  secondaryButton: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#D5D9E5',
    paddingVertical: 10,
    alignItems: 'center',
  },
  secondaryLabel: {
    color: '#232A41',
    fontSize: 14,
    fontWeight: '600',
  },
  emptyState: {
    marginTop: 60,
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#232A41',
  },
  emptySubtitle: {
    fontSize: 14,
    textAlign: 'center',
    color: '#7A849D',
  },
  inputGroup: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    color: '#232A41',
    fontWeight: '600',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: '#E2E6EE',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: '#232A41',
    backgroundColor: '#F9FAFB',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: BrandColors.white,
    borderRadius: 24,
    padding: 24,
    width: '100%',
    maxWidth: 400,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#232A41',
    marginBottom: 8,
  },
  modalSubtitle: {
    fontSize: 14,
    color: '#7A849D',
    marginBottom: 20,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 20,
  },
  modalCancelButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#D4D9E4',
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelText: {
    color: '#232A41',
    fontWeight: '600',
    fontSize: 15,
  },
  modalSaveButton: {
    flex: 1,
    backgroundColor: BrandColors.primary,
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSaveButtonDisabled: {
    opacity: 0.6,
  },
  modalSaveText: {
    color: BrandColors.white,
    fontWeight: '600',
    fontSize: 15,
  },
});

