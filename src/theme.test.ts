import { readFileSync } from "node:fs";
import { DEFAULT_THEME, defaultVariantColorsResolver, mergeMantineTheme } from "@mantine/core";
import { describe, expect, it } from "vitest";
import { buildColorRamp, getVariantColors, theme } from "./theme";

const TOKENS = new Map(
  [...readFileSync("src/styles/tokens.css", "utf8").matchAll(/^\s*(--[\w-]+):\s*([^;]+);/gm)].map(
    ([, name, value]) => [name, value] as const,
  ),
);

/** Reads the value of a token, and fails the test when it does not exist. */
function readToken(name: string): string {
  const value = TOKENS.get(name);
  if (!value) throw new Error(`${name} is not defined in tokens.css`);
  return value;
}

/** Works out the WCAG relative luminance of a colour written as #rrggbb. */
function getLuminance(hexColor: string): number {
  const [red, green, blue] = [1, 3, 5].map((start) => {
    const channel = parseInt(hexColor.slice(start, start + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

/** Works out the WCAG contrast ratio between two tokens. */
function getContrast(textToken: string, backgroundToken: string): number {
  const luminances = [textToken, backgroundToken].map((token) => getLuminance(readToken(token)));
  return (Math.max(...luminances) + 0.05) / (Math.min(...luminances) + 0.05);
}

describe("buildColorRamp", () => {
  it("points to the ten shades of a colour, from palest to darkest", () => {
    const ramp = buildColorRamp("water");

    expect(ramp).toHaveLength(10);
    expect(ramp[0]).toBe("var(--water-50)");
    expect(ramp[7]).toBe("var(--water-700)");
    expect(ramp[9]).toBe("var(--water-900)");
  });
});

describe("getVariantColors", () => {
  const fullTheme = mergeMantineTheme(DEFAULT_THEME, theme);

  it("gives a light variant the flat pale shades with a darker text", () => {
    expect(getVariantColors({ variant: "light", color: "blue", theme: fullTheme })).toMatchObject({
      background: "var(--mantine-color-blue-1)",
      hover: "var(--mantine-color-blue-2)",
      color: "var(--mantine-color-blue-8)",
    });
  });

  it("gives a subtle variant a flat background on hover only", () => {
    expect(getVariantColors({ variant: "subtle", color: "red", theme: fullTheme })).toMatchObject({
      background: "transparent",
      hover: "var(--mantine-color-red-1)",
    });
  });

  it.each([
    ["another variant", "filled", "green"],
    ["a colour with a fixed shade", "light", "green.3"],
    ["a colour from outside the theme", "light", "var(--ink)"],
  ])("leaves %s as Mantine defines it", (_case, variant, color) => {
    const input = { variant, color, theme: fullTheme };

    expect(getVariantColors(input)).toEqual(defaultVariantColorsResolver(input));
  });
});

describe("theme", () => {
  it("only uses values that tokens.css defines", () => {
    const usedTokens = [...JSON.stringify(theme).matchAll(/var\((--[\w-]+)\)/g)].map(([, name]) => name);

    expect(usedTokens.length).toBeGreaterThan(0);
    expect(usedTokens.filter((name) => !TOKENS.has(name))).toEqual([]);
  });

  it("has six text sizes, none below 14 px", () => {
    const sizesInPixels = [...TOKENS]
      .filter(([name]) => name.startsWith("--text-"))
      .map(([, value]) => parseFloat(value) * 16);

    expect(sizesInPixels).toEqual([14, 16, 18, 21, 28, 40]);
  });

  it.each([
    ["--ink", "--page"],
    ["--ink-quiet", "--page"],
    ["--stone-600", "--surface"],
    ["--green-700", "--page"],
    ["--water-700", "--page"],
    ["--terracotta-700", "--page"],
    ["--danger-700", "--page"],
    ["--green-700", "--green-100"],
    ["--green-800", "--green-100"],
    ["--green-800", "--green-200"],
    ["--water-800", "--water-100"],
    ["--terracotta-800", "--terracotta-100"],
    ["--danger-800", "--danger-100"],
    ["--stone-800", "--stone-100"],
    ["--stone-700", "--stone-200"],
    ["--water-700", "--water-100"],
    ["--terracotta-700", "--terracotta-100"],
    ["--danger-700", "--danger-100"],
    ["--ink-quiet", "--stone-200"],
    ["--terracotta-900", "--terracotta-100"],
    ["--surface", "--green-700"],
    ["--surface", "--water-700"],
    ["--surface", "--terracotta-600"],
    ["--surface", "--terracotta-700"],
    ["--surface", "--danger-700"],
  ])("keeps %s readable on %s", (textToken, backgroundToken) => {
    expect(getContrast(textToken, backgroundToken)).toBeGreaterThanOrEqual(4.5);
  });

  it.each([
    ["--green-500", "--green-100"],
    ["--water-700", "--green-100"],
    ["--ink-quiet", "--green-100"],
    ["--stone-500", "--surface"],
  ])("keeps the shape of %s visible on %s", (shapeToken, backgroundToken) => {
    expect(getContrast(shapeToken, backgroundToken)).toBeGreaterThanOrEqual(3);
  });
});
