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
  Bottoms: 'pants',
  Shoes: 'shoe-sneaker',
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
  const dress = pieces.find(p => p.category === 'Dresses');
  const accs = pieces.filter(p => p.category === 'Accessories');

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={isDark ? ['rgba(255,255,255,0.05)', 'rgba(255,255,255,0.01)'] : ['rgba(0,0,0,0.02)', 'rgba(0,0,0,0.005)']}
        style={styles.canvas}
      >
        {/* Editorial Frame Decoration */}
        <View style={[styles.cornerTL, { borderColor: fullTheme.colors.border }]} />
        <View style={[styles.cornerBR, { borderColor: fullTheme.colors.border }]} />

        <View style={styles.verticalStack}>
          {/* Head Area */}
          <View style={styles.headArea}>
            <View style={[styles.headCircle, { borderColor: fullTheme.colors.border }]} />
            {accs.map((a, i) => (
              <View key={i} style={[styles.accOverlay, { top: 15 }]}>
                <MaterialCommunityIcons name="glasses" size={20} color={getHex(a.color)} />
              </View>
            ))}
          </View>

          {/* Torso Area (Dresses OR Tops/Outerwear) */}
          <View style={styles.torsoArea}>
            {dress ? (
              <View style={styles.silhouette}>
                <MaterialCommunityIcons name="dress-woman" size={160} color={getHex(dress.color)} />
              </View>
            ) : (
              <View style={styles.layerContainer}>
                {top && (
                  <View style={[styles.silhouette, { zIndex: 1 }]}>
                    <MaterialCommunityIcons 
                      name="tshirt-crew" 
                      size={110} 
                      color={getHex(top.color)} 
                    />
                  </View>
                )}
                {outerwear && (
                  <View style={[styles.silhouette, { position: 'absolute', zIndex: 2, top: -5 }]}>
                    <MaterialCommunityIcons 
                      name="jacket" 
                      size={120} 
                      color={getHex(outerwear.color)} 
                      style={{ opacity: 0.9 }}
                    />
                  </View>
                )}
              </View>
            )}
          </View>

          {/* Legs Area */}
          {!dress && (
            <View style={styles.legsArea}>
              {bottom && (
                <View style={styles.silhouette}>
                  <MaterialCommunityIcons 
                    name="pants" 
                    size={130} 
                    color={getHex(bottom.color)} 
                  />
                </View>
              )}
            </View>
          )}

          {/* Feet Area */}
          <View style={styles.feetArea}>
            {shoes && (
              <View style={styles.silhouette}>
                <MaterialCommunityIcons 
                  name="shoe-sneaker" 
                  size={40} 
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
    height: 540,
    borderRadius: 2, // Sharper corners for premium feel
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.03)',
    padding: SPACING.l,
    justifyContent: 'space-between',
    alignItems: 'center',
    position: 'relative',
  },
  cornerTL: {
    position: 'absolute',
    top: 10,
    left: 10,
    width: 20,
    height: 20,
    borderLeftWidth: 1,
    borderTopWidth: 1,
    opacity: 0.3,
  },
  cornerBR: {
    position: 'absolute',
    bottom: 10,
    right: 10,
    width: 20,
    height: 20,
    borderRightWidth: 1,
    borderBottomWidth: 1,
    opacity: 0.3,
  },
  verticalStack: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20,
  },
  headArea: {
    height: 50,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  headCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    opacity: 0.15,
  },
  accOverlay: {
    position: 'absolute',
    zIndex: 11,
  },
  torsoArea: {
    height: 140,
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 5,
  },
  layerContainer: {
    position: 'relative',
    width: 140,
    height: 140,
    justifyContent: 'center',
    alignItems: 'center',
  },
  legsArea: {
    height: 140,
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: -25, // Overlap with torso for natural look
    zIndex: 4,
  },
  feetArea: {
    height: 50,
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: -10,
    zIndex: 3,
  },
  silhouette: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 5,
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
    letterSpacing: 1.5,
    fontWeight: '600',
    marginBottom: 4,
  },
  infoValue: {
    fontSize: 12,
    fontFamily: TYPOGRAPHY.serif,
    letterSpacing: 0.5,
  },
});

