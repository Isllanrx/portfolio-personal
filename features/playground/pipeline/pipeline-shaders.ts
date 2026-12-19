const morph = `
attribute vec3 aStart;
attribute float aDelay;
attribute float aRejected;
uniform float uProgress;
uniform float uSize;
uniform float uPixelRatio;
float easeOutExpo(float t) {
  return t >= 1.0 ? 1.0 : 1.0 - pow(2.0, -10.0 * t);
}
float morphEase() {
  return easeOutExpo(clamp((uProgress - aDelay) / 0.65, 0.0, 1.0));
}
vec3 morphPosition(float eased) {
  vec3 fallen = vec3(aStart.x * 0.55, -1.5 - aDelay, aStart.z * 0.55);
  return mix(aStart, mix(position, fallen, aRejected), eased);
}
`

export const vertexShader = `
${morph}
varying float vMix;
varying float vAlpha;
varying float vRejected;
void main() {
  float eased = morphEase();
  vec4 mvPosition = modelViewMatrix * vec4(morphPosition(eased), 1.0);
  gl_Position = projectionMatrix * mvPosition;
  gl_PointSize = uSize * uPixelRatio * (4.0 / -mvPosition.z);
  vMix = clamp(position.y * 0.5 + 0.5, 0.0, 1.0);
  vAlpha = mix(1.0, (1.0 - eased) * 0.7, aRejected);
  vRejected = aRejected;
}
`

export const fragmentShader = `
uniform vec3 uLow;
uniform vec3 uHigh;
uniform vec3 uReject;
uniform float uOpacity;
varying float vMix;
varying float vAlpha;
varying float vRejected;
void main() {
  vec2 offset = gl_PointCoord - 0.5;
  float distanceSq = dot(offset, offset);
  if (distanceSq > 0.25) discard;
  float falloff = smoothstep(0.25, 0.03, distanceSq);
  vec3 color = mix(mix(uLow, uHigh, vMix), uReject, vRejected);
  gl_FragColor = vec4(color, falloff * uOpacity * vAlpha);
  #include <colorspace_fragment>
}
`

export const shadowVertexShader = `
${morph}
varying float vAlpha;
void main() {
  float eased = morphEase();
  vec3 lifted = morphPosition(eased);
  vec4 mvPosition = modelViewMatrix * vec4(lifted.x, -0.995, lifted.z, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  gl_PointSize = uSize * uPixelRatio * (4.0 / -mvPosition.z);
  vAlpha = eased * (1.0 - aRejected);
}
`

export const shadowFragmentShader = `
uniform vec3 uColor;
uniform float uOpacity;
varying float vAlpha;
void main() {
  vec2 offset = gl_PointCoord - 0.5;
  float distanceSq = dot(offset, offset);
  if (distanceSq > 0.25) discard;
  gl_FragColor = vec4(uColor, smoothstep(0.25, 0.0, distanceSq) * uOpacity * vAlpha);
  #include <colorspace_fragment>
}
`
