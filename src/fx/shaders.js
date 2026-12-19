// The page's one shader: a soft light at the top and a little snow, pushed aside by the pointer.

export const SKY = `
precision mediump float;
uniform vec2 u_res;
uniform float u_time;
uniform float u_ratio;
uniform float u_scroll;
uniform vec2 u_pointer;
uniform vec3 u_glow;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 345.45));
  p += dot(p, p + 34.345);
  return fract(p.x * p.y);
}

// One depth of snow: at most one flake in each square, cell CSS pixels wide.
float flakes(vec2 p, float cell, float fall, float radius, float seed) {
  p.y += u_time * fall;
  p.x += sin(u_time * 0.25 + p.y / cell * 1.7 + seed) * radius * 5.0;
  vec2 id = floor(p / cell);
  if (hash(id + seed) < 0.6) return 0.0;
  vec2 centre = (id + 0.2 + 0.6 * vec2(hash(id + seed + 3.1), hash(id + seed + 7.7))) * cell;
  return smoothstep(radius + 0.8, radius - 0.6, length(p - centre));
}

void main() {
  vec2 frag = gl_FragCoord.xy;
  vec2 p = frag / u_ratio;
  vec2 size = u_res / u_ratio;
  vec3 col = vec3(0.027, 0.035, 0.059);

  vec2 q = vec2((p.x - size.x * 0.5) / max(size.x * 0.46, 420.0), (size.y - p.y + u_scroll * 0.6) / 520.0);
  col += u_glow * 0.3 * exp(-dot(q, q) * 1.6);

  vec2 away = p - u_pointer;
  p -= away / max(length(away), 1.0) * 26.0 * exp(-dot(away, away) / 12000.0);
  float snow = flakes(p - vec2(0.0, u_scroll * 0.08), 96.0, 12.0, 0.7, 1.0) * 0.22
             + flakes(p - vec2(0.0, u_scroll * 0.16), 150.0, 22.0, 1.2, 9.0) * 0.3
             + flakes(p - vec2(0.0, u_scroll * 0.26), 260.0, 36.0, 1.9, 23.0) * 0.36;
  col += vec3(0.82, 0.87, 1.0) * snow;

  // Keeps the soft light from banding.
  col += (hash(frag) - 0.5) / 255.0;
  gl_FragColor = vec4(col, 1.0);
}
`;
