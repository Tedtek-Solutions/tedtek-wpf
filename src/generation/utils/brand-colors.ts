const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;

export function resolveBrandColor(
  value: string | undefined,
  fallback: string,
): string {
  if (value && HEX_COLOR_PATTERN.test(value)) {
    return value;
  }

  return HEX_COLOR_PATTERN.test(fallback)
    ? fallback
    : '#ffffff';
}

function toLinear(channel: number): number {
  const value = channel / 255;

  return value <= 0.04045
    ? value / 12.92
    : Math.pow((value + 0.055) / 1.055, 2.4);
}

export function getRelativeLuminance(
  color: string,
): number {
  const hex = resolveBrandColor(color, '#ffffff');

  const red = toLinear(
    parseInt(hex.slice(1, 3), 16),
  );

  const green = toLinear(
    parseInt(hex.slice(3, 5), 16),
  );

  const blue = toLinear(
    parseInt(hex.slice(5, 7), 16),
  );

  return (
    0.2126 * red +
    0.7152 * green +
    0.0722 * blue
  );
}

export function getReadableTextColor(
  color: string,
): '#000000' | '#ffffff' {
  const luminance = getRelativeLuminance(color);

  const whiteContrast =
    1.05 / (luminance + 0.05);

  const blackContrast =
    (luminance + 0.05) / 0.05;

  return whiteContrast >= blackContrast
    ? '#ffffff'
    : '#000000';
}