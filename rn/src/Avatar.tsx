// Tondo con l'iniziale dell'account (Impostazioni e pagina Account).
import { View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { DISPLAY, Text } from "./Text";
import { useTheme } from "./theme";

export function Avatar({ name, size }: { name?: string; size: number }) {
  const t = useTheme();
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: t.accent, alignItems: "center", justifyContent: "center" }}>
      {name ? (
        <Text style={{ color: t.accentInk, fontFamily: DISPLAY, fontWeight: "700", fontSize: Math.round(size * 0.46) }}>{name.trim().charAt(0).toUpperCase()}</Text>
      ) : (
        <Svg width={size * 0.56} height={size * 0.56} viewBox="0 0 24 24">
          <Circle cx={12} cy={8} r={4} stroke={t.accentInk} strokeWidth={2} fill="none" />
          <Path d="M4 21a8 8 0 0 1 16 0" stroke={t.accentInk} strokeWidth={2} strokeLinecap="round" fill="none" />
        </Svg>
      )}
    </View>
  );
}
