import { CP, FRONT, SIDE, SP, W } from '../sim/terrain.ts';

const f = (n: number): string => n.toFixed(5);
/** Shared by everything that stands in the light: the camera, the sun, the shadows and the mist over ground not yet opened. */
export const COMMON = `
const float SP=${f(SP)}, CP=${f(CP)}; const vec4 AREA=vec4(${f(-SIDE)},0.,${f(W + 2 * SIDE)},${f(FRONT)});
uniform vec4 uCam; uniform vec2 uLen; uniform vec3 uShade,uMid,uLight,uSun,uSkyTop,uSkyLow; uniform vec4 uMist; uniform float uTime,uGloom,uLamps;
vec2 pic(vec3 p){ return vec2(p.x,p.y*SP-p.z*CP); }
vec4 clip(vec2 q){ return vec4((q-uCam.xy)*uCam.zw,0.,1.); }
vec2 areaUv(vec2 p){ return vec2((p.x-AREA.x)/AREA.z, p.y/(uLen.x+AREA.w)); }
float hash(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
vec3 ramp(float l){ return l<.5?mix(uShade,uMid,l*2.):mix(uMid,uLight,l*2.-1.); }
`;
/** How thick the mist is over a point: solid above the line the player has reached, with a ragged moving edge. */
export const MIST = `
uniform sampler2D uNoise;
float mist(vec2 p){
  float w=p.y+34.*sin(p.x/130.+uMist.y)+20.*sin(p.x/57.);
  float n=texture(uNoise,p*vec2(.0011,.0017)+vec2(uTime*.0035,uTime*.0012)).r, m=texture(uNoise,p*vec2(.0036,.005)-vec2(uTime*.006,0.)).g;
  float k=(uMist.x-w)/150.+(n-.5)*1.3+(m-.5)*.5; float out_=smoothstep(260.,520.,abs(p.x-600.)-340.);
  return smoothstep(-.05,.8,k)*(1.-.32*smoothstep(1.,4.5,(uMist.x-w)/150.))*uMist.z*(1.-.4*out_);
}
vec3 mistCol(vec2 p){ float n=texture(uNoise,p*vec2(.002,.003)+vec2(uTime*.004,0.)).r; return mix(mix(uMid,uSkyLow,.35),uLight,.2+.6*n); }
`;
