import { useEffect, useMemo, useState } from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View, ActivityIndicator } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';

import { BrandColors } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { hasCompletedOnboarding, markOnboardingCompleted } from '@/lib/services/onboarding';
import WelcomeScreen from '@/components/WelcomeScreen';

type OnboardingSlide = {
  id: string;
  title: string;
  headline: string;
  description: string;
  ctaLabel: string;
};

const slides: OnboardingSlide[] = [
  {
    id: '1',
    title: 'Grow Your Career',
    headline: 'Small gigs to big opportunities',
    description:
      'Start with quick tasks or explore professional job postings. Your hustle starts here!',
    ctaLabel: 'Get Started',
  },
  {
    id: '2',
    title: 'Work On Your Terms',
    headline: 'You set the price',
    description:
      'Browse gigs, make counter offers, and negotiate rates that work best for your schedule.',
    ctaLabel: 'Next',
  },
  {
    id: '3',
    title: 'Get Your Next Gig',
    headline: 'Connect with endless opportunities',
    description:
      'From cleaning cars to home repairs, find the perfect gig that matches your skills and goals.',
    ctaLabel: 'Dive In',
  },
];

export default function OnboardingScreen() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [activeIndex, setActiveIndex] = useState(0);
  const [checkingOnboarding, setCheckingOnboarding] = useState(true);
  const [hasSeenOnboarding, setHasSeenOnboarding] = useState(false);
  const [showWelcome, setShowWelcome] = useState(false);

  const currentSlide = useMemo(() => slides[activeIndex], [activeIndex]);

  // Check onboarding status on mount
  useEffect(() => {
    // Wait for auth to finish loading before making routing decisions
    if (authLoading) return;

    const checkOnboarding = async () => {
      const completed = await hasCompletedOnboarding();
      setHasSeenOnboarding(completed);
      setCheckingOnboarding(false);

      // If onboarding already completed, redirect based on auth status
      if (completed) {
        if (user) {
          // Authenticated user → go to dashboard
          router.replace('/(tabs)/home');
        } else {
          // Unauthenticated user → go to login
          router.replace('/auth/login');
        }
      }
    };

    checkOnboarding();
  }, [user, authLoading, router]);

  const handleNext = async () => {
    if (activeIndex === slides.length - 1) {
      // Mark onboarding as completed
      await markOnboardingCompleted();
      
      // Show welcome screen before navigating
      setShowWelcome(true);
      return;
    }

    setActiveIndex(index => Math.min(index + 1, slides.length - 1));
  };

  const handleSkip = async () => {
    // Mark onboarding as completed even if skipped
    await markOnboardingCompleted();
    
    // Show welcome screen before navigating
    setShowWelcome(true);
  };

  const handleWelcomeComplete = () => {
    // After welcome screen, navigate to appropriate screen
    if (user) {
      router.replace('/(tabs)/home');
    } else {
      router.replace('/auth/login');
    }
  };

  // Show loading while checking onboarding status
  if (checkingOnboarding || authLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={BrandColors.primary} />
      </View>
    );
  }

  // Show welcome screen if needed
  if (showWelcome) {
    return <WelcomeScreen onComplete={handleWelcomeComplete} />;
  }

  // Don't show onboarding if already completed (shouldn't reach here, but safety check)
  if (hasSeenOnboarding) {
    return null;
  }

  return (
    <LinearGradient colors={['#002F64', '#001F42']} style={styles.container}>
      <View style={styles.content}>
        <View style={styles.iconStub}>
          <View style={styles.iconCircle}>
            <Image
              source={require('@/assets/images/errandbologo.png')}
              style={styles.logo}
              resizeMode="contain"
            />
          </View>
        </View>

        <View style={styles.textGroup}>
          <Text style={styles.title}>{currentSlide.title}</Text>
          <Text style={styles.headline}>{currentSlide.headline}</Text>
          <Text style={styles.description}>{currentSlide.description}</Text>
        </View>

        <View style={styles.progressDots}>
          {slides.map((slide, index) => {
            const isActive = index === activeIndex;
            return (
              <View
                key={slide.id}
                style={[styles.dot, isActive ? styles.dotActive : styles.dotInactive]}
              />
            );
          })}
        </View>

        <TouchableOpacity activeOpacity={0.9} style={styles.primaryButton} onPress={handleNext}>
          <Text style={styles.primaryButtonLabel}>{currentSlide.ctaLabel}</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={handleSkip} style={styles.skipButton} activeOpacity={0.7}>
          <Text style={styles.skipLabel}>Skip</Text>
        </TouchableOpacity>
      </View>
    </LinearGradient>
  );
}


const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  content: {
    width: '100%',
    maxWidth: 360,
    alignItems: 'center',
    gap: 28,
  },
  iconStub: {
    width: 200,
    height: 200,
    borderRadius: 100,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    marginTop: 48,
  },
  iconCircle: {
    width: 160,
    height: 160,
    borderRadius: 80,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: BrandColors.white,
  },
  logo: {
    width: 140,
    height: 140,
  },
  textGroup: {
    alignItems: 'center',
    gap: 12,
  },
  title: {
    color: BrandColors.white,
    fontWeight: '600',
    fontSize: 20,
  },
  headline: {
    color: BrandColors.white,
    fontWeight: '700',
    fontSize: 24,
    textAlign: 'center',
  },
  description: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 16,
    lineHeight: 22,
    textAlign: 'center',
  },
  progressDots: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 16,
  },
  dot: {
    height: 8,
    borderRadius: 4,
  },
  dotActive: {
    backgroundColor: BrandColors.white,
    width: 22,
  },
  dotInactive: {
    backgroundColor: 'rgba(255,255,255,0.4)',
    width: 10,
  },
  primaryButton: {
    width: '100%',
    borderRadius: 26,
    paddingVertical: 16,
    backgroundColor: BrandColors.black,
    alignItems: 'center',
  },
  primaryButtonLabel: {
    color: BrandColors.white,
    fontSize: 16,
    fontWeight: '600',
  },
  skipButton: {
    paddingVertical: 8,
  },
  skipLabel: {
    color: BrandColors.white,
    fontSize: 15,
    textDecorationLine: 'underline',
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#002F64',
  },
});

