import React from 'react';
import {StyleProp, StyleSheet, Text, View, ViewStyle} from 'react-native';
import {BadgePercent} from 'lucide-react-native';
import {colors, scale} from '../../theme';

interface DiscountBadgeProps {
  label?: string;
  style?: StyleProp<ViewStyle>;
  size?: 'sm' | 'md';
}

export const DiscountBadge: React.FC<DiscountBadgeProps> = ({
  label,
  style,
  size = 'sm',
}) => {
  if (!label) return null;
  const small = size === 'sm';
  return (
    <View
      pointerEvents="none"
      style={[styles.wrap, styles.shadow, style]}>
      <View style={[styles.badge, small ? styles.badgeSm : styles.badgeMd]}>
        <BadgePercent
          size={scale(small ? 10 : 12)}
          color={colors.accentDark}
          strokeWidth={2.3}
        />
        <Text
          style={[styles.text, small ? styles.textSm : styles.textMd]}
          numberOfLines={1}>
          {label}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    alignSelf: 'flex-start',
    maxWidth: '72%',
  },
  shadow: {
    // shadowColor: colors.shadow,
    // shadowOffset: {width: 0, height: 1},
    // shadowOpacity: 0.1,
    // shadowRadius: 3,
    // elevation: 2,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(3),
    borderRadius: scale(999),
    borderWidth: 1,
    borderColor: '#F0D39A',
    backgroundColor: colors.accentLight,
  },
  badgeSm: {
    paddingHorizontal: scale(5),
    paddingVertical: scale(3),
  },
  badgeMd: {
    paddingHorizontal: scale(11),
    paddingVertical: scale(2),
  },
  text: {
    color: '#75450B',
    fontWeight: '700',
    letterSpacing: 0.05,
  },
  textSm: {
    fontSize: scale(9.5),
  },
  textMd: {
    fontSize: scale(11.5),
  },
});

export default DiscountBadge;
