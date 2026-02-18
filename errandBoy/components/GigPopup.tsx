import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import { BrandColors } from '@/constants/theme';
import { getGigById } from '@/lib/services/gigs';
import { applyToGig } from '@/lib/services/applications';
import { useAuth } from '@/hooks/use-auth';
import { playNotificationSound } from '@/lib/services/sound';

interface GigPopupProps {
  gigId: string;
  onDismiss: () => void;
  onAccept?: () => void;
  minimumPrice?: number; // Fair fee - cannot go below this
}

export default function GigPopup({ gigId, onDismiss, onAccept, minimumPrice }: GigPopupProps) {
  const router = useRouter();
  const { user } = useAuth();
  const slideAnim = useRef(new Animated.Value(500)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;
  const [gig, setGig] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [proposedPrice, setProposedPrice] = useState<number | null>(null);
  const [accepting, setAccepting] = useState(false);

  useEffect(() => {
    loadGig();
    playNotificationSound(); // Play sound when popup appears
    animateIn();

    // Auto-dismiss after 30 seconds if not interacted with
    const autoDismissTimer = setTimeout(() => {
      handleDismiss();
    }, 30000);

    return () => {
      clearTimeout(autoDismissTimer);
    };
  }, []);

  const loadGig = async () => {
    try {
      const { data } = await getGigById(gigId);
      if (data) {
        setGig(data);
        setProposedPrice(typeof data.price === 'number' ? data.price : parseFloat(data.price));
      }
    } catch (error) {
      console.error('Error loading gig:', error);
    } finally {
      setLoading(false);
    }
  };


  const animateIn = () => {
    Animated.parallel([
      Animated.spring(slideAnim, {
        toValue: 0,
        useNativeDriver: true,
        tension: 50,
        friction: 10,
      }),
      Animated.timing(opacityAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const handleDismiss = () => {
    Animated.parallel([
      Animated.timing(slideAnim, {
        toValue: 500,
        duration: 300,
        useNativeDriver: true,
      }),
      Animated.timing(opacityAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start(() => {
      onDismiss();
    });
  };

  const adjustPrice = (amount: number) => {
    if (!gig || proposedPrice === null) return;
    
    const currentPrice = proposedPrice;
    const newPrice = currentPrice + amount;
    const minPrice = minimumPrice || (typeof gig.price === 'number' ? gig.price * 0.5 : parseFloat(gig.price) * 0.5);
    
    // Don't allow going below minimum (fair fee)
    if (newPrice >= minPrice) {
      setProposedPrice(newPrice);
    }
  };

  const handleAccept = async () => {
    if (!gig || proposedPrice === null || !user) return;

    setAccepting(true);
    try {
      const originalPrice = typeof gig.price === 'number' ? gig.price : parseFloat(gig.price);
      const hasCounterOffer = proposedPrice !== originalPrice;
      
      // Apply to gig with proposed price
      const { data, error } = await applyToGig({
        gig_id: gigId,
        applicant_id: user.id,
        proposed_price: hasCounterOffer ? proposedPrice : null,
        message: hasCounterOffer ? `Counter offer: $${proposedPrice.toFixed(2)}` : null,
        status: 'pending',
      });

      if (error) {
        throw error;
      }

      handleDismiss();
      
      if (onAccept) {
        onAccept();
      } else {
        // Navigate to gig details - directions will be shown there after acceptance
        // For now, navigate to gig details. Directions will be implemented next.
        router.push(`/gig/${gigId}?accepted=true`);
      }
    } catch (error: any) {
      console.error('Error accepting gig:', error);
      // Show error but don't dismiss popup
      alert(error.message || 'Failed to accept gig. Please try again.');
    } finally {
      setAccepting(false);
    }
  };

  if (loading || !gig) {
    return null;
  }

  const gigPrice = typeof gig.price === 'number' ? gig.price : parseFloat(gig.price);
  const location = gig.location || {};
  const distance = gig.distance_km || 0;
  const minPrice = minimumPrice || gigPrice * 0.5;

  return (
    <Animated.View
      style={[
        styles.overlay,
        {
          opacity: opacityAnim,
        },
      ]}>
      <Animated.View
        style={[
          styles.popup,
          {
            transform: [{ translateY: slideAnim }],
          },
        ]}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>New Gig Available</Text>
          <TouchableOpacity onPress={handleDismiss} style={styles.closeButton}>
            <Ionicons name="close" size={24} color={BrandColors.white} />
          </TouchableOpacity>
        </View>

        {/* Gig Info */}
        <View style={styles.content}>
          <Text style={styles.gigTitle}>{gig.title || 'Gig'}</Text>
          <Text style={styles.gigCategory}>{gig.category || 'Other'}</Text>
          
          <View style={styles.locationRow}>
            <Ionicons name="location" size={16} color={BrandColors.white} />
            <Text style={styles.locationText}>
              {location.address || location.area || 'Location'} • {distance.toFixed(1)} km
            </Text>
          </View>

          {/* Price Section */}
          <View style={styles.priceSection}>
            <Text style={styles.priceLabel}>Your fare</Text>
            <View style={styles.priceControls}>
              <TouchableOpacity
                style={[styles.priceButton, proposedPrice === null || proposedPrice <= minPrice ? styles.priceButtonDisabled : null]}
                onPress={() => adjustPrice(-1)}
                disabled={proposedPrice === null || proposedPrice <= minPrice}>
                <Ionicons name="remove" size={20} color={BrandColors.white} />
              </TouchableOpacity>
              
              <View style={styles.priceDisplay}>
                <Text style={styles.priceAmount}>${proposedPrice?.toFixed(2) || gigPrice.toFixed(2)}</Text>
                {proposedPrice !== null && proposedPrice !== gigPrice && (
                  <Text style={styles.priceChange}>
                    {proposedPrice > gigPrice ? '+' : ''}${(proposedPrice - gigPrice).toFixed(2)}
                  </Text>
                )}
              </View>
              
              <TouchableOpacity
                style={styles.priceButton}
                onPress={() => adjustPrice(1)}>
                <Ionicons name="add" size={20} color={BrandColors.white} />
              </TouchableOpacity>
            </View>
            <Text style={styles.minPriceHint}>Minimum: ${minPrice.toFixed(2)}</Text>
          </View>
        </View>

        {/* Action Buttons */}
        <View style={styles.actions}>
          <TouchableOpacity
            style={styles.declineButton}
            onPress={handleDismiss}>
            <Text style={styles.declineButtonText}>Decline</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.acceptButton, accepting && styles.acceptButtonDisabled]}
            onPress={handleAccept}
            disabled={accepting}>
            <Text style={styles.acceptButtonText}>
              {accepting ? 'Accepting...' : 'Accept Offer'}
            </Text>
          </TouchableOpacity>
        </View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'flex-end',
    zIndex: 10000,
  },
  popup: {
    backgroundColor: '#1a1a1a',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 20,
    paddingBottom: 40,
    paddingHorizontal: 20,
    maxHeight: '80%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: BrandColors.white,
  },
  closeButton: {
    padding: 4,
  },
  content: {
    gap: 16,
  },
  gigTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: BrandColors.white,
  },
  gigCategory: {
    fontSize: 14,
    color: '#999',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  locationText: {
    fontSize: 14,
    color: BrandColors.white,
  },
  priceSection: {
    backgroundColor: '#2a2a2a',
    borderRadius: 16,
    padding: 16,
    marginTop: 8,
  },
  priceLabel: {
    fontSize: 12,
    color: '#999',
    marginBottom: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  priceControls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 20,
  },
  priceButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: BrandColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  priceButtonDisabled: {
    opacity: 0.5,
  },
  priceDisplay: {
    alignItems: 'center',
    minWidth: 120,
  },
  priceAmount: {
    fontSize: 32,
    fontWeight: '700',
    color: BrandColors.white,
  },
  priceChange: {
    fontSize: 14,
    color: '#39FF14', // Lime green like inDrive
    marginTop: 4,
  },
  minPriceHint: {
    fontSize: 11,
    color: '#666',
    textAlign: 'center',
    marginTop: 12,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 24,
  },
  declineButton: {
    flex: 1,
    backgroundColor: '#2a2a2a',
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#444',
  },
  declineButtonText: {
    color: BrandColors.white,
    fontSize: 16,
    fontWeight: '600',
  },
  acceptButton: {
    flex: 2,
    backgroundColor: '#39FF14', // Lime green like inDrive
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: 'center',
  },
  acceptButtonDisabled: {
    opacity: 0.6,
  },
  acceptButtonText: {
    color: '#000',
    fontSize: 16,
    fontWeight: '700',
  },
});

