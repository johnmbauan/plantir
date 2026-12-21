import {
  Badge,
  createTheme,
  defaultVariantColorsResolver,
  InputWrapper,
  Modal,
  parseThemeColor,
  type MantineColorsTuple,
  type VariantColorsResolver,
} from "@mantine/core";

/** The shades of a colour in src/styles/tokens.css, in the order Mantine numbers them from 0 to 9. */
const COLOR_SHADES = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900] as const;

/** Builds the ten shades Mantine needs from a colour in src/styles/tokens.css. */
export function buildColorRamp(colorName: string): MantineColorsTuple {
  return COLOR_SHADES.map((shade) => `var(--${colorName}-${shade})`) as unknown as MantineColorsTuple;
}

/**
 * Gets the colours of a button, badge or alert.
 * Mantine tints the "light" and "subtle" variants with see-through colour, on which our soft text shades
 * are too faint. This gives them the flat pale shades of the same ramp instead.
 */
export const getVariantColors: VariantColorsResolver = (input) => {
  const defaultColors = defaultVariantColorsResolver(input);
  const { isThemeColor, color, shade } = parseThemeColor({
    color: input.color,
    theme: input.theme,
  });
  if (!isThemeColor || shade !== undefined) return defaultColors;

  if (input.variant === "light") {
    return {
      ...defaultColors,
      background: `var(--mantine-color-${color}-1)`,
      hover: `var(--mantine-color-${color}-2)`,
      color: `var(--mantine-color-${color}-8)`,
    };
  }
  if (input.variant === "subtle") {
    return { ...defaultColors, hover: `var(--mantine-color-${color}-1)` };
  }
  return defaultColors;
};

/**
 * Gives Mantine's components our colours, typefaces and text sizes.
 * Mantine's own colour names point to the ramp with the same meaning, so `color="blue"` is water.
 */
export const theme = createTheme({
  primaryColor: "green",
  primaryShade: 7,
  black: "var(--ink)",
  white: "var(--surface)",
  colors: {
    green: buildColorRamp("green"),
    blue: buildColorRamp("water"),
    orange: buildColorRamp("terracotta"),
    yellow: buildColorRamp("terracotta"),
    red: buildColorRamp("danger"),
    gray: buildColorRamp("stone"),
  },
  variantColorResolver: getVariantColors,
  // Cards lie flat on the page. Only menus and pop-ups, which use "md" and above, float.
  shadows: {
    xs: "none",
    sm: "none",
    md: "var(--shadow-floating)",
    lg: "var(--shadow-floating)",
    xl: "var(--shadow-floating)",
  },
  fontFamily: "var(--font-body)",
  fontSizes: {
    xs: "var(--text-small)",
    sm: "var(--text-body)",
    md: "var(--text-body)",
    lg: "var(--text-large)",
    xl: "var(--text-title)",
  },
  headings: {
    fontFamily: "var(--font-heading)",
    fontWeight: "650",
    textWrap: "balance",
    sizes: {
      h1: { fontSize: "var(--text-display)", lineHeight: "1.1" },
      h2: { fontSize: "var(--text-heading)", lineHeight: "1.2" },
      h3: { fontSize: "var(--text-title)", lineHeight: "1.3" },
      h4: { fontSize: "var(--text-large)", lineHeight: "1.35" },
      h5: { fontSize: "var(--text-body)", lineHeight: "1.4" },
      h6: { fontSize: "var(--text-body)", lineHeight: "1.4" },
    },
  },
  components: {
    Modal: Modal.extend({
      defaultProps: { overlayProps: { color: "var(--ink)", backgroundOpacity: 0.4 } },
      styles: {
        title: {
          fontFamily: "var(--font-heading)",
          fontSize: "var(--text-title)",
          fontWeight: 650,
          lineHeight: 1.3,
        },
      },
    }),
    Badge: Badge.extend({
      styles: { root: { textTransform: "none", letterSpacing: 0, fontWeight: 600 } },
      vars: () => ({
        root: {
          "--badge-fz": "var(--text-small)",
          "--badge-height": "1.5rem",
          "--badge-padding-x": "0.625rem",
        },
      }),
    }),
    // Mantine makes help and error texts two pixels smaller than the field, which can fall below 14.
    InputWrapper: InputWrapper.extend({
      vars: () => ({
        label: {},
        required: {},
        description: { "--input-description-size": "var(--text-small)" },
        error: { "--input-error-size": "var(--text-small)" },
      }),
    }),
  },
});
