import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BrandColors } from '@/constants/theme';
import { getGigApplications, acceptApplication, rejectApplication } from '@/lib/services/applications';
import { Image as ExpoImage } from 'expo-image';

interface ApplicationsModalProps {
  visible: boolean;
  gigId: string;
  gigTitle: string;
  onClose: () => void;
  onApplicationAccepted?: () => void;
}

interface Application {
  id: string;
  applicant: {
    id: string;
    full_name: string | null;
    avatar_url: string | null;
    rating: number;
    total_reviews: number;
    completed_gigs: number;
  };
  proposed_price: number | null;
  message: string | null;
  status: string;
  created_at: string;
}

export default function ApplicationsModal({
  visible,
  gigId,
  gigTitle,
  onClose,
  onApplicationAccepted,
}: ApplicationsModalProps) {
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState<string | null>(null);

  useEffect(() => {
    if (visible && gigId) {
      loadApplications();
    }
  }, [visible, gigId]);

  const loadApplications = async () => {
    setLoading(true);
    try {
      const { data, error } = await getGigApplications(gigId);
      if (error) throw error;
      setApplications(data || []);
    } catch (error: any) {
      console.error('Error loading applications:', error);
      Alert.alert('Error', 'Failed to load applications. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleAccept = async (applicationId: string) => {
    setProcessing(applicationId);
    try {
      const { error } = await acceptApplication(applicationId, gigId);
      if (error) throw error;

      Alert.alert('Success', 'Application accepted! The worker will be notified.');
      await loadApplications();
      onApplicationAccepted?.();
    } catch (error: any) {
      console.error('Error accepting application:', error);
      Alert.alert('Error', error.message || 'Failed to accept application. Please try again.');
    } finally {
      setProcessing(null);
    }
  };

  const handleReject = async (applicationId: string) => {
    setProcessing(applicationId);
    try {
      const { error } = await rejectApplication(applicationId);
      if (error) throw error;

      Alert.alert('Success', 'Application rejected.');
      await loadApplications();
    } catch (error: any) {
      console.error('Error rejecting application:', error);
      Alert.alert('Error', error.message || 'Failed to reject application. Please try again.');
    } finally {
      setProcessing(null);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.modal}>
          <View style={styles.header}>
            <Text style={styles.title}>Applications for "{gigTitle}"</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <Ionicons name="close" size={24} color={BrandColors.black} />
            </TouchableOpacity>
          </View>

          {loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={BrandColors.primary} />
              <Text style={styles.loadingText}>Loading applications...</Text>
            </View>
          ) : applications.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Ionicons name="people-outline" size={48} color="#A3ADC6" />
              <Text style={styles.emptyTitle}>No Applications Yet</Text>
              <Text style={styles.emptySubtitle}>
                No one has applied to this gig yet. Share it to get more applicants!
              </Text>
            </View>
          ) : (
            <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
              {applications.map((application) => (
                <View key={application.id} style={styles.applicationCard}>
                  <View style={styles.applicantHeader}>
                    <View style={styles.applicantInfo}>
                      {application.applicant.avatar_url ? (
                        <ExpoImage
                          source={{ uri: application.applicant.avatar_url }}
                          style={styles.avatar}
                          contentFit="cover"
                        />
                      ) : (
                        <View style={styles.avatarPlaceholder}>
                          <Ionicons name="person" size={24} color={BrandColors.primary} />
                        </View>
                      )}
                      <View style={styles.applicantDetails}>
                        <Text style={styles.applicantName}>
                          {application.applicant.full_name || 'Anonymous User'}
                        </Text>
                        <View style={styles.applicantStats}>
                          {application.applicant.rating > 0 && (
                            <View style={styles.statItem}>
                              <Ionicons name="star" size={14} color="#F2C94C" />
                              <Text style={styles.statText}>
                                {application.applicant.rating.toFixed(1)} ({application.applicant.total_reviews})
                              </Text>
                            </View>
                          )}
                          <View style={styles.statItem}>
                            <Ionicons name="briefcase" size={14} color={BrandColors.primary} />
                            <Text style={styles.statText}>
                              {application.applicant.completed_gigs} gigs
                            </Text>
                          </View>
                        </View>
                      </View>
                    </View>
                  </View>

                  {application.proposed_price && (
                    <View style={styles.priceSection}>
                      <Text style={styles.priceLabel}>Proposed Price:</Text>
                      <Text style={styles.priceValue}>${application.proposed_price.toFixed(2)}</Text>
                    </View>
                  )}

                  {application.message && (
                    <View style={styles.messageSection}>
                      <Text style={styles.messageLabel}>Message:</Text>
                      <Text style={styles.messageText}>{application.message}</Text>
                    </View>
                  )}

                  <View style={styles.actions}>
                    <TouchableOpacity
                      style={[styles.rejectButton, processing === application.id && styles.buttonDisabled]}
                      onPress={() => handleReject(application.id)}
                      disabled={processing === application.id}>
                      {processing === application.id ? (
                        <ActivityIndicator size="small" color={BrandColors.white} />
                      ) : (
                        <>
                          <Ionicons name="close-circle" size={18} color={BrandColors.white} />
                          <Text style={styles.rejectButtonText}>Reject</Text>
                        </>
                      )}
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.acceptButton, processing === application.id && styles.buttonDisabled]}
                      onPress={() => handleAccept(application.id)}
                      disabled={processing === application.id}>
                      {processing === application.id ? (
                        <ActivityIndicator size="small" color={BrandColors.white} />
                      ) : (
                        <>
                          <Ionicons name="checkmark-circle" size={18} color={BrandColors.white} />
                          <Text style={styles.acceptButtonText}>Accept</Text>
                        </>
                      )}
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modal: {
    backgroundColor: BrandColors.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '90%',
    paddingTop: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E6EE',
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: BrandColors.black,
    flex: 1,
  },
  closeButton: {
    padding: 4,
  },
  loadingContainer: {
    padding: 40,
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#7A849D',
  },
  emptyContainer: {
    padding: 40,
    alignItems: 'center',
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: BrandColors.black,
    marginTop: 16,
  },
  emptySubtitle: {
    fontSize: 14,
    color: '#7A849D',
    textAlign: 'center',
    marginTop: 8,
  },
  scrollView: {
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  applicationCard: {
    backgroundColor: '#F9FAFB',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E2E6EE',
  },
  applicantHeader: {
    marginBottom: 12,
  },
  applicantInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    marginRight: 12,
  },
  avatarPlaceholder: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: BrandColors.primaryVeryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  applicantDetails: {
    flex: 1,
  },
  applicantName: {
    fontSize: 16,
    fontWeight: '700',
    color: BrandColors.black,
    marginBottom: 4,
  },
  applicantStats: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statText: {
    fontSize: 12,
    color: '#7A849D',
  },
  priceSection: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: BrandColors.white,
    borderRadius: 8,
    marginBottom: 8,
  },
  priceLabel: {
    fontSize: 14,
    color: '#7A849D',
  },
  priceValue: {
    fontSize: 16,
    fontWeight: '700',
    color: BrandColors.primary,
  },
  messageSection: {
    marginBottom: 12,
  },
  messageLabel: {
    fontSize: 12,
    color: '#7A849D',
    marginBottom: 4,
  },
  messageText: {
    fontSize: 14,
    color: BrandColors.black,
    lineHeight: 20,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  rejectButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#DC3545',
    paddingVertical: 12,
    borderRadius: 12,
    gap: 6,
  },
  acceptButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: BrandColors.primary,
    paddingVertical: 12,
    borderRadius: 12,
    gap: 6,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  rejectButtonText: {
    color: BrandColors.white,
    fontSize: 14,
    fontWeight: '600',
  },
  acceptButtonText: {
    color: BrandColors.white,
    fontSize: 14,
    fontWeight: '600',
  },
});





