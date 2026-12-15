export type Point = { x: number; y: number };
export type Shape = 'rectangle' | 'ellipse';

export function bounds(start: Point, end: Point, constrain: boolean) {
  let dx = end.x - start.x, dy = end.y - start.y;
  if (constrain) {
    const size = Math.max(Math.abs(dx), Math.abs(dy));
    dx = dx < 0 ? -size : size;
    dy = dy < 0 ? -size : size;
  }
  return { x: start.x + Math.min(dx, 0), y: start.y + Math.min(dy, 0), width: Math.abs(dx), height: Math.abs(dy) };
}

export function shapePath(kind: Shape, {x, y, width, height}: ReturnType<typeof bounds>) {
  if (!width || !height) return '';
  const right = x + width, bottom = y + height;
  if (kind === 'rectangle') return `M${x} ${y}L${right} ${y}L${right} ${bottom}L${x} ${bottom}Z`;
  const cx = x + width / 2, cy = y + height / 2;
  const k = 4 / 3 * Math.tan(Math.PI / 8);
  const a = width / 2 * k, b = height / 2 * k;
  return `M${cx} ${y}C${cx+a} ${y} ${right} ${cy-b} ${right} ${cy}C${right} ${cy+b} ${cx+a} ${bottom} ${cx} ${bottom}C${cx-a} ${bottom} ${x} ${cy+b} ${x} ${cy}C${x} ${cy-b} ${cx-a} ${y} ${cx} ${y}Z`;
}

// Keep existing compound paths intact. A new drawing layer starts on its own
// line so the stored outline is still valid SVG path data.
export function addShape(path: string, shape: string) {
  return path ? `${path}\n\n${shape}` : shape;
}
export function layers(path: string) {
  return path.split(/\n\n(?=M)/);
}
