// Auto-generated map definition for de_beyoglu
import './de_beyoglu.grid.js';
import { registerMap, type MapDefinition } from '../mapData.js';
import type { MapId } from '../types.js';

export const DE_BEYOGLU_MAP: MapDefinition = ({
  "id": "de_beyoglu",
  "name": "Beyoğlu / Taksim",
  "tag": "İSTİKLAL CADDESİ · GECE 5v5",
  "description": "Gece neon ışıkları altında İstiklal Caddesi, nostaljik kırmızı tramvay, Taksim Meydanı ve tarihi Çiçek Pasajı.",
  "meshMap": true,
  "modelPath": "/assets/maps/de_beyoglu.glb",
  "modelScale": 1.0,
  "modelOffset": {
    "x": 0.0,
    "y": 0.0,
    "z": 0.0
  },
  "minimapImage": "/assets/maps/de_beyoglu_minimap.png",
  "ambientSound": "city_night",
  "arenaHalfX": 48.0,
  "arenaHalfZ": 56.0,
  "theme": {
    "skyStops": [
      [
        0.0,
        "#0c1428"
      ],
      [
        0.45,
        "#1a1f3d"
      ],
      [
        0.78,
        "#2b2848"
      ],
      [
        1.0,
        "#1b1c2e"
      ]
    ],
    "fogColor": "#1e2038",
    "fogDensity": 0.0032,
    "groundBase": "#222432",
    "groundDetailA": "rgba(95, 110, 155, 0.14)",
    "groundDetailB": "rgba(24, 26, 40, 0.22)",
    "gridColor": "rgba(180, 200, 255, 0.05)",
    "wallColor": 12755320,
    "wallSecondaryColor": 11109992,
    "wallDarkColor": 5525062,
    "wallCapColor": 8612432,
    "sunColor": "#9bb8ff",
    "sunIntensity": 0.65,
    "sunPitchDeg": -48.0,
    "sunYawDeg": 42.0,
    "ambientEnergy": 0.58,
    "tonemapExposure": 1.15,
    "glowIntensity": 0.55,
    "ssaoEnabled": true,
    "hemiSky": 4871032,
    "hemiGround": 1776686,
    "minimapBg": "#0c1020",
    "skyTopColor": "#0c1428",
    "skyHorizonColor": "#2b2848",
    "groundHorizonColor": "#1b1c2e",
    "groundBottomColor": "#0d0e18",
    "ambientColor": "#4a5378"
  },
  "lights": [
    {
      "type": "omni",
      "position": [
        -10.2,
        4.2,
        11.5
      ],
      "color": "#ff2a85",
      "energy": 2.2,
      "range": 15.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        10.2,
        4.2,
        4.5
      ],
      "color": "#00e5ff",
      "energy": 2.2,
      "range": 15.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        -10.2,
        4.2,
        -5.5
      ],
      "color": "#ffb020",
      "energy": 2.1,
      "range": 15.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        10.2,
        4.2,
        -29.5
      ],
      "color": "#ff2a85",
      "energy": 2.0,
      "range": 14.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        -8.8,
        3.45,
        -28.0
      ],
      "color": "#ffcb7d",
      "energy": 2.5,
      "range": 17.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        8.4,
        3.45,
        -6.5
      ],
      "color": "#ffd08a",
      "energy": 2.6,
      "range": 18.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        8.4,
        3.45,
        21.5
      ],
      "color": "#ffcb7d",
      "energy": 2.5,
      "range": 17.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        0.0,
        5.05,
        40.2
      ],
      "color": "#ffbe6b",
      "energy": 2.8,
      "range": 20.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        0.0,
        3.45,
        -44.2
      ],
      "color": "#ffcb7d",
      "energy": 2.8,
      "range": 20.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        27.0,
        5.2,
        -23.0
      ],
      "color": "#ffd99a",
      "energy": 3.0,
      "range": 22.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        37.5,
        4.25,
        -32.0
      ],
      "color": "#ffcb7d",
      "energy": 2.4,
      "range": 16.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        19.8,
        3.9,
        -13.7
      ],
      "color": "#00e5ff",
      "energy": 1.8,
      "range": 13.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        -24.0,
        5.0,
        -15.0
      ],
      "color": "#ffd488",
      "energy": 3.1,
      "range": 21.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        -16.2,
        4.65,
        -7.2
      ],
      "color": "#ffbe6b",
      "energy": 2.0,
      "range": 14.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        -43.6,
        4.0,
        -14.5
      ],
      "color": "#ff2a85",
      "energy": 2.2,
      "range": 16.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        -28.0,
        3.9,
        14.3
      ],
      "color": "#ffb020",
      "energy": 2.2,
      "range": 16.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        23.0,
        4.0,
        11.5
      ],
      "color": "#00e5ff",
      "energy": 2.2,
      "range": 16.0,
      "attenuation": 1.5,
      "shadow": false
    }
  ],
  "regions": [
    {
      "id": "galata_yokusu",
      "name": "GALATA YOKUŞU",
      "shortLabel": "GALATA",
      "minX": -34.0,
      "maxX": 34.0,
      "minZ": 33.0,
      "maxZ": 52.0,
      "color": "rgba(236, 232, 225, 0.08)"
    },
    {
      "id": "gezi_parki",
      "name": "GEZİ PARKI GİRİŞİ",
      "shortLabel": "GEZİ",
      "minX": -38.0,
      "maxX": 38.0,
      "minZ": -52.0,
      "maxZ": -37.0,
      "color": "rgba(236, 232, 225, 0.08)"
    },
    {
      "id": "istiklal",
      "name": "İSTİKLAL CADDESİ",
      "shortLabel": "İSTİKLAL",
      "minX": -11.0,
      "maxX": 11.0,
      "minZ": -36.0,
      "maxZ": 30.0,
      "color": "rgba(236, 232, 225, 0.08)"
    },
    {
      "id": "tramvay",
      "name": "NOSTALJİK TRAMVAY",
      "shortLabel": "TRAMVAY",
      "minX": -8.0,
      "maxX": 8.0,
      "minZ": -5.0,
      "maxZ": 9.0,
      "color": "rgba(236, 232, 225, 0.08)"
    },
    {
      "id": "site_a",
      "name": "A · TAKSİM MEYDANI",
      "shortLabel": "A SITE",
      "minX": 14.0,
      "maxX": 43.0,
      "minZ": -36.0,
      "maxZ": -10.0,
      "color": "rgba(245, 208, 97, 0.16)",
      "isSite": true
    },
    {
      "id": "site_b",
      "name": "B · ÇİÇEK PASAJI",
      "shortLabel": "B SITE",
      "minX": -34.0,
      "maxX": -14.0,
      "minZ": -27.0,
      "maxZ": -3.0,
      "color": "rgba(245, 208, 97, 0.16)",
      "isSite": true
    },
    {
      "id": "nevizade",
      "name": "NEVİZADE SOKAĞI",
      "shortLabel": "NEVİZADE",
      "minX": -44.0,
      "maxX": -34.0,
      "minZ": -32.0,
      "maxZ": 28.0,
      "color": "rgba(236, 232, 225, 0.08)"
    },
    {
      "id": "ara_sokak",
      "name": "ARA SOKAK",
      "shortLabel": "ARA SOKAK",
      "minX": 15.0,
      "maxX": 43.0,
      "minZ": -8.0,
      "maxZ": 28.0,
      "color": "rgba(236, 232, 225, 0.08)"
    }
  ],
  "captureZones": [
    {
      "id": "A",
      "label": "A · Taksim Meydanı",
      "position": {
        "x": 25.5,
        "y": 0.8,
        "z": -23.0
      },
      "radius": 6.5
    },
    {
      "id": "B",
      "label": "B · Çiçek Pasajı",
      "position": {
        "x": -24.0,
        "y": 0.0,
        "z": -15.0
      },
      "radius": 6.5
    }
  ],
  "spawnPoints": {
    "alpha": [
      {
        "pos": {
          "x": -13.0,
          "y": 1.6,
          "z": 43.0
        },
        "yaw": 0.0
      },
      {
        "pos": {
          "x": -7.0,
          "y": 1.6,
          "z": 44.5
        },
        "yaw": 0.0
      },
      {
        "pos": {
          "x": -1.5,
          "y": 1.6,
          "z": 45.2
        },
        "yaw": 0.0
      },
      {
        "pos": {
          "x": 4.0,
          "y": 1.6,
          "z": 45.2
        },
        "yaw": 0.0
      },
      {
        "pos": {
          "x": 9.5,
          "y": 1.6,
          "z": 44.2
        },
        "yaw": 0.0
      },
      {
        "pos": {
          "x": 14.5,
          "y": 1.6,
          "z": 42.8
        },
        "yaw": 0.0
      }
    ],
    "omega": [
      {
        "pos": {
          "x": -15.0,
          "y": 0.0,
          "z": -44.0
        },
        "yaw": 3.142
      },
      {
        "pos": {
          "x": -8.5,
          "y": 0.0,
          "z": -45.5
        },
        "yaw": 3.142
      },
      {
        "pos": {
          "x": -2.0,
          "y": 0.0,
          "z": -46.0
        },
        "yaw": 3.142
      },
      {
        "pos": {
          "x": 4.5,
          "y": 0.0,
          "z": -46.0
        },
        "yaw": 3.142
      },
      {
        "pos": {
          "x": 11.0,
          "y": 0.0,
          "z": -45.2
        },
        "yaw": 3.142
      },
      {
        "pos": {
          "x": 17.0,
          "y": 0.0,
          "z": -43.8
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
            "x": -13.0,
            "y": 1.6,
            "z": 43.0
          },
          "yaw": 0.0
        },
        {
          "pos": {
            "x": -7.0,
            "y": 1.6,
            "z": 44.5
          },
          "yaw": 0.0
        },
        {
          "pos": {
            "x": -1.5,
            "y": 1.6,
            "z": 45.2
          },
          "yaw": 0.0
        },
        {
          "pos": {
            "x": 4.0,
            "y": 1.6,
            "z": 45.2
          },
          "yaw": 0.0
        },
        {
          "pos": {
            "x": 9.5,
            "y": 1.6,
            "z": 44.2
          },
          "yaw": 0.0
        },
        {
          "pos": {
            "x": 14.5,
            "y": 1.6,
            "z": 42.8
          },
          "yaw": 0.0
        }
      ],
      "omega": [
        {
          "pos": {
            "x": -15.0,
            "y": 0.0,
            "z": -44.0
          },
          "yaw": 3.142
        },
        {
          "pos": {
            "x": -8.5,
            "y": 0.0,
            "z": -45.5
          },
          "yaw": 3.142
        },
        {
          "pos": {
            "x": -2.0,
            "y": 0.0,
            "z": -46.0
          },
          "yaw": 3.142
        },
        {
          "pos": {
            "x": 4.5,
            "y": 0.0,
            "z": -46.0
          },
          "yaw": 3.142
        },
        {
          "pos": {
            "x": 11.0,
            "y": 0.0,
            "z": -45.2
          },
          "yaw": 3.142
        },
        {
          "pos": {
            "x": 17.0,
            "y": 0.0,
            "z": -43.8
          },
          "yaw": 3.142
        }
      ]
    },
    "rounds": {
      "alpha": [
        {
          "pos": {
            "x": -39.0,
            "y": 0.0,
            "z": 17.5
          },
          "yaw": 0.0
        },
        {
          "pos": {
            "x": -39.5,
            "y": 0.0,
            "z": 6.0
          },
          "yaw": 0.0
        },
        {
          "pos": {
            "x": -27.0,
            "y": 0.0,
            "z": 18.5
          },
          "yaw": 0.0
        },
        {
          "pos": {
            "x": -5.0,
            "y": 0.0,
            "z": 19.0
          },
          "yaw": 0.0
        },
        {
          "pos": {
            "x": 1.5,
            "y": 0.0,
            "z": 17.5
          },
          "yaw": 0.0
        },
        {
          "pos": {
            "x": 6.0,
            "y": 0.0,
            "z": 21.5
          },
          "yaw": 0.0
        }
      ],
      "omega": [
        {
          "pos": {
            "x": 19.5,
            "y": 0.0,
            "z": 17.0
          },
          "yaw": 1.571
        },
        {
          "pos": {
            "x": 37.5,
            "y": 0.0,
            "z": 14.0
          },
          "yaw": 0.0
        },
        {
          "pos": {
            "x": 24.5,
            "y": 0.0,
            "z": -2.5
          },
          "yaw": 1.571
        },
        {
          "pos": {
            "x": 21.5,
            "y": 0.8,
            "z": -33.0
          },
          "yaw": 3.142
        },
        {
          "pos": {
            "x": 28.0,
            "y": 0.8,
            "z": -33.2
          },
          "yaw": 3.142
        },
        {
          "pos": {
            "x": 6.5,
            "y": 0.0,
            "z": -27.5
          },
          "yaw": 3.142
        }
      ]
    }
  },
  "waypoints": [
    {
      "id": 0,
      "x": 0.0,
      "y": 1.6,
      "z": 43.0,
      "neighbors": [
        1,
        2,
        3
      ],
      "zone": "T"
    },
    {
      "id": 1,
      "x": -19.0,
      "y": 1.6,
      "z": 40.5,
      "neighbors": [
        0,
        4
      ],
      "zone": "T"
    },
    {
      "id": 2,
      "x": 19.0,
      "y": 1.6,
      "z": 40.5,
      "neighbors": [
        0,
        5
      ],
      "zone": "T"
    },
    {
      "id": 3,
      "x": 0.0,
      "y": 0.8,
      "z": 31.0,
      "neighbors": [
        0,
        6
      ]
    },
    {
      "id": 4,
      "x": -21.0,
      "y": 0.8,
      "z": 31.0,
      "neighbors": [
        1,
        15
      ]
    },
    {
      "id": 5,
      "x": 21.0,
      "y": 0.8,
      "z": 31.0,
      "neighbors": [
        2,
        24
      ]
    },
    {
      "id": 6,
      "x": 0.0,
      "y": 0.0,
      "z": 22.0,
      "neighbors": [
        3,
        7,
        8,
        15,
        24
      ]
    },
    {
      "id": 7,
      "x": -5.5,
      "y": 0.0,
      "z": 12.0,
      "neighbors": [
        6,
        8,
        9
      ]
    },
    {
      "id": 8,
      "x": 4.0,
      "y": 0.0,
      "z": 10.0,
      "neighbors": [
        6,
        7,
        10
      ]
    },
    {
      "id": 9,
      "x": -5.5,
      "y": 0.0,
      "z": 1.5,
      "neighbors": [
        7,
        11
      ]
    },
    {
      "id": 10,
      "x": 4.8,
      "y": 0.0,
      "z": 1.5,
      "neighbors": [
        8,
        11,
        27
      ]
    },
    {
      "id": 11,
      "x": 0.0,
      "y": 0.0,
      "z": -8.5,
      "neighbors": [
        9,
        10,
        12,
        13
      ]
    },
    {
      "id": 12,
      "x": -5.5,
      "y": 0.0,
      "z": -14.0,
      "neighbors": [
        11,
        13,
        14,
        21
      ]
    },
    {
      "id": 13,
      "x": 6.0,
      "y": 0.0,
      "z": -22.0,
      "neighbors": [
        11,
        12,
        14,
        28
      ]
    },
    {
      "id": 14,
      "x": 0.0,
      "y": 0.0,
      "z": -32.0,
      "neighbors": [
        12,
        13,
        22,
        32
      ]
    },
    {
      "id": 15,
      "x": -21.0,
      "y": 0.0,
      "z": 20.5,
      "neighbors": [
        4,
        6,
        16,
        20
      ]
    },
    {
      "id": 16,
      "x": -39.0,
      "y": 0.0,
      "z": 17.0,
      "neighbors": [
        15,
        17
      ]
    },
    {
      "id": 17,
      "x": -39.5,
      "y": 0.0,
      "z": 2.0,
      "neighbors": [
        16,
        18,
        20
      ]
    },
    {
      "id": 18,
      "x": -39.5,
      "y": 0.0,
      "z": -15.0,
      "neighbors": [
        17,
        19,
        21
      ]
    },
    {
      "id": 19,
      "x": -39.0,
      "y": 0.0,
      "z": -31.0,
      "neighbors": [
        18,
        22,
        33
      ]
    },
    {
      "id": 20,
      "x": -26.5,
      "y": 0.0,
      "z": 2.5,
      "neighbors": [
        15,
        17,
        21
      ]
    },
    {
      "id": 21,
      "x": -24.0,
      "y": 0.0,
      "z": -15.0,
      "neighbors": [
        12,
        18,
        20,
        22,
        23
      ],
      "zone": "B"
    },
    {
      "id": 22,
      "x": -24.0,
      "y": 0.0,
      "z": -31.5,
      "neighbors": [
        14,
        19,
        21,
        33
      ]
    },
    {
      "id": 23,
      "x": -17.0,
      "y": 2.4,
      "z": -7.2,
      "neighbors": [
        21
      ],
      "zone": "B"
    },
    {
      "id": 24,
      "x": 21.0,
      "y": 0.0,
      "z": 20.5,
      "neighbors": [
        5,
        6,
        25,
        26
      ]
    },
    {
      "id": 25,
      "x": 19.5,
      "y": 0.0,
      "z": 8.0,
      "neighbors": [
        24,
        27
      ]
    },
    {
      "id": 26,
      "x": 38.0,
      "y": 0.0,
      "z": 11.5,
      "neighbors": [
        24,
        27
      ]
    },
    {
      "id": 27,
      "x": 24.5,
      "y": 0.0,
      "z": -1.5,
      "neighbors": [
        10,
        25,
        26,
        29
      ]
    },
    {
      "id": 28,
      "x": 25.5,
      "y": 0.8,
      "z": -23.0,
      "neighbors": [
        13,
        29,
        30,
        31
      ],
      "zone": "A"
    },
    {
      "id": 29,
      "x": 25.5,
      "y": 0.8,
      "z": -13.0,
      "neighbors": [
        27,
        28,
        31
      ],
      "zone": "A"
    },
    {
      "id": 30,
      "x": 25.5,
      "y": 0.8,
      "z": -33.0,
      "neighbors": [
        28,
        31,
        34
      ],
      "zone": "A"
    },
    {
      "id": 31,
      "x": 37.5,
      "y": 0.8,
      "z": -22.5,
      "neighbors": [
        28,
        29,
        30
      ],
      "zone": "A"
    },
    {
      "id": 32,
      "x": 0.0,
      "y": 0.0,
      "z": -42.5,
      "neighbors": [
        14,
        33,
        34
      ],
      "zone": "CT"
    },
    {
      "id": 33,
      "x": -18.0,
      "y": 0.0,
      "z": -42.0,
      "neighbors": [
        19,
        22,
        32
      ],
      "zone": "CT"
    },
    {
      "id": 34,
      "x": 18.0,
      "y": 0.0,
      "z": -42.0,
      "neighbors": [
        30,
        32
      ],
      "zone": "CT"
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
      "minZ": -58.0,
      "maxZ": 58.0,
      "kind": "wall"
    },
    {
      "minX": 48.0,
      "maxX": 50.0,
      "minY": 0,
      "maxY": 20,
      "minZ": -58.0,
      "maxZ": 58.0,
      "kind": "wall"
    },
    {
      "minX": -48.0,
      "maxX": 48.0,
      "minY": 0,
      "maxY": 20,
      "minZ": -58.0,
      "maxZ": -56.0,
      "kind": "wall"
    },
    {
      "minX": -48.0,
      "maxX": 48.0,
      "minY": 0,
      "maxY": 20,
      "minZ": 56.0,
      "maxZ": 58.0,
      "kind": "wall"
    }
  ]
}) as unknown as MapDefinition;
// Ensure id matches registered key
(DE_BEYOGLU_MAP as { id: MapId }).id = 'de_beyoglu' as MapId;

registerMap(DE_BEYOGLU_MAP);
