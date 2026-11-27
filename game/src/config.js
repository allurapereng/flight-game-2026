// Island Courier: shared constants, palette and tuning. One place for every
// number the game balances on, so a tuning pass touches only this file.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const STEP = 1 / 60;

// Plane sits at one third from the left, facing right (chase view).
export const PLANE_X = 400;
export const PLANE_HALF = 14;

// Flyable band: plane nose may not leave the sky.
export const CEILING_Y = 110;
export const SEA_Y = 640;

// Sunset palette (stage 1-2) and storm palette (stage 3).
export const SKY_TOP = '#F2A541';
export const SKY_MID = '#E76F51';
export const SKY_LOW = '#2D4059';
export const STORM_TOP = '#7A5A6E';
export const STORM_MID = '#4A3B5C';
export const STORM_LOW = '#1F2A44';
export const SEA_DEEP = '#1D3557';
export const SEA_LITE = '#457B9D';
export const SAND = '#E9C46A';
export const PLANE_BODY = '#F4F1DE';
export const PLANE_RED = '#E63946';
export const HUD_BG = '#252B38';
export const HUD_ACCENT = '#F2C94C';
export const HUD_OK = '#2ECC71';
export const HUD_BAD = '#E63946';
export const RING_COLOR = '#F2C94C';

// Flight tuning.
export const BASE_SPEED = 230; // px/s at throttle 1
export const BOOST_MULT = 1.45;
export const FLARE_MULT = 0.55;
export const PITCH_ACCEL = 430; // px/s^2 while holding up/down
export const MAX_VY = 270;
export const BANK_RATE = 26; // deg/s of heading change at full bank
export const MAX_HEADING = 34; // deg off east
export const FUEL_MAX = 100;
export const FUEL_CAN = 35;
export const MAX_DAMAGE = 3;
export const LAND_MAX_SPEED = 215;
export const LAND_MAX_VY = 175;
export const SMOOTH_VY = 95;
export const SMOOTH_SPEED = 175;

// Scoring.
export const SCORE_RING = 100;
export const SCORE_CAN = 25;
export const SCORE_DELIVERY = 500;
export const SCORE_SMOOTH = 200;
export const SCORE_FUEL_PER_UNIT = 3;

// Events returned by the physics step (bitmask).
export const EVENT_NONE = 0;
export const EVENT_HIT = 1;
export const EVENT_CRASH = 2;
export const EVENT_LANDED = 4;
export const EVENT_FUEL_EMPTY = 8;
export const EVENT_GO_AROUND = 16;
export const EVENT_RING = 32;
export const EVENT_CAN = 64;

// Stage definitions: name, mission line, route length to the runway,
// terrain roughness, wind strength, ring size, weather.
export const STAGES = [
  {
    name: 'ISLAND',
    mission: 'Deliver the parcel to Runway 09',
    runwayAt: 8200,
    terrainAmp: 62,
    wind: 0,
    ringRadius: 58,
    rings: 5,
    cans: 2,
    weather: 'clear',
  },
  {
    name: 'CANYON',
    mission: 'Thread the canyon rings to the strip',
    runwayAt: 9800,
    terrainAmp: 132,
    wind: 0.55,
    ringRadius: 44,
    rings: 5,
    cans: 2,
    weather: 'wind',
  },
  {
    name: 'STORM RIDGE',
    mission: 'Land on the carrier in the storm',
    runwayAt: 11000,
    terrainAmp: 104,
    wind: 1.0,
    ringRadius: 50,
    rings: 5,
    cans: 2,
    weather: 'storm',
  },
];
