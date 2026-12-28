// The slow flight behind the home screen. It circles the open middle of the Front Room, between the boulders.
export const menuCamera = (t) => ({
  x: Math.sin(t) * 10, y: 4.2, z: 21.5 + Math.cos(t) * 6,
  look: [Math.sin(t * 0.7) * 24, 3.4, -30],
});
