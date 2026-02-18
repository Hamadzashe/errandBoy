import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';

import { BrandColors } from '@/constants/theme';

type WelcomeScreenProps = {
  onComplete?: () => void;
  delay?: number;
};

export default function WelcomeScreen({ onComplete, delay = 2000 }: WelcomeScreenProps) {
  const router = useRouter();

  useEffect(() => {
    const timer = setTimeout(() => {
      if (onComplete) {
        onComplete();
      } else {
        router.replace('/(tabs)/home');
      }
    }, delay);

    return () => clearTimeout(timer);
  }, [onComplete, delay, router]);

  return (
    <LinearGradient colors={['#1a1a1a', '#2d2d2d']} style={styles.container}>
      <View style={styles.content}>
        <View style={styles.logoContainer}>
          <Text style={styles.logoText}>errand</Text>
          <Text style={styles.logoTextAccent}>Boy</Text>
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="small" color="#39FF14" />
        </View>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 40,
  },
  logoContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoText: {
    fontSize: 52,
    fontWeight: '900',
    color: '#39FF14', // Lime green like inDrive
    fontStyle: 'italic',
    letterSpacing: 3,
    textTransform: 'lowercase',
    fontFamily: 'System', // Will use system font
  },
  logoTextAccent: {
    fontSize: 52,
    fontWeight: '900',
    color: '#39FF14', // Lime green
    fontStyle: 'italic',
    letterSpacing: 3,
    textTransform: 'lowercase',
    marginTop: -8,
    fontFamily: 'System',
  },
  loadingContainer: {
    marginTop: 20,
  },
});

