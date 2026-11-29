// Shaders GLSL (fichiers .glsl importés en texte par Vite).
import vertex from './vertex.glsl?raw';
import common from './common.glsl?raw';
import aurora from './aurora.glsl?raw';
import aurora2 from './aurora_2.glsl?raw';
import ocean from './ocean.glsl?raw';
import jungle from './jungle.glsl?raw';
import desert from './desert.glsl?raw';
import space from './space.glsl?raw';
import fractal from './fractal.glsl?raw';
import staticNight from './static_night.glsl?raw';
import staticEarth from './static_earth.glsl?raw';
import orbClassic from './orb_classic.glsl?raw';
import orbCrystal from './orb_crystal.glsl?raw';
import orbFire from './orb_fire.glsl?raw';
import orbWater from './orb_water.glsl?raw';
import orbLotus from './orb_lotus.glsl?raw';
import orbStar from './orb_star.glsl?raw';

export const VERTEX_SHADER = vertex;

// animated: false → le fond ne dépend pas du temps : rendu une seule fois.
// fallback : dégradé CSS utilisé quand WebGL est indisponible.
export const BACKGROUNDS = {
  'aurora-borealis':   { frag: common + aurora,      animated: true,  fallback: 'radial-gradient(ellipse at 50% 60%, #0f5c4a 0%, #062a33 40%, #020814 75%)' },
  'aurora-borealis-2': { frag: common + aurora2,     animated: true,  fallback: 'radial-gradient(ellipse at 50% 55%, #1b6b4f 0%, #0b2f3d 35%, #030a18 75%)' },
  'ocean':             { frag: common + ocean,       animated: true,  fallback: 'linear-gradient(180deg, #0b4a6b 0%, #06263f 50%, #020c1a 100%)' },
  'jungle':            { frag: common + jungle,      animated: true,  fallback: 'linear-gradient(180deg, #16351f 0%, #0b1f12 55%, #040b06 100%)' },
  'desert-night':      { frag: common + desert,      animated: true,  fallback: 'linear-gradient(180deg, #050816 0%, #141a3a 55%, #3a2a2a 80%, #1c120c 100%)' },
  'deep-space':        { frag: common + space,       animated: true,  fallback: 'radial-gradient(ellipse at 35% 55%, #3a1a5c 0%, #120a26 40%, #02020a 80%)' },
  'fractals':          { frag: common + fractal,     animated: true,  fallback: 'radial-gradient(circle at 50% 50%, #4c1d95 0%, #1e1b4b 45%, #05030f 85%)' },
  'static-night':      { frag: common + staticNight, animated: false, fallback: 'linear-gradient(180deg, #0d0b14 0%, #050509 100%)' },
  'static-earth':      { frag: common + staticEarth, animated: false, fallback: 'linear-gradient(180deg, #3b2a1e 0%, #1f160f 100%)' },
};

export const ORB_SHADERS = {
  classic: orbClassic, crystal: orbCrystal, fire: orbFire,
  water: orbWater, lotus: orbLotus, star: orbStar,
};
