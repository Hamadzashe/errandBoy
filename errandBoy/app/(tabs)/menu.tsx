import { Alert, FlatList, Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import { BrandColors, Colors } from '@/constants/theme';
import { professionalJobs } from '@/data/gigs';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useAuth } from '@/hooks/use-auth';
import { signOut } from '@/lib/services/auth';
import { getUserProfile } from '@/lib/services/users';
import { getUnreadCount } from '@/lib/services/notifications';
import { useEffect, useState } from 'react';

type MenuItem = {
  id: string;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  route?: string;
  badge?: string;
  group: 'Account' | 'General' | 'Support';
  comingSoon?: boolean;
};

const menuItems: MenuItem[] = [
  { id: 'profile', label: 'My Profile', icon: 'person-outline', group: 'Account', route: '/(tabs)/profile' },
  { id: 'my-gigs', label: 'My Gigs', icon: 'briefcase-outline', group: 'Account', route: '/(tabs)/gigs' },
  { id: 'professional', label: 'Professional Jobs', icon: 'briefcase', group: 'Account', route: '/professional' },
  { id: 'earnings', label: 'Earnings', icon: 'wallet-outline', group: 'Account', route: '/(tabs)/earnings' },
  {
    id: 'reviews',
    label: 'Reviews & Ratings',
    icon: 'star-outline',
    group: 'Account',
    route: '/(tabs)/reviews',
  },
  { id: 'messages', label: 'Messages', icon: 'chatbubbles-outline', group: 'General', route: '/messages' },
  { id: 'notifications', label: 'Notifications', icon: 'notifications-outline', group: 'General', route: '/notifications' },
  { id: 'settings', label: 'Settings', icon: 'settings-outline', group: 'General', route: '/settings' },
  { id: 'support', label: 'Help & Support', icon: 'help-circle-outline', group: 'Support', comingSoon: true },
  { id: 'logout', label: 'Logout', icon: 'log-out-outline', group: 'Account' },
];

const groups: Array<MenuItem['group']> = ['Account', 'General', 'Support'];

export default function MenuScreen() {
  const colorScheme = useColorScheme() ?? 'light';
  const palette = Colors[colorScheme];
  const router = useRouter();
  const { user } = useAuth();
  const [userProfile, setUserProfile] = useState<any>(null);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (user) {
      getUserProfile(user.id).then(({ data }) => {
        if (data) setUserProfile(data);
      });
      loadUnreadCount();
    }
  }, [user]);

  const loadUnreadCount = async () => {
    if (!user) return;
    const { count } = await getUnreadCount(user.id);
    if (count !== undefined) {
      setUnreadCount(count);
    }
  };

  const handleLogout = async () => {
    Alert.alert('Logout', 'Are you sure you want to logout?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Logout',
        style: 'destructive',
        onPress: async () => {
          await signOut();
          // After logout, go to login (onboarding will be skipped automatically)
          router.replace('/auth/login');
        },
      },
    ]);
  };

  const handleNavigate = (item: MenuItem) => {
    if (item.id === 'logout') {
      handleLogout();
      return;
    }
    if (item.comingSoon || !item.route) {
      Alert.alert('Coming soon', 'We are polishing this section for the next release.');
      return;
    }
    if (!user && (item.route?.includes('profile') || item.route?.includes('gigs'))) {
      router.push('/auth/login');
      return;
    }
    router.push(item.route);
  };

  return (
    <View style={styles.root}>
      <LinearGradient colors={['#002F64', '#001F42']} style={styles.header}>
        <View style={styles.headerContent}>
          <Image
            source={require('@/assets/images/errandbologo.png')}
            style={styles.logo}
            resizeMode="contain"
          />
          <View>
            <Text style={styles.headerTitle}>Menu</Text>
            <Text style={styles.headerSubtitle}>Settings and more</Text>
          </View>
        </View>
      </LinearGradient>

      <View style={[styles.content, { backgroundColor: palette.background }]}>
        <View style={styles.profileCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarInitials}>
              {userProfile?.full_name
                ? userProfile.full_name
                    .split(' ')
                    .map(n => n[0])
                    .join('')
                    .toUpperCase()
                    .slice(0, 2)
                : user?.email?.[0].toUpperCase() || 'U'}
            </Text>
          </View>
          <View style={styles.profileText}>
            <Text style={styles.profileName}>
              {userProfile?.full_name || user?.email || 'Guest User'}
            </Text>
            <Text style={styles.profileBadge}>
              {userProfile?.verified ? 'Verified Member' : user ? 'Member' : 'Not Logged In'}
            </Text>
          </View>
          {user ? (
            <TouchableOpacity
              style={styles.editButton}
              onPress={() => router.push('/settings')}>
              <Ionicons name="create-outline" size={18} color={BrandColors.white} />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={styles.editButton}
              onPress={() => router.push('/auth/login')}>
              <Ionicons name="log-in-outline" size={18} color={BrandColors.white} />
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.statsRow}>
          <StatCard
            label="Completed"
            value={String(userProfile?.completed_gigs || 0)}
            icon="checkmark-done-outline"
          />
          <StatCard
            label="Rating"
            value={userProfile?.rating ? userProfile.rating.toFixed(1) : '0.0'}
            icon="star-outline"
          />
          <StatCard
            label="Earned"
            value={`$${((userProfile?.total_earned || 0) / 1000).toFixed(1)}k`}
            icon="cash-outline"
          />
        </View>

        <TouchableOpacity
          activeOpacity={0.9}
          style={styles.professionalBanner}
          onPress={() => router.push('/professional')}>
          <View>
            <Text style={styles.bannerTitle}>Professional Jobs</Text>
            <Text style={styles.bannerSubtitle}>
              {professionalJobs.length} curated roles for experienced pros.
            </Text>
          </View>
          <Ionicons name="arrow-forward-circle" size={34} color={BrandColors.white} />
        </TouchableOpacity>

        <FlatList
          data={groups}
          keyExtractor={group => group}
          contentContainerStyle={styles.menuList}
          renderItem={({ item: group }) => (
            <View style={styles.menuSection}>
              <Text style={styles.sectionTitle}>{group}</Text>
              {menuItems
                .filter(menuItem => menuItem.group === group)
                .filter(menuItem => menuItem.id !== 'logout') // Exclude logout from list
                .map(menuItem => {
                  const showBadge = menuItem.id === 'notifications' && unreadCount > 0;
                  return (
                  <TouchableOpacity
                    key={menuItem.id}
                    style={styles.menuItem}
                    onPress={() => handleNavigate(menuItem)}
                    activeOpacity={0.85}>
                    <View style={styles.menuLeft}>
                      <View style={styles.menuIconWrapper}>
                        <Ionicons
                          name={menuItem.icon}
                          size={20}
                          color={BrandColors.primary}
                        />
                      </View>
                      <Text style={styles.menuLabel}>
                        {menuItem.label}
                      </Text>
                    </View>
                    <View style={styles.menuRight}>
                      {showBadge ? (
                        <View style={styles.badge}>
                          <Text style={styles.badgeText}>{unreadCount > 99 ? '99+' : unreadCount}</Text>
                        </View>
                      ) : null}
                      <Ionicons name="chevron-forward" size={18} color="#A3ADC6" />
                    </View>
                  </TouchableOpacity>
                  );
                })}
            </View>
          )}
          ListFooterComponent={
            user ? (
              <TouchableOpacity
                style={styles.logoutButton}
                onPress={handleLogout}
                activeOpacity={0.85}>
                <View style={styles.menuLeft}>
                  <View style={styles.menuIconWrapper}>
                    <Ionicons name="log-out-outline" size={20} color="#FF4D4F" />
                  </View>
                  <Text style={[styles.menuLabel, { color: '#FF4D4F' }]}>Logout</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color="#A3ADC6" />
              </TouchableOpacity>
            ) : null
          }
        />
      </View>
    </View>
  );
}

type StatCardProps = {
  label: string;
  value: string;
  icon: keyof typeof Ionicons.glyphMap;
};

function StatCard({ label, value, icon }: StatCardProps) {
  return (
    <View style={styles.statCard}>
      <View style={styles.statIcon}>
        <Ionicons name={icon} size={18} color={BrandColors.primary} />
      </View>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: BrandColors.white,
  },
  header: {
    paddingTop: 60,
    paddingBottom: 24,
    paddingHorizontal: 20,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  logo: {
    width: 60,
    height: 60,
  },
  headerTitle: {
    color: BrandColors.white,
    fontSize: 24,
    fontWeight: '700',
  },
  headerSubtitle: {
    marginTop: 6,
    color: 'rgba(255,255,255,0.8)',
    fontSize: 15,
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: BrandColors.primary,
    borderRadius: 22,
    padding: 18,
    gap: 16,
    shadowColor: '#1f2550',
    shadowOpacity: 0.18,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 12 },
    elevation: 10,
  },
  avatar: {
    width: 54,
    height: 54,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    color: BrandColors.white,
    fontSize: 20,
    fontWeight: '700',
  },
  profileText: {
    flex: 1,
  },
  profileName: {
    color: BrandColors.white,
    fontSize: 18,
    fontWeight: '700',
  },
  profileBadge: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 14,
    marginTop: 4,
  },
  editButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 14,
    marginTop: 20,
  },
  statCard: {
    flex: 1,
    backgroundColor: BrandColors.white,
    borderRadius: 18,
    paddingVertical: 16,
    alignItems: 'center',
    gap: 6,
    shadowColor: '#1f2550',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  statIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: BrandColors.primaryVeryLight,
  },
  statValue: {
    fontSize: 17,
    fontWeight: '700',
    color: '#232A41',
  },
  statLabel: {
    fontSize: 12,
    color: '#7A849D',
  },
  professionalBanner: {
    marginTop: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 22,
    padding: 20,
    backgroundColor: '#182546',
  },
  bannerTitle: {
    color: BrandColors.white,
    fontSize: 18,
    fontWeight: '700',
  },
  bannerSubtitle: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 13,
    marginTop: 6,
    maxWidth: 220,
  },
  menuList: {
    paddingBottom: 20,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: BrandColors.white,
    paddingVertical: 16,
    paddingHorizontal: 14,
    borderRadius: 18,
    marginTop: 24,
    marginBottom: 20,
    shadowColor: '#1f2550',
    shadowOpacity: 0.07,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 5 },
    elevation: 5,
  },
  menuSection: {
    marginTop: 24,
    gap: 10,
  },
  sectionTitle: {
    fontSize: 15,
    color: '#7A849D',
    fontWeight: '600',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: BrandColors.white,
    paddingVertical: 16,
    paddingHorizontal: 14,
    borderRadius: 18,
    shadowColor: '#1f2550',
    shadowOpacity: 0.07,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 5 },
    elevation: 5,
  },
  menuLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  menuIconWrapper: {
    width: 42,
    height: 42,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: BrandColors.primaryVeryLight,
  },
  menuLabel: {
    fontSize: 15,
    color: '#232A41',
    fontWeight: '600',
  },
  menuRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: BrandColors.primaryVeryLight,
  },
  badgeText: {
    color: BrandColors.primary,
    fontSize: 12,
    fontWeight: '600',
  },
});

