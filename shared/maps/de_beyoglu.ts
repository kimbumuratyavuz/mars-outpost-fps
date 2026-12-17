// Auto-generated map definition for de_beyoglu
import './de_beyoglu.grid.js';
import { registerMap, type MapDefinition } from '../mapData.js';
import type { MapId } from '../types.js';

export const DE_BEYOGLU_MAP: MapDefinition = ({
  "id": "de_beyoglu",
  "name": "Beyoğlu / Taksim",
  "tag": "İSTİKLAL & METRO · GÜNDÜZ 5v5",
  "description": "Güneşli İstanbul gündüzünde Galata Meydanı'ndan Gezi Parkı'na diyagonal İstiklal Caddesi, açılı nostaljik kırmızı tramvay, Taksim Cumhuriyet Meydanı, Çiçek Pasajı ve yeraltı Metro Alt Geçidi.",
  "meshMap": true,
  "modelPath": "/assets/maps/de_beyoglu.glb",
  "modelScale": 1.0,
  "modelOffset": {
    "x": 0.0,
    "y": 0.0,
    "z": 0.0
  },
  "minimapImage": "/assets/maps/de_beyoglu_minimap.png",
  "ambientSound": "mountain_breeze",
  "arenaHalfX": 54.0,
  "arenaHalfZ": 46.0,
  "theme": {
    "skyStops": [
      [
        0.0,
        "#1d66c2"
      ],
      [
        0.42,
        "#5fa0de"
      ],
      [
        0.78,
        "#c4e0f7"
      ],
      [
        1.0,
        "#dce8f2"
      ]
    ],
    "fogColor": "#cfe2f0",
    "fogDensity": 0.0013,
    "groundBase": "#8c919b",
    "groundDetailA": "rgba(215, 224, 236, 0.16)",
    "groundDetailB": "rgba(96, 104, 118, 0.16)",
    "gridColor": "rgba(255, 255, 255, 0.05)",
    "wallColor": 12755320,
    "wallSecondaryColor": 11109992,
    "wallDarkColor": 5525062,
    "wallCapColor": 8612432,
    "sunColor": "#fff4d9",
    "sunIntensity": 1.55,
    "sunPitchDeg": -40.0,
    "sunYawDeg": 42.0,
    "ambientEnergy": 0.62,
    "tonemapExposure": 1.02,
    "glowIntensity": 0.16,
    "ssaoEnabled": true,
    "hemiSky": 13887231,
    "hemiGround": 7502964,
    "minimapBg": "#121d2b",
    "skyTopColor": "#1d66c2",
    "skyHorizonColor": "#c4e0f7",
    "groundHorizonColor": "#b8c8d6",
    "groundBottomColor": "#6a7682",
    "ambientColor": "#dce8f5"
  },
  "lights": [
    {
      "type": "omni",
      "position": [
        10.5,
        5.2,
        20.0
      ],
      "color": "#fff0d4",
      "energy": 1.6,
      "range": 20.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        -24.0,
        1.4,
        36.7
      ],
      "color": "#d8f0ff",
      "energy": 2.0,
      "range": 18.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        0.0,
        1.4,
        36.7
      ],
      "color": "#fff3dc",
      "energy": 2.0,
      "range": 19.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        24.0,
        1.4,
        36.7
      ],
      "color": "#d8f0ff",
      "energy": 2.0,
      "range": 18.0,
      "attenuation": 1.5,
      "shadow": false
    },
    {
      "type": "omni",
      "position": [
        -13.5,
        1.3,
        24.5
      ],
      "color": "#fff3dc",
      "energy": 1.8,
      "range": 16.0,
      "attenuation": 1.5,
      "shadow": false
    }
  ],
  "regions": [
    {
      "id": "galata_meydani",
      "name": "GALATA MEYDANI",
      "shortLabel": "GALATA",
      "minX": -50.0,
      "maxX": -35.0,
      "minZ": -18.0,
      "maxZ": 18.0,
      "color": "rgba(236, 232, 225, 0.08)"
    },
    {
      "id": "gezi_parki",
      "name": "TAKSİM GEZİ PARKI",
      "shortLabel": "GEZİ",
      "minX": 34.0,
      "maxX": 50.0,
      "minZ": -24.0,
      "maxZ": 24.0,
      "color": "rgba(236, 232, 225, 0.08)"
    },
    {
      "id": "istiklal",
      "name": "İSTİKLAL CADDESİ",
      "shortLabel": "İSTİKLAL",
      "minX": -30.0,
      "maxX": 34.0,
      "minZ": -15.0,
      "maxZ": 13.0,
      "color": "rgba(236, 232, 225, 0.08)"
    },
    {
      "id": "tramvay",
      "name": "NOSTALJİK TRAMVAY",
      "shortLabel": "TRAMVAY",
      "minX": -10.0,
      "maxX": 8.0,
      "minZ": -7.0,
      "maxZ": 6.0,
      "color": "rgba(236, 232, 225, 0.08)"
    },
    {
      "id": "site_a",
      "name": "A · TAKSİM MEYDANI",
      "shortLabel": "A SITE",
      "minX": -10.0,
      "maxX": 25.0,
      "minZ": -41.0,
      "maxZ": -16.0,
      "color": "rgba(245, 208, 97, 0.16)",
      "isSite": true
    },
    {
      "id": "site_b",
      "name": "B · ÇİÇEK PASAJI",
      "shortLabel": "B SITE",
      "minX": -4.0,
      "maxX": 25.0,
      "minZ": 13.0,
      "maxZ": 27.0,
      "color": "rgba(245, 208, 97, 0.16)",
      "isSite": true
    },
    {
      "id": "metro_altgecit",
      "name": "METRO ALT GEÇİDİ",
      "shortLabel": "METRO",
      "minX": -39.0,
      "maxX": 40.0,
      "minZ": 30.0,
      "maxZ": 41.0,
      "color": "rgba(236, 232, 225, 0.08)"
    },
    {
      "id": "nevizade",
      "name": "NEVİZADE SOKAĞI",
      "shortLabel": "NEVİZADE",
      "minX": -44.0,
      "maxX": -15.0,
      "minZ": -41.0,
      "maxZ": -14.0,
      "color": "rgba(236, 232, 225, 0.08)"
    }
  ],
  "captureZones": [
    {
      "id": "A",
      "label": "A · Taksim Meydanı",
      "position": {
        "x": 5.5,
        "y": 1.2,
        "z": -26.5
      },
      "radius": 6.5
    },
    {
      "id": "B",
      "label": "B · Çiçek Pasajı",
      "position": {
        "x": 10.5,
        "y": 0.0,
        "z": 20.0
      },
      "radius": 6.2
    }
  ],
  "spawnPoints": {
    "alpha": [
      {
        "pos": {
          "x": -46.5,
          "y": 1.6,
          "z": -10.5
        },
        "yaw": -1.571
      },
      {
        "pos": {
          "x": -45.5,
          "y": 1.6,
          "z": -6.0
        },
        "yaw": -1.571
      },
      {
        "pos": {
          "x": -46.5,
          "y": 1.6,
          "z": -1.5
        },
        "yaw": -1.571
      },
      {
        "pos": {
          "x": -46.5,
          "y": 1.6,
          "z": 3.0
        },
        "yaw": -1.571
      },
      {
        "pos": {
          "x": -45.5,
          "y": 1.6,
          "z": 7.5
        },
        "yaw": -1.571
      },
      {
        "pos": {
          "x": -46.5,
          "y": 1.6,
          "z": 11.5
        },
        "yaw": -1.571
      }
    ],
    "omega": [
      {
        "pos": {
          "x": 45.5,
          "y": 0.0,
          "z": -11.5
        },
        "yaw": 1.571
      },
      {
        "pos": {
          "x": 44.5,
          "y": 0.0,
          "z": -7.0
        },
        "yaw": 1.571
      },
      {
        "pos": {
          "x": 45.5,
          "y": 0.0,
          "z": -2.5
        },
        "yaw": 1.571
      },
      {
        "pos": {
          "x": 45.5,
          "y": 0.0,
          "z": 2.0
        },
        "yaw": 1.571
      },
      {
        "pos": {
          "x": 44.5,
          "y": 0.0,
          "z": 6.5
        },
        "yaw": 1.571
      },
      {
        "pos": {
          "x": 45.5,
          "y": 0.0,
          "z": 11.0
        },
        "yaw": 1.571
      }
    ]
  },
  "spawnPointsByMode": {
    "bomb": {
      "alpha": [
        {
          "pos": {
            "x": -46.5,
            "y": 1.6,
            "z": -10.5
          },
          "yaw": -1.571
        },
        {
          "pos": {
            "x": -45.5,
            "y": 1.6,
            "z": -6.0
          },
          "yaw": -1.571
        },
        {
          "pos": {
            "x": -46.5,
            "y": 1.6,
            "z": -1.5
          },
          "yaw": -1.571
        },
        {
          "pos": {
            "x": -46.5,
            "y": 1.6,
            "z": 3.0
          },
          "yaw": -1.571
        },
        {
          "pos": {
            "x": -45.5,
            "y": 1.6,
            "z": 7.5
          },
          "yaw": -1.571
        },
        {
          "pos": {
            "x": -46.5,
            "y": 1.6,
            "z": 11.5
          },
          "yaw": -1.571
        }
      ],
      "omega": [
        {
          "pos": {
            "x": 45.5,
            "y": 0.0,
            "z": -11.5
          },
          "yaw": 1.571
        },
        {
          "pos": {
            "x": 44.5,
            "y": 0.0,
            "z": -7.0
          },
          "yaw": 1.571
        },
        {
          "pos": {
            "x": 45.5,
            "y": 0.0,
            "z": -2.5
          },
          "yaw": 1.571
        },
        {
          "pos": {
            "x": 45.5,
            "y": 0.0,
            "z": 2.0
          },
          "yaw": 1.571
        },
        {
          "pos": {
            "x": 44.5,
            "y": 0.0,
            "z": 6.5
          },
          "yaw": 1.571
        },
        {
          "pos": {
            "x": 45.5,
            "y": 0.0,
            "z": 11.0
          },
          "yaw": 1.571
        }
      ]
    },
    "rounds": {
      "alpha": [
        {
          "pos": {
            "x": -37.5,
            "y": 0.0,
            "z": -23.0
          },
          "yaw": -1.571
        },
        {
          "pos": {
            "x": -36.0,
            "y": 0.0,
            "z": -34.0
          },
          "yaw": -1.571
        },
        {
          "pos": {
            "x": -26.5,
            "y": 0.0,
            "z": -16.5
          },
          "yaw": -1.2
        },
        {
          "pos": {
            "x": -34.0,
            "y": 0.0,
            "z": 17.5
          },
          "yaw": -1.571
        },
        {
          "pos": {
            "x": -34.0,
            "y": 0.0,
            "z": 22.5
          },
          "yaw": 3.142
        },
        {
          "pos": {
            "x": -24.0,
            "y": 0.0,
            "z": 6.0
          },
          "yaw": -1.571
        }
      ],
      "omega": [
        {
          "pos": {
            "x": 21.5,
            "y": 1.2,
            "z": -25.5
          },
          "yaw": 1.571
        },
        {
          "pos": {
            "x": 21.0,
            "y": 1.2,
            "z": -31.0
          },
          "yaw": 1.571
        },
        {
          "pos": {
            "x": 33.5,
            "y": 0.0,
            "z": -23.5
          },
          "yaw": 1.571
        },
        {
          "pos": {
            "x": 29.5,
            "y": 0.0,
            "z": 20.0
          },
          "yaw": 1.571
        },
        {
          "pos": {
            "x": 35.0,
            "y": 0.0,
            "z": 15.5
          },
          "yaw": 1.571
        },
        {
          "pos": {
            "x": 35.0,
            "y": 0.0,
            "z": 22.5
          },
          "yaw": 3.142
        }
      ]
    }
  },
  "waypoints": [
    {
      "id": 0,
      "x": -43.0,
      "y": 1.6,
      "z": 0.0,
      "neighbors": [
        1,
        2,
        4
      ],
      "zone": "T"
    },
    {
      "id": 1,
      "x": -41.5,
      "y": 1.6,
      "z": -12.5,
      "neighbors": [
        0,
        3
      ],
      "zone": "T"
    },
    {
      "id": 2,
      "x": -41.5,
      "y": 1.6,
      "z": 12.5,
      "neighbors": [
        0,
        5
      ],
      "zone": "T"
    },
    {
      "id": 3,
      "x": -33.0,
      "y": 0.8,
      "z": -12.5,
      "neighbors": [
        1,
        6
      ]
    },
    {
      "id": 4,
      "x": -33.0,
      "y": 0.8,
      "z": 0.0,
      "neighbors": [
        0,
        10
      ]
    },
    {
      "id": 5,
      "x": -33.0,
      "y": 0.8,
      "z": 12.5,
      "neighbors": [
        2,
        10,
        28
      ]
    },
    {
      "id": 6,
      "x": -29.0,
      "y": 0.0,
      "z": -17.5,
      "neighbors": [
        3,
        7,
        9,
        11
      ]
    },
    {
      "id": 7,
      "x": -38.0,
      "y": 0.0,
      "z": -27.5,
      "neighbors": [
        6,
        8
      ]
    },
    {
      "id": 8,
      "x": -27.0,
      "y": 0.0,
      "z": -37.0,
      "neighbors": [
        7,
        9
      ]
    },
    {
      "id": 9,
      "x": -19.5,
      "y": 0.0,
      "z": -26.5,
      "neighbors": [
        6,
        8,
        13,
        17
      ]
    },
    {
      "id": 10,
      "x": -22.0,
      "y": 0.0,
      "z": 2.5,
      "neighbors": [
        4,
        5,
        11,
        12
      ]
    },
    {
      "id": 11,
      "x": -14.5,
      "y": 0.0,
      "z": -3.5,
      "neighbors": [
        6,
        10,
        12,
        13
      ]
    },
    {
      "id": 12,
      "x": -11.0,
      "y": 0.0,
      "z": 8.5,
      "neighbors": [
        10,
        11,
        14,
        23,
        30
      ]
    },
    {
      "id": 13,
      "x": 1.5,
      "y": 0.0,
      "z": -7.5,
      "neighbors": [
        9,
        11,
        14,
        15,
        18
      ]
    },
    {
      "id": 14,
      "x": 6.5,
      "y": 0.0,
      "z": 4.5,
      "neighbors": [
        12,
        13,
        15,
        25
      ]
    },
    {
      "id": 15,
      "x": 17.0,
      "y": 0.0,
      "z": -4.5,
      "neighbors": [
        13,
        14,
        16
      ]
    },
    {
      "id": 16,
      "x": 29.0,
      "y": 0.0,
      "z": -3.0,
      "neighbors": [
        15,
        34,
        35
      ]
    },
    {
      "id": 17,
      "x": -13.0,
      "y": 0.6,
      "z": -26.5,
      "neighbors": [
        9,
        19,
        21
      ]
    },
    {
      "id": 18,
      "x": 3.5,
      "y": 0.6,
      "z": -13.2,
      "neighbors": [
        13,
        19,
        20
      ]
    },
    {
      "id": 19,
      "x": 5.5,
      "y": 1.2,
      "z": -26.5,
      "neighbors": [
        17,
        18,
        20,
        21
      ],
      "zone": "A"
    },
    {
      "id": 20,
      "x": 19.5,
      "y": 1.2,
      "z": -26.5,
      "neighbors": [
        18,
        19,
        21,
        22
      ],
      "zone": "A"
    },
    {
      "id": 21,
      "x": 5.0,
      "y": 2.8,
      "z": -38.6,
      "neighbors": [
        17,
        19,
        20
      ],
      "zone": "A"
    },
    {
      "id": 22,
      "x": 28.0,
      "y": 0.6,
      "z": -25.5,
      "neighbors": [
        20,
        34
      ]
    },
    {
      "id": 23,
      "x": -6.5,
      "y": 0.0,
      "z": 19.5,
      "neighbors": [
        12,
        24
      ]
    },
    {
      "id": 24,
      "x": 4.0,
      "y": 0.0,
      "z": 20.0,
      "neighbors": [
        23,
        25
      ],
      "zone": "B"
    },
    {
      "id": 25,
      "x": 11.5,
      "y": 0.0,
      "z": 20.0,
      "neighbors": [
        14,
        24,
        26,
        32
      ],
      "zone": "B"
    },
    {
      "id": 26,
      "x": 19.5,
      "y": 0.0,
      "z": 20.0,
      "neighbors": [
        25,
        27
      ],
      "zone": "B"
    },
    {
      "id": 27,
      "x": 31.0,
      "y": 0.0,
      "z": 19.5,
      "neighbors": [
        26,
        36
      ]
    },
    {
      "id": 28,
      "x": -34.0,
      "y": 0.0,
      "z": 20.5,
      "neighbors": [
        5,
        29
      ]
    },
    {
      "id": 29,
      "x": -34.0,
      "y": -1.6,
      "z": 36.5,
      "neighbors": [
        28,
        31
      ]
    },
    {
      "id": 30,
      "x": -13.5,
      "y": -1.6,
      "z": 26.5,
      "neighbors": [
        12,
        31
      ]
    },
    {
      "id": 31,
      "x": -13.5,
      "y": -1.6,
      "z": 36.5,
      "neighbors": [
        29,
        30,
        32
      ]
    },
    {
      "id": 32,
      "x": 11.5,
      "y": -1.6,
      "z": 36.5,
      "neighbors": [
        25,
        31,
        33
      ]
    },
    {
      "id": 33,
      "x": 35.0,
      "y": -1.6,
      "z": 36.5,
      "neighbors": [
        32,
        36
      ]
    },
    {
      "id": 34,
      "x": 37.5,
      "y": 0.0,
      "z": -25.5,
      "neighbors": [
        16,
        22,
        35
      ],
      "zone": "CT"
    },
    {
      "id": 35,
      "x": 41.5,
      "y": 0.0,
      "z": 0.0,
      "neighbors": [
        16,
        34,
        36
      ],
      "zone": "CT"
    },
    {
      "id": 36,
      "x": 38.0,
      "y": 0.0,
      "z": 19.5,
      "neighbors": [
        27,
        33,
        35
      ],
      "zone": "CT"
    }
  ],
  "walls": [],
  "props": [],
  "colliders": [
    {
      "minX": -56.0,
      "maxX": -54.0,
      "minY": 0,
      "maxY": 20,
      "minZ": -48.0,
      "maxZ": 48.0,
      "kind": "wall"
    },
    {
      "minX": 54.0,
      "maxX": 56.0,
      "minY": 0,
      "maxY": 20,
      "minZ": -48.0,
      "maxZ": 48.0,
      "kind": "wall"
    },
    {
      "minX": -54.0,
      "maxX": 54.0,
      "minY": 0,
      "maxY": 20,
      "minZ": -48.0,
      "maxZ": -46.0,
      "kind": "wall"
    },
    {
      "minX": -54.0,
      "maxX": 54.0,
      "minY": 0,
      "maxY": 20,
      "minZ": 46.0,
      "maxZ": 48.0,
      "kind": "wall"
    }
  ]
}) as unknown as MapDefinition;
// Ensure id matches registered key
(DE_BEYOGLU_MAP as { id: MapId }).id = 'de_beyoglu' as MapId;

registerMap(DE_BEYOGLU_MAP);
