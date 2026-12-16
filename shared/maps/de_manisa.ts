// Auto-generated map definition for de_manisa
import './de_manisa.grid.js';
import { registerMap, type MapDefinition } from '../mapData.js';
import type { MapId } from '../types.js';

export const DE_MANISA_MAP: MapDefinition = ({
  "id": "de_manisa",
  "name": "Manisa",
  "tag": "SPİL DAĞI & MESİR MEYDANI · 5v5",
  "description": "Spil Dağı eteklerinde yüksek teraslı Mesir Festival Meydanı, Sultaniye üzüm bağları ve tarihi üzüm deposu.",
  "meshMap": true,
  "modelPath": "/assets/maps/de_manisa.glb",
  "modelScale": 1.0,
  "modelOffset": {
    "x": 0.0,
    "y": 0.0,
    "z": 0.0
  },
  "minimapImage": "/assets/maps/de_manisa_minimap.png",
  "ambientSound": "wind_warm",
  "arenaHalfX": 50.0,
  "arenaHalfZ": 54.0,
  "theme": {
    "skyStops": [
      [
        0,
        "#1f68c4"
      ],
      [
        0.42,
        "#5fa4e0"
      ],
      [
        0.76,
        "#bce0f5"
      ],
      [
        1,
        "#a8c79e"
      ]
    ],
    "fogColor": "#cbe3f0",
    "fogDensity": 0.0014,
    "groundBase": "#a8c79e",
    "groundDetailA": "rgba(210, 182, 142, 0.16)",
    "groundDetailB": "rgba(140, 110, 78, 0.14)",
    "gridColor": "rgba(255, 240, 215, 0.05)",
    "wallColor": 12755320,
    "wallSecondaryColor": 11109992,
    "wallDarkColor": 5525062,
    "wallCapColor": 8612432,
    "sunColor": "#fff4d9",
    "sunIntensity": 1.55,
    "sunPitchDeg": -42.0,
    "sunYawDeg": -35.0,
    "ambientEnergy": 0.62,
    "tonemapExposure": 1.05,
    "glowIntensity": 0.24,
    "ssaoEnabled": true,
    "hemiSky": 14807807,
    "hemiGround": 10715490,
    "minimapBg": "#16241b",
    "skyTopColor": "#1f68c4",
    "skyHorizonColor": "#bce0f5",
    "groundHorizonColor": "#a8c79e",
    "groundBottomColor": "#5e6e4e",
    "ambientColor": "#dcebf5"
  },
  "lights": [
    {
      "type": "omni",
      "position": [
        -28.0,
        5.85,
        -27.5
      ],
      "color": "#ffd699",
      "energy": 1.35,
      "range": 12.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        -16.0,
        5.85,
        -27.5
      ],
      "color": "#ffd699",
      "energy": 1.35,
      "range": 12.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        -28.0,
        5.85,
        -9.0
      ],
      "color": "#ffd699",
      "energy": 1.35,
      "range": 12.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        -4.5,
        4.65,
        18.0
      ],
      "color": "#ffd699",
      "energy": 1.35,
      "range": 12.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        4.5,
        4.65,
        18.0
      ],
      "color": "#ffd699",
      "energy": 1.35,
      "range": 12.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        -4.5,
        4.65,
        -28.0
      ],
      "color": "#ffd699",
      "energy": 1.35,
      "range": 12.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        4.5,
        4.65,
        -28.0
      ],
      "color": "#ffd699",
      "energy": 1.35,
      "range": 12.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        22.0,
        3.45,
        -25.0
      ],
      "color": "#ffd699",
      "energy": 1.35,
      "range": 12.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        39.0,
        3.45,
        -25.0
      ],
      "color": "#ffd699",
      "energy": 1.35,
      "range": 12.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        27.0,
        3.45,
        12.0
      ],
      "color": "#ffd699",
      "energy": 1.35,
      "range": 12.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        39.0,
        3.45,
        12.0
      ],
      "color": "#ffd699",
      "energy": 1.35,
      "range": 12.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        -8.0,
        4.65,
        -41.5
      ],
      "color": "#ffd699",
      "energy": 1.35,
      "range": 12.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        8.0,
        4.65,
        -41.5
      ],
      "color": "#ffd699",
      "energy": 1.35,
      "range": 12.0,
      "attenuation": 1.5,
      "shadow": false
    }
  ],
  "regions": [
    {
      "id": "t_spawn",
      "name": "SPİL ETEĞİ YOLU",
      "shortLabel": "SPİL ETEĞİ",
      "minX": -44.0,
      "maxX": 44.0,
      "minZ": 24.0,
      "maxZ": 46.0,
      "color": "rgba(236, 232, 225, 0.08)"
    },
    {
      "id": "ct_spawn",
      "name": "ŞEHZADELER KAPISI",
      "shortLabel": "ŞEHZADELER",
      "minX": -44.0,
      "maxX": 44.0,
      "minZ": -48.0,
      "maxZ": -36.0,
      "color": "rgba(236, 232, 225, 0.08)"
    },
    {
      "id": "site_a",
      "name": "A · MESİR MEYDANI",
      "shortLabel": "MESİR MEYDANI",
      "minX": -34.5,
      "maxX": -13.5,
      "minZ": -28.5,
      "maxZ": -7.5,
      "color": "rgba(245, 208, 97, 0.16)",
      "isSite": true
    },
    {
      "id": "sultan_camii",
      "name": "SULTAN CAMİİ AVLUSU",
      "shortLabel": "SULTAN CAMİİ",
      "minX": -44.0,
      "maxX": -32.0,
      "minZ": -28.0,
      "maxZ": -6.0,
      "color": "rgba(236, 232, 225, 0.08)"
    },
    {
      "id": "mid",
      "name": "SULTANİYE ÜZÜM BAĞLARI",
      "shortLabel": "ÜZÜM BAĞLARI",
      "minX": -14.0,
      "maxX": 14.0,
      "minZ": -32.0,
      "maxZ": 20.0,
      "color": "rgba(236, 232, 225, 0.08)"
    },
    {
      "id": "site_b",
      "name": "B · ÜZÜM DEPOSU",
      "shortLabel": "ÜZÜM DEPOSU",
      "minX": 20.5,
      "maxX": 41.5,
      "minZ": -26.5,
      "maxZ": -5.5,
      "color": "rgba(245, 208, 97, 0.16)",
      "isSite": true
    },
    {
      "id": "loading_ramp",
      "name": "YÜKLEME RAMPASI",
      "shortLabel": "YÜKLEME RAMPASI",
      "minX": 20.0,
      "maxX": 44.0,
      "minZ": -2.0,
      "maxZ": 22.0,
      "color": "rgba(236, 232, 225, 0.08)"
    },
    {
      "id": "vineyard_path",
      "name": "BAĞ YOLU",
      "shortLabel": "BAĞ YOLU",
      "minX": -44.0,
      "maxX": -16.0,
      "minZ": -4.0,
      "maxZ": 22.0,
      "color": "rgba(236, 232, 225, 0.08)"
    }
  ],
  "captureZones": [
    {
      "id": "A",
      "label": "A · Mesir Meydanı",
      "position": {
        "x": -24.0,
        "y": 2.4,
        "z": -18.0
      },
      "radius": 6.5
    },
    {
      "id": "B",
      "label": "B · Üzüm Deposu",
      "position": {
        "x": 31.0,
        "y": 0.0,
        "z": -16.0
      },
      "radius": 6.5
    }
  ],
  "spawnPoints": {
    "alpha": [
      {
        "pos": {
          "x": -14.0,
          "y": 1.2,
          "z": 35.5
        },
        "yaw": 0.0
      },
      {
        "pos": {
          "x": -8.0,
          "y": 1.2,
          "z": 37.5
        },
        "yaw": 0.0
      },
      {
        "pos": {
          "x": -2.0,
          "y": 1.2,
          "z": 36.0
        },
        "yaw": 0.0
      },
      {
        "pos": {
          "x": 4.0,
          "y": 1.2,
          "z": 37.5
        },
        "yaw": 0.0
      },
      {
        "pos": {
          "x": 10.0,
          "y": 1.2,
          "z": 35.5
        },
        "yaw": 0.0
      },
      {
        "pos": {
          "x": 16.0,
          "y": 1.2,
          "z": 37.0
        },
        "yaw": 0.0
      }
    ],
    "omega": [
      {
        "pos": {
          "x": -14.0,
          "y": 1.2,
          "z": -43.5
        },
        "yaw": 3.142
      },
      {
        "pos": {
          "x": -8.0,
          "y": 1.2,
          "z": -45.0
        },
        "yaw": 3.142
      },
      {
        "pos": {
          "x": -2.0,
          "y": 1.2,
          "z": -43.5
        },
        "yaw": 3.142
      },
      {
        "pos": {
          "x": 4.0,
          "y": 1.2,
          "z": -45.0
        },
        "yaw": 3.142
      },
      {
        "pos": {
          "x": 10.0,
          "y": 1.2,
          "z": -43.5
        },
        "yaw": 3.142
      },
      {
        "pos": {
          "x": 16.0,
          "y": 1.2,
          "z": -44.5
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
            "y": 1.2,
            "z": 35.5
          },
          "yaw": 0.0
        },
        {
          "pos": {
            "x": -8.0,
            "y": 1.2,
            "z": 37.5
          },
          "yaw": 0.0
        },
        {
          "pos": {
            "x": -2.0,
            "y": 1.2,
            "z": 36.0
          },
          "yaw": 0.0
        },
        {
          "pos": {
            "x": 4.0,
            "y": 1.2,
            "z": 37.5
          },
          "yaw": 0.0
        },
        {
          "pos": {
            "x": 10.0,
            "y": 1.2,
            "z": 35.5
          },
          "yaw": 0.0
        },
        {
          "pos": {
            "x": 16.0,
            "y": 1.2,
            "z": 37.0
          },
          "yaw": 0.0
        }
      ],
      "omega": [
        {
          "pos": {
            "x": -14.0,
            "y": 1.2,
            "z": -43.5
          },
          "yaw": 3.142
        },
        {
          "pos": {
            "x": -8.0,
            "y": 1.2,
            "z": -45.0
          },
          "yaw": 3.142
        },
        {
          "pos": {
            "x": -2.0,
            "y": 1.2,
            "z": -43.5
          },
          "yaw": 3.142
        },
        {
          "pos": {
            "x": 4.0,
            "y": 1.2,
            "z": -45.0
          },
          "yaw": 3.142
        },
        {
          "pos": {
            "x": 10.0,
            "y": 1.2,
            "z": -43.5
          },
          "yaw": 3.142
        },
        {
          "pos": {
            "x": 16.0,
            "y": 1.2,
            "z": -44.5
          },
          "yaw": 3.142
        }
      ]
    },
    "rounds": {
      "alpha": [
        {
          "pos": {
            "x": -37.0,
            "y": 1.2,
            "z": 26.0
          },
          "yaw": 0.0
        },
        {
          "pos": {
            "x": -32.0,
            "y": 1.2,
            "z": 28.5
          },
          "yaw": 0.0
        },
        {
          "pos": {
            "x": -25.0,
            "y": 1.2,
            "z": 26.5
          },
          "yaw": 0.0
        },
        {
          "pos": {
            "x": -8.0,
            "y": 1.2,
            "z": 16.5
          },
          "yaw": 0.0
        },
        {
          "pos": {
            "x": 0.0,
            "y": 1.2,
            "z": 17.5
          },
          "yaw": 0.0
        },
        {
          "pos": {
            "x": 8.0,
            "y": 1.2,
            "z": 16.5
          },
          "yaw": 0.0
        }
      ],
      "omega": [
        {
          "pos": {
            "x": -24.0,
            "y": 2.4,
            "z": -30.5
          },
          "yaw": 3.142
        },
        {
          "pos": {
            "x": -18.5,
            "y": 2.4,
            "z": -29.5
          },
          "yaw": 3.142
        },
        {
          "pos": {
            "x": -28.5,
            "y": 2.4,
            "z": -30.0
          },
          "yaw": 3.142
        },
        {
          "pos": {
            "x": 24.0,
            "y": 0.0,
            "z": -29.5
          },
          "yaw": 3.142
        },
        {
          "pos": {
            "x": 29.5,
            "y": 0.0,
            "z": -28.0
          },
          "yaw": 3.142
        },
        {
          "pos": {
            "x": 34.5,
            "y": 0.0,
            "z": -24.5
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
      "y": 1.2,
      "z": 35.0,
      "neighbors": [
        1,
        2,
        3
      ]
    },
    {
      "id": 1,
      "x": -18.0,
      "y": 1.2,
      "z": 33.0,
      "neighbors": [
        0,
        4,
        5
      ]
    },
    {
      "id": 2,
      "x": 18.0,
      "y": 1.2,
      "z": 33.0,
      "neighbors": [
        0,
        3,
        21
      ]
    },
    {
      "id": 3,
      "x": 0.0,
      "y": 1.2,
      "z": 25.0,
      "neighbors": [
        0,
        2,
        5,
        13
      ]
    },
    {
      "id": 4,
      "x": -37.0,
      "y": 1.2,
      "z": 26.0,
      "neighbors": [
        1,
        5,
        6
      ]
    },
    {
      "id": 5,
      "x": -24.0,
      "y": 1.2,
      "z": 25.0,
      "neighbors": [
        1,
        3,
        4
      ]
    },
    {
      "id": 6,
      "x": -37.0,
      "y": 1.8,
      "z": 18.0,
      "neighbors": [
        4,
        7
      ]
    },
    {
      "id": 7,
      "x": -37.0,
      "y": 2.4,
      "z": 8.0,
      "neighbors": [
        6,
        8,
        9
      ]
    },
    {
      "id": 8,
      "x": -37.0,
      "y": 2.4,
      "z": -4.0,
      "neighbors": [
        7,
        10,
        11
      ]
    },
    {
      "id": 9,
      "x": -26.0,
      "y": 1.8,
      "z": 7.0,
      "neighbors": [
        7,
        14
      ]
    },
    {
      "id": 10,
      "x": -33.5,
      "y": 2.4,
      "z": -18.0,
      "neighbors": [
        8,
        11,
        12
      ],
      "zone": "A"
    },
    {
      "id": 11,
      "x": -24.0,
      "y": 2.4,
      "z": -18.0,
      "neighbors": [
        8,
        10,
        12,
        28,
        29
      ],
      "zone": "A"
    },
    {
      "id": 12,
      "x": -24.0,
      "y": 2.4,
      "z": -29.0,
      "neighbors": [
        10,
        11,
        29,
        30
      ],
      "zone": "A"
    },
    {
      "id": 28,
      "x": -18.0,
      "y": 2.4,
      "z": -10.0,
      "neighbors": [
        11,
        16
      ],
      "zone": "A"
    },
    {
      "id": 29,
      "x": -15.5,
      "y": 2.4,
      "z": -20.0,
      "neighbors": [
        11,
        12,
        17
      ],
      "zone": "A"
    },
    {
      "id": 13,
      "x": 0.0,
      "y": 1.2,
      "z": 16.0,
      "neighbors": [
        3,
        14,
        15
      ]
    },
    {
      "id": 14,
      "x": -8.0,
      "y": 1.2,
      "z": 7.0,
      "neighbors": [
        9,
        13,
        16,
        18
      ]
    },
    {
      "id": 15,
      "x": 8.0,
      "y": 1.2,
      "z": 7.0,
      "neighbors": [
        13,
        19,
        20
      ]
    },
    {
      "id": 16,
      "x": -9.5,
      "y": 1.5,
      "z": -10.0,
      "neighbors": [
        14,
        17,
        18,
        28
      ]
    },
    {
      "id": 17,
      "x": -8.0,
      "y": 1.2,
      "z": -20.0,
      "neighbors": [
        16,
        18,
        29,
        32
      ]
    },
    {
      "id": 18,
      "x": 0.0,
      "y": 1.2,
      "z": -11.0,
      "neighbors": [
        14,
        16,
        17,
        19,
        32
      ]
    },
    {
      "id": 19,
      "x": 9.5,
      "y": 1.2,
      "z": -11.0,
      "neighbors": [
        15,
        18,
        24,
        32
      ]
    },
    {
      "id": 20,
      "x": 17.0,
      "y": 0.6,
      "z": 7.0,
      "neighbors": [
        15,
        23
      ]
    },
    {
      "id": 21,
      "x": 33.0,
      "y": 1.2,
      "z": 26.0,
      "neighbors": [
        2,
        22
      ]
    },
    {
      "id": 22,
      "x": 33.0,
      "y": 0.6,
      "z": 18.0,
      "neighbors": [
        21,
        23
      ]
    },
    {
      "id": 23,
      "x": 31.0,
      "y": 0.0,
      "z": 7.0,
      "neighbors": [
        20,
        22,
        25,
        27
      ]
    },
    {
      "id": 24,
      "x": 21.5,
      "y": 0.0,
      "z": -11.0,
      "neighbors": [
        19,
        25,
        26
      ],
      "zone": "B"
    },
    {
      "id": 25,
      "x": 31.0,
      "y": 0.0,
      "z": -16.0,
      "neighbors": [
        23,
        24,
        26,
        27
      ],
      "zone": "B"
    },
    {
      "id": 26,
      "x": 24.0,
      "y": 0.0,
      "z": -28.0,
      "neighbors": [
        24,
        25,
        33
      ],
      "zone": "B"
    },
    {
      "id": 27,
      "x": 43.0,
      "y": 0.0,
      "z": 3.5,
      "neighbors": [
        23,
        25,
        34
      ]
    },
    {
      "id": 34,
      "x": 43.0,
      "y": 2.0,
      "z": -15.0,
      "neighbors": [
        27
      ],
      "zone": "B"
    },
    {
      "id": 30,
      "x": -24.0,
      "y": 1.2,
      "z": -43.0,
      "neighbors": [
        12,
        31
      ]
    },
    {
      "id": 31,
      "x": 0.0,
      "y": 1.2,
      "z": -43.5,
      "neighbors": [
        30,
        32,
        33
      ]
    },
    {
      "id": 32,
      "x": 0.0,
      "y": 1.2,
      "z": -31.0,
      "neighbors": [
        17,
        18,
        19,
        31
      ]
    },
    {
      "id": 33,
      "x": 24.0,
      "y": 1.2,
      "z": -43.0,
      "neighbors": [
        26,
        31
      ]
    }
  ],
  "walls": [],
  "props": [],
  "colliders": [
    {
      "minX": -52.0,
      "maxX": -50.0,
      "minY": 0,
      "maxY": 20,
      "minZ": -56.0,
      "maxZ": 56.0,
      "kind": "wall"
    },
    {
      "minX": 50.0,
      "maxX": 52.0,
      "minY": 0,
      "maxY": 20,
      "minZ": -56.0,
      "maxZ": 56.0,
      "kind": "wall"
    },
    {
      "minX": -50.0,
      "maxX": 50.0,
      "minY": 0,
      "maxY": 20,
      "minZ": -56.0,
      "maxZ": -54.0,
      "kind": "wall"
    },
    {
      "minX": -50.0,
      "maxX": 50.0,
      "minY": 0,
      "maxY": 20,
      "minZ": 54.0,
      "maxZ": 56.0,
      "kind": "wall"
    }
  ]
}) as unknown as MapDefinition;
// Ensure id matches registered key
(DE_MANISA_MAP as { id: MapId }).id = 'de_manisa' as MapId;

registerMap(DE_MANISA_MAP);
