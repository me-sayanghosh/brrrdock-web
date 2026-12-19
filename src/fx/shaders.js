// The page's three shaders: the night sky, a frosted window and a fireplace.

const HEAD = `
precision mediump float;
uniform vec2 u_res;
uniform float u_time;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 345.45));
  p += dot(p, p + 34.345);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = p * 2.03 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}
`;

/** Northern lights, a moon, stars and snow in five depths that the pointer pushes aside. */
export const SKY = `${HEAD}
uniform vec2 u_pointer;
uniform float u_scroll;
uniform float u_snow;
uniform vec3 u_top;
uniform vec3 u_low;
uniform vec3 u_aurora;
uniform vec3 u_aurora2;

vec3 curtain(vec2 uv, float base, float seed, vec3 tint, vec3 crown) {
  float t = u_time * 0.045;
  float wave = base + (fbm(vec2(uv.x * 1.3 + seed, t)) - 0.5) * 0.34;
  float above = uv.y - wave;
  float body = smoothstep(-0.035, 0.015, above) * exp(-max(above, 0.0) * 5.2);
  float rays = 0.35 + 0.95 * pow(noise(vec2(uv.x * 26.0 + seed * 7.0 + fbm(vec2(uv.x * 3.0, t * 2.0)) * 5.0, t * 6.0)), 1.6);
  float breath = smoothstep(0.25, 0.75, fbm(vec2(uv.x * 1.1 - t * 1.7 + seed, seed)));
  return mix(tint, crown, smoothstep(0.02, 0.26, above)) * body * rays * breath;
}

void main() {
  vec2 frag = gl_FragCoord.xy;
  vec2 uv = frag / u_res;
  float unit = u_res.y;
  vec2 p = frag / unit;
  float lift = u_scroll / max(1.0, u_res.y) * 0.12;

  vec3 col = mix(u_low, u_top, smoothstep(0.05, 0.95, uv.y));

  // Stars: one chance per cell, each with its own slow blink.
  vec2 cell = floor((p + vec2(0.0, -lift * 0.4)) * 90.0);
  vec2 inside = fract((p + vec2(0.0, -lift * 0.4)) * 90.0) - 0.5;
  float chance = hash(cell);
  if (chance > 0.972) {
    vec2 offset = vec2(hash(cell + 3.1), hash(cell + 7.7)) - 0.5;
    float blink = 0.55 + 0.45 * sin(u_time * (0.6 + 2.0 * hash(cell + 1.3)) + chance * 80.0);
    col += vec3(0.85, 0.9, 1.0) * smoothstep(0.14, 0.0, length(inside - offset * 0.6)) * blink * smoothstep(0.15, 0.6, uv.y);
  }

  float aspect = u_res.x / u_res.y;
  col += curtain(uv + vec2(0.0, -lift), 0.66, 1.0, u_aurora, u_aurora2) * 0.95;
  col += curtain(uv + vec2(0.0, -lift), 0.76, 4.3, u_aurora2, u_aurora) * 0.55;
  col += curtain(uv * vec2(1.4, 1.0) + vec2(0.0, -lift), 0.55, 8.9, u_aurora, u_aurora2) * 0.4;

  // A full moon with its halo, high on the right.
  // Clear of the headline on a wide screen, tucked into the corner on a narrow one.
  vec2 moon = (aspect > 1.25 ? vec2(aspect - 0.1, 0.66) : (aspect > 0.6 ? vec2(aspect * 0.35, 0.918) : vec2(aspect * 0.66, 0.906))) + vec2(0.0, lift);
  float d = length(p - moon);
  float disc = smoothstep(0.047, 0.044, d);
  float crater = fbm((p - moon) * 70.0);
  col = mix(col, vec3(1.0, 0.96, 0.86) * (0.86 + crater * 0.22), disc);
  col += vec3(1.0, 0.9, 0.7) * exp(-max(d - 0.045, 0.0) * 16.0) * 0.22 * (1.0 - disc);

  // Snow. Near flakes are bigger, faster and out of focus.
  vec2 pointer = u_pointer / unit;
  vec2 away = p - pointer;
  float push = exp(-dot(away, away) * 90.0);
  vec2 q = p - normalize(away + 0.0001) * push * 0.045;
  float snow = 0.0;
  for (int i = 0; i < 5; i++) {
    float depth = float(i) / 4.0;
    float count = mix(34.0, 8.0, depth);
    float speed = mix(0.022, 0.085, depth);
    vec2 g = q * count;
    g.y += u_time * speed * count + u_scroll / unit * depth * count * 0.35;
    g.x += sin(u_time * 0.25 + g.y * 0.35 + float(i) * 2.0) * 0.45 + u_time * 0.08 * depth;
    vec2 id = floor(g);
    vec2 f = fract(g) - 0.5;
    float here = hash(id + float(i) * 17.0);
    if (here > 0.86) {
      vec2 at = vec2(hash(id + 2.0), hash(id + 5.0)) - 0.5;
      float radius = mix(0.055, 0.12, depth) * (0.6 + 0.6 * hash(id + 9.0));
      float soft = mix(0.035, 0.11, depth * depth);
      snow += smoothstep(radius + soft, max(0.0, radius - soft), length(f - at * 0.7)) * mix(0.7, 0.24, depth);
    }
  }
  col += vec3(0.86, 0.92, 1.0) * snow * u_snow;

  col += (hash(frag + fract(u_time)) - 0.5) / 160.0;
  gl_FragColor = vec4(col, 1.0);
}
`;

/** Ice on a window. The warmth of the pointer melts it, and it slowly freezes over again. */
export const FROST = `${HEAD}
uniform vec4 u_touch[12];

// Ridged noise, bent by more noise: the feathers frost grows in.
float feathers(vec2 p) {
  vec2 bend = vec2(fbm(p * 1.7), fbm(p * 1.7 + 8.3));
  vec2 q = p + bend * 1.35;
  float a = 1.0 - abs(noise(q * vec2(1.0, 4.2)) * 2.0 - 1.0);
  float b = 1.0 - abs(noise(q.yx * vec2(1.3, 5.0) + 21.0) * 2.0 - 1.0);
  return max(pow(a, 7.0), pow(b, 7.0));
}

void main() {
  vec2 frag = gl_FragCoord.xy;
  float unit = min(u_res.x, u_res.y);
  vec2 p = frag / unit;

  // Thick in the corners, thin along the sides, clear in the middle, as on a real window.
  vec2 near = min(frag, u_res - frag) / unit;
  float corner = smoothstep(0.62, 0.0, length(near));
  float side = smoothstep(0.17, 0.0, min(near.x, near.y));
  float creep = fbm(p * 4.0) - 0.5;
  float ice = clamp(max(corner, side) + creep * 0.7 * smoothstep(0.0, 0.3, max(corner, side)), 0.0, 1.0);

  float melt = 0.0;
  for (int i = 0; i < 12; i++) {
    vec4 t = u_touch[i];
    if (t.z <= 0.0) continue;
    float d = length(frag - t.xy) / unit;
    melt = max(melt, t.z * smoothstep(0.24, 0.04, d + (fbm(p * 14.0) - 0.5) * 0.09));
  }

  float plume = feathers(p * 6.0);
  float needles = feathers(p * 17.0 + 5.0);
  float grain = fbm(p * 42.0);
  float frost = ice * (0.08 + plume * 0.44 + needles * 0.26 + grain * 0.14);
  float mist = 0.015 + fbm(p * 3.0 + u_time * 0.01) * 0.035;
  float alpha = clamp(frost + mist, 0.0, 0.82) * (1.0 - melt * 0.96);
  float twinkle = step(0.988, hash(floor(frag / 2.0))) * ice * (0.5 + 0.5 * sin(u_time * 2.0 + hash(floor(frag / 2.0) + 4.0) * 30.0));
  alpha = clamp(alpha + twinkle * 0.55 * (1.0 - melt), 0.0, 1.0);
  vec3 tint = mix(vec3(0.7, 0.82, 1.0), vec3(0.97, 0.99, 1.0), clamp(plume + needles + twinkle, 0.0, 1.0));
  gl_FragColor = vec4(tint * alpha, alpha);
}
`;

/** A wood fire: tongues of flame, glowing logs and embers going up the chimney. */
export const FIRE = `${HEAD}
uniform float u_stoke;

void main() {
  vec2 uv = gl_FragCoord.xy / u_res;
  float aspect = u_res.x / u_res.y;
  vec2 p = vec2((uv.x - 0.5) * aspect, uv.y);
  float t = u_time;
  vec3 col = vec3(0.05, 0.015, 0.008);
  col += vec3(0.5, 0.16, 0.03) * exp(-length(p * vec2(0.9, 1.5)) * 2.2) * (0.85 + 0.15 * noise(vec2(t * 7.0, 0.0)));

  float height = 0.62 + u_stoke * 0.16;
  float half_width = min(0.5, aspect * 0.34);
  float sway = fbm(vec2(p.x * 3.0, p.y * 2.4 - t * 1.5)) - 0.5;
  float x = p.x + sway * 0.24 * smoothstep(0.1, 0.8, p.y);
  float tongues = fbm(vec2(x * 7.0, p.y * 3.2 - t * 2.6)) * 0.75 + fbm(vec2(x * 15.0, p.y * 6.0 - t * 4.4)) * 0.3;
  float envelope = 1.0 - pow(abs(x) / half_width, 2.0);
  float flame = tongues * 1.5 + envelope * 0.75 - (p.y - 0.14) / height - 0.62;
  flame *= smoothstep(0.05, 0.19, p.y) * smoothstep(-0.05, 0.3, envelope);
  flame = clamp(flame * 1.7, 0.0, 1.0);
  vec3 fire = mix(vec3(0.75, 0.09, 0.02), vec3(1.0, 0.45, 0.03), smoothstep(0.05, 0.45, flame));
  fire = mix(fire, vec3(1.0, 0.83, 0.3), smoothstep(0.45, 0.8, flame));
  fire = mix(fire, vec3(1.0, 0.97, 0.82), smoothstep(0.82, 1.0, flame));
  col = mix(col, fire, smoothstep(0.0, 0.22, flame));

  // Two crossed logs.
  for (int i = 0; i < 2; i++) {
    float side = i == 0 ? 1.0 : -1.0;
    float a = side * 0.17;
    vec2 q = p - vec2(side * 0.06, 0.13 + float(i) * 0.025);
    q = mat2(cos(a), -sin(a), sin(a), cos(a)) * q;
    vec2 size = vec2(half_width * 0.78, 0.052);
    float d = length(vec2(max(abs(q.x) - size.x + size.y, 0.0), q.y)) - size.y;
    float bark = fbm(vec2(q.x * 16.0, q.y * 70.0 + side * 5.0));
    float ember = smoothstep(0.52, 0.8, fbm(vec2(q.x * 11.0 + side, q.y * 26.0 - t * 0.35)));
    vec3 wood = mix(vec3(0.07, 0.025, 0.012), vec3(0.24, 0.1, 0.04), bark) + vec3(1.0, 0.36, 0.04) * ember * (0.55 + 0.25 * u_stoke);
    col = mix(col, wood, smoothstep(0.008, -0.004, d));
  }

  // Embers.
  for (int i = 0; i < 2; i++) {
    float layer = float(i);
    vec2 g = vec2(p.x * (16.0 + layer * 9.0), p.y * (11.0 + layer * 6.0) - t * (3.0 + layer * 1.4));
    g.x += sin(g.y * 0.9 + t) * 0.5;
    vec2 id = floor(g);
    if (hash(id + layer * 31.0) > 0.9 - u_stoke * 0.08) {
      vec2 at = vec2(hash(id + 2.0), hash(id + 3.0)) - 0.5;
      float dot_ = smoothstep(0.11, 0.0, length(fract(g) - 0.5 - at * 0.6));
      col += vec3(1.0, 0.6, 0.15) * dot_ * smoothstep(0.95, 0.3, p.y) * smoothstep(half_width * 1.2, 0.0, abs(p.x));
    }
  }
  gl_FragColor = vec4(col, 1.0);
}
`;
