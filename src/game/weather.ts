import type { TimeOfDay, WeatherState } from './types';

export interface AtmosphereTarget {
  topColor: string;
  midColor: string;
  horizonColor: string;
  bgColor: string;
  fogColor: string;
  fogDensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  keyColor: string;
  keyIntensity: number;
  rimColor: string;
  rimIntensity: number;
  sunDir: [number, number, number];
  starOpacity: number;
  exposure: number;
  rainIntensity: number;
  fogWispOpacity: number;
  lanternBoost: number;
}

export interface ZombieWeatherMods {
  speedMult: number;
  ambushSpeedMult: number;
  stalkSpeedMult: number;
  aggroRange: number;
  damageMult: number;
  toxicCooldown: number;
  poolDuration: number;
  weaveAmp: number;
  botSightRange: number;
}

export const WEATHER_CYCLE_ORDER: WeatherState[] = ['clear', 'fog', 'rain', 'storm'];

export const WEATHER_DISPLAY: Record<WeatherState, string> = {
  clear: 'Clear',
  fog: 'Dense Fog',
  rain: 'Rain',
  storm: 'Thunderstorm',
};

export const TIME_DISPLAY: Record<TimeOfDay, string> = {
  dawn: 'Dawn',
  day: 'Day',
  dusk: 'Dusk',
  night: 'Night',
};

export const WEATHER_BANNER: Record<WeatherState, string> = {
  clear: 'CLEAR SKIES — Visibility restored',
  fog: 'DENSE FOG — Zombies stalking from the mist',
  rain: 'HEAVY RAIN — Horde frenzied · Slick ground',
  storm: 'THUNDERSTORM — Night surge! Lightning empowers horde',
};

/** Computes sky, lighting, fog density, and rain intensity for a given map, time-of-day, and weather. */
export function resolveAtmosphere(
  mapId: 'city' | 'forest',
  timeOfDay: TimeOfDay,
  weather: WeatherState,
): AtmosphereTarget {
  const isForest = mapId === 'forest';

  // Base time-of-day lighting & sky palettes
  const timePalettes: Record<
    TimeOfDay,
    {
      top: string;
      mid: string;
      horizon: string;
      hemiSky: string;
      hemiGround: string;
      hemiI: number;
      keyCol: string;
      keyI: number;
      rimCol: string;
      rimI: number;
      sun: [number, number, number];
      stars: number;
      exposure: number;
      lantern: number;
    }
  > = {
    dawn: {
      top: isForest ? '#162f34' : '#1b2b48',
      mid: isForest ? '#3a5753' : '#4a4e69',
      horizon: isForest ? '#d6a47a' : '#e09b7c',
      hemiSky: '#c7d9f8',
      hemiGround: '#3d3024',
      hemiI: 0.95,
      keyCol: '#ffd1a3',
      keyI: 2.05,
      rimCol: '#93c5fd',
      rimI: 0.72,
      sun: [0.85, 0.24, -0.45],
      stars: 0.12,
      exposure: 1.18,
      lantern: 1.0,
    },
    day: {
      top: isForest ? '#1d4d6b' : '#215487',
      mid: isForest ? '#4c808f' : '#5f8cb5',
      horizon: isForest ? '#9db9aa' : '#b7c7d9',
      hemiSky: '#dbeafe',
      hemiGround: isForest ? '#334229' : '#47433c',
      hemiI: 1.15,
      keyCol: '#fff4dc',
      keyI: 2.45,
      rimCol: '#bae6fd',
      rimI: 0.65,
      sun: [0.42, 0.84, -0.35],
      stars: 0.0,
      exposure: 1.12,
      lantern: 0.45,
    },
    dusk: {
      top: isForest ? '#081b1a' : '#091124',
      mid: isForest ? '#1a3830' : '#1b2747',
      horizon: isForest ? '#524b3a' : '#5c3834',
      hemiSky: isForest ? '#7ea8a0' : '#8cb8ff',
      hemiGround: isForest ? '#1f2618' : '#2b2018',
      hemiI: 0.85,
      keyCol: '#ffdfb0',
      keyI: 1.95,
      rimCol: isForest ? '#5eead4' : '#60a5fa',
      rimI: 0.9,
      sun: [-0.72, 0.26, -0.64],
      stars: 0.52,
      exposure: 1.18,
      lantern: 1.15,
    },
    night: {
      top: isForest ? '#030b0a' : '#040814',
      mid: isForest ? '#091b18' : '#0c162b',
      horizon: isForest ? '#132722' : '#18243b',
      hemiSky: isForest ? '#3b6a64' : '#476ca8',
      hemiGround: '#101417',
      hemiI: 0.48,
      keyCol: '#a5c4f0',
      keyI: 0.85,
      rimCol: isForest ? '#34d399' : '#38bdf8',
      rimI: 0.62,
      sun: [-0.35, 0.62, 0.7],
      stars: 0.92,
      exposure: 1.14,
      lantern: 1.65,
    },
  };

  const base = timePalettes[timeOfDay];

  if (weather === 'clear') {
    return {
      topColor: base.top,
      midColor: base.mid,
      horizonColor: base.horizon,
      bgColor: base.mid,
      fogColor: base.horizon,
      fogDensity: isForest ? 0.0145 : 0.012,
      hemiSky: base.hemiSky,
      hemiGround: base.hemiGround,
      hemiIntensity: base.hemiI,
      keyColor: base.keyCol,
      keyIntensity: base.keyI,
      rimColor: base.rimCol,
      rimIntensity: base.rimI,
      sunDir: base.sun,
      starOpacity: base.stars,
      exposure: base.exposure,
      rainIntensity: 0,
      fogWispOpacity: timeOfDay === 'night' ? 0.14 : 0.04,
      lanternBoost: base.lantern,
    };
  }

  if (weather === 'fog') {
    const isDark = timeOfDay === 'night' || timeOfDay === 'dusk';
    const fogHex = isForest
      ? isDark ? '#2a3c36' : '#8ea39b'
      : isDark ? '#2c3747' : '#96a3b3';
    return {
      topColor: isDark ? '#141d22' : '#586775',
      midColor: isDark ? '#233034' : '#7a8a99',
      horizonColor: fogHex,
      bgColor: fogHex,
      fogColor: fogHex,
      fogDensity: isForest ? 0.056 : 0.049, // Dense visibility-cutting mist
      hemiSky: isDark ? '#647d82' : '#cbd5e1',
      hemiGround: '#1e2426',
      hemiIntensity: base.hemiI * 0.88,
      keyColor: isDark ? '#94a3b8' : '#e2e8f0',
      keyIntensity: base.keyI * 0.42,
      rimColor: '#94a3b8',
      rimIntensity: base.rimI * 0.5,
      sunDir: base.sun,
      starOpacity: base.stars * 0.1,
      exposure: 1.06,
      rainIntensity: 0,
      fogWispOpacity: 0.58,
      lanternBoost: Math.max(base.lantern, 1.55),
    };
  }

  if (weather === 'rain') {
    const isDark = timeOfDay === 'night';
    return {
      topColor: isDark ? '#050912' : '#1e293b',
      midColor: isDark ? '#0f172a' : '#334155',
      horizonColor: isForest ? (isDark ? '#172924' : '#4a5f58') : (isDark ? '#1c2638' : '#475569'),
      bgColor: isForest ? (isDark ? '#0d1b18' : '#2e3e3a') : (isDark ? '#0d1524' : '#334155'),
      fogColor: isForest ? (isDark ? '#172924' : '#4a5f58') : (isDark ? '#1c2638' : '#475569'),
      fogDensity: isForest ? 0.029 : 0.025,
      hemiSky: '#7c96b8',
      hemiGround: '#171d24',
      hemiIntensity: base.hemiI * 0.72,
      keyColor: '#cbd5e1',
      keyIntensity: base.keyI * 0.48,
      rimColor: '#7dd3fc',
      rimIntensity: base.rimI * 0.85,
      sunDir: base.sun,
      starOpacity: 0,
      exposure: 1.08,
      rainIntensity: 0.65,
      fogWispOpacity: 0.24,
      lanternBoost: Math.max(base.lantern, 1.45),
    };
  }

  // weather === 'storm' (Nighttime thunderstorm — low visibility, dramatic flashes)
  return {
    topColor: isForest ? '#020608' : '#03060f',
    midColor: isForest ? '#081716' : '#0a1224',
    horizonColor: isForest ? '#132726' : '#17223a',
    bgColor: isForest ? '#071414' : '#080f1e',
    fogColor: isForest ? '#112224' : '#141e33',
    fogDensity: isForest ? 0.044 : 0.041,
    hemiSky: '#3f5b8a',
    hemiGround: '#0a0f14',
    hemiIntensity: 0.38,
    keyColor: '#93c5fd',
    keyIntensity: 0.58,
    rimColor: '#60a5fa',
    rimIntensity: 0.78,
    sunDir: [-0.2, 0.72, 0.65],
    starOpacity: 0,
    exposure: 1.05,
    rainIntensity: 1.0,
    fogWispOpacity: 0.4,
    lanternBoost: 1.85,
  };
}

/** Computes how active weather + time-of-day alters zombie combat behavior & sightlines. */
export function resolveZombieWeatherMods(
  weather: WeatherState,
  timeOfDay: TimeOfDay,
  stormSurgeActive: boolean,
): ZombieWeatherMods {
  const nightBonus = timeOfDay === 'night' ? 0.1 : 0;

  if (weather === 'fog') {
    return {
      speedMult: 0.96 + nightBonus,
      ambushSpeedMult: 1.24 + nightBonus, // Lunge fast once player enters mist ambush range
      stalkSpeedMult: 0.62, // Creep slowly out of dense fog beyond aggro range
      aggroRange: 12.0,
      damageMult: 1.08 + nightBonus * 0.5,
      toxicCooldown: 2.5,
      poolDuration: 4.5,
      weaveAmp: 0.18,
      botSightRange: 15.0,
    };
  }

  if (weather === 'rain') {
    return {
      speedMult: 1.12 + nightBonus,
      ambushSpeedMult: 1.12 + nightBonus,
      stalkSpeedMult: 1.0,
      aggroRange: 99,
      damageMult: 1.0 + nightBonus * 0.5,
      toxicCooldown: 1.95, // Rain accelerates toxic spitters
      poolDuration: 6.2, // Wet ground spreads & sustains acid pools
      weaveAmp: 0.32,
      botSightRange: 19.0,
    };
  }

  if (weather === 'storm') {
    const surge = stormSurgeActive ? 0.32 : 0;
    return {
      speedMult: 1.24 + nightBonus + surge, // Thunderstorms energize the horde
      ambushSpeedMult: 1.24 + nightBonus + surge,
      stalkSpeedMult: 1.1,
      aggroRange: 99,
      damageMult: 1.18 + nightBonus * 0.5,
      toxicCooldown: 1.75,
      poolDuration: 6.6,
      weaveAmp: 0.42,
      botSightRange: 16.0,
    };
  }

  return {
    speedMult: 1.0 + nightBonus,
    ambushSpeedMult: 1.0 + nightBonus,
    stalkSpeedMult: 1.0,
    aggroRange: 99,
    damageMult: 1.0 + nightBonus * 0.5,
    toxicCooldown: 2.6,
    poolDuration: 4.5,
    weaveAmp: 0,
    botSightRange: 22.0,
  };
}
