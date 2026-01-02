import React from 'react';
import { View, Text, StyleSheet, Dimensions } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '@/hooks/useTheme';
import { TYPOGRAPHY, SPACING } from '@/constants/theme';
import { LinearGradient } from 'expo-linear-gradient';

const { width } = Dimensions.get('window');

interface AvatarPiece {
  category: string;
  name: string;
  color?: string;
  material?: string;
  isUserSelected?: boolean;
}

interface PremiumAvatarProps {
  gender: 'male' | 'female';
  pieces: AvatarPiece[];
}

const CATEGORY_ICONS: Record<string, any> = {
  Tops: 'tshirt-crew-outline',
  Bottoms: 'trousers',
  Shoes: 'shoe-formal',
  Outerwear: 'jacket',
  Accessories: 'glasses',
  Dresses: 'dress-woman',
};

// High-end color mapping for the visualization
const COLOR_MAP: Record<string, string> = {
  'Navy': '#1B2B44',
  'Black': '#1A1A1A',
  'White': '#FFFFFF',
  'Cream': '#F5F5DC',
  'Beige': '#D2B48C',
  'Charcoal': '#36454F',
  'Grey': '#808080',
  'Olive': '#556B2F',
  'Brown': '#8B4513',
  'Khaki': '#C3B091',
  'Tan': '#D2B48C',
  'Camel': '#C19A6B',
  'Maroon': '#800000',
  'Burgundy': '#800020',
  'Forest Green': '#228B22',
  'Navy Blue': '#000080',
};

export const PremiumAvatar: React.FC<PremiumAvatarProps> = ({ gender, pieces }) => {
  const { fullTheme, isDark } = useTheme();

  const getHex = (colorName?: string) => {
    if (!colorName) return isDark ? '#333' : '#EEE';
    const match = Object.keys(COLOR_MAP).find(k => 
      colorName.toLowerCase().includes(k.toLowerCase())
    );
    return match ? COLOR_MAP[match] : (isDark ? '#444' : '#DDD');
  };

  const outerwear = pieces.find(p => p.category === 'Outerwear');
  const top = pieces.find(p => p.category === 'Tops');
  const bottom = pieces.find(p => p.category === 'Bottoms');
  const shoes = pieces.find(p => p.category === 'Shoes');
  const accs = pieces.filter(p => p.category === 'Accessories');

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={isDark ? ['rgba(255,255,255,0.05)', 'rgba(255,255,255,0.01)'] : ['rgba(0,0,0,0.03)', 'rgba(0,0,0,0.01)']}
        style={styles.canvas}
      >
        <View style={styles.verticalStack}>
          {/* Head & Accessories */}
          <View style={styles.headArea}>
            {accs.length > 0 ? (
              accs.map((a, i) => (
                <View key={i} style={styles.accContainer}>
                  <MaterialCommunityIcons 
                    name={CATEGORY_ICONS.Accessories} 
                    size={28} 
                    color={getHex(a.color)} 
                  />
                </View>
              ))
            ) : (
              <View style={[styles.headPlaceholder, { borderColor: fullTheme.colors.border }]} />
            )}
          </View>

          {/* Torso: Outerwear Overlaying Top */}
          <View style={styles.torsoArea}>
            <View style={styles.layerContainer}>
              {top && (
                <View style={[styles.silhouette, { zIndex: 1 }]}>
                  <MaterialCommunityIcons 
                    name={CATEGORY_ICONS.Tops} 
                    size={110} 
                    color={getHex(top.color)} 
                  />
                </View>
              )}
              {outerwear && (
                <View style={[styles.silhouette, { position: 'absolute', zIndex: 2, opacity: 0.85 }]}>
                  <MaterialCommunityIcons 
                    name={CATEGORY_ICONS.Outerwear} 
                    size={125} 
                    color={getHex(outerwear.color)} 
                  />
                </View>
              )}
            </View>
          </View>

          {/* Legs: Bottoms */}
          <View style={styles.legsArea}>
            {bottom && (
              <View style={styles.silhouette}>
                <MaterialCommunityIcons 
                  name={CATEGORY_ICONS.Bottoms} 
                  size={120} 
                  color={getHex(bottom.color)} 
                />
              </View>
            )}
          </View>

          {/* Feet: Shoes */}
          <View style={styles.feetArea}>
            {shoes && (
              <View style={styles.silhouette}>
                <MaterialCommunityIcons 
                  name={CATEGORY_ICONS.Shoes} 
                  size={44} 
                  color={getHex(shoes.color)} 
                />
              </View>
            )}
          </View>
        </View>

        {/* Minimalist Grid Info */}
        <View style={[styles.infoGrid, { borderTopColor: fullTheme.colors.border }]}>
          <View style={styles.infoCol}>
            <Text style={[styles.infoLabel, { color: fullTheme.colors.textSecondary }]}>COMPOSITION</Text>
            <Text style={[styles.infoValue, { color: fullTheme.colors.text }]}>{pieces.length} PIECES</Text>
          </View>
          <View style={styles.infoCol}>
            <Text style={[styles.infoLabel, { color: fullTheme.colors.textSecondary }]}>GENDER</Text>
            <Text style={[styles.infoValue, { color: fullTheme.colors.text }]}>{gender.toUpperCase()}</Text>
          </View>
        </View>
      </LinearGradient>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    padding: SPACING.l,
    alignItems: 'center',
  },
  canvas: {
    width: width * 0.85,
    height: 520,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.05)',
    padding: SPACING.l,
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  verticalStack: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: -10, // Slight overlap for organic feel
  },
  headArea: {
    height: 60,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  headPlaceholder: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1,
    borderStyle: 'dashed',
    opacity: 0.3,
  },
  accContainer: {
    padding: 4,
  },
  torsoArea: {
    height: 130,
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  layerContainer: {
    position: 'relative',
    width: 130,
    height: 130,
    justifyContent: 'center',
    alignItems: 'center',
  },
  legsArea: {
    height: 130,
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  feetArea: {
    height: 60,
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  silhouette: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 2,
  },
  infoGrid: {
    width: '100%',
    flexDirection: 'row',
    paddingTop: SPACING.m,
    borderTopWidth: 1,
  },
  infoCol: {
    flex: 1,
  },
  infoLabel: {
    fontSize: 9,
    fontFamily: TYPOGRAPHY.sans,
    letterSpacing: 1,
    marginBottom: 4,
  },
  infoValue: {
    fontSize: 12,
    fontFamily: TYPOGRAPHY.serif,
    letterSpacing: 0.5,
  },
});

