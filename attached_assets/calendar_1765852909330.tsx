import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, ScrollView } from "react-native";
import { useEffect, useState } from "react";
import { checkAuthStatus } from "../lib/authClient";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { COLORS, RADIUS, SPACING } from "../theme";
import { GlassCard, CircleButton, SectionHeader } from "../components/ui";

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export default function CalendarScreen() {
  const router = useRouter();
  const [isAuthChecking, setIsAuthChecking] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [currentDate] = useState(new Date());

  useEffect(() => {
    checkAuthStatus().then((auth) => {
      setIsAuthenticated(auth);
      setIsAuthChecking(false);
    });
  }, []);

  if (isAuthChecking) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.purple} />
        <Text style={styles.loadingText}>Loading...</Text>
      </View>
    );
  }

  if (!isAuthenticated) {
    return (
      <View style={styles.container}>
        <View style={styles.content}>
          <View style={styles.iconContainer}>
            <Ionicons name="calendar" size={48} color={COLORS.white} />
          </View>
          <Text style={styles.title}>Outfit Calendar</Text>
          <Text style={styles.subtitle}>Log in to save and track your outfits</Text>
          <TouchableOpacity style={styles.loginButton} onPress={() => router.push("/login")}>
            <Text style={styles.loginButtonText}>Go to Login</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const getDaysInMonth = (date: Date) => {
    return new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  };

  const getFirstDayOfMonth = (date: Date) => {
    return new Date(date.getFullYear(), date.getMonth(), 1).getDay();
  };

  const daysInMonth = getDaysInMonth(currentDate);
  const firstDay = getFirstDayOfMonth(currentDate);
  const today = currentDate.getDate();

  const calendarDays = [];
  for (let i = 0; i < firstDay; i++) {
    calendarDays.push({ day: null, key: `empty-${i}` });
  }
  for (let i = 1; i <= daysInMonth; i++) {
    calendarDays.push({ day: i, key: `day-${i}` });
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
      <View style={styles.header}>
        <View>
          <Text style={styles.headerLabel}>OUTFIT CALENDAR</Text>
          <Text style={styles.headerTitle}>{MONTHS[currentDate.getMonth()]} {currentDate.getFullYear()}</Text>
        </View>
        <View style={styles.headerButtons}>
          <CircleButton icon="chevron-back" />
          <CircleButton icon="chevron-forward" />
        </View>
      </View>

      <GlassCard style={styles.calendarCard}>
        <View style={styles.daysRow}>
          {DAYS.map((day) => (
            <View key={day} style={styles.dayHeader}>
              <Text style={styles.dayHeaderText}>{day}</Text>
            </View>
          ))}
        </View>
        <View style={styles.calendarGrid}>
          {calendarDays.map(({ day, key }) => (
            <TouchableOpacity 
              key={key} 
              style={[
                styles.calendarDay,
                day === today && styles.calendarDayToday,
              ]}
              disabled={!day}
            >
              {day && <Text style={[styles.calendarDayText, day === today && styles.calendarDayTextToday]}>{day}</Text>}
            </TouchableOpacity>
          ))}
        </View>
      </GlassCard>

      <View style={styles.section}>
        <SectionHeader title="Today's Outfit" actionLabel="Add" />
        <GlassCard style={styles.emptyOutfitCard}>
          <View style={styles.emptyOutfitContent}>
            <View style={styles.emptyOutfitIcon}>
              <Ionicons name="add" size={32} color={COLORS.purple} />
            </View>
            <Text style={styles.emptyOutfitTitle}>No outfit planned</Text>
            <Text style={styles.emptyOutfitText}>Tap to add an outfit for today</Text>
          </View>
        </GlassCard>
      </View>

      <View style={styles.section}>
        <SectionHeader title="This Week" />
        <View style={styles.weekGrid}>
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day, index) => (
            <View key={day} style={styles.weekDay}>
              <Text style={styles.weekDayLabel}>{day}</Text>
              <View style={styles.weekDayCard}>
                <Ionicons name="add" size={20} color={COLORS.grayDark} />
              </View>
            </View>
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <GlassCard style={styles.comingSoonCard}>
          <View style={styles.comingSoonIcon}>
            <Ionicons name="sparkles" size={28} color={COLORS.purple} />
          </View>
          <View style={styles.comingSoonContent}>
            <Text style={styles.comingSoonTitle}>More Features Coming</Text>
            <Text style={styles.comingSoonText}>
              Save outfits, track your style history, and get personalized recommendations
            </Text>
          </View>
        </GlassCard>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: COLORS.gray,
  },
  scrollContent: {
    paddingBottom: 100,
  },
  content: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  iconContainer: {
    width: 100,
    height: 100,
    borderRadius: 30,
    backgroundColor: COLORS.purple,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 24,
  },
  title: {
    fontSize: 24,
    fontWeight: "700",
    color: COLORS.white,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: COLORS.gray,
    textAlign: "center",
    marginBottom: 24,
  },
  loginButton: {
    backgroundColor: COLORS.purple,
    paddingVertical: 14,
    paddingHorizontal: 32,
    borderRadius: RADIUS.xl,
  },
  loginButtonText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: "600",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: SPACING.xl,
    paddingTop: 50,
    paddingBottom: SPACING.lg,
  },
  headerLabel: {
    fontSize: 10,
    fontWeight: "600",
    color: COLORS.purple,
    letterSpacing: 1,
    marginBottom: 2,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: COLORS.white,
  },
  headerButtons: {
    flexDirection: "row",
    gap: 8,
  },
  calendarCard: {
    marginHorizontal: SPACING.xl,
    padding: SPACING.lg,
    marginBottom: SPACING.xxl,
  },
  daysRow: {
    flexDirection: "row",
    marginBottom: 12,
  },
  dayHeader: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 8,
  },
  dayHeaderText: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.gray,
  },
  calendarGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  calendarDay: {
    width: "14.28%",
    aspectRatio: 1,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: RADIUS.md,
  },
  calendarDayToday: {
    backgroundColor: COLORS.purple,
  },
  calendarDayText: {
    fontSize: 14,
    fontWeight: "500",
    color: COLORS.white,
  },
  calendarDayTextToday: {
    color: COLORS.white,
    fontWeight: "700",
  },
  section: {
    paddingHorizontal: SPACING.xl,
    marginBottom: SPACING.xxl,
  },
  emptyOutfitCard: {
    padding: SPACING.xxl,
  },
  emptyOutfitContent: {
    alignItems: "center",
  },
  emptyOutfitIcon: {
    width: 64,
    height: 64,
    borderRadius: RADIUS.xl,
    backgroundColor: COLORS.purpleLight,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
  },
  emptyOutfitTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: COLORS.white,
    marginBottom: 4,
  },
  emptyOutfitText: {
    fontSize: 13,
    color: COLORS.gray,
  },
  weekGrid: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 8,
  },
  weekDay: {
    flex: 1,
    alignItems: "center",
  },
  weekDayLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: COLORS.gray,
    marginBottom: 8,
  },
  weekDayCard: {
    width: "100%",
    aspectRatio: 0.8,
    backgroundColor: COLORS.cardBg,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    justifyContent: "center",
    alignItems: "center",
  },
  comingSoonCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: SPACING.lg,
    gap: 16,
  },
  comingSoonIcon: {
    width: 56,
    height: 56,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.purpleLight,
    justifyContent: "center",
    alignItems: "center",
  },
  comingSoonContent: {
    flex: 1,
  },
  comingSoonTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: COLORS.white,
    marginBottom: 4,
  },
  comingSoonText: {
    fontSize: 13,
    color: COLORS.gray,
    lineHeight: 18,
  },
});
