// An equirectangular projection fitted to one area: longitude is shrunk by the cosine of the area's middle
// latitude, which at Armenia's size keeps shapes true to within a few percent.
export interface MapFrame {
  west: number;
  north: number;
  kx: number;
  scale: number;
  pad: number;
  width: number;
  height: number;
}

export function project(frame: MapFrame, [lat, lng]: [number, number]): [number, number] {
  return [frame.pad + (lng - frame.west) * frame.kx * frame.scale, frame.pad + (frame.north - lat) * frame.scale];
}

// The same point as percentages of the frame, for positioning HTML over the SVG.
export function projectPercent(frame: MapFrame, coords: [number, number]): { left: string; top: string } {
  const [x, y] = project(frame, coords);
  return { left: `${(x / frame.width) * 100}%`, top: `${(y / frame.height) * 100}%` };
}
