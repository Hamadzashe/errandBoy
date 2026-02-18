import { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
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
import { useRouter } from 'expo-router';
// Location will be optional - using default coordinates if unavailable

import { BrandColors } from '@/constants/theme';
import { createGig } from '@/lib/services/gigs';
import { supabase } from '@/lib/supabase';

const categories = [
  { id: 'cleaning', label: 'Cleaning', icon: 'sparkles-outline' },
  { id: 'repair', label: 'Repair', icon: 'construct-outline' },
  { id: 'outdoor', label: 'Outdoor', icon: 'leaf-outline' },
  { id: 'professional', label: 'Professional', icon: 'briefcase-outline' },
  { id: 'moving', label: 'Moving', icon: 'cube-outline' },
  { id: 'other', label: 'Other', icon: 'grid-outline' },
] as const;

const categoryMap: Record<string, string> = {
  cleaning: 'Cleaning',
  repair: 'Repair',
  outdoor: 'Outdoor',
  professional: 'Professional',
  moving: 'Moving',
  other: 'Other',
};

export default function PostGigScreen() {
  const router = useRouter();
  const [selectedCategory, setSelectedCategory] = useState<(typeof categories)[number]['id']>(
    'cleaning',
  );
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [duration, setDuration] = useState('');
  const [locationText, setLocationText] = useState('');
  const [loading, setLoading] = useState(false);

  const handlePostGig = async () => {
    // Validation
    if (!title.trim()) {
      Alert.alert('Error', 'Please enter a title for your gig');
      return;
    }
    if (!description.trim()) {
      Alert.alert('Error', 'Please enter a description');
      return;
    }
    if (!price.trim() || isNaN(parseFloat(price))) {
      Alert.alert('Error', 'Please enter a valid price');
      return;
    }
    if (!duration.trim()) {
      Alert.alert('Error', 'Please enter an estimated duration');
      return;
    }
    if (!locationText.trim()) {
      Alert.alert('Error', 'Please enter a location');
      return;
    }

    setLoading(true);

    try {
      // Get current user
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        Alert.alert('Error', 'Please log in to post a gig');
        router.replace('/(tabs)/home');
        return;
      }

      // Get user location (optional - using default coordinates)
      // TODO: Install expo-location and enable location services
      let userLocation = { latitude: -1.286389, longitude: 36.817223 }; // Default to Nairobi
      // Uncomment when expo-location is installed:
      // try {
      //   const { status } = await Location.requestForegroundPermissionsAsync();
      //   if (status === 'granted') {
      //     const location = await Location.getCurrentPositionAsync({});
      //     userLocation = {
      //       latitude: location.coords.latitude,
      //       longitude: location.coords.longitude,
      //     };
      //   }
      // } catch (locationError) {
      //   console.warn('Could not get location, using default:', locationError);
      // }

      // Create gig data
      const gigData = {
        creator_id: user.id,
        title: title.trim(),
        description: description.trim(),
        category: categoryMap[selectedCategory],
        price: parseFloat(price),
        location: {
          latitude: userLocation.latitude,
          longitude: userLocation.longitude,
          address: locationText.trim(),
          area: locationText.trim(),
        },
        duration: duration.trim(),
        response_time: 'Within 1 hour',
        status: 'available' as const,
        professional: selectedCategory === 'professional',
      };

      const { data, error } = await createGig(gigData);

      if (error) {
        throw error;
      }

      Alert.alert('Success', 'Your gig has been posted!', [
        {
          text: 'OK',
          onPress: () => router.back(),
        },
      ]);
    } catch (error: any) {
      console.error('Error posting gig:', error);
      Alert.alert('Error', error.message || 'Failed to post gig. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.root}>
      <LinearGradient colors={['#002F64', '#001F42']} style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="chevron-back" size={22} color={BrandColors.white} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Post a Gig</Text>
        <View style={{ width: 38 }} />
      </LinearGradient>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <Text style={styles.sectionTitle}>Category</Text>
          <View style={styles.categoryGrid}>
            {categories.map(category => {
              const isActive = selectedCategory === category.id;
              return (
                <TouchableOpacity
                  key={category.id}
                  style={[styles.categoryCard, isActive && styles.categoryActive]}
                  onPress={() => setSelectedCategory(category.id)}
                  activeOpacity={0.85}>
                  <View style={[styles.categoryIcon, isActive && styles.categoryIconActive]}>
                  <Ionicons
                    name={category.icon}
                    size={20}
                    color={isActive ? BrandColors.white : BrandColors.primary}
                  />
                  </View>
                  <Text style={[styles.categoryLabel, isActive && styles.categoryLabelActive]}>
                    {category.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Title</Text>
            <View style={styles.inputWrapper}>
              <Ionicons name="document-text-outline" size={18} color="#A3ADC6" />
              <TextInput
                placeholder="e.g., Home Deep Cleaning"
                placeholderTextColor="#A3ADC6"
                style={styles.textInput}
                value={title}
                onChangeText={setTitle}
              />
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Description</Text>
            <View style={[styles.inputWrapper, styles.multilineWrapper]}>
              <TextInput
                placeholder="Describe the work that needs to be done..."
                placeholderTextColor="#A3ADC6"
                style={[styles.textInput, styles.multilineInput]}
                multiline
                numberOfLines={5}
                value={description}
                onChangeText={setDescription}
              />
            </View>
          </View>

          <View style={styles.inlineFields}>
            <View style={[styles.fieldGroup, { flex: 1 }]}>
              <Text style={styles.fieldLabel}>Budget</Text>
              <View style={styles.inputWrapper}>
                <Ionicons name="cash-outline" size={18} color="#A3ADC6" />
                <TextInput
                  placeholder="$"
                  placeholderTextColor="#A3ADC6"
                  style={styles.textInput}
                  value={price}
                  onChangeText={setPrice}
                  keyboardType="numeric"
                />
              </View>
            </View>
            <View style={[styles.fieldGroup, { flex: 1 }]}>
              <Text style={styles.fieldLabel}>Due Date</Text>
              <View style={styles.inputWrapper}>
                <Ionicons name="calendar-outline" size={18} color="#A3ADC6" />
                <TextInput placeholder="Select date" placeholderTextColor="#A3ADC6" style={styles.textInput} />
              </View>
            </View>
          </View>

          <View style={styles.inlineFields}>
            <View style={[styles.fieldGroup, { flex: 1 }]}>
              <Text style={styles.fieldLabel}>Location</Text>
              <View style={styles.inputWrapper}>
                <Ionicons name="location-outline" size={18} color="#A3ADC6" />
                <TextInput
                  placeholder="Pickup / Service Area"
                  placeholderTextColor="#A3ADC6"
                  style={styles.textInput}
                  value={locationText}
                  onChangeText={setLocationText}
                />
              </View>
            </View>
            <View style={[styles.fieldGroup, { flex: 1 }]}>
              <Text style={styles.fieldLabel}>Estimate</Text>
              <View style={styles.inputWrapper}>
                <Ionicons name="timer-outline" size={18} color="#A3ADC6" />
                <TextInput
                  placeholder="2-3 hours"
                  placeholderTextColor="#A3ADC6"
                  style={styles.textInput}
                  value={duration}
                  onChangeText={setDuration}
                />
              </View>
            </View>
          </View>

          <TouchableOpacity
            style={[styles.primaryButton, loading && styles.primaryButtonDisabled]}
            onPress={handlePostGig}
            disabled={loading}>
            {loading ? (
              <ActivityIndicator color={BrandColors.white} />
            ) : (
              <Text style={styles.primaryLabel}>Post Gig</Text>
            )}
          </TouchableOpacity>

          <View style={{ height: 40 }} />
        </ScrollView>
      </KeyboardAvoidingView>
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
    fontSize: 20,
    fontWeight: '700',
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 20,
    gap: 18,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#232A41',
    marginBottom: 12,
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  categoryCard: {
    width: '30%',
    backgroundColor: BrandColors.white,
    borderRadius: 18,
    paddingVertical: 18,
    alignItems: 'center',
    gap: 10,
    shadowColor: '#1f2550',
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  categoryActive: {
    backgroundColor: '#182546',
  },
  categoryIcon: {
    width: 38,
    height: 38,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: BrandColors.primaryVeryLight,
  },
  categoryIconActive: {
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  categoryLabel: {
    fontSize: 12,
    color: '#434B63',
    fontWeight: '600',
  },
  categoryLabelActive: {
    color: BrandColors.white,
  },
  fieldGroup: {
    gap: 10,
  },
  fieldLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#232A41',
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 14,
    backgroundColor: BrandColors.white,
    borderRadius: 16,
    shadowColor: '#1f2550',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  textInput: {
    flex: 1,
    fontSize: 14,
    color: '#232A41',
  },
  multilineWrapper: {
    alignItems: 'flex-start',
  },
  multilineInput: {
    textAlignVertical: 'top',
  },
  inlineFields: {
    flexDirection: 'row',
    gap: 12,
  },
  primaryButton: {
    marginTop: 16,
    backgroundColor: BrandColors.black,
    borderRadius: 20,
    paddingVertical: 16,
    alignItems: 'center',
  },
  primaryLabel: {
    color: BrandColors.white,
    fontSize: 16,
    fontWeight: '600',
  },
  primaryButtonDisabled: {
    opacity: 0.6,
  },
});

