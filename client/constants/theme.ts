import { Platform } from "react-native";

export const Gradients = {
  primary: ["#9333EA", "#A855F7", "#C084FC"] as const,
  primaryButton: ["#9333EA", "#A855F7"] as const,
  hero: ["#7C3AED", "#A855F7", "#C084FC"] as const,
  heroDark: ["#1A0A2E", "#2D1B69", "#1A1A2E"] as const,
  heroLight: ["#F3E8FF", "#EDE9FE", "#F5F3FF"] as const,
  warm: ["#A855F7", "#EC4899"] as const,
  accent: ["#8B5CF6", "#6366F1"] as const,
};

export const Colors = {
  light: {
    text: "#1A1A1A",
    textSecondary: "#6B7280",
    buttonText: "#FFFFFF",
    tabIconDefault: "#9CA3AF",
    tabIconSelected: "#A855F7",
    link: "#A855F7",
    primary: "#A855F7",
    primaryLight: "#E9D5FF",
    primarySubtle: "#F3E8FF",
    error: "#FF4D6A",
    success: "#22C55E",
    backgroundRoot: "#F5F5F7",
    backgroundDefault: "#FFFFFF",
    backgroundSecondary: "#F0F0F2",
    backgroundTertiary: "#E5E5EA",
    border: "#E5E5EA",
  },
  dark: {
    text: "#FFFFFF",
    textSecondary: "#B3B3B3",
    buttonText: "#FFFFFF",
    tabIconDefault: "#666666",
    tabIconSelected: "#A855F7",
    link: "#A855F7",
    primary: "#A855F7",
    primaryLight: "#3B1F6E",
    primarySubtle: "#1A0A2E",
    error: "#FF4D6A",
    success: "#22C55E",
    backgroundRoot: "#0A0A0A",
    backgroundDefault: "#141414",
    backgroundSecondary: "#1E1E1E",
    backgroundTertiary: "#2A2A2A",
    border: "#2A2A2A",
  },
};

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  "2xl": 24,
  "3xl": 32,
  "4xl": 40,
  "5xl": 48,
  inputHeight: 48,
  buttonHeight: 52,
  floatingButtonSize: 64,
};

export const BorderRadius = {
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  "2xl": 32,
  "3xl": 40,
  full: 9999,
};

export const Typography = {
  display: {
    fontSize: 32,
    lineHeight: 40,
    fontWeight: "700" as const,
    fontFamily: "Inter_700Bold",
  },
  h1: {
    fontSize: 32,
    lineHeight: 40,
    fontWeight: "700" as const,
    fontFamily: "Inter_700Bold",
  },
  h2: {
    fontSize: 28,
    lineHeight: 36,
    fontWeight: "700" as const,
    fontFamily: "Inter_700Bold",
  },
  h3: {
    fontSize: 24,
    lineHeight: 32,
    fontWeight: "600" as const,
    fontFamily: "Inter_600SemiBold",
  },
  h4: {
    fontSize: 20,
    lineHeight: 28,
    fontWeight: "600" as const,
    fontFamily: "Inter_600SemiBold",
  },
  headline: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: "600" as const,
    fontFamily: "Inter_600SemiBold",
  },
  body: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: "400" as const,
    fontFamily: "Inter_400Regular",
  },
  small: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "400" as const,
    fontFamily: "Inter_400Regular",
  },
  caption: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "400" as const,
    fontFamily: "Inter_400Regular",
  },
  link: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: "400" as const,
    fontFamily: "Inter_400Regular",
  },
};

export const Fonts = Platform.select({
  ios: {
    sans: "Inter_400Regular",
    semibold: "Inter_600SemiBold",
    bold: "Inter_700Bold",
  },
  default: {
    sans: "Inter_400Regular",
    semibold: "Inter_600SemiBold",
    bold: "Inter_700Bold",
  },
  web: {
    sans: "Inter_400Regular, system-ui, -apple-system, sans-serif",
    semibold: "Inter_600SemiBold, system-ui, -apple-system, sans-serif",
    bold: "Inter_700Bold, system-ui, -apple-system, sans-serif",
  },
});

export const Shadows = {
  small: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  medium: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
  },
  floating: {
    shadowColor: "#A855F7",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
  },
};
