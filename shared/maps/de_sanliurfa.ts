// Auto-generated map definition for de_sanliurfa
import './de_sanliurfa.grid.js';
import { registerMap, type MapDefinition } from '../mapData.js';
import type { MapId } from '../types.js';

export const DE_SANLIURFA_MAP: MapDefinition = ({
  "id": "de_sanliurfa",
  "name": "Şanlıurfa",
  "tag": "BALIKLIGÖL & GÜMRÜK HANI · 5v5",
  "description": "Tarihi Şanlıurfa taş avluları, kutsal Balıklıgöl havuzu, kemerli Gümrük Hanı ve kapalı çarşı koridorları.",
  "meshMap": true,
  "modelPath": "/assets/maps/de_sanliurfa.glb",
  "modelScale": 1.0,
  "modelOffset": {
    "x": 0.0,
    "y": 0.0,
    "z": 0.0
  },
  "minimapImage": "/assets/maps/de_sanliurfa_minimap.png",
  "ambientSound": "wind_warm",
  "arenaHalfX": 48.0,
  "arenaHalfZ": 54.0,
  "theme": {
    "skyStops": [
      [
        0.0,
        "#254e8a"
      ],
      [
        0.42,
        "#6c6f94"
      ],
      [
        0.76,
        "#f5a962"
      ],
      [
        1.0,
        "#d68e56"
      ]
    ],
    "fogColor": "#e8ae7a",
    "fogDensity": 0.0022,
    "groundBase": "#b58d63",
    "groundDetailA": "rgba(210, 182, 142, 0.16)",
    "groundDetailB": "rgba(140, 110, 78, 0.14)",
    "gridColor": "rgba(255, 240, 215, 0.05)",
    "wallColor": 12755320,
    "wallSecondaryColor": 11109992,
    "wallDarkColor": 5525062,
    "wallCapColor": 8612432,
    "sunColor": "#ffd093",
    "sunIntensity": 1.5,
    "sunPitchDeg": -26.0,
    "sunYawDeg": 55.0,
    "ambientEnergy": 0.56,
    "tonemapExposure": 1.06,
    "glowIntensity": 0.36,
    "ssaoEnabled": true,
    "hemiSky": 14807807,
    "hemiGround": 10715490,
    "minimapBg": "#14100d",
    "skyTopColor": "#254e8a",
    "skyHorizonColor": "#f5a962",
    "groundHorizonColor": "#d68e56",
    "groundBottomColor": "#6b4328",
    "ambientColor": "#e6b88a"
  },
  "lights": [
    {
      "type": "omni",
      "position": [
        -9.4,
        3.47,
        -6.5
      ],
      "color": "#ffb85c",
      "energy": 2.3,
      "range": 15.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        9.4,
        3.47,
        -6.5
      ],
      "color": "#ffb85c",
      "energy": 2.3,
      "range": 15.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        -9.4,
        3.47,
        6.5
      ],
      "color": "#ffb85c",
      "energy": 2.3,
      "range": 15.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        9.4,
        3.47,
        6.5
      ],
      "color": "#ffb85c",
      "energy": 2.3,
      "range": 15.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        -5.2,
        3.47,
        -14.5
      ],
      "color": "#ffb85c",
      "energy": 2.3,
      "range": 15.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        5.2,
        3.47,
        -14.5
      ],
      "color": "#ffb85c",
      "energy": 2.3,
      "range": 15.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        -5.2,
        3.47,
        14.5
      ],
      "color": "#ffb85c",
      "energy": 2.3,
      "range": 15.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        5.2,
        3.47,
        14.5
      ],
      "color": "#ffb85c",
      "energy": 2.3,
      "range": 15.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        21.0,
        3.27,
        -9.5
      ],
      "color": "#ffb85c",
      "energy": 2.2,
      "range": 14.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        35.5,
        3.27,
        -9.5
      ],
      "color": "#ffb85c",
      "energy": 2.2,
      "range": 14.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        21.0,
        3.27,
        -23.5
      ],
      "color": "#ffb85c",
      "energy": 2.2,
      "range": 14.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        35.5,
        3.27,
        -23.5
      ],
      "color": "#ffb85c",
      "energy": 2.2,
      "range": 14.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        43.5,
        5.65,
        -12.0
      ],
      "color": "#ffb85c",
      "energy": 2.2,
      "range": 14.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        43.5,
        5.65,
        -22.0
      ],
      "color": "#ffb85c",
      "energy": 2.2,
      "range": 14.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        31.0,
        5.65,
        -29.0
      ],
      "color": "#ffb85c",
      "energy": 2.2,
      "range": 14.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        -22.5,
        3.27,
        -10.5
      ],
      "color": "#ffb85c",
      "energy": 2.1,
      "range": 14.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        -34.5,
        3.27,
        -10.5
      ],
      "color": "#ffb85c",
      "energy": 2.1,
      "range": 14.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        -22.5,
        3.27,
        -23.0
      ],
      "color": "#ffb85c",
      "energy": 2.1,
      "range": 14.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        -34.5,
        3.27,
        -23.0
      ],
      "color": "#ffb85c",
      "energy": 2.1,
      "range": 14.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        -30.0,
        4.85,
        -32.8
      ],
      "color": "#ffb85c",
      "energy": 2.1,
      "range": 14.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        -44.2,
        3.25,
        -14.0
      ],
      "color": "#ffb85c",
      "energy": 2.1,
      "range": 14.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        -44.2,
        3.25,
        4.0
      ],
      "color": "#ffb85c",
      "energy": 2.1,
      "range": 14.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        -29.0,
        3.25,
        10.0
      ],
      "color": "#ffb85c",
      "energy": 2.1,
      "range": 14.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        -16.0,
        4.65,
        37.5
      ],
      "color": "#ffb85c",
      "energy": 2.2,
      "range": 15.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        16.0,
        4.65,
        37.5
      ],
      "color": "#ffb85c",
      "energy": 2.2,
      "range": 15.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        0.0,
        4.65,
        48.0
      ],
      "color": "#ffb85c",
      "energy": 2.2,
      "range": 15.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        -26.0,
        3.45,
        24.0
      ],
      "color": "#ffb85c",
      "energy": 2.2,
      "range": 15.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        26.0,
        3.45,
        24.0
      ],
      "color": "#ffb85c",
      "energy": 2.2,
      "range": 15.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        0.0,
        3.45,
        23.0
      ],
      "color": "#ffb85c",
      "energy": 2.2,
      "range": 15.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        -8.5,
        3.47,
        -46.0
      ],
      "color": "#ffb85c",
      "energy": 2.3,
      "range": 15.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        8.5,
        3.47,
        -46.0
      ],
      "color": "#ffb85c",
      "energy": 2.3,
      "range": 15.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        -9.0,
        3.47,
        -34.0
      ],
      "color": "#ffb85c",
      "energy": 2.3,
      "range": 15.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        9.0,
        3.47,
        -34.0
      ],
      "color": "#ffb85c",
      "energy": 2.3,
      "range": 15.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        -18.5,
        3.47,
        -36.5
      ],
      "color": "#ffb85c",
      "energy": 2.3,
      "range": 15.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        18.5,
        3.47,
        -36.5
      ],
      "color": "#ffb85c",
      "energy": 2.3,
      "range": 15.0,
      "attenuation": 1.5,
      "shadow": false
    }
  ],
  "regions": [
    {
      "id": "urfa_kalesi",
      "name": "Urfa Kalesi",
      "shortLabel": "T SPAWN",
      "minX": -34.0,
      "maxX": 34.0,
      "minZ": 34.0,
      "maxZ": 51.0,
      "color": "rgba(236, 232, 225, 0.08)"
    },
    {
      "id": "dergah",
      "name": "Dergâh Avlusu",
      "shortLabel": "CT SPAWN",
      "minX": -26.0,
      "maxX": 26.0,
      "minZ": -50.0,
      "maxZ": -34.0,
      "color": "rgba(236, 232, 225, 0.08)"
    },
    {
      "id": "balikligol",
      "name": "Balıklıgöl",
      "shortLabel": "MID",
      "minX": -14.5,
      "maxX": 14.5,
      "minZ": -17.0,
      "maxZ": 17.0,
      "color": "rgba(236, 232, 225, 0.08)"
    },
    {
      "id": "site_a",
      "name": "Gümrük Hanı",
      "shortLabel": "A SITE",
      "minX": 18.0,
      "maxX": 37.5,
      "minZ": -26.5,
      "maxZ": -7.0,
      "color": "rgba(245, 208, 97, 0.16)",
      "isSite": true
    },
    {
      "id": "han_galerisi",
      "name": "Han Galerisi",
      "shortLabel": "A UPPER",
      "minX": 38.0,
      "maxX": 45.6,
      "minZ": -33.4,
      "maxZ": -5.0,
      "color": "rgba(236, 232, 225, 0.08)"
    },
    {
      "id": "site_b",
      "name": "Kapalı Çarşı",
      "shortLabel": "B SITE",
      "minX": -37.0,
      "maxX": -18.5,
      "minZ": -25.5,
      "maxZ": -8.0,
      "color": "rgba(245, 208, 97, 0.16)",
      "isSite": true
    },
    {
      "id": "carsi_gecidi",
      "name": "Çarşı Geçidi",
      "shortLabel": "B APPROACH",
      "minX": -36.0,
      "maxX": -18.5,
      "minZ": -7.0,
      "maxZ": 29.0,
      "color": "rgba(236, 232, 225, 0.08)"
    },
    {
      "id": "kemerli_sokak",
      "name": "Kemerli Sokak",
      "shortLabel": "WEST ALLEY",
      "minX": -46.0,
      "maxX": -39.5,
      "minZ": -33.0,
      "maxZ": 22.0,
      "color": "rgba(236, 232, 225, 0.08)"
    },
    {
      "id": "han_gecidi",
      "name": "Han Geçidi",
      "shortLabel": "A APPROACH",
      "minX": 18.5,
      "maxX": 37.0,
      "minZ": -5.5,
      "maxZ": 29.0,
      "color": "rgba(236, 232, 225, 0.08)"
    }
  ],
  "captureZones": [
    {
      "id": "A",
      "label": "A · Gümrük Hanı",
      "position": {
        "x": 26.5,
        "y": 0.02,
        "z": -16.5
      },
      "radius": 6.5
    },
    {
      "id": "B",
      "label": "B · Kapalı Çarşı",
      "position": {
        "x": -29.0,
        "y": 0.02,
        "z": -17.0
      },
      "radius": 6.5
    }
  ],
  "spawnPoints": {
    "alpha": [
      {
        "pos": {
          "x": -12.0,
          "y": 1.2,
          "z": 43.0
        },
        "yaw": 0.0
      },
      {
        "pos": {
          "x": -6.0,
          "y": 1.2,
          "z": 44.5
        },
        "yaw": 0.0
      },
      {
        "pos": {
          "x": 0.0,
          "y": 1.2,
          "z": 45.0
        },
        "yaw": 0.0
      },
      {
        "pos": {
          "x": 6.0,
          "y": 1.2,
          "z": 44.5
        },
        "yaw": 0.0
      },
      {
        "pos": {
          "x": 12.0,
          "y": 1.2,
          "z": 43.0
        },
        "yaw": 0.0
      },
      {
        "pos": {
          "x": 0.0,
          "y": 1.2,
          "z": 40.5
        },
        "yaw": 0.0
      }
    ],
    "omega": [
      {
        "pos": {
          "x": -10.0,
          "y": 0.02,
          "z": -42.5
        },
        "yaw": 3.142
      },
      {
        "pos": {
          "x": -5.0,
          "y": 0.02,
          "z": -44.0
        },
        "yaw": 3.142
      },
      {
        "pos": {
          "x": 0.0,
          "y": 0.02,
          "z": -44.5
        },
        "yaw": 3.142
      },
      {
        "pos": {
          "x": 5.0,
          "y": 0.02,
          "z": -44.0
        },
        "yaw": 3.142
      },
      {
        "pos": {
          "x": 10.0,
          "y": 0.02,
          "z": -42.5
        },
        "yaw": 3.142
      },
      {
        "pos": {
          "x": 0.0,
          "y": 0.02,
          "z": -39.5
        },
        "yaw": 3.142
      }
    ]
  },
  "spawnPointsByMode": {
    "bomb": {
      "alpha": [
        {
          "pos": {
            "x": -12.0,
            "y": 1.2,
            "z": 43.0
          },
          "yaw": 0.0
        },
        {
          "pos": {
            "x": -6.0,
            "y": 1.2,
            "z": 44.5
          },
          "yaw": 0.0
        },
        {
          "pos": {
            "x": 0.0,
            "y": 1.2,
            "z": 45.0
          },
          "yaw": 0.0
        },
        {
          "pos": {
            "x": 6.0,
            "y": 1.2,
            "z": 44.5
          },
          "yaw": 0.0
        },
        {
          "pos": {
            "x": 12.0,
            "y": 1.2,
            "z": 43.0
          },
          "yaw": 0.0
        },
        {
          "pos": {
            "x": 0.0,
            "y": 1.2,
            "z": 40.5
          },
          "yaw": 0.0
        }
      ],
      "omega": [
        {
          "pos": {
            "x": -10.0,
            "y": 0.02,
            "z": -42.5
          },
          "yaw": 3.142
        },
        {
          "pos": {
            "x": -5.0,
            "y": 0.02,
            "z": -44.0
          },
          "yaw": 3.142
        },
        {
          "pos": {
            "x": 0.0,
            "y": 0.02,
            "z": -44.5
          },
          "yaw": 3.142
        },
        {
          "pos": {
            "x": 5.0,
            "y": 0.02,
            "z": -44.0
          },
          "yaw": 3.142
        },
        {
          "pos": {
            "x": 10.0,
            "y": 0.02,
            "z": -42.5
          },
          "yaw": 3.142
        },
        {
          "pos": {
            "x": 0.0,
            "y": 0.02,
            "z": -39.5
          },
          "yaw": 3.142
        }
      ]
    },
    "rounds": {
      "alpha": [
        {
          "pos": {
            "x": -34.0,
            "y": 0.0,
            "z": 23.0
          },
          "yaw": -0.52
        },
        {
          "pos": {
            "x": -28.0,
            "y": 0.0,
            "z": 25.0
          },
          "yaw": -0.55
        },
        {
          "pos": {
            "x": -22.0,
            "y": 0.0,
            "z": 23.5
          },
          "yaw": -0.6
        },
        {
          "pos": {
            "x": -29.0,
            "y": 0.0,
            "z": 16.5
          },
          "yaw": -0.48
        },
        {
          "pos": {
            "x": -23.0,
            "y": 0.0,
            "z": 15.0
          },
          "yaw": -0.68
        },
        {
          "pos": {
            "x": -10.0,
            "y": 0.02,
            "z": 14.5
          },
          "yaw": -0.4
        }
      ],
      "omega": [
        {
          "pos": {
            "x": 34.0,
            "y": 0.02,
            "z": -23.0
          },
          "yaw": 2.55
        },
        {
          "pos": {
            "x": 28.0,
            "y": 0.02,
            "z": -23.5
          },
          "yaw": 2.5
        },
        {
          "pos": {
            "x": 22.0,
            "y": 0.02,
            "z": -21.0
          },
          "yaw": 2.45
        },
        {
          "pos": {
            "x": 35.0,
            "y": 0.02,
            "z": -18.0
          },
          "yaw": 2.35
        },
        {
          "pos": {
            "x": 10.0,
            "y": 0.02,
            "z": -14.5
          },
          "yaw": 2.65
        },
        {
          "pos": {
            "x": 34.0,
            "y": 2.4,
            "z": -29.5
          },
          "yaw": 2.58
        }
      ]
    }
  },
  "waypoints": [
    {
      "id": 0,
      "x": 0.0,
      "y": 1.2,
      "z": 43.0,
      "neighbors": [
        1,
        2,
        4
      ]
    },
    {
      "id": 1,
      "x": -24.0,
      "y": 1.2,
      "z": 39.0,
      "neighbors": [
        0,
        3
      ]
    },
    {
      "id": 2,
      "x": 24.0,
      "y": 1.2,
      "z": 39.0,
      "neighbors": [
        0,
        5
      ]
    },
    {
      "id": 3,
      "x": -26.0,
      "y": 0.0,
      "z": 27.5,
      "neighbors": [
        1,
        4,
        6,
        8
      ]
    },
    {
      "id": 4,
      "x": 0.0,
      "y": 0.0,
      "z": 26.0,
      "neighbors": [
        0,
        3,
        5,
        9
      ]
    },
    {
      "id": 5,
      "x": 26.0,
      "y": 0.0,
      "z": 27.5,
      "neighbors": [
        2,
        4,
        7
      ]
    },
    {
      "id": 6,
      "x": -28.0,
      "y": 0.0,
      "z": 15.0,
      "neighbors": [
        3,
        8,
        9,
        17
      ]
    },
    {
      "id": 7,
      "x": 28.0,
      "y": 0.0,
      "z": 15.0,
      "neighbors": [
        5,
        9,
        23,
        26
      ]
    },
    {
      "id": 8,
      "x": -42.5,
      "y": 0.0,
      "z": 14.0,
      "neighbors": [
        3,
        6,
        19
      ]
    },
    {
      "id": 9,
      "x": 0.0,
      "y": 0.02,
      "z": 15.0,
      "neighbors": [
        4,
        6,
        7,
        10,
        12
      ]
    },
    {
      "id": 10,
      "x": -11.0,
      "y": 0.02,
      "z": 4.5,
      "neighbors": [
        9,
        11,
        13
      ]
    },
    {
      "id": 11,
      "x": 0.0,
      "y": 1.0,
      "z": 4.5,
      "neighbors": [
        10,
        12
      ]
    },
    {
      "id": 12,
      "x": 11.0,
      "y": 0.02,
      "z": 4.5,
      "neighbors": [
        9,
        11,
        15
      ]
    },
    {
      "id": 13,
      "x": -11.0,
      "y": 0.02,
      "z": -4.5,
      "neighbors": [
        10,
        14,
        16,
        17,
        18
      ]
    },
    {
      "id": 14,
      "x": 0.0,
      "y": 1.0,
      "z": -4.5,
      "neighbors": [
        13,
        15
      ]
    },
    {
      "id": 15,
      "x": 11.0,
      "y": 0.02,
      "z": -4.5,
      "neighbors": [
        12,
        14,
        16,
        23,
        24
      ]
    },
    {
      "id": 16,
      "x": 0.0,
      "y": 0.02,
      "z": -15.0,
      "neighbors": [
        13,
        15,
        33,
        34
      ]
    },
    {
      "id": 17,
      "x": -28.0,
      "y": 0.0,
      "z": -2.5,
      "neighbors": [
        6,
        13,
        18
      ]
    },
    {
      "id": 18,
      "x": -29.0,
      "y": 0.02,
      "z": -17.0,
      "neighbors": [
        13,
        17,
        19,
        21
      ],
      "zone": "B"
    },
    {
      "id": 19,
      "x": -42.5,
      "y": 0.0,
      "z": -16.5,
      "neighbors": [
        8,
        18,
        20
      ]
    },
    {
      "id": 20,
      "x": -42.5,
      "y": 0.0,
      "z": -31.0,
      "neighbors": [
        19,
        21
      ]
    },
    {
      "id": 21,
      "x": -30.0,
      "y": 1.6,
      "z": -31.0,
      "neighbors": [
        18,
        20,
        22
      ],
      "zone": "B"
    },
    {
      "id": 22,
      "x": -15.5,
      "y": 0.0,
      "z": -32.0,
      "neighbors": [
        21,
        30,
        33
      ]
    },
    {
      "id": 23,
      "x": 28.0,
      "y": 0.0,
      "z": -2.0,
      "neighbors": [
        7,
        15,
        24,
        26
      ]
    },
    {
      "id": 24,
      "x": 26.5,
      "y": 0.02,
      "z": -16.5,
      "neighbors": [
        15,
        23,
        25,
        29
      ],
      "zone": "A"
    },
    {
      "id": 25,
      "x": 34.0,
      "y": 0.02,
      "z": -23.0,
      "neighbors": [
        24,
        29
      ],
      "zone": "A"
    },
    {
      "id": 26,
      "x": 41.8,
      "y": 0.0,
      "z": 4.5,
      "neighbors": [
        7,
        23,
        27
      ]
    },
    {
      "id": 27,
      "x": 41.8,
      "y": 2.4,
      "z": -15.0,
      "neighbors": [
        26,
        28
      ],
      "zone": "A"
    },
    {
      "id": 28,
      "x": 33.0,
      "y": 2.4,
      "z": -30.3,
      "neighbors": [
        27,
        29
      ],
      "zone": "A"
    },
    {
      "id": 29,
      "x": 18.5,
      "y": 0.0,
      "z": -30.3,
      "neighbors": [
        24,
        25,
        28,
        32,
        34
      ]
    },
    {
      "id": 30,
      "x": -8.5,
      "y": 0.02,
      "z": -37.0,
      "neighbors": [
        22,
        31,
        32,
        33
      ]
    },
    {
      "id": 31,
      "x": 0.0,
      "y": 0.02,
      "z": -42.0,
      "neighbors": [
        30,
        32
      ]
    },
    {
      "id": 32,
      "x": 8.5,
      "y": 0.02,
      "z": -37.0,
      "neighbors": [
        29,
        30,
        31,
        34
      ]
    },
    {
      "id": 33,
      "x": -6.5,
      "y": 0.02,
      "z": -23.5,
      "neighbors": [
        16,
        22,
        30,
        34
      ]
    },
    {
      "id": 34,
      "x": 6.5,
      "y": 0.02,
      "z": -23.5,
      "neighbors": [
        16,
        29,
        32,
        33
      ]
    }
  ],
  "walls": [],
  "props": [],
  "colliders": [
    {
      "minX": -50.0,
      "maxX": -48.0,
      "minY": 0,
      "maxY": 20,
      "minZ": -56.0,
      "maxZ": 56.0,
      "kind": "wall"
    },
    {
      "minX": 48.0,
      "maxX": 50.0,
      "minY": 0,
      "maxY": 20,
      "minZ": -56.0,
      "maxZ": 56.0,
      "kind": "wall"
    },
    {
      "minX": -48.0,
      "maxX": 48.0,
      "minY": 0,
      "maxY": 20,
      "minZ": -56.0,
      "maxZ": -54.0,
      "kind": "wall"
    },
    {
      "minX": -48.0,
      "maxX": 48.0,
      "minY": 0,
      "maxY": 20,
      "minZ": 54.0,
      "maxZ": 56.0,
      "kind": "wall"
    }
  ]
}) as unknown as MapDefinition;
// Ensure id matches registered key
(DE_SANLIURFA_MAP as { id: MapId }).id = 'de_sanliurfa' as MapId;

registerMap(DE_SANLIURFA_MAP);
