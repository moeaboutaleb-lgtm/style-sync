import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Dimensions, Animated } from 'react-native';
import Svg, { Path, Defs, Pattern, Line, Rect, G, Circle, Image as SvgImage } from 'react-native-svg';
import { useTheme } from '@/hooks/useTheme';
import { TYPOGRAPHY, SPACING } from '@/constants/theme';
import { LinearGradient } from 'expo-linear-gradient';
import { getAuthClient } from '../../lib/authClient';

const { width } = Dimensions.get('window');

interface AvatarPiece {
  category: string;
  name: string;
  color?: string;
  material?: string;
  isUserSelected?: boolean;
  imageUrl?: string;
}

interface PremiumAvatarProps {
  gender: 'male' | 'female';
  pieces: AvatarPiece[];
}

// Premium color palette
const COLOR_MAP: Record<string, string> = {
  'Navy': '#1B2B44',
  'Black': '#1A1A1A',
  'White': '#F8F8F8',
  'Cream': '#F5F5DC',
  'Beige': '#D2B48C',
  'Charcoal': '#36454F',
  'Grey': '#808080',
  'Olive': '#556B2F',
  'Brown': '#8B4513',
  'Camel': '#C19A6B',
  'Burgundy': '#800020',
  'Khaki': '#C3B091',
  'Tan': '#D2B48C',
  'Maroon': '#800000',
  'Forest Green': '#228B22',
  'Navy Blue': '#000080',
};

// Material pattern definitions
const getMaterialPattern = (material: string | undefined, color: string, isDark: boolean) => {
  const strokeColor = isDark ? 'rgba(255,255,255,0.3)' : 'rgba(0,0,0,0.2)';
  const patternId = `pattern-${material || 'default'}-${color}`;
  
  if (!material) {
    return { patternId: null, fillOpacity: 0.4 };
  }

  const materialLower = material.toLowerCase();

  // Wool: Fine diagonal hatching
  if (materialLower.includes('wool') || materialLower.includes('cashmere')) {
    return {
      patternId,
      pattern: (
        <Pattern id={patternId} x="0" y="0" width="8" height="8" patternUnits="userSpaceOnUse">
          <Line x1="0" y1="0" x2="8" y2="8" stroke={strokeColor} strokeWidth="0.5" />
          <Line x1="0" y1="4" x2="8" y2="12" stroke={strokeColor} strokeWidth="0.5" />
        </Pattern>
      ),
      fillOpacity: 0.5,
    };
  }

  // Denim: Crosshatch
  if (materialLower.includes('denim') || materialLower.includes('jean')) {
    return {
      patternId,
      pattern: (
        <Pattern id={patternId} x="0" y="0" width="6" height="6" patternUnits="userSpaceOnUse">
          <Line x1="0" y1="0" x2="6" y2="6" stroke={strokeColor} strokeWidth="0.4" />
          <Line x1="6" y1="0" x2="0" y2="6" stroke={strokeColor} strokeWidth="0.4" />
        </Pattern>
      ),
      fillOpacity: 0.6,
    };
  }

  // Linen: Loose weave
  if (materialLower.includes('linen')) {
    return {
      patternId,
      pattern: (
        <Pattern id={patternId} x="0" y="0" width="10" height="10" patternUnits="userSpaceOnUse">
          <Line x1="0" y1="5" x2="10" y2="5" stroke={strokeColor} strokeWidth="0.6" />
          <Line x1="5" y1="0" x2="5" y2="10" stroke={strokeColor} strokeWidth="0.6" />
        </Pattern>
      ),
      fillOpacity: 0.45,
    };
  }

  // Leather: Solid with subtle grain
  if (materialLower.includes('leather')) {
    return {
      patternId,
      pattern: (
        <Pattern id={patternId} x="0" y="0" width="20" height="20" patternUnits="userSpaceOnUse">
          <Circle cx="5" cy="5" r="0.5" fill={strokeColor} opacity="0.3" />
          <Circle cx="15" cy="10" r="0.5" fill={strokeColor} opacity="0.3" />
          <Circle cx="10" cy="15" r="0.5" fill={strokeColor} opacity="0.3" />
        </Pattern>
      ),
      fillOpacity: 0.7,
    };
  }

  // Cotton/Silk: Smooth (just color wash)
  return { patternId: null, fillOpacity: 0.35 };
};

// Garment SVG paths (realistic silhouettes)
const GarmentPaths = {
  blazer: "M50 20 C45 18, 40 20, 35 25 L30 35 L25 85 L30 90 L45 95 L55 95 L70 90 L75 85 L70 35 L65 25 C60 20, 55 18, 50 20 M35 25 L30 20 M65 25 L70 20",
  tshirt: "M50 15 C43 15, 38 18, 35 22 L30 30 L32 75 L40 80 L60 80 L68 75 L70 30 L65 22 C62 18, 57 15, 50 15",
  hoodie: "M50 12 C42 12, 36 16, 32 22 L28 32 L30 78 L38 85 L62 85 L70 78 L72 32 L68 22 C64 16, 58 12, 50 12 M48 15 L52 15 M46 18 L54 18",
  chinos: "M40 0 L38 50 L36 95 L40 100 L45 100 L47 50 L50 10 L53 50 L55 100 L60 100 L64 95 L62 50 L60 0 L40 0",
  jeans: "M38 0 L36 50 L34 95 L38 100 L44 100 L46 50 L50 10 L54 50 L56 100 L62 100 L66 95 L64 50 L62 0 L38 0 M40 45 L44 50 M56 50 L60 45",
  dress: "M45 10 C40 10, 36 12, 35 18 L32 30 L28 80 C28 90, 30 100, 35 105 L45 108 L55 108 L65 105 C70 100, 72 90, 72 80 L68 30 L65 18 C64 12, 60 10, 55 10 L45 10",
  sneakers: "M25 8 C20 8, 18 10, 20 12 L30 14 L40 14 L50 12 C52 10, 50 8, 45 8 L25 8 M22 12 L32 14",
  boots: "M28 0 L26 20 L24 35 C24 38, 26 40, 30 40 L45 40 C49 40, 51 38, 51 35 L49 20 L47 0 L28 0",
};

export const PremiumAvatar: React.FC<PremiumAvatarProps> = ({ gender, pieces }) => {
  const { fullTheme, isDark } = useTheme();
  const fadeAnim = useRef(new Animated.Value(0)).current;
  
  // Sketch fetching state
  const [sketchImages, setSketchImages] = useState<Record<string, string>>({});
  const [loadingSketches, setLoadingSketches] = useState<Set<string>>(new Set());
  const client = getAuthClient();

  useEffect(() => {
    fadeAnim.setValue(0);
    Animated.timing(fadeAnim, { 
      toValue: 1, 
      duration: 1200, 
      useNativeDriver: true 
    }).start();
  }, [pieces]);

  // Fetch sketches
  useEffect(() => {
    let isMounted = true;
    pieces.forEach(async (piece) => {
      if (piece.imageUrl && !sketchImages[piece.imageUrl] && !loadingSketches.has(piece.imageUrl)) {
        setLoadingSketches(prev => {
            const next = new Set(prev);
            next.add(piece.imageUrl!);
            return next;
        });
        
        try {
          const response = await client.post('/api/sketch-image', { image: piece.imageUrl });
          if (isMounted && response.data.image) {
            setSketchImages(prev => ({ ...prev, [piece.imageUrl!]: response.data.image }));
          }
        } catch (e) {
          console.error('Failed to load sketch for', piece.name, e);
        } finally {
          if (isMounted) {
            setLoadingSketches(prev => {
                const next = new Set(prev);
                next.delete(piece.imageUrl!);
                return next;
            });
          }
        }
      }
    });
    return () => { isMounted = false; };
  }, [pieces]);

  const getHex = (colorName?: string) => {
    if (!colorName) return isDark ? '#444' : '#E8E8E8';
    const match = Object.keys(COLOR_MAP).find(k => 
      colorName.toLowerCase().includes(k.toLowerCase())
    );
    return match ? COLOR_MAP[match] : (isDark ? '#555' : '#CCC');
  };

  const findPiece = (cats: string[]) => pieces.find(p => 
    cats.some(c => p.category?.toLowerCase().includes(c.toLowerCase()))
  );

  const outerwear = findPiece(['Outerwear', 'Jacket', 'Coat', 'Blazer']);
  const top = findPiece(['Tops', 'Shirt', 'Hoodie', 'Sweater', 'Blouse', 'Tshirt', 'T-shirt']);
  const bottom = findPiece(['Bottoms', 'Pants', 'Trousers', 'Jeans', 'Chinos', 'Skirt']);
  const shoes = findPiece(['Shoes', 'Sneakers', 'Boots', 'Heels']);
  const dress = findPiece(['Dresses', 'Dress']);

  // Determine garment paths based on name
  const getGarmentPath = (piece: AvatarPiece) => {
    const name = piece.name.toLowerCase();
    if (name.includes('blazer') || name.includes('jacket')) return GarmentPaths.blazer;
    if (name.includes('hoodie')) return GarmentPaths.hoodie;
    if (name.includes('dress')) return GarmentPaths.dress;
    if (name.includes('jean') || name.includes('denim')) return GarmentPaths.jeans;
    if (name.includes('chino') || name.includes('trouser')) return GarmentPaths.chinos;
    if (name.includes('boot')) return GarmentPaths.boots;
    if (name.includes('sneaker') || name.includes('shoe')) return GarmentPaths.sneakers;
    
    // Defaults by category
    if (piece.category?.toLowerCase().includes('outerwear')) return GarmentPaths.blazer;
    if (piece.category?.toLowerCase().includes('bottom')) return GarmentPaths.chinos;
    if (piece.category?.toLowerCase().includes('shoe')) return GarmentPaths.sneakers;
    return GarmentPaths.tshirt;
  };

  const lineColor = isDark ? 'rgba(255,255,255,0.7)' : 'rgba(0,0,0,0.75)';

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={isDark ? ['rgba(255,255,255,0.02)', 'rgba(255,255,255,0.01)'] : ['#FCFCFC', '#F8F8F8']}
        style={styles.canvas}
      >
        <View style={[styles.cornerTL, { borderColor: fullTheme.colors.border }]} />
        <View style={[styles.cornerBR, { borderColor: fullTheme.colors.border }]} />

        <Animated.View style={[styles.sketchContainer, { opacity: fadeAnim }]}>
          <Svg width="140" height="380" viewBox="0 0 100 380">
            <Defs>
              {/* Generate material patterns for each piece */}
              {outerwear && getMaterialPattern(outerwear.material, getHex(outerwear.color), isDark).pattern}
              {top && getMaterialPattern(top.material, getHex(top.color), isDark).pattern}
              {bottom && getMaterialPattern(bottom.material, getHex(bottom.color), isDark).pattern}
              {dress && getMaterialPattern(dress.material, getHex(dress.color), isDark).pattern}
            </Defs>

            {/* Mannequin head (subtle) */}
            <Circle cx="50" cy="8" r="6" fill="none" stroke={lineColor} strokeWidth="0.5" opacity="0.3" />

            {/* DRESS OR SEPARATES */}
            {dress ? (
              <G transform="translate(0, 25)">
                {dress.imageUrl && sketchImages[dress.imageUrl] ? (
                   <SvgImage 
                     x="5" y="0" width="90" height="180" 
                     href={{ uri: sketchImages[dress.imageUrl] }} 
                     preserveAspectRatio="xMidYMid meet"
                   />
                ) : (
                  <>
                    {/* Watercolor wash */}
                    <Path
                      d={GarmentPaths.dress}
                      fill={getHex(dress.color)}
                      opacity={getMaterialPattern(dress.material, getHex(dress.color), isDark).fillOpacity}
                    />
                    {/* Material pattern overlay */}
                    {getMaterialPattern(dress.material, getHex(dress.color), isDark).patternId && (
                      <Path
                        d={GarmentPaths.dress}
                        fill={`url(#${getMaterialPattern(dress.material, getHex(dress.color), isDark).patternId})`}
                      />
                    )}
                    {/* Designer sketch line */}
                    <Path
                      d={GarmentPaths.dress}
                      fill="none"
                      stroke={lineColor}
                      strokeWidth="1.2"
                      strokeLinecap="round"
                    />
                  </>
                )}
              </G>
            ) : (
              <>
                {/* TOP */}
                {top && (
                  <G transform="translate(0, 25)">
                    {top.imageUrl && sketchImages[top.imageUrl] ? (
                       <SvgImage 
                         x="10" y="0" width="80" height="80" 
                         href={{ uri: sketchImages[top.imageUrl] }} 
                         preserveAspectRatio="xMidYMid meet"
                       />
                    ) : (
                      <>
                        <Path
                          d={getGarmentPath(top)}
                          fill={getHex(top.color)}
                          opacity={getMaterialPattern(top.material, getHex(top.color), isDark).fillOpacity}
                        />
                        {getMaterialPattern(top.material, getHex(top.color), isDark).patternId && (
                          <Path
                            d={getGarmentPath(top)}
                            fill={`url(#${getMaterialPattern(top.material, getHex(top.color), isDark).patternId})`}
                          />
                        )}
                        <Path
                          d={getGarmentPath(top)}
                          fill="none"
                          stroke={lineColor}
                          strokeWidth="1.2"
                          strokeLinecap="round"
                        />
                      </>
                    )}
                  </G>
                )}

                {/* OUTERWEAR (Layered on top) */}
                {outerwear && (
                  <G transform="translate(0, 22)">
                    {outerwear.imageUrl && sketchImages[outerwear.imageUrl] ? (
                       <SvgImage 
                         x="5" y="-5" width="90" height="100" 
                         href={{ uri: sketchImages[outerwear.imageUrl] }} 
                         preserveAspectRatio="xMidYMid meet"
                       />
                    ) : (
                      <>
                        <Path
                          d={getGarmentPath(outerwear)}
                          fill={getHex(outerwear.color)}
                          opacity={getMaterialPattern(outerwear.material, getHex(outerwear.color), isDark).fillOpacity * 0.9}
                        />
                        {getMaterialPattern(outerwear.material, getHex(outerwear.color), isDark).patternId && (
                          <Path
                            d={getGarmentPath(outerwear)}
                            fill={`url(#${getMaterialPattern(outerwear.material, getHex(outerwear.color), isDark).patternId})`}
                          />
                        )}
                        <Path
                          d={getGarmentPath(outerwear)}
                          fill="none"
                          stroke={lineColor}
                          strokeWidth="1.4"
                          strokeLinecap="round"
                        />
                      </>
                    )}
                  </G>
                )}

                {/* BOTTOMS */}
                {bottom && (
                  <G transform="translate(0, 120)">
                    {bottom.imageUrl && sketchImages[bottom.imageUrl] ? (
                       <SvgImage 
                         x="15" y="-10" width="70" height="130" 
                         href={{ uri: sketchImages[bottom.imageUrl] }} 
                         preserveAspectRatio="xMidYMid meet"
                       />
                    ) : (
                      <>
                        <Path
                          d={getGarmentPath(bottom)}
                          fill={getHex(bottom.color)}
                          opacity={getMaterialPattern(bottom.material, getHex(bottom.color), isDark).fillOpacity}
                        />
                        {getMaterialPattern(bottom.material, getHex(bottom.color), isDark).patternId && (
                          <Path
                            d={getGarmentPath(bottom)}
                            fill={`url(#${getMaterialPattern(bottom.material, getHex(bottom.color), isDark).patternId})`}
                          />
                        )}
                        <Path
                          d={getGarmentPath(bottom)}
                          fill="none"
                          stroke={lineColor}
                          strokeWidth="1.2"
                          strokeLinecap="round"
                        />
                      </>
                    )}
                  </G>
                )}
              </>
            )}

            {/* SHOES */}
            {shoes && (
              <G transform="translate(0, 355)">
                {shoes.imageUrl && sketchImages[shoes.imageUrl] ? (
                   <SvgImage 
                     x="20" y="-15" width="60" height="40" 
                     href={{ uri: sketchImages[shoes.imageUrl] }} 
                     preserveAspectRatio="xMidYMid meet"
                   />
                ) : (
                  <>
                    <Path
                      d={getGarmentPath(shoes)}
                      fill={getHex(shoes.color)}
                      opacity={0.5}
                    />
                    <Path
                      d={getGarmentPath(shoes)}
                      fill="none"
                      stroke={lineColor}
                      strokeWidth="1.1"
                      strokeLinecap="round"
                    />
                  </>
                )}
              </G>
            )}
          </Svg>
        </Animated.View>

        {/* Editorial Info Grid */}
        <View style={[styles.infoGrid, { borderTopColor: fullTheme.colors.border }]}>
          <View style={styles.infoCol}>
            <Text style={[styles.infoLabel, { color: fullTheme.colors.textSecondary }]}>ATELIER</Text>
            <Text style={[styles.infoValue, { color: fullTheme.colors.text }]}>SKETCH NO. {String(pieces.length).padStart(2, '0')}</Text>
          </View>
          <View style={styles.infoCol}>
            <Text style={[styles.infoLabel, { color: fullTheme.colors.textSecondary }]}>COMPOSITION</Text>
            <Text style={[styles.infoValue, { color: fullTheme.colors.text }]}>
              {pieces.filter(p => p.material).length > 0 
                ? pieces.filter(p => p.material).map(p => p.material?.split(' ')[0]).join(' / ').toUpperCase()
                : 'MIXED'}
            </Text>
          </View>
        </View>
      </LinearGradient>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { width: '100%', padding: SPACING.l, alignItems: 'center' },
  canvas: {
    width: width * 0.85,
    height: 520,
    borderRadius: 2,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.05)',
    padding: SPACING.l,
    justifyContent: 'space-between',
    alignItems: 'center',
    position: 'relative',
  },
  cornerTL: { position: 'absolute', top: 10, left: 10, width: 28, height: 28, borderLeftWidth: 0.5, borderTopWidth: 0.5, opacity: 0.5 },
  cornerBR: { position: 'absolute', bottom: 10, right: 10, width: 28, height: 28, borderRightWidth: 0.5, borderBottomWidth: 0.5, opacity: 0.5 },
  sketchContainer: { flex: 1, width: '100%', alignItems: 'center', justifyContent: 'center' },
  infoGrid: { width: '100%', flexDirection: 'row', paddingTop: SPACING.m, borderTopWidth: 0.5 },
  infoCol: { flex: 1 },
  infoLabel: { fontSize: 8, fontFamily: TYPOGRAPHY.sans, letterSpacing: 2, fontWeight: '600', marginBottom: 4, textTransform: 'uppercase' },
  infoValue: { fontSize: 10, fontFamily: TYPOGRAPHY.serif, letterSpacing: 0.8, textTransform: 'uppercase' },
});
