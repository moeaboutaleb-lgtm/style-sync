import React, { useState } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  Image,
  Platform,
} from "react-native";
import { useQuery } from "@tanstack/react-query";
import { getAuthClient } from "../lib/authClient";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@/hooks/useTheme";
import { THEMES, TYPOGRAPHY } from "@/constants/theme";
import * as Haptics from "expo-haptics";

const { width } = Dimensions.get("window");

function getDaysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate();
}

function formatDateKey(date: Date) {
  return date.toISOString().split("T")[0];
}

export default function CalendarScreen() {
  const { isDark } = useTheme();
  const theme = isDark ? THEMES.midnight : THEMES.quietLuxury;
  const client = getAuthClient();

  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(new Date());

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const daysInMonth = getDaysInMonth(year, month);
  const startOfMonth = new Date(year, month, 1);
  const endOfMonth = new Date(year, month + 1, 0);

  const { data: plannedOutfits = [] } = useQuery({
    queryKey: ["/api/outfits/calendar", year, month],
    queryFn: async () => {
      const response = await client.get("/api/outfits/calendar", {
        params: {
          startDate: startOfMonth.toISOString(),
          endDate: endOfMonth.toISOString(),
        },
      });
      return response.data;
    },
  });

  const outfitsByDate = plannedOutfits.reduce((acc: any, outfit: any) => {
    acc[formatDateKey(new Date(outfit.date))] = outfit;
    return acc;
  }, {});

  const selectedOutfit = outfitsByDate[formatDateKey(selectedDate)];

  const handleDatePress = (day: number) => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    setSelectedDate(new Date(year, month, day));
  };

  const renderDays = () => {
    const days = [];
    for (let i = 1; i <= daysInMonth; i++) {
      const isSelected = selectedDate.getDate() === i && selectedDate.getMonth() === month;
      const hasOutfit = !!outfitsByDate[formatDateKey(new Date(year, month, i))];
      
      days.push(
        <TouchableOpacity
          key={i}
          style={[
            styles.dayCell, 
            isSelected && { backgroundColor: theme.colors.accent },
            !isSelected && { borderColor: theme.colors.border, borderWidth: 1 }
          ]}
          onPress={() => handleDatePress(i)}
        >
          <Text style={[
            styles.dayText, 
            { color: isSelected ? theme.colors.textInverse : theme.colors.text }
          ]}>
            {i}
          </Text>
          {hasOutfit && !isSelected ? (
            <View style={[styles.dot, { backgroundColor: theme.colors.text }]} />
          ) : null}
        </TouchableOpacity>
      );
    }
    return days;
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.backgroundRoot }]}>
      <View style={styles.header}>
        <Text style={[styles.headerTitle, { color: theme.colors.text }]}>
          {currentDate.toLocaleDateString("en-US", { month: "long", year: "numeric" }).toUpperCase()}
        </Text>
        <View style={styles.navButtons}>
          <TouchableOpacity onPress={() => setCurrentDate(new Date(year, month - 1, 1))}>
            <Ionicons name="chevron-back" size={20} color={theme.colors.text} />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setCurrentDate(new Date(year, month + 1, 1))}>
            <Ionicons name="chevron-forward" size={20} color={theme.colors.text} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={styles.gridContainer}>
          {renderDays()}
        </View>

        <View style={[styles.detailsSection, { borderTopColor: theme.colors.border }]}>
          <Text style={[styles.dateDetail, { color: theme.colors.textSecondary }]}>
            {selectedDate.toLocaleDateString("en-US", { weekday: 'long', month: 'long', day: 'numeric' }).toUpperCase()}
          </Text>

          {selectedOutfit ? (
            <View style={styles.outfitContainer}>
              <Text style={[styles.lookTitle, { color: theme.colors.text }]}>
                {selectedOutfit.outfitName || "Planned Look"}
              </Text>
              
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.itemsScroll}>
                {(selectedOutfit.aiSuggestedPieces || []).map((piece: any, idx: number) => (
                  <View key={idx} style={styles.itemCard}>
                    {piece.imageUrl ? (
                      <Image source={{ uri: piece.imageUrl }} style={styles.itemImage} />
                    ) : (
                      <View style={[styles.itemPlaceholder, { backgroundColor: theme.colors.surfaceCard }]}>
                        <Ionicons name="shirt-outline" size={24} color={theme.colors.textSecondary} />
                      </View>
                    )}
                  </View>
                ))}
              </ScrollView>
              
              <View style={[styles.styleTag, { borderColor: theme.colors.text }]}>
                <Text style={[styles.styleTagText, { color: theme.colors.text }]}>
                  {selectedOutfit.style || "Casual"}
                </Text>
              </View>
            </View>
          ) : (
            <View style={styles.emptyState}>
              <Text style={[styles.emptyText, { color: theme.colors.textSecondary }]}>
                No look planned for this day.
              </Text>
              <TouchableOpacity style={[styles.planButton, { backgroundColor: theme.colors.text }]}>
                <Text style={[styles.planButtonText, { color: theme.colors.textInverse }]}>
                  PLAN OUTFIT
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingTop: 60 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    marginBottom: 24,
  },
  headerTitle: {
    fontFamily: TYPOGRAPHY.serif,
    fontSize: 18,
    letterSpacing: 2,
  },
  navButtons: { flexDirection: 'row', gap: 24 },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 24,
    gap: 8,
    marginBottom: 40,
  },
  dayCell: {
    width: (width - 48 - (8 * 6)) / 7,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 20,
  },
  dayText: {
    fontSize: 14,
    fontWeight: '500',
  },
  dot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    position: 'absolute',
    bottom: 6,
  },
  detailsSection: {
    padding: 24,
    borderTopWidth: 1,
    minHeight: 300,
  },
  dateDetail: {
    fontSize: 12,
    letterSpacing: 1,
    marginBottom: 16,
  },
  outfitContainer: { gap: 16 },
  lookTitle: {
    fontFamily: TYPOGRAPHY.serif,
    fontSize: 28,
  },
  itemsScroll: { flexDirection: 'row' },
  itemCard: {
    marginRight: 12,
    width: 100,
    height: 120,
  },
  itemImage: { width: '100%', height: '100%', resizeMode: 'cover' },
  itemPlaceholder: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  styleTag: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginTop: 8,
  },
  styleTagText: {
    fontSize: 10,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  emptyState: { paddingVertical: 20 },
  emptyText: {
    fontSize: 14,
    marginBottom: 16,
    fontFamily: TYPOGRAPHY.serif,
  },
  planButton: {
    paddingVertical: 14,
    alignItems: 'center',
    width: 140,
  },
  planButtonText: {
    fontSize: 11,
    letterSpacing: 1,
    fontWeight: '600',
  },
});
