import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Dimensions,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  ActivityIndicator,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';

// Conditionally import react-native-maps only on native platforms
let MapView: any = null;
let Marker: any = null;

if (Platform.OS !== 'web') {
  try {
    const Maps = require('react-native-maps');
    MapView = Maps.default;
    Marker = Maps.Marker;
  } catch (error) {
    console.warn('react-native-maps not available:', error);
  }
}
import { useLocalSearchParams, useRouter } from 'expo-router';

import { BrandColors } from '@/constants/theme';
import { findGigById } from '@/data/gigs';
import { getCategoryIcon } from '@/utils/categoryIcons';
import { useAuth } from '@/hooks/use-auth';
import { getGigById } from '@/lib/services/gigs';
import { applyToGig, getUserAcceptedApplication, getAcceptedApplicationForGig } from '@/lib/services/applications';
import { getOrCreateConversation, sendMessage } from '@/lib/services/messages';
import { getUserProfile } from '@/lib/services/users';
import { isMockDataId } from '@/utils/uuid';
import { useRole } from '@/contexts/RoleContext';
import { openGoogleMapsDirections, startGoogleMapsNavigation } from '@/lib/services/directions';
import * as ImagePicker from 'expo-image-picker';
import { submitCompletionProof, confirmJobCompletion, getCompletionProof, markJobInProgress } from '@/lib/services/completion';
import { uploadPhoto } from '@/lib/services/storage';
import { Image } from 'expo-image';
import ReviewModal from '@/components/ReviewModal';
import { canUserReviewGig } from '@/lib/services/reviews';
import ApplicationsModal from '@/components/ApplicationsModal';

const { height: screenHeight } = Dimensions.get('window');

export default function GigDetailsScreen() {
  const { id, accepted } = useLocalSearchParams<{ id: string; accepted?: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const { role } = useRole();
  const [gig, setGig] = useState<any>(null);
  const [creator, setCreator] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [applying, setApplying] = useState(false);
  const [messaging, setMessaging] = useState(false);
  const [counterOffer, setCounterOffer] = useState('');
  const [showCounterOffer, setShowCounterOffer] = useState(false);
  const [hasAcceptedApplication, setHasAcceptedApplication] = useState(false);
  const [acceptedApplication, setAcceptedApplication] = useState<any>(null);
  const [checkingApplication, setCheckingApplication] = useState(true);
  const [completionProof, setCompletionProof] = useState<string | null>(null);
  const [applicationStatus, setApplicationStatus] = useState<string>('');
  const [uploadingProof, setUploadingProof] = useState(false);
  const [confirmingCompletion, setConfirmingCompletion] = useState(false);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [canReview, setCanReview] = useState<boolean>(false);
  const [reviewTarget, setReviewTarget] = useState<{ id: string; name: string } | null>(null);
  const [showApplicationsModal, setShowApplicationsModal] = useState(false);
  const [showApplicationsModal, setShowApplicationsModal] = useState(false);

  useEffect(() => {
    loadGig();
  }, [id]);

  useEffect(() => {
    if (gig && user && !isMockDataId(id || '')) {
      checkApplicationStatus();
    } else {
      setCheckingApplication(false);
    }
  }, [gig, user, id]);

  useEffect(() => {
    if (hasAcceptedApplication && id && !isMockDataId(id || '')) {
      loadCompletionProof();
      checkReviewEligibility();
    }
  }, [hasAcceptedApplication, id, applicationStatus]);

  const checkReviewEligibility = async () => {
    if (!user || !id || isMockDataId(id) || applicationStatus !== 'completed') {
      setCanReview(false);
      return;
    }

    try {
      const { canReview: eligible } = await canUserReviewGig(user.id, id);
      setCanReview(eligible);

      // Determine who to review
      if (eligible && gig) {
        if (role === 'seeker' && gig.creator_id) {
          // Worker reviews provider
          setReviewTarget({
            id: gig.creator_id,
            name: creator?.full_name || 'Provider',
          });
        } else if (role === 'provider' && acceptedApplication?.applicant) {
          // Provider reviews worker
          setReviewTarget({
            id: acceptedApplication.applicant.id,
            name: acceptedApplication.applicant.full_name || 'Worker',
          });
        }
      }
    } catch (error) {
      console.error('Error checking review eligibility:', error);
    }
  };

  const loadGig = async () => {
    if (!id) {
      setLoading(false);
      return;
    }

    // If ID is from mock data (not a UUID), don't try to load from database
    if (isMockDataId(id)) {
      const mockGig = findGigById(id);
      if (mockGig) {
        setGig(mockGig);
        setCreator({
          id: 'creator-1',
          full_name: 'Mike Smith',
          avatar_url: null,
          rating: 4.9,
          verified: true,
        });
      }
      setLoading(false);
      return;
    }

    try {
      // Try to load from database (only for valid UUIDs)
      const { data: dbGig, error } = await getGigById(id);
      
      if (dbGig && !error) {
        setGig(dbGig);
        if (dbGig.creator) {
          setCreator(dbGig.creator);
        }
      } else {
        // If not found in database, try mock data as last resort
        const mockGig = findGigById(id);
        if (mockGig) {
          setGig(mockGig);
          setCreator({
            id: 'creator-1',
            full_name: 'Mike Smith',
            avatar_url: null,
            rating: 4.9,
            verified: true,
          });
        }
      }
    } catch (error) {
      console.error('Error loading gig:', error);
      // Fallback to mock data only if ID matches mock data format
      const mockGig = findGigById(id);
      if (mockGig) {
        setGig(mockGig);
        setCreator({
          id: 'creator-1',
          full_name: 'Mike Smith',
          avatar_url: null,
          rating: 4.9,
          verified: true,
        });
      }
    } finally {
      setLoading(false);
    }
  };

  const checkApplicationStatus = async () => {
    if (!id || !user || isMockDataId(id)) {
      setCheckingApplication(false);
      return;
    }

    setCheckingApplication(true);
    try {
      if (role === 'seeker') {
        // Check if user has an accepted application
        const { data: application } = await getUserAcceptedApplication(id, user.id);
        if (application) {
          setHasAcceptedApplication(true);
          setApplicationStatus((application as any).status || 'accepted');
        }
      } else if (role === 'provider' && gig?.creator_id === user.id) {
        // Check if there's an accepted application for this gig
        const { data: application } = await getAcceptedApplicationForGig(id);
        if (application) {
          setAcceptedApplication(application);
          setHasAcceptedApplication(true);
          setApplicationStatus((application as any).status || 'accepted');
        }
      }
    } catch (error) {
      console.error('Error checking application status:', error);
    } finally {
      setCheckingApplication(false);
    }
  };

  const loadCompletionProof = async () => {
    if (!id || !user || isMockDataId(id)) return;

    try {
      let applicationId: string | null = null;
      if (role === 'seeker') {
        const { data: application } = await getUserAcceptedApplication(id, user.id);
        applicationId = application?.id || null;
      } else if (role === 'provider' && acceptedApplication) {
        applicationId = acceptedApplication.id;
      }

      if (applicationId) {
        const { data } = await getCompletionProof(applicationId);
        if (data) {
          setCompletionProof((data as any).completion_proof || null);
          setApplicationStatus((data as any).status || 'accepted');
        }
      }
    } catch (error) {
      console.error('Error loading completion proof:', error);
    }
  };

  const handleGetDirections = async () => {
    if (!gig || !gig.location || !id) return;

    // Navigate to tracking screen with map showing directions
    router.push({
      pathname: '/gig/tracking',
      params: {
        gigId: id,
      },
    });
  };

  const handleTrackWorker = async () => {
    if (!acceptedApplication || !acceptedApplication.applicant || !id) {
      Alert.alert('Error', 'Worker information not available.');
      return;
    }

    // Navigate to tracking screen with map showing worker location
    router.push({
      pathname: '/gig/tracking',
      params: {
        gigId: id,
        workerId: acceptedApplication.applicant.id,
        workerName: acceptedApplication.applicant.full_name || 'Worker',
      },
    });
  };

  const handleTakePhoto = async () => {
    if (!user || !id) return;

    try {
      // Request camera permissions
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Required', 'Camera permission is required to take a completion photo.');
        return;
      }

      // Launch camera
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        await handleSubmitProof(result.assets[0].uri);
      }
    } catch (error: any) {
      console.error('Error taking photo:', error);
      Alert.alert('Error', 'Failed to take photo. Please try again.');
    }
  };

  const handlePickPhoto = async () => {
    if (!user || !id) return;

    try {
      // Request media library permissions
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Required', 'Photo library permission is required to select a completion photo.');
        return;
      }

      // Launch image picker
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        await handleSubmitProof(result.assets[0].uri);
      }
    } catch (error: any) {
      console.error('Error picking photo:', error);
      Alert.alert('Error', 'Failed to pick photo. Please try again.');
    }
  };

  const handleSubmitProof = async (photoUri: string) => {
    if (!user || !id) return;

    setUploadingProof(true);
    try {
      // Get application ID
      const { data: application } = await getUserAcceptedApplication(id, user.id);
      if (!application) {
        Alert.alert('Error', 'Application not found.');
        return;
      }

      // Upload photo
      const { url, error: uploadError } = await uploadPhoto(photoUri, 'completion-proof', user.id);
      if (uploadError || !url) {
        throw uploadError || new Error('Failed to upload photo');
      }

      // Submit completion proof
      const { error } = await submitCompletionProof(application.id, id, url);
      if (error) throw error;

      // Update local state
      setCompletionProof(url);
      setApplicationStatus('awaiting_completion');

      Alert.alert('Success', 'Completion proof submitted! Waiting for provider confirmation.');
      
      // Refresh to update UI
      await loadCompletionProof();
    } catch (error: any) {
      console.error('Error submitting proof:', error);
      Alert.alert('Error', error.message || 'Failed to submit completion proof. Please try again.');
    } finally {
      setUploadingProof(false);
    }
  };

  const handleConfirmCompletion = async () => {
    if (!acceptedApplication || !id || !user) return;

    Alert.alert(
      'Confirm Completion',
      'Are you sure the job has been completed satisfactorily? This will finalize the payment.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm',
          style: 'default',
          onPress: async () => {
            setConfirmingCompletion(true);
            try {
              const { error } = await confirmJobCompletion(acceptedApplication.id, id);
              if (error) throw error;

      setApplicationStatus('completed');
      
      // Refresh application status and check review eligibility
      await checkApplicationStatus();
      await checkReviewEligibility();
      
      // Show review prompt after a short delay
      setTimeout(async () => {
        // Re-check eligibility after state updates
        const { canReview: eligible } = await canUserReviewGig(user.id, id || '');
        if (eligible && reviewTarget) {
          Alert.alert(
            'Job Completed!',
            'Payment has been processed. Would you like to leave a review?',
            [
              { text: 'Maybe Later', style: 'cancel' },
              {
                text: 'Review Now',
                onPress: () => {
                  setShowReviewModal(true);
                },
              },
            ],
          );
        } else {
          Alert.alert('Success', 'Job completion confirmed! Payment has been processed.');
        }
      }, 1000);
            } catch (error: any) {
              console.error('Error confirming completion:', error);
              Alert.alert('Error', error.message || 'Failed to confirm completion. Please try again.');
            } finally {
              setConfirmingCompletion(false);
            }
          },
        },
      ],
    );
  };

  const handleApply = async () => {
    if (!user) {
      Alert.alert(
        'Login Required',
        'Please log in or sign up to apply for this gig.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Login',
            onPress: () => router.push('/auth/login'),
          },
        ],
      );
      return;
    }

    if (!gig || !id) return;

    // Check if this is mock data - can't apply to mock gigs
    if (isMockDataId(id)) {
      Alert.alert(
        'Gig Not Available',
        'This gig is not available for application. Please browse available gigs from the home screen.',
      );
      return;
    }

    if (gig.creator_id === user.id) {
      Alert.alert('Error', "You can't apply to your own gig.");
      return;
    }

    setApplying(true);

    try {
      const proposedPrice = showCounterOffer && counterOffer
        ? parseFloat(counterOffer)
        : null;

      const { data, error } = await applyToGig({
        gig_id: id,
        applicant_id: user.id,
        proposed_price: proposedPrice,
        message: showCounterOffer && counterOffer ? `Counter offer: $${counterOffer}` : null,
        status: 'pending',
      });

      if (error) {
        throw error;
      }

      Alert.alert('Success', 'Your application has been submitted!', [
        { text: 'OK', onPress: () => router.back() },
      ]);
    } catch (error: any) {
      console.error('Error applying:', error);
      Alert.alert(
        'Error',
        error.message || 'Failed to apply. You may have already applied to this gig.',
      );
    } finally {
      setApplying(false);
    }
  };

  const handleMessage = async () => {
    if (!user) {
      Alert.alert(
        'Login Required',
        'Please log in or sign up to message the gig creator.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Login',
            onPress: () => router.push('/auth/login'),
          },
        ],
      );
      return;
    }

    if (!gig || !creator) return;

    // Check if this is mock data - can't message mock gig creators
    if (isMockDataId(id) || isMockDataId(creator.id)) {
      Alert.alert(
        'Gig Not Available',
        'This gig is not available for messaging. Please browse available gigs from the home screen.',
      );
      return;
    }

    if (gig.creator_id === user.id) {
      Alert.alert('Error', "You can't message yourself.");
      return;
    }

    setMessaging(true);

    try {
      // Get or create conversation
      const { data: conversation, error: convError } = await getOrCreateConversation(
        user.id,
        creator.id,
        id,
      );

      if (convError || !conversation) {
        throw convError || new Error('Failed to create conversation');
      }

      // Send initial message
      const initialMessage = `Hi! I'm interested in your gig: ${gig.title}`;
      const { error: msgError } = await sendMessage({
        conversation_id: conversation.id,
        sender_id: user.id,
        receiver_id: creator.id,
        content: initialMessage,
        read: false,
      });

      if (msgError) {
        throw msgError;
      }

      // Navigate to chat screen
      router.push(`/messages/${conversation.id}`);
    } catch (error: any) {
      console.error('Error messaging:', error);
      Alert.alert('Error', error.message || 'Failed to send message. Please try again.');
    } finally {
      setMessaging(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={BrandColors.primary} />
        <Text style={styles.loadingText}>Loading gig...</Text>
      </View>
    );
  }

  if (!gig) {
    return (
      <View style={styles.emptyState}>
        <Text style={styles.emptyTitle}>Gig not found</Text>
        <TouchableOpacity style={styles.primaryButton} onPress={() => router.replace('/(tabs)/home')}>
          <Text style={styles.primaryLabel}>Return Home</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const isProfessional = gig.professional;
  const location = gig.location || gig.coordinates;
  const creatorInitials = creator?.full_name
    ? String(creator.full_name
        .split(' ')
        .map((n: string) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2))
    : 'U';

  return (
    <View style={styles.root}>
      <LinearGradient colors={['#002F64', '#001F42']} style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="chevron-back" size={22} color={BrandColors.white} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{String(gig.title || 'Gig Details')}</Text>
        <View style={{ width: 38 }} />
      </LinearGradient>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.heroCard}>
          <View style={styles.heroIcon}>
            <Ionicons name={getCategoryIcon(gig.category || 'Other')} size={28} color={BrandColors.primary} />
          </View>
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={styles.category}>{isProfessional ? 'Professional' : String(gig.category || 'Other')}</Text>
            <Text style={styles.heroTitle}>{String(gig.title || 'Untitled Gig')}</Text>
            <View style={styles.metaRow}>
              {creator?.rating ? (
                <View style={styles.metaItem}>
                  <Ionicons name="star" size={16} color="#F2C94C" />
                  <Text style={styles.metaLabel}>
                    {String(creator.rating.toFixed(1))} ({String(creator.total_reviews || 0)})
                  </Text>
                </View>
              ) : null}
              <View style={styles.metaItem}>
                <Ionicons name="location-sharp" size={16} color={BrandColors.primary} />
                <Text style={styles.metaLabel}>
                  {String(gig.area || location?.address || 'Location')} • {String(gig.distance_km ? `${gig.distance_km.toFixed(1)} km` : (gig as any).distanceKm ? `${(gig as any).distanceKm.toFixed(1)} km` : 'N/A')}
                </Text>
              </View>
            </View>
          </View>
          <Text style={styles.price}>${String(typeof gig.price === 'number' ? gig.price : (gig.price ? parseFloat(String(gig.price)) : 0))}</Text>
        </View>

        {user && gig.creator_id !== user.id ? (
          <TouchableOpacity
            activeOpacity={0.9}
            style={styles.counterOffer}
            onPress={() => setShowCounterOffer(!showCounterOffer)}>
            <Text style={styles.counterLabel}>Make Counter Offer</Text>
            <Ionicons name="swap-horizontal" size={18} color={BrandColors.black} />
          </TouchableOpacity>
        ) : null}

        {showCounterOffer && user ? (
          <View style={styles.counterOfferInput}>
            <TextInput
              placeholder="Enter your counter offer price"
              placeholderTextColor="#A3ADC6"
              style={styles.counterInput}
              value={counterOffer}
              onChangeText={setCounterOffer}
              keyboardType="numeric"
            />
            <Text style={styles.counterHint}>Leave empty to accept original price</Text>
          </View>
        ) : null}

        {/* Accepted Application Banner */}
        {(hasAcceptedApplication && !checkingApplication) ? (
          <View style={styles.acceptedBanner}>
            <View style={styles.acceptedBannerContent}>
              <Ionicons name="checkmark-circle" size={24} color={BrandColors.success} />
              <View style={{ flex: 1, marginLeft: 12 }}>
                {role === 'seeker' ? (
                  <>
                    <Text style={styles.acceptedBannerTitle}>Application Accepted!</Text>
                    <Text style={styles.acceptedBannerText}>
                      Your application has been accepted. Get directions to the job location.
                    </Text>
                  </>
                ) : (
                  <>
                    <Text style={styles.acceptedBannerTitle}>Worker Assigned</Text>
                    <Text style={styles.acceptedBannerText}>
                      {acceptedApplication?.applicant?.full_name || 'A worker'} has been assigned to this gig.
                    </Text>
                  </>
                )}
              </View>
            </View>
          </View>
        ) : null}

        {/* Completion Section - For Workers */}
        {(hasAcceptedApplication && role === 'seeker' && !checkingApplication) ? (
          <View style={styles.completionSection}>
            <Text style={styles.completionSectionTitle}>Job Completion</Text>
            {applicationStatus === 'accepted' || applicationStatus === 'in_progress' ? (
              <>
                <Text style={styles.completionSectionText}>
                  Once you've completed the job, take a photo as proof of completion.
                </Text>
                <View style={styles.completionButtons}>
                  <TouchableOpacity
                    style={[styles.completionButton, styles.primaryCompletionButton]}
                    onPress={handleTakePhoto}
                    disabled={uploadingProof}>
                    {uploadingProof ? (
                      <ActivityIndicator size="small" color={BrandColors.white} />
                    ) : (
                      <>
                        <Ionicons name="camera" size={20} color={BrandColors.white} />
                        <Text style={styles.completionButtonText}>Take Photo</Text>
                      </>
                    )}
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.completionButton, styles.secondaryCompletionButton]}
                    onPress={handlePickPhoto}
                    disabled={uploadingProof}>
                    <Ionicons name="image" size={20} color={BrandColors.primary} />
                    <Text style={[styles.completionButtonText, { color: BrandColors.primary }]}>Choose Photo</Text>
                  </TouchableOpacity>
                </View>
              </>
            ) : applicationStatus === 'awaiting_completion' ? (
              <View style={styles.awaitingCompletion}>
                <Ionicons name="time" size={24} color={BrandColors.warning} />
                <Text style={styles.awaitingCompletionText}>
                  Completion proof submitted. Waiting for provider confirmation.
                </Text>
                {completionProof ? (
                  <Image source={{ uri: completionProof }} style={styles.proofImage} contentFit="cover" />
                ) : null}
              </View>
            ) : applicationStatus === 'completed' ? (
              <View style={styles.completedStatus}>
                <Ionicons name="checkmark-circle" size={24} color={BrandColors.success} />
                <Text style={styles.completedStatusText}>Job completed and confirmed!</Text>
                {canReview === true && reviewTarget !== null ? (
                  <TouchableOpacity
                    style={[styles.completionButton, styles.primaryCompletionButton, { marginTop: 12 }]}
                    onPress={() => setShowReviewModal(true)}>
                    <Ionicons name="star" size={20} color={BrandColors.white} />
                    <Text style={styles.completionButtonText}>Leave a Review</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            ) : null}
          </View>
        ) : null}

        {/* Completion Section - For Providers */}
        {(hasAcceptedApplication && role === 'provider' && acceptedApplication && !checkingApplication) ? (
          <View style={styles.completionSection}>
            <Text style={styles.completionSectionTitle}>Review Completion</Text>
            {applicationStatus === 'awaiting_completion' && completionProof ? (
              <>
                <Text style={styles.completionSectionText}>
                  Worker has submitted completion proof. Please review and confirm.
                </Text>
                <Image source={{ uri: completionProof }} style={styles.proofImage} contentFit="cover" />
                <TouchableOpacity
                  style={[styles.completionButton, styles.primaryCompletionButton, { marginTop: 12 }]}
                  onPress={handleConfirmCompletion}
                  disabled={confirmingCompletion}>
                  {confirmingCompletion ? (
                    <ActivityIndicator size="small" color={BrandColors.white} />
                  ) : (
                    <>
                      <Ionicons name="checkmark-circle" size={20} color={BrandColors.white} />
                      <Text style={styles.completionButtonText}>Confirm Completion</Text>
                    </>
                  )}
                </TouchableOpacity>
              </>
            ) : applicationStatus === 'completed' ? (
              <View style={styles.completedStatus}>
                <Ionicons name="checkmark-circle" size={24} color={BrandColors.success} />
                <Text style={styles.completedStatusText}>Job completed and confirmed!</Text>
                {canReview === true && reviewTarget !== null ? (
                  <TouchableOpacity
                    style={[styles.completionButton, styles.primaryCompletionButton, { marginTop: 12 }]}
                    onPress={() => setShowReviewModal(true)}>
                    <Ionicons name="star" size={20} color={BrandColors.white} />
                    <Text style={styles.completionButtonText}>Leave a Review</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            ) : (
              <Text style={styles.completionSectionText}>
                Waiting for worker to submit completion proof.
              </Text>
            )}
          </View>
        ) : null}

        {/* Review Modal */}
        {reviewTarget !== null && reviewTarget !== undefined ? (
          <ReviewModal
            visible={showReviewModal}
            onClose={() => setShowReviewModal(false)}
            gigId={id || ''}
            revieweeId={reviewTarget.id}
            revieweeName={reviewTarget.name}
            onReviewSubmitted={() => {
              setCanReview(false);
              checkReviewEligibility();
            }}
          />
        ) : null}

        {/* Applications Modal */}
        {user && gig && gig.creator_id === user.id ? (
          <ApplicationsModal
            visible={showApplicationsModal}
            gigId={id || ''}
            gigTitle={gig.title || 'Gig'}
            onClose={() => setShowApplicationsModal(false)}
            onApplicationAccepted={() => {
              setShowApplicationsModal(false);
              checkApplicationStatus();
            }}
          />
        ) : null}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Description</Text>
          <Text style={styles.sectionBody}>
            {String(gig.description ??
              'Full-time marketing position available. Collaborate with the sales team, design campaigns, and deliver measurable growth.')}
          </Text>
        </View>

        <View style={[styles.section, styles.detailSection]}>
          <Text style={styles.sectionTitle}>Details</Text>
          <View style={styles.detailRow}>
            <DetailItem icon="timer-outline" label="Duration" value={String(gig.duration || 'Not specified')} />
            <DetailItem icon="flash-outline" label="Response time" value={String(gig.response_time || gig.responseTime || 'Not specified')} />
          </View>
          <View style={styles.detailRow}>
            <DetailItem icon="people-outline" label="Applicants" value="12 pending" />
            <DetailItem
              icon="cash-outline"
              label="Negotiable"
              value={String(gig.professional ? 'Yes' : 'Optional')}
            />
          </View>
        </View>

        <View style={styles.mapContainer}>
          {Platform.OS === 'web' || !MapView || !Marker ? (
            <View style={[StyleSheet.absoluteFill, { backgroundColor: BrandColors.softGray, justifyContent: 'center', alignItems: 'center' }]}>
              <Ionicons name="map-outline" size={48} color={BrandColors.slate} />
              <Text style={{ marginTop: 12, color: BrandColors.slate, fontSize: 14, textAlign: 'center' }}>
                {String(gig.area || location?.address || 'Location')}
              </Text>
              <Text style={{ marginTop: 4, color: BrandColors.slate, fontSize: 12 }}>
                {String(gig.distance_km ? `${gig.distance_km.toFixed(1)} km from you` : (gig as any).distanceKm ? `${(gig as any).distanceKm.toFixed(1)} km from you` : 'Location')}
              </Text>
            </View>
          ) : (
            <MapView
              provider={Platform.OS === 'ios' ? 'google' : undefined} // Use Google Maps on iOS, default (Google) on Android
              style={StyleSheet.absoluteFill}
              initialRegion={{
                latitude: location?.latitude || -1.286389,
                longitude: location?.longitude || 36.817223,
                latitudeDelta: 0.01,
                longitudeDelta: 0.01,
              }}>
              <Marker
                coordinate={{
                  latitude: location?.latitude || -1.286389,
                  longitude: location?.longitude || 36.817223,
                }}
                title={String(gig.title || 'Gig Location')}>
                <View style={styles.marker}>
                  <Ionicons name={getCategoryIcon(gig.category || 'Other')} size={18} color={BrandColors.white} />
                </View>
              </Marker>
            </MapView>
          )}
          <View style={styles.mapOverlay}>
            <Text style={styles.mapTitle}>{String(gig.area || location?.address || 'Location')}</Text>
            <Text style={styles.mapSubtitle}>
              {String(gig.distance_km ? `${gig.distance_km.toFixed(1)} km from you` : (gig as any).distanceKm ? `${(gig as any).distanceKm.toFixed(1)} km from you` : 'Location')}
            </Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Posted By</Text>
          <View style={styles.posterRow}>
            <View style={styles.posterAvatar}>
              <Text style={styles.posterInitials}>{creatorInitials}</Text>
            </View>
            <View>
              <Text style={styles.posterName}>{creator?.full_name || 'Unknown User'}</Text>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
                {creator?.verified ? (
                  <View style={styles.posterBadge}>
                    <Ionicons name="shield-checkmark" size={14} color={BrandColors.primary} />
                    <Text style={styles.posterBadgeText}>Verified</Text>
                  </View>
                ) : null}
                {creator?.rating ? (
                  <View style={styles.posterBadge}>
                    <Ionicons name="star" size={14} color="#F2C94C" />
                    <Text style={styles.posterBadgeText}>{String(creator.rating.toFixed(1))} rating</Text>
                  </View>
                ) : null}
              </View>
            </View>
            {user && user.id !== creator?.id ? (
              <TouchableOpacity style={styles.contactButton} onPress={handleMessage}>
                <Ionicons name="chatbubble-outline" size={18} color={BrandColors.white} />
              </TouchableOpacity>
            ) : null}
          </View>
        </View>

        <View style={{ height: screenHeight * 0.12 }} />
      </ScrollView>

      {(user && !isMockDataId(id || '')) ? (
        <View style={styles.bottomBar}>
          {/* Seeker with accepted application - Show Directions */}
          {(role === 'seeker' && hasAcceptedApplication && gig.creator_id !== user.id) ? (
            <TouchableOpacity
              style={[styles.primaryButton, { flex: 1 }]}
              onPress={handleGetDirections}>
              <Ionicons name="navigate" size={20} color={BrandColors.white} style={{ marginRight: 8 }} />
              <Text style={styles.primaryLabel}>Get Directions</Text>
            </TouchableOpacity>
          ) : null}

          {/* Provider with accepted application - Show Track Worker */}
          {(role === 'provider' && hasAcceptedApplication && gig.creator_id === user.id && acceptedApplication) ? (
            <TouchableOpacity
              style={[styles.primaryButton, { flex: 1 }]}
              onPress={handleTrackWorker}>
              <Ionicons name="location" size={20} color={BrandColors.white} style={{ marginRight: 8 }} />
              <Text style={styles.primaryLabel}>
                Track {acceptedApplication.applicant?.full_name || 'Worker'}
              </Text>
            </TouchableOpacity>
          ) : null}

          {/* Provider - View Applications button (when no application accepted yet) */}
          {role === 'provider' && gig.creator_id === user.id && !hasAcceptedApplication ? (
            <TouchableOpacity
              style={[styles.primaryButton, { flex: 1 }]}
              onPress={() => setShowApplicationsModal(true)}>
              <Ionicons name="people" size={20} color={BrandColors.white} style={{ marginRight: 8 }} />
              <Text style={styles.primaryLabel}>View Applications</Text>
            </TouchableOpacity>
          ) : null}

          {/* Default: Apply/Message buttons for seekers without accepted application */}
          {(((role === 'seeker' && !hasAcceptedApplication) || (!role || role === 'seeker')) && gig.creator_id !== user.id) ? (
            <>
              <TouchableOpacity
                style={styles.secondaryButton}
                onPress={handleMessage}
                disabled={messaging}>
                {messaging ? (
                  <ActivityIndicator size="small" color={BrandColors.primary} />
                ) : (
                  <Text style={styles.secondaryLabel}>Message</Text>
                )}
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.primaryButton, { flex: 1 }]}
                onPress={handleApply}
                disabled={applying}>
                {applying ? (
                  <ActivityIndicator size="small" color={BrandColors.white} />
                ) : (
                  <Text style={styles.primaryLabel}>Apply Now</Text>
                )}
              </TouchableOpacity>
            </>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

type DetailItemProps = {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
};

function DetailItem({ icon, label, value }: DetailItemProps) {
  return (
    <View style={styles.detailItem}>
      <View style={styles.detailIcon}>
        <Ionicons name={icon} size={18} color={BrandColors.primary} />
      </View>
      <Text style={styles.detailLabel}>{String(label)}</Text>
      <Text style={styles.detailValue}>{String(value || '')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#F5F6F8',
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
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    color: BrandColors.white,
    fontSize: 20,
    fontWeight: '700',
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 40,
    gap: 20,
  },
  heroCard: {
    backgroundColor: BrandColors.white,
    borderRadius: 22,
    padding: 18,
    flexDirection: 'row',
    gap: 16,
    alignItems: 'center',
    shadowColor: '#1f2550',
    shadowOpacity: 0.1,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  },
  heroIcon: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: BrandColors.primaryVeryLight,
  },
  category: {
    fontSize: 13,
    color: BrandColors.primary,
    fontWeight: '600',
  },
  heroTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#232A41',
  },
  metaRow: {
    flexDirection: 'row',
    gap: 14,
    flexWrap: 'wrap',
  },
  metaItem: {
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
  },
  metaLabel: {
    fontSize: 12,
    color: '#5C667E',
    fontWeight: '600',
  },
  price: {
    fontSize: 22,
    fontWeight: '700',
    color: '#232A41',
  },
  counterOffer: {
    borderRadius: 18,
    paddingVertical: 16,
    paddingHorizontal: 22,
    backgroundColor: BrandColors.primaryVeryLight,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  counterLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: BrandColors.black,
  },
  section: {
    backgroundColor: BrandColors.white,
    borderRadius: 22,
    padding: 18,
    shadowColor: '#1f2550',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
    gap: 12,
  },
  sectionTitle: {
    fontSize: 17,
    color: '#232A41',
    fontWeight: '700',
  },
  sectionBody: {
    fontSize: 14,
    lineHeight: 20,
    color: '#58607A',
  },
  detailSection: {
    gap: 18,
  },
  detailRow: {
    flexDirection: 'row',
    gap: 12,
  },
  detailItem: {
    flex: 1,
    backgroundColor: '#F4F6FB',
    borderRadius: 16,
    padding: 14,
    gap: 10,
  },
  detailIcon: {
    width: 34,
    height: 34,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: BrandColors.primaryVeryLight,
  },
  detailLabel: {
    fontSize: 13,
    color: '#7A849D',
  },
  detailValue: {
    fontSize: 14,
    color: '#232A41',
    fontWeight: '600',
  },
  mapContainer: {
    height: 180,
    borderRadius: 20,
    overflow: 'hidden',
  },
  mapOverlay: {
    position: 'absolute',
    bottom: 12,
    left: 12,
    backgroundColor: 'rgba(18,28,52,0.85)',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  mapTitle: {
    color: BrandColors.white,
    fontWeight: '600',
  },
  mapSubtitle: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 12,
    marginTop: 4,
  },
  marker: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: BrandColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  posterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  posterAvatar: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: BrandColors.primaryVeryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  posterInitials: {
    fontSize: 18,
    fontWeight: '700',
    color: BrandColors.primary,
  },
  posterName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#232A41',
  },
  posterBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F5F1E8',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  posterBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#5C667E',
  },
  contactButton: {
    marginLeft: 'auto',
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#182546',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    gap: 12,
    padding: 16,
    paddingBottom: 26,
    backgroundColor: BrandColors.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    shadowColor: '#1f2550',
    shadowOpacity: 0.14,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: -6 },
    elevation: 12,
  },
  primaryButton: {
    backgroundColor: BrandColors.black,
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  primaryLabel: {
    color: BrandColors.white,
    fontWeight: '600',
    fontSize: 15,
  },
  secondaryButton: {
    borderWidth: 1,
    borderColor: '#D4D9E4',
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryLabel: {
    fontWeight: '600',
    fontSize: 15,
    color: '#232A41',
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F5F6F8',
    paddingHorizontal: 20,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#232A41',
    marginBottom: 18,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F5F6F8',
    gap: 12,
  },
  loadingText: {
    fontSize: 16,
    color: '#7A849D',
  },
  counterOfferInput: {
    backgroundColor: BrandColors.white,
    borderRadius: 18,
    padding: 16,
    gap: 8,
  },
  counterInput: {
    borderWidth: 1,
    borderColor: '#E2E6EE',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: '#232A41',
  },
  counterHint: {
    fontSize: 12,
    color: '#7A849D',
  },
  acceptedBanner: {
    backgroundColor: BrandColors.white,
    borderRadius: 18,
    padding: 16,
    shadowColor: '#1f2550',
    shadowOpacity: 0.1,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
    borderLeftWidth: 4,
    borderLeftColor: BrandColors.success,
  },
  acceptedBannerContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  acceptedBannerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#232A41',
    marginBottom: 4,
  },
  acceptedBannerText: {
    fontSize: 14,
    color: '#58607A',
    lineHeight: 20,
  },
  completionSection: {
    backgroundColor: BrandColors.white,
    borderRadius: 22,
    padding: 18,
    shadowColor: '#1f2550',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
    gap: 12,
  },
  completionSectionTitle: {
    fontSize: 17,
    color: '#232A41',
    fontWeight: '700',
  },
  completionSectionText: {
    fontSize: 14,
    color: '#58607A',
    lineHeight: 20,
  },
  completionButtons: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  completionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 16,
    gap: 8,
  },
  primaryCompletionButton: {
    backgroundColor: BrandColors.primary,
  },
  secondaryCompletionButton: {
    backgroundColor: BrandColors.primaryVeryLight,
    borderWidth: 1,
    borderColor: BrandColors.primary,
  },
  completionButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: BrandColors.white,
  },
  proofImage: {
    width: '100%',
    height: 200,
    borderRadius: 12,
    marginTop: 12,
    backgroundColor: BrandColors.softGray,
  },
  awaitingCompletion: {
    alignItems: 'center',
    paddingVertical: 20,
    gap: 12,
  },
  awaitingCompletionText: {
    fontSize: 14,
    color: '#58607A',
    textAlign: 'center',
    lineHeight: 20,
  },
  completedStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: BrandColors.primaryVeryLight,
    borderRadius: 12,
  },
  completedStatusText: {
    fontSize: 15,
    fontWeight: '600',
    color: BrandColors.success,
  },
});

