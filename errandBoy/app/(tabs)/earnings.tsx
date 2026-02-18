import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import { BrandColors, Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useAuth } from '@/hooks/use-auth';
import { getUserEarnings, EarningsData, Transaction } from '@/lib/services/earnings';

type PeriodFilter = 'all' | 'week' | 'month';

export default function EarningsScreen() {
  const colorScheme = useColorScheme() ?? 'light';
  const palette = Colors[colorScheme];
  const router = useRouter();
  const { user } = useAuth();
  const [earnings, setEarnings] = useState<EarningsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [periodFilter, setPeriodFilter] = useState<PeriodFilter>('all');

  useEffect(() => {
    if (user) {
      loadEarnings();
    } else {
      setLoading(false);
    }
  }, [user]);

  const loadEarnings = async () => {
    if (!user) return;

    setLoading(true);
    try {
      const { data, error } = await getUserEarnings(user.id);
      if (error) {
        console.error('Error loading earnings:', error);
      } else if (data) {
        setEarnings(data);
      }
    } catch (error) {
      console.error('Error loading earnings:', error);
    } finally {
      setLoading(false);
    }
  };

  const getFilteredTransactions = () => {
    if (!earnings) return [];
    if (periodFilter === 'all') return earnings.transactions;

    const now = new Date();
    const filterDate = new Date();
    if (periodFilter === 'week') {
      filterDate.setDate(now.getDate() - 7);
    } else if (periodFilter === 'month') {
      filterDate.setMonth(now.getMonth() - 1);
    }

    return earnings.transactions.filter(
      transaction => new Date(transaction.date) >= filterDate,
    );
  };

  const formatCurrency = (amount: number) => {
    return `$${amount.toFixed(2)}`;
  };


  if (!user) {
    return (
      <View style={styles.root}>
        <LinearGradient colors={['#002F64', '#001F42']} style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="chevron-back" size={22} color={BrandColors.white} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Earnings</Text>
          <View style={{ width: 38 }} />
        </LinearGradient>
        <View style={[styles.content, { backgroundColor: palette.background }]}>
          <View style={styles.emptyState}>
            <Text style={styles.emptyTitle}>Please log in to view your earnings</Text>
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
          <Text style={styles.headerTitle}>Earnings</Text>
          <View style={{ width: 38 }} />
        </LinearGradient>
        <View style={[styles.content, { backgroundColor: palette.background }]}>
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={BrandColors.primary} />
            <Text style={styles.loadingText}>Loading earnings...</Text>
          </View>
        </View>
      </View>
    );
  }

  const filteredTransactions = getFilteredTransactions();

  return (
    <View style={styles.root}>
      <LinearGradient colors={['#002F64', '#001F42']} style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="chevron-back" size={22} color={BrandColors.white} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Earnings</Text>
        <View style={{ width: 38 }} />
      </LinearGradient>

      <ScrollView
        style={[styles.content, { backgroundColor: palette.background }]}
        showsVerticalScrollIndicator={false}>
        {/* Summary Cards */}
        <View style={styles.summarySection}>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>Total Earned</Text>
            <Text style={styles.summaryValue}>
              {earnings ? formatCurrency(earnings.totalEarned) : '$0.00'}
            </Text>
          </View>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>Pending</Text>
            <Text style={[styles.summaryValue, styles.pendingValue]}>
              {earnings ? formatCurrency(earnings.pendingEarnings) : '$0.00'}
            </Text>
          </View>
        </View>

        {/* Period Stats */}
        <View style={styles.periodSection}>
          <View style={styles.periodCard}>
            <Ionicons name="calendar-outline" size={20} color={BrandColors.primary} />
            <View style={styles.periodContent}>
              <Text style={styles.periodLabel}>This Week</Text>
              <Text style={styles.periodValue}>
                {earnings ? formatCurrency(earnings.thisWeek) : '$0.00'}
              </Text>
            </View>
          </View>
          <View style={styles.periodCard}>
            <Ionicons name="calendar" size={20} color={BrandColors.primary} />
            <View style={styles.periodContent}>
              <Text style={styles.periodLabel}>This Month</Text>
              <Text style={styles.periodValue}>
                {earnings ? formatCurrency(earnings.thisMonth) : '$0.00'}
              </Text>
            </View>
          </View>
        </View>

        {/* Filter Tabs */}
        <View style={styles.filterSection}>
          <TouchableOpacity
            style={[styles.filterButton, periodFilter === 'all' && styles.filterButtonActive]}
            onPress={() => setPeriodFilter('all')}>
            <Text
              style={[
                styles.filterButtonText,
                periodFilter === 'all' && styles.filterButtonTextActive,
              ]}>
              All
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.filterButton, periodFilter === 'week' && styles.filterButtonActive]}
            onPress={() => setPeriodFilter('week')}>
            <Text
              style={[
                styles.filterButtonText,
                periodFilter === 'week' && styles.filterButtonTextActive,
              ]}>
              This Week
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.filterButton, periodFilter === 'month' && styles.filterButtonActive]}
            onPress={() => setPeriodFilter('month')}>
            <Text
              style={[
                styles.filterButtonText,
                periodFilter === 'month' && styles.filterButtonTextActive,
              ]}>
              This Month
            </Text>
          </TouchableOpacity>
        </View>

        {/* Transactions List */}
        <View style={styles.transactionsSection}>
          <Text style={styles.sectionTitle}>Transaction History</Text>
          {filteredTransactions.length === 0 ? (
            <View style={styles.emptyTransactions}>
              <Ionicons name="receipt-outline" size={48} color="#A3ADC6" />
              <Text style={styles.emptyTransactionsText}>No transactions found</Text>
              <Text style={styles.emptyTransactionsSubtext}>
                Complete gigs to start earning!
              </Text>
            </View>
          ) : (
            <FlatList
              data={filteredTransactions}
              keyExtractor={item => item.id}
              scrollEnabled={false}
              renderItem={({ item }) => <TransactionRow transaction={item} />}
              ItemSeparatorComponent={() => <View style={styles.separator} />}
            />
          )}
        </View>
      </ScrollView>
    </View>
  );
}

function TransactionRow({ transaction }: { transaction: Transaction }) {
  const isEarned = transaction.type === 'earned';
  const isPending = transaction.type === 'pending';

  return (
    <View style={styles.transactionRow}>
      <View
        style={[
          styles.transactionIcon,
          isEarned && styles.transactionIconEarned,
          isPending && styles.transactionIconPending,
        ]}>
        <Ionicons
          name={isEarned ? 'checkmark-circle' : isPending ? 'time-outline' : 'arrow-down-circle'}
          size={24}
          color={isEarned ? BrandColors.success : isPending ? BrandColors.warning : BrandColors.error}
        />
      </View>
      <View style={styles.transactionContent}>
        <Text style={styles.transactionDescription}>{transaction.description}</Text>
        <Text style={styles.transactionDate}>{formatDate(transaction.date)}</Text>
      </View>
      <View style={styles.transactionAmount}>
        <Text
          style={[
            styles.transactionAmountText,
            isEarned && styles.transactionAmountEarned,
            isPending && styles.transactionAmountPending,
          ]}>
          {isEarned ? '+' : ''}${transaction.amount.toFixed(2)}
        </Text>
        {isPending && (
          <Text style={styles.transactionStatus}>Pending</Text>
        )}
      </View>
    </View>
  );
}

function formatDate(dateString: string) {
  const date = new Date(dateString);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: date.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined,
  });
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
  headerTitle: {
    fontSize: 20,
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
  summarySection: {
    flexDirection: 'row',
    gap: 12,
    padding: 16,
  },
  summaryCard: {
    flex: 1,
    backgroundColor: BrandColors.white,
    borderRadius: 18,
    padding: 20,
    gap: 8,
  },
  summaryLabel: {
    fontSize: 14,
    color: '#7A849D',
    fontWeight: '500',
  },
  summaryValue: {
    fontSize: 28,
    fontWeight: '700',
    color: '#232A41',
  },
  pendingValue: {
    color: BrandColors.warning,
  },
  periodSection: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  periodCard: {
    flex: 1,
    backgroundColor: BrandColors.white,
    borderRadius: 18,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  periodContent: {
    flex: 1,
  },
  periodLabel: {
    fontSize: 13,
    color: '#7A849D',
    marginBottom: 4,
  },
  periodValue: {
    fontSize: 20,
    fontWeight: '700',
    color: '#232A41',
  },
  filterSection: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    marginBottom: 20,
  },
  filterButton: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: BrandColors.white,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E6EE',
  },
  filterButtonActive: {
    backgroundColor: BrandColors.primary,
    borderColor: BrandColors.primary,
  },
  filterButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#7A849D',
  },
  filterButtonTextActive: {
    color: BrandColors.white,
  },
  transactionsSection: {
    paddingHorizontal: 16,
    paddingBottom: 40,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#232A41',
    marginBottom: 16,
  },
  emptyTransactions: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    gap: 12,
  },
  emptyTransactionsText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#232A41',
  },
  emptyTransactionsSubtext: {
    fontSize: 14,
    color: '#7A849D',
  },
  transactionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: BrandColors.white,
    borderRadius: 16,
    padding: 16,
    gap: 12,
  },
  transactionIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#F5F6F8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  transactionIconEarned: {
    backgroundColor: '#E8F5E9',
  },
  transactionIconPending: {
    backgroundColor: '#FFF3E0',
  },
  transactionContent: {
    flex: 1,
    gap: 4,
  },
  transactionDescription: {
    fontSize: 15,
    fontWeight: '600',
    color: '#232A41',
  },
  transactionDate: {
    fontSize: 13,
    color: '#7A849D',
  },
  transactionAmount: {
    alignItems: 'flex-end',
    gap: 4,
  },
  transactionAmountText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#232A41',
  },
  transactionAmountEarned: {
    color: BrandColors.success,
  },
  transactionAmountPending: {
    color: BrandColors.warning,
  },
  transactionStatus: {
    fontSize: 12,
    color: BrandColors.warning,
    fontWeight: '500',
  },
  separator: {
    height: 12,
  },
});

