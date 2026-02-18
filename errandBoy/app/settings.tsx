import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import * as Linking from 'expo-linking';
import * as ImagePicker from 'expo-image-picker';

import { BrandColors, Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useAuth } from '@/hooks/use-auth';
import { getUserProfile, updateUserProfile } from '@/lib/services/users';
import { signOut, updatePassword } from '@/lib/services/auth';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/contexts/ThemeContext';
import { useRole } from '@/contexts/RoleContext';

export default function SettingsScreen() {
  const { currentTheme } = useTheme();
  const colorScheme = currentTheme ?? 'light';
  const palette = Colors[colorScheme];
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [profile, setProfile] = useState<any>(null);

  // Profile fields
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [bio, setBio] = useState('');
  const [location, setLocation] = useState('');
  const [skills, setSkills] = useState('');
  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  // Password fields
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswordSection, setShowPasswordSection] = useState(false);

  // Preferences
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [emailNotifications, setEmailNotifications] = useState(true);

  // Theme
  const { themeMode, setThemeMode } = useTheme();
  
  // Role
  const { role, setRole } = useRole();

  useEffect(() => {
    // Wait for auth to finish loading before checking user
    if (authLoading) {
      return;
    }

    if (user) {
      loadProfile();
    } else {
      // Only redirect if auth has finished loading and user is still null
      router.replace('/auth/login');
    }
  }, [user, authLoading]);

  const loadProfile = async () => {
    if (!user) return;

    try {
      const { data, error } = await getUserProfile(user.id);
      if (error) throw error;

      if (data) {
        setProfile(data);
        setFullName(data.full_name || '');
        setPhone(data.phone || '');
        setBio(data.bio || '');
        setLocation(data.location || '');
        setSkills(data.bio ? data.bio.split(',').map((s: string) => s.trim()).filter(Boolean).join(', ') : '');
        setAvatarUri(data.avatar_url || null);
        
        // Load preferences
        const prefs = (data as any).preferences || {};
        setNotificationsEnabled(prefs.push_notifications !== false);
        setEmailNotifications(prefs.email_notifications !== false);
      }
    } catch (error) {
      console.error('Error loading profile:', error);
      Alert.alert('Error', 'Failed to load profile settings.');
    } finally {
      setLoading(false);
    }
  };

  const handlePickAvatar = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Required', 'Please grant camera roll permissions to upload an avatar.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        await handleUploadAvatar(result.assets[0].uri);
      }
    } catch (error: any) {
      console.error('Error picking image:', error);
      Alert.alert('Error', 'Failed to pick image. Please try again.');
    }
  };

  const handleUploadAvatar = async (uri: string) => {
    if (!user) return;

    setUploadingAvatar(true);
    try {
      // For now, we'll just store the URI
      // In production, you'd upload to Supabase Storage
      const { error } = await updateUserProfile(user.id, {
        avatar_url: uri,
      });

      if (error) throw error;

      setAvatarUri(uri);
      Alert.alert('Success', 'Avatar updated successfully!');
    } catch (error: any) {
      console.error('Error uploading avatar:', error);
      Alert.alert('Error', error.message || 'Failed to upload avatar. Please try again.');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSaveProfile = async () => {
    if (!user) return;

    setSaving(true);
    try {
      // Combine bio and skills
      const combinedBio = bio.trim() || skills.trim() || null;
      
      // Build update object, only include preferences if column exists
      const updates: any = {
        full_name: fullName.trim() || null,
        phone: phone.trim() || null,
        bio: combinedBio,
        location: location.trim() || null,
      };

      // Try to include preferences, but don't fail if column doesn't exist
      try {
        updates.preferences = {
          push_notifications: notificationsEnabled,
          email_notifications: emailNotifications,
        };
      } catch (e) {
        // Preferences column might not exist yet
        console.log('Preferences column not available yet');
      }
      
      const { error } = await updateUserProfile(user.id, updates);

      if (error) {
        // If error is about preferences column, try again without it
        if (error.message?.includes('preferences')) {
          const { error: retryError } = await updateUserProfile(user.id, {
            full_name: fullName.trim() || null,
            phone: phone.trim() || null,
            bio: combinedBio,
            location: location.trim() || null,
          });
          if (retryError) throw retryError;
        } else {
          throw error;
        }
      }

      Alert.alert('Success', 'Profile updated successfully!');
      await loadProfile();
    } catch (error: any) {
      console.error('Error updating profile:', error);
      Alert.alert('Error', error.message || 'Failed to update profile. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleSavePreferences = async () => {
    if (!user) return;

    try {
      const { error } = await updateUserProfile(user.id, {
        preferences: {
          push_notifications: notificationsEnabled,
          email_notifications: emailNotifications,
        } as any,
      });

      if (error) {
        // If preferences column doesn't exist, show helpful message
        if (error.message?.includes('preferences') || error.code === 'PGRST204') {
          Alert.alert(
            'Preferences Not Available',
            'The preferences column has not been added to the database yet. Please run the SQL migration in Supabase SQL Editor: errandBoy/lib/supabase/add_user_preferences.sql',
          );
          return;
        }
        throw error;
      }

      Alert.alert('Success', 'Preferences saved!');
    } catch (error: any) {
      console.error('Error saving preferences:', error);
      if (error.message?.includes('preferences') || error.code === 'PGRST204') {
        Alert.alert(
          'Preferences Not Available',
          'The preferences column has not been added to the database yet. Please run the SQL migration in Supabase SQL Editor: errandBoy/lib/supabase/add_user_preferences.sql',
        );
      } else {
        Alert.alert('Error', error.message || 'Failed to save preferences. Please try again.');
      }
    }
  };

  const handleChangePassword = async () => {
    if (!newPassword || !confirmPassword) {
      Alert.alert('Error', 'Please fill in all password fields.');
      return;
    }

    if (newPassword.length < 6) {
      Alert.alert('Error', 'Password must be at least 6 characters long.');
      return;
    }

    if (newPassword !== confirmPassword) {
      Alert.alert('Error', 'New passwords do not match.');
      return;
    }

    setSaving(true);
    try {
      const { error } = await updatePassword(newPassword);

      if (error) throw error;

      Alert.alert('Success', 'Password updated successfully!', [
        {
          text: 'OK',
          onPress: () => {
            setCurrentPassword('');
            setNewPassword('');
            setConfirmPassword('');
            setShowPasswordSection(false);
          },
        },
      ]);
    } catch (error: any) {
      console.error('Error changing password:', error);
      Alert.alert('Error', error.message || 'Failed to change password. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      'Delete Account',
      'Are you sure you want to delete your account? This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            // TODO: Implement account deletion
            Alert.alert('Coming Soon', 'Account deletion will be available in a future update.');
          },
        },
      ],
    );
  };

  const handleLogout = async () => {
    Alert.alert('Logout', 'Are you sure you want to logout?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Logout',
        style: 'destructive',
        onPress: async () => {
          await signOut();
          router.replace('/(tabs)/home');
        },
      },
    ]);
  };

  if (authLoading || loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={BrandColors.primary} />
        <Text style={styles.loadingText}>Loading settings...</Text>
      </View>
    );
  }

  if (!user) {
    return null; // Will redirect in useEffect
  }

  return (
    <View style={styles.root}>
      <LinearGradient colors={['#002F64', '#001F42']} style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="chevron-back" size={22} color={BrandColors.white} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Settings</Text>
        <View style={{ width: 38 }} />
      </LinearGradient>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Profile Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Profile Information</Text>
          
          {/* Avatar Upload */}
          <View style={styles.avatarSection}>
            <TouchableOpacity
              style={styles.avatarContainer}
              onPress={handlePickAvatar}
              disabled={uploadingAvatar}>
              {avatarUri ? (
                <Image source={{ uri: avatarUri }} style={styles.avatar} />
              ) : (
                <View style={styles.avatarPlaceholder}>
                  <Ionicons name="person" size={40} color={BrandColors.primary} />
                </View>
              )}
              {uploadingAvatar && (
                <View style={styles.avatarOverlay}>
                  <ActivityIndicator size="small" color={BrandColors.white} />
                </View>
              )}
              <View style={styles.avatarEditBadge}>
                <Ionicons name="camera" size={16} color={BrandColors.white} />
              </View>
            </TouchableOpacity>
            <Text style={styles.avatarHint}>Tap to change profile picture</Text>
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Full Name</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter your full name"
              placeholderTextColor="#A3ADC6"
              value={fullName}
              onChangeText={setFullName}
            />
          </View>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Phone Number</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter your phone number"
              placeholderTextColor="#A3ADC6"
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
            />
          </View>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Bio</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Tell us about yourself"
              placeholderTextColor="#A3ADC6"
              value={bio}
              onChangeText={setBio}
              multiline
              numberOfLines={4}
            />
          </View>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Skills & Services</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="e.g., Cleaning, Home Repairs, Marketing (comma-separated)"
              placeholderTextColor="#A3ADC6"
              value={skills}
              onChangeText={setSkills}
              multiline
              numberOfLines={3}
            />
            <Text style={styles.hint}>List your skills and services separated by commas</Text>
          </View>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Location</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter your location"
              placeholderTextColor="#A3ADC6"
              value={location}
              onChangeText={setLocation}
            />
          </View>
          <TouchableOpacity
            style={[styles.saveButton, saving && styles.saveButtonDisabled]}
            onPress={handleSaveProfile}
            disabled={saving}>
            {saving ? (
              <ActivityIndicator size="small" color={BrandColors.white} />
            ) : (
              <Text style={styles.saveButtonText}>Save Changes</Text>
            )}
          </TouchableOpacity>
        </View>

        {/* Account Security */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Account Security</Text>
          <TouchableOpacity
            style={styles.settingItem}
            onPress={() => setShowPasswordSection(!showPasswordSection)}>
            <View style={styles.settingLeft}>
              <Ionicons name="lock-closed-outline" size={22} color={BrandColors.primary} />
              <Text style={styles.settingLabel}>Change Password</Text>
            </View>
            <Ionicons
              name={showPasswordSection ? 'chevron-up' : 'chevron-down'}
              size={20}
              color="#7A849D"
            />
          </TouchableOpacity>

          {showPasswordSection && (
            <View style={styles.passwordSection}>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>New Password</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Enter new password"
                  placeholderTextColor="#A3ADC6"
                  value={newPassword}
                  onChangeText={setNewPassword}
                  secureTextEntry
                />
              </View>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Confirm New Password</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Confirm new password"
                  placeholderTextColor="#A3ADC6"
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  secureTextEntry
                />
              </View>
              <TouchableOpacity
                style={[styles.saveButton, saving && styles.saveButtonDisabled]}
                onPress={handleChangePassword}
                disabled={saving}>
                {saving ? (
                  <ActivityIndicator size="small" color={BrandColors.white} />
                ) : (
                  <Text style={styles.saveButtonText}>Update Password</Text>
                )}
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Preferences */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Preferences</Text>
          <View style={styles.settingItem}>
            <View style={styles.settingLeft}>
              <Ionicons name="notifications-outline" size={22} color={BrandColors.primary} />
              <View>
                <Text style={styles.settingLabel}>Push Notifications</Text>
                <Text style={styles.settingDescription}>Receive notifications about new gigs and messages</Text>
              </View>
            </View>
            <Switch
              value={notificationsEnabled}
              onValueChange={(value) => {
                setNotificationsEnabled(value);
                handleSavePreferences();
              }}
              trackColor={{ false: '#D4D9E4', true: BrandColors.primary }}
              thumbColor={BrandColors.white}
            />
          </View>
          <View style={styles.settingItem}>
            <View style={styles.settingLeft}>
              <Ionicons name="mail-outline" size={22} color={BrandColors.primary} />
              <View>
                <Text style={styles.settingLabel}>Email Notifications</Text>
                <Text style={styles.settingDescription}>Receive email updates about your account</Text>
              </View>
            </View>
            <Switch
              value={emailNotifications}
              onValueChange={(value) => {
                setEmailNotifications(value);
                handleSavePreferences();
              }}
              trackColor={{ false: '#D4D9E4', true: BrandColors.primary }}
              thumbColor={BrandColors.white}
            />
          </View>
        </View>

        {/* Role Selection */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>View Mode</Text>
          <View style={styles.settingItem}>
            <View style={styles.settingLeft}>
              <Ionicons name="person-outline" size={22} color={BrandColors.primary} />
              <View>
                <Text style={styles.settingLabel}>Current Role</Text>
                <Text style={styles.settingDescription}>
                  {role === 'provider' ? 'Provider (Post gigs)' : 'Seeker (Find gigs)'}
                </Text>
              </View>
            </View>
          </View>
          <View style={styles.roleToggleContainer}>
            <TouchableOpacity
              style={[styles.roleToggle, role === 'seeker' && styles.roleToggleActive]}
              onPress={() => setRole('seeker')}>
              <Ionicons 
                name="search-outline" 
                size={20} 
                color={role === 'seeker' ? BrandColors.white : BrandColors.slate} 
              />
              <Text style={[styles.roleToggleText, role === 'seeker' && styles.roleToggleTextActive]}>
                Seeker
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.roleToggle, role === 'provider' && styles.roleToggleActive]}
              onPress={() => setRole('provider')}>
              <Ionicons 
                name="briefcase-outline" 
                size={20} 
                color={role === 'provider' ? BrandColors.white : BrandColors.slate} 
              />
              <Text style={[styles.roleToggleText, role === 'provider' && styles.roleToggleTextActive]}>
                Provider
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Appearance */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Appearance</Text>
          <TouchableOpacity
            style={styles.settingItem}
            onPress={() => {
              const modes: Array<'light' | 'dark' | 'auto'> = ['light', 'dark', 'auto'];
              const currentIndex = modes.indexOf(themeMode);
              const nextMode = modes[(currentIndex + 1) % modes.length];
              setThemeMode(nextMode);
            }}>
            <View style={styles.settingLeft}>
              <Ionicons name="color-palette-outline" size={22} color={BrandColors.primary} />
              <View>
                <Text style={styles.settingLabel}>Theme</Text>
                <Text style={styles.settingDescription}>
                  {themeMode === 'auto' ? 'System Default' : themeMode === 'light' ? 'Light Mode' : 'Dark Mode'}
                </Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#7A849D" />
          </TouchableOpacity>
        </View>

        {/* About */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>About</Text>
          <TouchableOpacity
            style={styles.settingItem}
            onPress={() => Linking.openURL('https://errandboy.app/terms')}>
            <View style={styles.settingLeft}>
              <Ionicons name="document-text-outline" size={22} color={BrandColors.primary} />
              <Text style={styles.settingLabel}>Terms of Service</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#7A849D" />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.settingItem}
            onPress={() => Linking.openURL('https://errandboy.app/privacy')}>
            <View style={styles.settingLeft}>
              <Ionicons name="shield-checkmark-outline" size={22} color={BrandColors.primary} />
              <Text style={styles.settingLabel}>Privacy Policy</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#7A849D" />
          </TouchableOpacity>
          <View style={styles.settingItem}>
            <View style={styles.settingLeft}>
              <Ionicons name="information-circle-outline" size={22} color={BrandColors.primary} />
              <View>
                <Text style={styles.settingLabel}>App Version</Text>
                <Text style={styles.settingDescription}>1.0.0</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Danger Zone */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Account</Text>
          <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
            <Ionicons name="log-out-outline" size={20} color={BrandColors.white} />
            <Text style={styles.logoutButtonText}>Logout</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.deleteButton} onPress={handleDeleteAccount}>
            <Ionicons name="trash-outline" size={20} color="#FF3B30" />
            <Text style={styles.deleteButtonText}>Delete Account</Text>
          </TouchableOpacity>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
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
  },
  section: {
    backgroundColor: BrandColors.white,
    borderRadius: 22,
    padding: 18,
    marginBottom: 16,
    shadowColor: '#1f2550',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  sectionTitle: {
    fontSize: 17,
    color: '#232A41',
    fontWeight: '700',
    marginBottom: 16,
  },
  avatarSection: {
    alignItems: 'center',
    marginBottom: 24,
  },
  avatarContainer: {
    position: 'relative',
    marginBottom: 8,
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
  },
  avatarPlaceholder: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: BrandColors.primaryVeryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 50,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarEditBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: BrandColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: BrandColors.white,
  },
  avatarHint: {
    fontSize: 12,
    color: '#7A849D',
  },
  inputGroup: {
    marginBottom: 16,
  },
  hint: {
    fontSize: 12,
    color: '#7A849D',
    marginTop: 4,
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
  textArea: {
    height: 100,
    textAlignVertical: 'top',
  },
  saveButton: {
    backgroundColor: BrandColors.primary,
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveButtonText: {
    color: BrandColors.white,
    fontWeight: '600',
    fontSize: 15,
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F2F5',
  },
  settingLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  settingLabel: {
    fontSize: 15,
    color: '#232A41',
    fontWeight: '600',
  },
  settingDescription: {
    fontSize: 12,
    color: '#7A849D',
    marginTop: 2,
  },
  passwordSection: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F0F2F5',
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: BrandColors.primary,
    borderRadius: 16,
    paddingVertical: 14,
    marginBottom: 12,
  },
  logoutButtonText: {
    color: BrandColors.white,
    fontWeight: '600',
    fontSize: 15,
  },
  deleteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#FF3B30',
    borderRadius: 16,
    paddingVertical: 14,
  },
  deleteButtonText: {
    color: '#FF3B30',
    fontWeight: '600',
    fontSize: 15,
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
  roleToggleContainer: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 12,
  },
  roleToggle: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 16,
    backgroundColor: '#F4F6FB',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  roleToggleActive: {
    backgroundColor: BrandColors.primary,
    borderColor: BrandColors.primary,
  },
  roleToggleText: {
    fontSize: 15,
    fontWeight: '600',
    color: BrandColors.slate,
  },
  roleToggleTextActive: {
    color: BrandColors.white,
  },
});

