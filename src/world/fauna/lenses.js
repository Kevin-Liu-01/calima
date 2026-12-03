/**
 * THE ACCEPTED FRAMES' LENSES (FA4; rule 19): where each accepted frame's camera stood and looked in the filmed run at
 * 4c14e00 (its position and vertical fov as filmed; its forward from the frame's own bearing and pitch, or to its target),
 * at 16:9. Fauna homes keep out of them (./spawns.js) and tools/world/fauna-rows.mjs checks every animal's swept volume
 * against them. Engine frame, metres. `studio`: a flat-lit frame where the world is hidden. Data only.
 */
export const LENSES = Object.freeze([
  { id: 'F02', hour: 18.25, studio: false, p: [-225.33, 2.41, 337.13], f: [-0.976, -0.07, 0.207], fov: 55 },
  { id: 'F03', hour: 16.5, studio: false, p: [-167.99, 7.12, 210.81], f: [0.104, -0.07, -0.992], fov: 55 },
  { id: 'F05', hour: 19.6, studio: false, p: [-190.2, 10.94, 353.34], f: [-0.974, -0.017, -0.225], fov: 55 },
  { id: 'F08', hour: 13.0, studio: true, p: [-164, 5.37, 262.5], f: [0.0, 0.0, -1.0], fov: 40 },
  { id: 'F09', hour: 13.0, studio: true, p: [-161.5, 5.37, 260], f: [-1.0, 0.0, 0.0], fov: 42.1048638135719 },
  { id: 'F10', hour: 13.0, studio: true, p: [-164, 5.37, 257.5], f: [0.0, 0.0, 1.0], fov: 42.09325296413652 },
  { id: 'F11', hour: 13.0, studio: true, p: [-163.98, 5.81, 260.92], f: [-0.021, 0.15, -0.988], fov: 30 },
  { id: 'F13', hour: 13.0, studio: true, p: [-163.18, 5.81, 260.12], f: [-0.976, 0.167, -0.143], fov: 30 },
  { id: 'F14', hour: 13.0, studio: false, p: [-319.8, 1.73, 263.55], f: [0.907, 0.0, 0.422], fov: 40 },
  { id: 'F15', hour: 13.0, studio: false, p: [-320.15, 1.73, 267.31], f: [0.913, 0.0, 0.409], fov: 45 },
  { id: 'F16', hour: 17.75, studio: false, p: [-319.37, 2.03, 267.37], f: [0.705, -0.086, -0.705], fov: 42 },
  { id: 'F18', hour: 17.75, studio: false, p: [-318.47, 1.64, 263.99], f: [0.864, 0.055, 0.501], fov: 42 },
  { id: 'F19', hour: 17.75, studio: false, p: [-319.77, 1.83, 267.69], f: [0.717, -0.025, -0.697], fov: 45 },
  { id: 'F20', hour: 17.5, studio: false, p: [-285.29, 2.62, 249.54], f: [0.125, -0.169, -0.978], fov: 43.82421529310477 },
  { id: 'F23-plumb', hour: 16.5, studio: false, p: [-162.1, 6.17, 255.92], f: [-0.205, -0.011, 0.979], fov: 43.81415256891832 },
  { id: 'F24', hour: 17.5, studio: false, p: [-212.75, 7.11, 228.68], f: [-0.865, -0.035, 0.5], fov: 44.002128325495036 },
]);
