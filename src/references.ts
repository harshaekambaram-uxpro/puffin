export const references = [...'HOANSRnoaegp'];

type Metrics = { width: number; weight: number; xHeight: number; slant: number; contrast: number; roundness: number };

// Draw in a 540 × 720 design space. Transform every anchor and control into
// absolute font units so the editor can manipulate the outlines directly.
export function referencePath(char: string, style: Metrics) {
  if (!references.includes(char)) return;
  const lower = char === char.toLowerCase();
  const top = lower ? 350 - style.xHeight * 1.8 : 100;
  const width = (410 + style.width * 2.5) * (lower ? .94 : 1);
  const shear = Math.tan(style.slant * Math.PI / 180);
  const t = 48 + style.weight * .96;
  const h = t * (1 - style.contrast * .003);
  const k = .48 + style.roundness * .0011;
  const point = (x: number, y: number) => {
    const py = y > 720 ? 820 + (y - 720) * (char === "g" ? 2/3 : 1) : top + y * (820 - top) / 720;
    return `${Math.round(350 + (x - 270) * width / 540 + (460 - py) * shear)} ${Math.round(py)}`;
  };
  const oval = (left: number, y: number, right: number, bottom: number) => {
    const x = (left + right)/2, mid = (y + bottom)/2;
    const a = (right - x)*k, b = (bottom - mid)*k;
    return `M${x} ${y}C${x+a} ${y} ${right} ${mid-b} ${right} ${mid}C${right} ${mid+b} ${x+a} ${bottom} ${x} ${bottom}C${x-a} ${bottom} ${left} ${mid+b} ${left} ${mid}C${left} ${mid-b} ${x-a} ${y} ${x} ${y}Z`;
  };
  const bowl = () => oval(0,0,540,720) + oval(t,h,540-t,720-h);
  const outlines: Record<string, string> = {
    H: `M0 0L${t} 0L${t} ${350-h/2}L${540-t} ${350-h/2}L${540-t} 0L540 0L540 720L${540-t} 720L${540-t} ${350+h/2}L${t} ${350+h/2}L${t} 720L0 720Z`,
    O: bowl(), o: bowl(),
    A: `M-30 720L${270-t*.58} 0L${270+t*.58} 0L570 720L${570-t*1.1} 720L${508-t*1.1} 545L${32+t*1.1} 545L${-30+t*1.1} 720ZM270 ${t*1.5}L${32+t*1.1+h*.34} ${545-h}L${508-t*1.1-h*.34} ${545-h}Z`,
    N: `M0 720L0 0L${t} 0L${540-t} ${720-t*1.92}L${540-t} 0L540 0L540 720L${540-t} 720L${t} ${t*1.92}L${t} 720Z`,
    S: `M520 179C502 56 405 0 268 0C120 0 24 78 24 202C24 ${380+h*.6} ${540-t} ${302+h*.8} ${540-t} 520C${540-t} 590 368 ${720-h} 273 ${720-h}C170 ${720-h} ${t+12} 582 ${t} 506L0 520C14 651 110 720 272 720C438 720 540 642 540 510C540 ${340-h*.6} ${24+t} ${418-h*.8} ${24+t} 196C${24+t} 128 190 ${h} 268 ${h}C353 ${h} ${510-t} 133 ${520-t} 194Z`,
    R: `M0 720L0 0L282 0C440 0 522 83 522 220C522 326 470 400 365 431L552 720L${552-t*1.22} 720L${365-t*1.18} 444L${t} 444L${t} 720ZM${t} ${h}L${t} ${444-h}L275 ${444-h}C367 ${444-h} ${522-t} 303 ${522-t} 220C${522-t} 138 370 ${h} 275 ${h}Z`,
    n: `M12 720L12 12L${12+t} 12L${12+t} 106C155 34 224 0 309 0C458 0 528 100 528 273L528 720L${528-t} 720L${528-t} 290C${528-t} 167 373 ${h} 280 ${h}C180 ${h} ${12+t} 181 ${12+t} 305L${12+t} 720Z`,
    a: `M${540-t} 12L540 12L540 720L${540-t} 720L${540-t} 620C375 686 314 720 232 720C88 720 0 577 0 360C0 144 88 0 232 0C314 0 375 34 ${540-t} 100Z` + oval(t,h,540-t,720-h),
    e: `M540 ${360+h*.4}L${t} ${360+h*.4}C${t+8} 550 181 ${720-h} 280 ${720-h}C356 ${720-h} 410 580 447 517L532 566C480 667 395 720 274 720C103 720 0 579 0 360C0 142 103 0 270 0C444 0 540 139 540 360ZM${t} ${360-h*.5}L${540-t} ${360-h*.5}C${536-t} 162 365 ${h} 270 ${h}C180 ${h} ${t+10} 175 ${t} ${360-h*.5}Z`,
    g: `M${540-t} 12L540 12L540 636C540 832 436 1020 263 1020C145 1020 63 979 15 898L101 844C138 900 190 ${1020-h} 263 ${1020-h}C374 ${1020-h} ${540-t} 818 ${540-t} 654L${540-t} 596C376 665 313 696 236 696C91 696 0 560 0 348C0 136 91 0 236 0C313 0 376 31 ${540-t} 100Z` + oval(t,h,540-t,696-h),
    p: `M0 920L0 12L${t} 12L${t} 100C165 34 226 0 308 0C452 0 540 144 540 360C540 577 452 720 308 720C226 720 165 686 ${t} 620L${t} 920Z` + oval(t,h,540-t,720-h),
  };
  return outlines[char].replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x, y) => point(+x, +y));
}
