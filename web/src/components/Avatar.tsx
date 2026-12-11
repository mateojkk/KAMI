import { getAvatarVariant, hashSeed } from "../lib/identity";

interface AvatarProps {
  address: string;
  size?: number;
}

/** Deterministic generated avatar: a mirrored identicon from the address hash, in greys. */
export function Avatar({ address, size = 32 }: AvatarProps) {
  const seed = hashSeed(`${address.toLowerCase() || "payhold"}#${getAvatarVariant(address)}`);
  const shades = ["#e8e8e8", "#d4d4d4", "#bdbdbd", "#8c8c8c"];
  const darks = ["#171717", "#2b2b2b", "#3d3d3d", "#545454"];
  const onDark = ((seed >> 3) & 1) === 1;
  const bg = onDark ? darks[seed % darks.length] : shades[seed % shades.length];
  const fg = onDark ? shades[(seed >> 5) % shades.length] : darks[(seed >> 5) % darks.length];

  const cells: Array<{ x: number; y: number }> = [];
  for (let y = 0; y < 5; y++) {
    for (let x = 0; x < 3; x++) {
      const bit = (seed >> (x * 5 + y + 4)) & 1;
      if (bit) {
        cells.push({ x, y });
        if (x < 2) cells.push({ x: 4 - x, y });
      }
    }
  }

  return (
    <svg
      className="avatar"
      width={size}
      height={size}
      viewBox="0 0 5 5"
      role="img"
      aria-label={`Generated avatar for ${address}`}
    >
      <rect width="5" height="5" fill={bg} />
      {cells.map((cell) => (
        <rect key={`${cell.x}-${cell.y}`} x={cell.x} y={cell.y} width="1" height="1" fill={fg} />
      ))}
    </svg>
  );
}
