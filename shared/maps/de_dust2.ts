// Auto-generated map definition for de_dust2
import './de_dust2.grid.js';
import { registerMap, type MapDefinition } from '../mapData.js';
import type { MapId } from '../types.js';

export const DE_DUST2_MAP: MapDefinition = ({
  "id": "de_dust2",
  "name": "Dust 2 (Modern)",
  "tag": "KLASİK CS2 · MODERN 5v5",
  "description": "Modern PBR dokularla yeniden inşa edilmiş Dust 2 — Uzun A, Kısa (Catwalk), Orta Kapılar ve B Tünelleri.",
  "meshMap": true,
  "modelPath": "/assets/maps/de_dust2.glb",
  "modelScale": 1.0,
  "modelOffset": {
    "x": 0.0,
    "y": 0.0,
    "z": 0.0
  },
  "minimapImage": "/assets/maps/de_dust2_minimap.png",
  "ambientSound": "wind_warm",
  "arenaHalfX": 52.0,
  "arenaHalfZ": 58.0,
  "theme": {
    "skyStops": [
      [
        0,
        "#1e5eb8"
      ],
      [
        0.35,
        "#4c90d6"
      ],
      [
        0.7,
        "#d9ccb4"
      ],
      [
        0.88,
        "#f2d6b3"
      ],
      [
        1,
        "#c89f72"
      ]
    ],
    "fogColor": "#edd6b8",
    "fogDensity": 0.0018,
    "groundBase": "#c6a47a",
    "groundDetailA": "rgba(210, 182, 142, 0.16)",
    "groundDetailB": "rgba(140, 110, 78, 0.14)",
    "gridColor": "rgba(255, 240, 215, 0.05)",
    "wallColor": 12755320,
    "wallSecondaryColor": 11109992,
    "wallDarkColor": 5525062,
    "wallCapColor": 8612432,
    "sunColor": "#fff1d4",
    "sunIntensity": 1.55,
    "sunPitchDeg": -44.0,
    "sunYawDeg": 42.0,
    "ambientEnergy": 0.58,
    "tonemapExposure": 1.05,
    "glowIntensity": 0.28,
    "ssaoEnabled": true,
    "hemiSky": 14807807,
    "hemiGround": 10715490,
    "minimapBg": "#0f1923",
    "skyTopColor": "#2d6ec4",
    "skyHorizonColor": "#f2d6b3",
    "groundHorizonColor": "#d9b48a",
    "groundBottomColor": "#8a6846",
    "ambientColor": "#ebd7be"
  },
  "lights": [
    {
      "type": "omni",
      "position": [
        -42.5,
        4.25,
        20.5
      ],
      "color": "#ffbe6b",
      "energy": 2.8,
      "range": 15.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        -31.8,
        4.25,
        3.0
      ],
      "color": "#ffbe6b",
      "energy": 2.8,
      "range": 15.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        -42.5,
        4.25,
        -6.0
      ],
      "color": "#ffbe6b",
      "energy": 2.6,
      "range": 14.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        -22.5,
        3.25,
        -6.0
      ],
      "color": "#ffbe6b",
      "energy": 2.5,
      "range": 14.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        24.0,
        3.25,
        15.0
      ],
      "color": "#ffbe6b",
      "energy": 2.4,
      "range": 14.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        44.5,
        5.85,
        -30.0
      ],
      "color": "#ffd08a",
      "energy": 2.2,
      "range": 16.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        -20.0,
        4.25,
        -47.5
      ],
      "color": "#ffd08a",
      "energy": 2.2,
      "range": 16.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        -8.5,
        3.85,
        24.5
      ],
      "color": "#ffd08a",
      "energy": 2.0,
      "range": 15.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        11.5,
        3.85,
        -47.5
      ],
      "color": "#ffd08a",
      "energy": 2.2,
      "range": 16.0,
      "attenuation": 1.5,
      "shadow": false
    }
  ],
  "regions": [
    {
      "id": "t_spawn",
      "name": "T ÜSSÜ (ALPHA)",
      "shortLabel": "T SPAWN",
      "minX": -28.0,
      "maxX": 28.0,
      "minZ": 36.0,
      "maxZ": 54.0,
      "color": "rgba(23, 230, 178, 0.14)"
    },
    {
      "id": "ct_spawn",
      "name": "CT ÜSSÜ (OMEGA)",
      "shortLabel": "CT SPAWN",
      "minX": -16.0,
      "maxX": 23.0,
      "minZ": -50.0,
      "maxZ": -35.0,
      "color": "rgba(255, 70, 85, 0.14)"
    },
    {
      "id": "site_a",
      "name": "A · BOMBA BÖLGESİ",
      "shortLabel": "A SITE",
      "minX": 24.0,
      "maxX": 47.0,
      "minZ": -49.0,
      "maxZ": -25.0,
      "color": "rgba(245, 208, 97, 0.16)",
      "isSite": true
    },
    {
      "id": "site_b",
      "name": "B · BOMBA BÖLGESİ",
      "shortLabel": "B SITE",
      "minX": -47.0,
      "maxX": -18.0,
      "minZ": -50.0,
      "maxZ": -16.0,
      "color": "rgba(56, 189, 248, 0.16)",
      "isSite": true
    },
    {
      "id": "long_a",
      "name": "UZUN A (LONG)",
      "shortLabel": "LONG A",
      "minX": 23.0,
      "maxX": 47.0,
      "minZ": -25.0,
      "maxZ": 34.0,
      "color": "rgba(236, 232, 225, 0.08)"
    },
    {
      "id": "catwalk",
      "name": "KISA A (CATWALK)",
      "shortLabel": "SHORT A",
      "minX": 10.0,
      "maxX": 24.0,
      "minZ": -27.0,
      "maxZ": 4.0,
      "color": "rgba(236, 232, 225, 0.08)"
    },
    {
      "id": "mid",
      "name": "ORTA (MID)",
      "shortLabel": "MID",
      "minX": -14.0,
      "maxX": 14.0,
      "minZ": -35.0,
      "maxZ": 35.0,
      "color": "rgba(236, 232, 225, 0.08)"
    },
    {
      "id": "lower_b",
      "name": "ALT B TÜNEL",
      "shortLabel": "LOWER B",
      "minX": -30.0,
      "maxX": -10.0,
      "minZ": -12.0,
      "maxZ": 13.0,
      "color": "rgba(236, 232, 225, 0.08)"
    },
    {
      "id": "upper_b",
      "name": "ÜST B TÜNEL",
      "shortLabel": "UPPER B",
      "minX": -46.0,
      "maxX": -30.0,
      "minZ": -16.0,
      "maxZ": 34.0,
      "color": "rgba(236, 232, 225, 0.08)"
    }
  ],
  "captureZones": [
    {
      "id": "A",
      "label": "A · A Bölgesi",
      "position": {
        "x": 34.0,
        "y": 2.0,
        "z": -34.0
      },
      "radius": 6.5
    },
    {
      "id": "B",
      "label": "B · B Bölgesi",
      "position": {
        "x": -32.0,
        "y": 0.4,
        "z": -31.0
      },
      "radius": 6.5
    }
  ],
  "spawnPoints": {
    "alpha": [
      {
        "pos": {
          "x": -14.0,
          "y": 1.6,
          "z": 46.0
        },
        "yaw": 0.0
      },
      {
        "pos": {
          "x": -7.0,
          "y": 1.6,
          "z": 46.0
        },
        "yaw": 0.0
      },
      {
        "pos": {
          "x": 0.0,
          "y": 1.6,
          "z": 46.0
        },
        "yaw": 0.0
      },
      {
        "pos": {
          "x": 7.0,
          "y": 1.6,
          "z": 46.0
        },
        "yaw": 0.0
      },
      {
        "pos": {
          "x": 14.0,
          "y": 1.6,
          "z": 46.0
        },
        "yaw": 0.0
      },
      {
        "pos": {
          "x": 0.0,
          "y": 1.6,
          "z": 50.5
        },
        "yaw": 0.0
      }
    ],
    "omega": [
      {
        "pos": {
          "x": -9.0,
          "y": 0.0,
          "z": -42.0
        },
        "yaw": 3.142
      },
      {
        "pos": {
          "x": -3.0,
          "y": 0.0,
          "z": -42.0
        },
        "yaw": 3.142
      },
      {
        "pos": {
          "x": 3.0,
          "y": 0.0,
          "z": -42.0
        },
        "yaw": 3.142
      },
      {
        "pos": {
          "x": 9.0,
          "y": 0.0,
          "z": -42.0
        },
        "yaw": 3.142
      },
      {
        "pos": {
          "x": -4.0,
          "y": 0.0,
          "z": -46.5
        },
        "yaw": 3.142
      },
      {
        "pos": {
          "x": 6.0,
          "y": 0.0,
          "z": -46.5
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
            "x": -14.0,
            "y": 1.6,
            "z": 46.0
          },
          "yaw": 0.0
        },
        {
          "pos": {
            "x": -7.0,
            "y": 1.6,
            "z": 46.0
          },
          "yaw": 0.0
        },
        {
          "pos": {
            "x": 0.0,
            "y": 1.6,
            "z": 46.0
          },
          "yaw": 0.0
        },
        {
          "pos": {
            "x": 7.0,
            "y": 1.6,
            "z": 46.0
          },
          "yaw": 0.0
        },
        {
          "pos": {
            "x": 14.0,
            "y": 1.6,
            "z": 46.0
          },
          "yaw": 0.0
        },
        {
          "pos": {
            "x": 0.0,
            "y": 1.6,
            "z": 50.5
          },
          "yaw": 0.0
        }
      ],
      "omega": [
        {
          "pos": {
            "x": -9.0,
            "y": 0.0,
            "z": -42.0
          },
          "yaw": 3.142
        },
        {
          "pos": {
            "x": -3.0,
            "y": 0.0,
            "z": -42.0
          },
          "yaw": 3.142
        },
        {
          "pos": {
            "x": 3.0,
            "y": 0.0,
            "z": -42.0
          },
          "yaw": 3.142
        },
        {
          "pos": {
            "x": 9.0,
            "y": 0.0,
            "z": -42.0
          },
          "yaw": 3.142
        },
        {
          "pos": {
            "x": -4.0,
            "y": 0.0,
            "z": -46.5
          },
          "yaw": 3.142
        },
        {
          "pos": {
            "x": 6.0,
            "y": 0.0,
            "z": -46.5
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
            "z": 31.0
          },
          "yaw": 0.0
        },
        {
          "pos": {
            "x": -27.0,
            "y": 0.0,
            "z": 31.0
          },
          "yaw": 0.0
        },
        {
          "pos": {
            "x": -5.0,
            "y": 0.0,
            "z": 29.0
          },
          "yaw": 0.0
        },
        {
          "pos": {
            "x": 5.0,
            "y": 0.0,
            "z": 29.0
          },
          "yaw": 0.0
        },
        {
          "pos": {
            "x": 22.0,
            "y": 0.0,
            "z": 29.0
          },
          "yaw": 0.0
        },
        {
          "pos": {
            "x": 29.0,
            "y": 0.0,
            "z": 29.0
          },
          "yaw": 0.0
        }
      ],
      "omega": [
        {
          "pos": {
            "x": -24.0,
            "y": 0.4,
            "z": -29.0
          },
          "yaw": 3.142
        },
        {
          "pos": {
            "x": -11.0,
            "y": 0.0,
            "z": -27.0
          },
          "yaw": 3.142
        },
        {
          "pos": {
            "x": -2.0,
            "y": 0.0,
            "z": -27.0
          },
          "yaw": 3.142
        },
        {
          "pos": {
            "x": 8.0,
            "y": 0.0,
            "z": -27.0
          },
          "yaw": 3.142
        },
        {
          "pos": {
            "x": 27.5,
            "y": 2.0,
            "z": -31.0
          },
          "yaw": 3.142
        },
        {
          "pos": {
            "x": 36.0,
            "y": 2.0,
            "z": -31.0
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
      "z": 46.0,
      "neighbors": [
        1,
        2,
        3
      ]
    },
    {
      "id": 1,
      "x": -22.0,
      "y": 0.8,
      "z": 38.5,
      "neighbors": [
        0,
        4
      ]
    },
    {
      "id": 2,
      "x": 0.0,
      "y": 0.8,
      "z": 38.0,
      "neighbors": [
        0,
        15
      ]
    },
    {
      "id": 3,
      "x": 22.0,
      "y": 0.8,
      "z": 38.5,
      "neighbors": [
        0,
        8
      ]
    },
    {
      "id": 4,
      "x": -32.0,
      "y": 0.0,
      "z": 31.0,
      "neighbors": [
        1,
        5,
        15
      ]
    },
    {
      "id": 5,
      "x": -36.0,
      "y": 1.0,
      "z": 22.0,
      "neighbors": [
        4,
        6
      ]
    },
    {
      "id": 6,
      "x": -36.0,
      "y": 1.0,
      "z": 8.5,
      "neighbors": [
        5,
        7,
        22
      ]
    },
    {
      "id": 7,
      "x": -36.0,
      "y": 0.7,
      "z": -12.0,
      "neighbors": [
        6,
        24
      ]
    },
    {
      "id": 8,
      "x": 28.5,
      "y": 0.0,
      "z": 29.0,
      "neighbors": [
        3,
        9,
        15
      ]
    },
    {
      "id": 9,
      "x": 28.5,
      "y": 0.0,
      "z": 18.0,
      "neighbors": [
        8,
        10
      ]
    },
    {
      "id": 10,
      "x": 39.0,
      "y": 0.0,
      "z": 18.0,
      "neighbors": [
        9,
        11,
        12
      ]
    },
    {
      "id": 11,
      "x": 41.0,
      "y": 0.0,
      "z": 23.0,
      "neighbors": [
        10
      ]
    },
    {
      "id": 12,
      "x": 39.0,
      "y": 0.0,
      "z": 4.0,
      "neighbors": [
        10,
        13
      ]
    },
    {
      "id": 13,
      "x": 39.0,
      "y": 0.0,
      "z": -11.0,
      "neighbors": [
        12,
        14
      ]
    },
    {
      "id": 14,
      "x": 40.0,
      "y": 1.0,
      "z": -20.0,
      "neighbors": [
        13,
        28
      ]
    },
    {
      "id": 15,
      "x": 0.0,
      "y": 0.0,
      "z": 28.0,
      "neighbors": [
        2,
        4,
        8,
        16
      ]
    },
    {
      "id": 16,
      "x": 0.0,
      "y": 0.0,
      "z": 14.0,
      "neighbors": [
        15,
        17
      ]
    },
    {
      "id": 17,
      "x": 0.0,
      "y": 0.0,
      "z": 0.0,
      "neighbors": [
        16,
        18,
        21,
        23
      ]
    },
    {
      "id": 18,
      "x": 0.0,
      "y": 0.0,
      "z": -11.0,
      "neighbors": [
        17,
        19,
        23
      ]
    },
    {
      "id": 19,
      "x": 0.0,
      "y": 0.0,
      "z": -18.0,
      "neighbors": [
        18,
        20
      ]
    },
    {
      "id": 20,
      "x": 0.0,
      "y": 0.0,
      "z": -27.0,
      "neighbors": [
        19,
        25,
        26,
        27
      ]
    },
    {
      "id": 21,
      "x": 11.5,
      "y": 1.0,
      "z": -0.5,
      "neighbors": [
        17,
        29
      ]
    },
    {
      "id": 22,
      "x": -27.5,
      "y": 0.5,
      "z": 8.5,
      "neighbors": [
        6,
        23
      ]
    },
    {
      "id": 23,
      "x": -16.0,
      "y": 0.0,
      "z": -5.5,
      "neighbors": [
        17,
        18,
        22
      ]
    },
    {
      "id": 24,
      "x": -32.0,
      "y": 0.4,
      "z": -30.0,
      "neighbors": [
        7,
        25,
        26,
        31
      ],
      "zone": "B"
    },
    {
      "id": 25,
      "x": -18.0,
      "y": 0.2,
      "z": -26.0,
      "neighbors": [
        20,
        24
      ]
    },
    {
      "id": 26,
      "x": -18.0,
      "y": 0.2,
      "z": -37.0,
      "neighbors": [
        20,
        24,
        27
      ]
    },
    {
      "id": 31,
      "x": -39.0,
      "y": 1.4,
      "z": -41.0,
      "neighbors": [
        24
      ],
      "zone": "B"
    },
    {
      "id": 27,
      "x": 2.0,
      "y": 0.0,
      "z": -42.0,
      "neighbors": [
        20,
        26,
        30
      ]
    },
    {
      "id": 28,
      "x": 34.0,
      "y": 2.0,
      "z": -34.0,
      "neighbors": [
        14,
        30,
        32,
        33
      ],
      "zone": "A"
    },
    {
      "id": 29,
      "x": 19.0,
      "y": 2.0,
      "z": -12.0,
      "neighbors": [
        21,
        32
      ]
    },
    {
      "id": 30,
      "x": 20.5,
      "y": 1.0,
      "z": -41.0,
      "neighbors": [
        27,
        28
      ]
    },
    {
      "id": 32,
      "x": 22.0,
      "y": 2.0,
      "z": -25.0,
      "neighbors": [
        29,
        28
      ]
    },
    {
      "id": 33,
      "x": 40.5,
      "y": 2.0,
      "z": -44.0,
      "neighbors": [
        28
      ],
      "zone": "A"
    }
  ],
  "walls": [],
  "props": [],
  "colliders": [
    {
      "minX": -54.0,
      "maxX": -52.0,
      "minY": 0,
      "maxY": 20,
      "minZ": -60.0,
      "maxZ": 60.0,
      "kind": "wall"
    },
    {
      "minX": 52.0,
      "maxX": 54.0,
      "minY": 0,
      "maxY": 20,
      "minZ": -60.0,
      "maxZ": 60.0,
      "kind": "wall"
    },
    {
      "minX": -52.0,
      "maxX": 52.0,
      "minY": 0,
      "maxY": 20,
      "minZ": -60.0,
      "maxZ": -58.0,
      "kind": "wall"
    },
    {
      "minX": -52.0,
      "maxX": 52.0,
      "minY": 0,
      "maxY": 20,
      "minZ": 58.0,
      "maxZ": 60.0,
      "kind": "wall"
    }
  ]
}) as unknown as MapDefinition;
// Ensure id matches registered key
(DE_DUST2_MAP as { id: MapId }).id = 'de_dust2' as MapId;

registerMap(DE_DUST2_MAP);
