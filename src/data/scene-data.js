// Generated from work/research/site_model_data.json. Coordinates are local metres: +X east, +Z south.
export const SCENE_DATA = {
  "generatedAt": "2026-12-19T15:54:20.850Z",
  "origin": {
    "lat": 35.315698,
    "lon": 113.884221
  },
  "axes": {
    "x": "east",
    "z": "south",
    "y": "up",
    "units": "meters"
  },
  "planCalibration": {
    "method": "Approximate affine registration from 2024 plan pixel coordinates to OSM campus boundary",
    "pxToLocal": "x = 113.3 - (ypx - 95) * 0.232; z = (xpx - 350) * 0.252 - 39.2",
    "disclaimer": "Plan-derived footprints are inferred, not survey grade. Use OSM outline for authoritative public boundary and verify with school before external release."
  },
  "osmCampusOutlineLocal": [
    {
      "x": 113.5,
      "z": -139.3
    },
    {
      "x": 31.5,
      "z": -139.1
    },
    {
      "x": 31.4,
      "z": -133
    },
    {
      "x": -91.8,
      "z": -134.2
    },
    {
      "x": -91.6,
      "z": -93.2
    },
    {
      "x": -113.5,
      "z": -93.1
    },
    {
      "x": -113.3,
      "z": -38.9
    },
    {
      "x": -52.4,
      "z": -39.2
    },
    {
      "x": -55.1,
      "z": 138.6
    },
    {
      "x": 59,
      "z": 139.3
    },
    {
      "x": 59.2,
      "z": 98
    },
    {
      "x": 113.3,
      "z": 98.4
    },
    {
      "x": 113.5,
      "z": -139.3
    }
  ],
  "buildings": [
    {
      "id": "office",
      "name": "办公楼",
      "source": "2024-plan + photo caption",
      "px": [
        280,
        550,
        445,
        625
      ],
      "footprintLocal": [
        {
          "x": 7.7,
          "z": -56.8
        },
        {
          "x": 7.7,
          "z": -15.3
        },
        {
          "x": -9.7,
          "z": -15.3
        },
        {
          "x": -9.7,
          "z": -56.8
        }
      ],
      "centerLocal": {
        "x": -1,
        "z": -36.1
      },
      "sizeLocal": {
        "x": 17.4,
        "z": 41.6
      },
      "levels": 5,
      "height": 21,
      "style": {
        "wall": "cream white tile",
        "trim": "white cylindrical towers, arched center parapet",
        "glazing": "blue strip windows",
        "entry": "front canopy, central steps"
      },
      "confidence": "high",
      "notes": "1995年；外观由校史资料照片核对；高度由层数推断。"
    },
    {
      "id": "lizhi",
      "name": "励志楼（高中楼）",
      "source": "2024-plan + photo caption",
      "px": [
        245,
        350,
        320,
        588
      ],
      "footprintLocal": [
        {
          "x": 54.1,
          "z": -65.7
        },
        {
          "x": 54.1,
          "z": -46.8
        },
        {
          "x": -1.1,
          "z": -46.8
        },
        {
          "x": -1.1,
          "z": -65.7
        }
      ],
      "centerLocal": {
        "x": 26.5,
        "z": -56.2
      },
      "sizeLocal": {
        "x": 55.2,
        "z": 18.9
      },
      "levels": 5,
      "height": 18.5,
      "style": {
        "wall": "cream tile",
        "trim": "open corridor balustrades, pedimented windows",
        "glazing": "dark reflective"
      },
      "confidence": "high",
      "notes": "2002年7月；照片可见大枫树庭院和开放连廊。"
    },
    {
      "id": "tengfei",
      "name": "腾飞楼（高三楼）",
      "source": "2024-plan + photo caption",
      "px": [
        426,
        350,
        490,
        585
      ],
      "footprintLocal": [
        {
          "x": 54.1,
          "z": -20
        },
        {
          "x": 54.1,
          "z": -3.9
        },
        {
          "x": -0.4,
          "z": -3.9
        },
        {
          "x": -0.4,
          "z": -20
        }
      ],
      "centerLocal": {
        "x": 26.9,
        "z": -12
      },
      "sizeLocal": {
        "x": 54.5,
        "z": 16.1
      },
      "levels": 4,
      "height": 16,
      "style": {
        "wall": "mauve/red tile",
        "trim": "white corridor bands",
        "glazing": "green-tinted"
      },
      "confidence": "medium-high",
      "notes": "2000年8月；照片朝向运动场。"
    },
    {
      "id": "qizhi",
      "name": "启智楼（初中楼）",
      "source": "2024-plan + photo caption",
      "px": [
        125,
        340,
        178,
        585
      ],
      "footprintLocal": [
        {
          "x": 56.5,
          "z": -95.9
        },
        {
          "x": 56.5,
          "z": -82.5
        },
        {
          "x": -0.4,
          "z": -82.5
        },
        {
          "x": -0.4,
          "z": -95.9
        }
      ],
      "centerLocal": {
        "x": 28,
        "z": -89.2
      },
      "sizeLocal": {
        "x": 56.8,
        "z": 13.4
      },
      "levels": 5,
      "height": 18.5,
      "style": {
        "wall": "cream tile",
        "trim": "arcaded open corridors, classical window hoods",
        "glazing": "green reflective"
      },
      "confidence": "high",
      "notes": "2011年8月。"
    },
    {
      "id": "experiment",
      "name": "实验楼",
      "source": "2024-plan + photo caption",
      "px": [
        75,
        430,
        110,
        596
      ],
      "footprintLocal": [
        {
          "x": 35.6,
          "z": -108.5
        },
        {
          "x": 35.6,
          "z": -99.7
        },
        {
          "x": -2.9,
          "z": -99.7
        },
        {
          "x": -2.9,
          "z": -108.5
        }
      ],
      "centerLocal": {
        "x": 16.3,
        "z": -104.1
      },
      "sizeLocal": {
        "x": 38.5,
        "z": 8.8
      },
      "levels": 4,
      "height": 15,
      "style": {
        "wall": "white tile with pink tile bands",
        "trim": "open balustrade corridors",
        "glazing": "yellow doors, blue glass"
      },
      "confidence": "high",
      "notes": "2000年11月。"
    },
    {
      "id": "library",
      "name": "图书馆",
      "source": "2024-plan + photo caption",
      "px": [
        128,
        600,
        205,
        737
      ],
      "footprintLocal": [
        {
          "x": -3.9,
          "z": -95.1
        },
        {
          "x": -3.9,
          "z": -75.7
        },
        {
          "x": -35.6,
          "z": -75.7
        },
        {
          "x": -35.6,
          "z": -95.1
        }
      ],
      "centerLocal": {
        "x": -19.8,
        "z": -85.4
      },
      "sizeLocal": {
        "x": 31.8,
        "z": 19.4
      },
      "levels": 3,
      "height": 12.5,
      "style": {
        "wall": "white/cream tile",
        "trim": "concrete colonnade and red vertical motto",
        "glazing": "dark"
      },
      "confidence": "medium-high",
      "notes": "2001年5月；尚书房2020年6月设于校内。"
    },
    {
      "id": "runxin",
      "name": "润心楼（临街楼）",
      "source": "2024-plan + photo caption",
      "px": [
        188,
        742,
        332,
        806
      ],
      "footprintLocal": [
        {
          "x": -36.8,
          "z": -80
        },
        {
          "x": -36.8,
          "z": -43.7
        },
        {
          "x": -51.7,
          "z": -43.7
        },
        {
          "x": -51.7,
          "z": -80
        }
      ],
      "centerLocal": {
        "x": -44.2,
        "z": -61.9
      },
      "sizeLocal": {
        "x": 14.8,
        "z": 36.3
      },
      "levels": 7,
      "height": 25,
      "style": {
        "wall": "pale pink/cream",
        "trim": "deep eave and rooftop pavilion",
        "glazing": "green tinted windows, neutral school entrance"
      },
      "confidence": "high",
      "notes": "2005年6月；紧邻和平大道与校门北侧。"
    },
    {
      "id": "qinzhi",
      "name": "勤志楼（总务楼）",
      "source": "2024-plan + photo caption",
      "px": [
        388,
        780,
        464,
        823
      ],
      "footprintLocal": [
        {
          "x": -45.6,
          "z": -29.6
        },
        {
          "x": -45.6,
          "z": -10.5
        },
        {
          "x": -55.6,
          "z": -10.5
        },
        {
          "x": -55.6,
          "z": -29.6
        }
      ],
      "centerLocal": {
        "x": -50.6,
        "z": -20
      },
      "sizeLocal": {
        "x": 10,
        "z": 19.2
      },
      "levels": 2,
      "height": 11.5,
      "style": {
        "wall": "off-white",
        "trim": "round columns, balustrade, dark tile hip roof"
      },
      "confidence": "high",
      "notes": "2007年3月；校门南侧。"
    },
    {
      "id": "zhuoran",
      "name": "卓然楼（食宿综合楼）",
      "source": "2024-plan + photo caption",
      "px": [
        333,
        112,
        492,
        301
      ],
      "footprintLocal": [
        {
          "x": 109.4,
          "z": -43.5
        },
        {
          "x": 109.4,
          "z": -3.4
        },
        {
          "x": 65.5,
          "z": -3.4
        },
        {
          "x": 65.5,
          "z": -43.5
        }
      ],
      "centerLocal": {
        "x": 87.4,
        "z": -23.5
      },
      "sizeLocal": {
        "x": 43.8,
        "z": 40.1
      },
      "levels": 6,
      "height": 22,
      "style": {
        "wall": "warm grey stone panels",
        "trim": "stepped cornice, regular punched windows",
        "glazing": "dark"
      },
      "confidence": "high",
      "notes": "2023年11月。"
    },
    {
      "id": "gym",
      "name": "校园体育馆",
      "source": "2024-plan + photo caption",
      "px": [
        800,
        94,
        912,
        270
      ],
      "footprintLocal": [
        {
          "x": 113.5,
          "z": 74.2
        },
        {
          "x": 113.5,
          "z": 102.4
        },
        {
          "x": 72.7,
          "z": 102.4
        },
        {
          "x": 72.7,
          "z": 74.2
        }
      ],
      "centerLocal": {
        "x": 93.1,
        "z": 88.3
      },
      "sizeLocal": {
        "x": 40.8,
        "z": 28.2
      },
      "levels": 3,
      "height": 20,
      "style": {
        "wall": "red brick and white portal fins",
        "trim": "large cantilever roof",
        "glazing": "tall curtain strips"
      },
      "confidence": "high",
      "notes": "2019年；与OSM公共新乡体育馆为不同对象。"
    },
    {
      "id": "teacher_apt",
      "name": "教师公寓",
      "source": "2024-plan + photo caption",
      "px": [
        35,
        168,
        95,
        357
      ],
      "footprintLocal": [
        {
          "x": 96.4,
          "z": -118.6
        },
        {
          "x": 96.4,
          "z": -103.5
        },
        {
          "x": 52.5,
          "z": -103.5
        },
        {
          "x": 52.5,
          "z": -118.6
        }
      ],
      "centerLocal": {
        "x": 74.4,
        "z": -111
      },
      "sizeLocal": {
        "x": 43.8,
        "z": 15.1
      },
      "levels": 6,
      "height": 20,
      "style": {
        "wall": "orange/cream",
        "trim": "inferred"
      },
      "confidence": "low",
      "notes": "2024平面图示；照片未覆盖，仅做体块。"
    },
    {
      "id": "family5",
      "name": "五号家属楼",
      "source": "2024-plan + photo caption",
      "px": [
        125,
        200,
        190,
        313
      ],
      "footprintLocal": [
        {
          "x": 88.9,
          "z": -95.9
        },
        {
          "x": 88.9,
          "z": -79.5
        },
        {
          "x": 62.7,
          "z": -79.5
        },
        {
          "x": 62.7,
          "z": -95.9
        }
      ],
      "centerLocal": {
        "x": 75.8,
        "z": -87.7
      },
      "sizeLocal": {
        "x": 26.2,
        "z": 16.4
      },
      "levels": 6,
      "height": 20,
      "style": {
        "wall": "orange/cream",
        "trim": "inferred"
      },
      "confidence": "low",
      "notes": "2024平面图示。"
    },
    {
      "id": "family4",
      "name": "四号家属楼",
      "source": "2024-plan + photo caption",
      "px": [
        220,
        93,
        285,
        309
      ],
      "footprintLocal": [
        {
          "x": 113.8,
          "z": -72
        },
        {
          "x": 113.8,
          "z": -55.6
        },
        {
          "x": 63.7,
          "z": -55.6
        },
        {
          "x": 63.7,
          "z": -72
        }
      ],
      "centerLocal": {
        "x": 88.7,
        "z": -63.8
      },
      "sizeLocal": {
        "x": 50.1,
        "z": 16.4
      },
      "levels": 6,
      "height": 20,
      "style": {
        "wall": "orange/cream",
        "trim": "inferred"
      },
      "confidence": "low",
      "notes": "2024平面图示。"
    },
    {
      "id": "lingyuan",
      "name": "陵园小学（邻校）",
      "source": "2024-plan + photo caption",
      "px": [
        680,
        650,
        905,
        830
      ],
      "footprintLocal": [
        {
          "x": -15.5,
          "z": 44
        },
        {
          "x": -15.5,
          "z": 100.7
        },
        {
          "x": -57.2,
          "z": 100.7
        },
        {
          "x": -57.2,
          "z": 44
        }
      ],
      "centerLocal": {
        "x": -36.3,
        "z": 72.3
      },
      "sizeLocal": {
        "x": 41.8,
        "z": 56.7
      },
      "levels": 3,
      "height": 11,
      "style": {
        "wall": "pale blue/grey",
        "trim": "inferred"
      },
      "confidence": "low",
      "notes": "2024平面图示；OSM未单列。"
    },
    {
      "id": "family1",
      "name": "一号家属楼",
      "source": "2024-plan + photo caption",
      "px": [
        610,
        640,
        650,
        823
      ],
      "footprintLocal": [
        {
          "x": -13.1,
          "z": 26.3
        },
        {
          "x": -13.1,
          "z": 36.4
        },
        {
          "x": -55.6,
          "z": 36.4
        },
        {
          "x": -55.6,
          "z": 26.3
        }
      ],
      "centerLocal": {
        "x": -34.4,
        "z": 31.4
      },
      "sizeLocal": {
        "x": 42.5,
        "z": 10.1
      },
      "levels": 6,
      "height": 19,
      "style": {
        "wall": "orange/cream",
        "trim": "inferred"
      },
      "confidence": "low",
      "notes": "2024平面图示。"
    },
    {
      "id": "family2",
      "name": "二号家属楼",
      "source": "2024-plan + photo caption",
      "px": [
        535,
        640,
        590,
        823
      ],
      "footprintLocal": [
        {
          "x": -13.1,
          "z": 7.4
        },
        {
          "x": -13.1,
          "z": 21.3
        },
        {
          "x": -55.6,
          "z": 21.3
        },
        {
          "x": -55.6,
          "z": 7.4
        }
      ],
      "centerLocal": {
        "x": -34.4,
        "z": 14.3
      },
      "sizeLocal": {
        "x": 42.5,
        "z": 13.9
      },
      "levels": 6,
      "height": 19,
      "style": {
        "wall": "orange/cream",
        "trim": "inferred"
      },
      "confidence": "low",
      "notes": "2024平面图示。"
    },
    {
      "id": "family3",
      "name": "三号家属楼",
      "source": "2024-plan + photo caption",
      "px": [
        920,
        640,
        1055,
        830
      ],
      "footprintLocal": [
        {
          "x": -13.1,
          "z": 104.4
        },
        {
          "x": -13.1,
          "z": 138.5
        },
        {
          "x": -57.2,
          "z": 138.5
        },
        {
          "x": -57.2,
          "z": 104.4
        }
      ],
      "centerLocal": {
        "x": -35.2,
        "z": 121.4
      },
      "sizeLocal": {
        "x": 44.1,
        "z": 34
      },
      "levels": 6,
      "height": 19,
      "style": {
        "wall": "orange/cream",
        "trim": "inferred"
      },
      "confidence": "low",
      "notes": "2024平面图示。"
    }
  ],
  "outdoor": [
    {
      "id": "furenyuan",
      "name": "辅仁园",
      "px": [
        207,
        610,
        326,
        732
      ],
      "footprintLocal": [
        {
          "x": -6.2,
          "z": -75.2
        },
        {
          "x": -6.2,
          "z": -45.2
        },
        {
          "x": -34.5,
          "z": -45.2
        },
        {
          "x": -34.5,
          "z": -75.2
        }
      ]
    },
    {
      "id": "fuyuyuan",
      "name": "辅豫园",
      "px": [
        380,
        620,
        500,
        740
      ],
      "footprintLocal": [
        {
          "x": -8.5,
          "z": -31.6
        },
        {
          "x": -8.5,
          "z": -1.4
        },
        {
          "x": -36.3,
          "z": -1.4
        },
        {
          "x": -36.3,
          "z": -31.6
        }
      ]
    },
    {
      "id": "qinfeng_courtyard",
      "name": "青枫庭院/大枫树",
      "px": [
        300,
        360,
        435,
        550
      ],
      "footprintLocal": [
        {
          "x": 51.8,
          "z": -51.8
        },
        {
          "x": 51.8,
          "z": -17.8
        },
        {
          "x": 7.7,
          "z": -17.8
        },
        {
          "x": 7.7,
          "z": -51.8
        }
      ]
    },
    {
      "id": "track",
      "name": "400m标准运动场",
      "px": [
        510,
        290,
        1045,
        642
      ],
      "footprintLocal": [
        {
          "x": 68.1,
          "z": 1.1
        },
        {
          "x": 68.1,
          "z": 135.9
        },
        {
          "x": -13.6,
          "z": 135.9
        },
        {
          "x": -13.6,
          "z": 1.1
        }
      ]
    },
    {
      "id": "basketball",
      "name": "六片篮球场",
      "px": [
        507,
        105,
        664,
        265
      ],
      "footprintLocal": [
        {
          "x": 111,
          "z": 0.4
        },
        {
          "x": 111,
          "z": 39.9
        },
        {
          "x": 73.9,
          "z": 39.9
        },
        {
          "x": 73.9,
          "z": 0.4
        }
      ]
    },
    {
      "id": "small_pitch",
      "name": "小足球场",
      "px": [
        672,
        105,
        792,
        265
      ],
      "footprintLocal": [
        {
          "x": 111,
          "z": 41.9
        },
        {
          "x": 111,
          "z": 72.2
        },
        {
          "x": 73.9,
          "z": 72.2
        },
        {
          "x": 73.9,
          "z": 41.9
        }
      ]
    },
    {
      "id": "green",
      "name": "绿地",
      "px": [
        920,
        94,
        1055,
        268
      ],
      "footprintLocal": [
        {
          "x": 113.5,
          "z": 104.4
        },
        {
          "x": 113.5,
          "z": 138.5
        },
        {
          "x": 73.2,
          "z": 138.5
        },
        {
          "x": 73.2,
          "z": 104.4
        }
      ]
    }
  ],
  "osmFeatures": [
    {
      "id": 705862786,
      "name": "中原路",
      "tags": {
        "highway": "tertiary",
        "name": "中原路",
        "name:en": "Zhongyuan Road",
        "name:zh": "中原路",
        "source": "DigitalGlobe Premium Imagery"
      },
      "kind": "road_centerline",
      "centerLocal": {
        "x": -1152.5,
        "z": 184.6
      },
      "centerlineLocal": [
        {
          "x": -2168.4,
          "z": 131.9
        },
        {
          "x": -2033.9,
          "z": 163.9
        },
        {
          "x": -2010.6,
          "z": 167.6
        },
        {
          "x": -1990.6,
          "z": 168.4
        },
        {
          "x": -1969.1,
          "z": 166.1
        },
        {
          "x": -1944.5,
          "z": 163.5
        },
        {
          "x": -1918.2,
          "z": 162.2
        },
        {
          "x": -1895.6,
          "z": 162.6
        },
        {
          "x": -1813.6,
          "z": 165.4
        },
        {
          "x": -1792.3,
          "z": 167.1
        },
        {
          "x": -1768.8,
          "z": 170.5
        },
        {
          "x": -1595.8,
          "z": 197.8
        },
        {
          "x": -1577.2,
          "z": 199.2
        },
        {
          "x": -1567.4,
          "z": 200
        },
        {
          "x": -1541,
          "z": 201.9
        },
        {
          "x": -1155.1,
          "z": 203.2
        },
        {
          "x": -946.5,
          "z": 202.4
        },
        {
          "x": -716.5,
          "z": 201.6
        },
        {
          "x": -528.7,
          "z": 201.8
        },
        {
          "x": -153.7,
          "z": 202.3
        },
        {
          "x": -143.5,
          "z": 202.3
        },
        {
          "x": -64.6,
          "z": 202.4
        },
        {
          "x": 555.3,
          "z": 203.2
        },
        {
          "x": 958.1,
          "z": 203.7
        },
        {
          "x": 968.7,
          "z": 203.7
        }
      ],
      "polygonLocal": null
    },
    {
      "id": 705862863,
      "name": "和平大道",
      "tags": {
        "highway": "primary",
        "name": "和平大道",
        "name:en": "Heping Avenue",
        "name:zh": "和平大道",
        "oneway": "yes",
        "source": "DigitalGlobe Premium Imagery"
      },
      "kind": "road_centerline",
      "centerLocal": {
        "x": -143.2,
        "z": -725
      },
      "centerlineLocal": [
        {
          "x": -143.3,
          "z": 905.2
        },
        {
          "x": -143.4,
          "z": 875.1
        },
        {
          "x": -143.4,
          "z": 785.7
        },
        {
          "x": -143.4,
          "z": 560.8
        },
        {
          "x": -143.5,
          "z": 271.1
        },
        {
          "x": -143.5,
          "z": 202.3
        },
        {
          "x": -143.5,
          "z": -220.4
        },
        {
          "x": -143.5,
          "z": -232.5
        },
        {
          "x": -143.6,
          "z": -481.9
        },
        {
          "x": -143.5,
          "z": -533.3
        },
        {
          "x": -143,
          "z": -841.5
        },
        {
          "x": -143,
          "z": -847.9
        },
        {
          "x": -142.9,
          "z": -942
        },
        {
          "x": -143.5,
          "z": -1514.8
        },
        {
          "x": -143.3,
          "z": -1596.1
        },
        {
          "x": -142.9,
          "z": -1779.4
        },
        {
          "x": -142.7,
          "z": -1906
        },
        {
          "x": -142.2,
          "z": -2276.9
        },
        {
          "x": -142.6,
          "z": -2431.7
        },
        {
          "x": -142.7,
          "z": -2495
        }
      ],
      "polygonLocal": null
    },
    {
      "id": 705898891,
      "name": "",
      "tags": {
        "highway": "unclassified",
        "source": "DigitalGlobe Premium Imagery"
      },
      "kind": "road_centerline",
      "centerLocal": {
        "x": 231.5,
        "z": -546.7
      },
      "centerlineLocal": [
        {
          "x": 232.4,
          "z": -861.9
        },
        {
          "x": 231.5,
          "z": -533.6
        },
        {
          "x": 230.7,
          "z": -244.6
        }
      ],
      "polygonLocal": null
    },
    {
      "id": 706215798,
      "name": "新乡市第二中学",
      "tags": {
        "amenity": "school",
        "name": "新乡市第二中学",
        "name:en": "Xinxiang No.2 Middle School",
        "name:zh": "新乡市第二中学"
      },
      "kind": "school_boundary",
      "centerLocal": {
        "x": 0.3,
        "z": -36.5
      },
      "centerlineLocal": null,
      "polygonLocal": [
        {
          "x": 113.5,
          "z": -139.3
        },
        {
          "x": 31.5,
          "z": -139.1
        },
        {
          "x": 31.4,
          "z": -133
        },
        {
          "x": -91.8,
          "z": -134.2
        },
        {
          "x": -91.6,
          "z": -93.2
        },
        {
          "x": -113.5,
          "z": -93.1
        },
        {
          "x": -113.3,
          "z": -38.9
        },
        {
          "x": -52.4,
          "z": -39.2
        },
        {
          "x": -55.1,
          "z": 138.6
        },
        {
          "x": 59,
          "z": 139.3
        },
        {
          "x": 59.2,
          "z": 98
        },
        {
          "x": 113.3,
          "z": 98.4
        },
        {
          "x": 113.5,
          "z": -139.3
        }
      ]
    },
    {
      "id": 706215799,
      "name": "新乡市第三中学",
      "tags": {
        "amenity": "school",
        "name": "新乡市第三中学",
        "name:en": "Xinxiang No.3 Middle School",
        "name:zh": "新乡市第三中学"
      },
      "kind": "school_boundary",
      "centerLocal": {
        "x": 125.1,
        "z": 355.9
      },
      "centerlineLocal": null,
      "polygonLocal": [
        {
          "x": 6.1,
          "z": 251.7
        },
        {
          "x": 15.4,
          "z": 539.7
        },
        {
          "x": 165.7,
          "z": 536.3
        },
        {
          "x": 164.9,
          "z": 500.2
        },
        {
          "x": 214.9,
          "z": 499
        },
        {
          "x": 211.4,
          "z": 390.5
        },
        {
          "x": 207.2,
          "z": 259.9
        },
        {
          "x": 157.2,
          "z": 261.5
        },
        {
          "x": 157.3,
          "z": 265
        },
        {
          "x": 97.5,
          "z": 266.4
        },
        {
          "x": 97,
          "z": 249
        },
        {
          "x": 6.1,
          "z": 251.7
        }
      ]
    },
    {
      "id": 706215803,
      "name": "",
      "tags": {
        "leisure": "park"
      },
      "kind": "park_boundary",
      "centerLocal": {
        "x": -100.6,
        "z": 343.9
      },
      "centerlineLocal": null,
      "polygonLocal": [
        {
          "x": -127.9,
          "z": 312.9
        },
        {
          "x": -59.6,
          "z": 312.9
        },
        {
          "x": -59.6,
          "z": 390.5
        },
        {
          "x": -127.9,
          "z": 390.5
        },
        {
          "x": -127.9,
          "z": 312.9
        }
      ]
    },
    {
      "id": 706215804,
      "name": "",
      "tags": {
        "building": "yes"
      },
      "kind": "building_outline",
      "centerLocal": {
        "x": -9.3,
        "z": 232.7
      },
      "centerlineLocal": null,
      "polygonLocal": [
        {
          "x": -2.5,
          "z": 241.7
        },
        {
          "x": -19.4,
          "z": 241.8
        },
        {
          "x": -19.5,
          "z": 219.2
        },
        {
          "x": -2.6,
          "z": 219.2
        },
        {
          "x": -2.5,
          "z": 241.7
        }
      ]
    },
    {
      "id": 706215805,
      "name": "",
      "tags": {
        "building": "yes"
      },
      "kind": "building_outline",
      "centerLocal": {
        "x": -7.7,
        "z": 311.4
      },
      "centerlineLocal": null,
      "polygonLocal": [
        {
          "x": -2.4,
          "z": 286.8
        },
        {
          "x": -2.3,
          "z": 348.2
        },
        {
          "x": -15.6,
          "z": 348.2
        },
        {
          "x": -15.7,
          "z": 286.8
        },
        {
          "x": -2.4,
          "z": 286.8
        }
      ]
    },
    {
      "id": 706215806,
      "name": "",
      "tags": {
        "building": "yes"
      },
      "kind": "building_outline",
      "centerLocal": {
        "x": -15.3,
        "z": 261.1
      },
      "centerlineLocal": null,
      "polygonLocal": [
        {
          "x": -22.4,
          "z": 241.8
        },
        {
          "x": -19.4,
          "z": 241.8
        },
        {
          "x": -2.5,
          "z": 241.7
        },
        {
          "x": -2.4,
          "z": 286.8
        },
        {
          "x": -15.7,
          "z": 286.8
        },
        {
          "x": -22.3,
          "z": 286.8
        },
        {
          "x": -22.4,
          "z": 241.8
        }
      ]
    },
    {
      "id": 706215807,
      "name": "",
      "tags": {
        "highway": "service",
        "source": "DigitalGlobe Premium Imagery"
      },
      "kind": "road_centerline",
      "centerLocal": {
        "x": -129.2,
        "z": 271.1
      },
      "centerlineLocal": [
        {
          "x": -114.9,
          "z": 271
        },
        {
          "x": -143.5,
          "z": 271.1
        }
      ],
      "polygonLocal": null
    },
    {
      "id": 706215808,
      "name": "",
      "tags": {
        "highway": "service",
        "source": "DigitalGlobe Premium Imagery"
      },
      "kind": "road_centerline",
      "centerLocal": {
        "x": -64.6,
        "z": 217.9
      },
      "centerlineLocal": [
        {
          "x": -64.6,
          "z": 233.4
        },
        {
          "x": -64.6,
          "z": 202.4
        }
      ],
      "polygonLocal": null
    },
    {
      "id": 706215809,
      "name": "",
      "tags": {
        "highway": "service",
        "source": "DigitalGlobe Premium Imagery"
      },
      "kind": "road_centerline",
      "centerLocal": {
        "x": -82.6,
        "z": 259.4
      },
      "centerlineLocal": [
        {
          "x": -115,
          "z": 233.5
        },
        {
          "x": -64.6,
          "z": 233.4
        },
        {
          "x": -26.9,
          "z": 233.4
        },
        {
          "x": -26.8,
          "z": 305.4
        },
        {
          "x": -114.9,
          "z": 305.5
        },
        {
          "x": -114.9,
          "z": 271
        },
        {
          "x": -115,
          "z": 233.5
        }
      ],
      "polygonLocal": null
    },
    {
      "id": 706215810,
      "name": "新乡体育馆",
      "tags": {
        "building": "yes",
        "leisure": "stadium",
        "name": "新乡体育馆",
        "name:en": "Xinxiang Gymnasium",
        "name:zh": "新乡体育馆"
      },
      "kind": "landmark_building",
      "centerLocal": {
        "x": -74.7,
        "z": 264.6
      },
      "centerlineLocal": null,
      "polygonLocal": [
        {
          "x": -102.3,
          "z": 244.2
        },
        {
          "x": -33.4,
          "z": 244.1
        },
        {
          "x": -33.3,
          "z": 295.3
        },
        {
          "x": -102.2,
          "z": 295.4
        },
        {
          "x": -102.3,
          "z": 244.2
        }
      ]
    },
    {
      "id": 830664213,
      "name": "和平大道",
      "tags": {
        "highway": "primary",
        "name": "和平大道",
        "name:en": "Heping Avenue",
        "name:zh": "和平大道",
        "oneway": "yes",
        "source": "DigitalGlobe Premium Imagery"
      },
      "kind": "road_centerline",
      "centerLocal": {
        "x": -153.5,
        "z": -845.2
      },
      "centerlineLocal": [
        {
          "x": -153.3,
          "z": -2494.8
        },
        {
          "x": -153.2,
          "z": -2441.5
        },
        {
          "x": -152.8,
          "z": -2276.9
        },
        {
          "x": -152.5,
          "z": -1903.3
        },
        {
          "x": -153.1,
          "z": -1779.4
        },
        {
          "x": -153.7,
          "z": -1514.8
        },
        {
          "x": -153.1,
          "z": -942
        },
        {
          "x": -153.2,
          "z": -847.3
        },
        {
          "x": -153.3,
          "z": -841
        },
        {
          "x": -153.8,
          "z": -481.9
        },
        {
          "x": -153.8,
          "z": -232.2
        },
        {
          "x": -153.8,
          "z": -220.1
        },
        {
          "x": -153.7,
          "z": 202.3
        },
        {
          "x": -153.6,
          "z": 561.1
        },
        {
          "x": -153.6,
          "z": 785.7
        },
        {
          "x": -155.2,
          "z": 903.5
        }
      ],
      "polygonLocal": null
    },
    {
      "id": 1342359458,
      "name": "东风路",
      "tags": {
        "fixme": "Verify my translation of the road name. Dongfeng road",
        "highway": "service",
        "name": "东风路",
        "name:en": "Dongfeng road",
        "service": "alley"
      },
      "kind": "road_centerline",
      "centerLocal": {
        "x": 44,
        "z": -533.5
      },
      "centerlineLocal": [
        {
          "x": 231.5,
          "z": -533.6
        },
        {
          "x": -143.5,
          "z": -533.3
        }
      ],
      "polygonLocal": null
    }
  ],
  "sources": [
    {
      "id": "school_plan_2024",
      "title": "《新乡二中校园俯瞰对比图》所附 2024 校园平面图",
      "url": "https://mp.weixin.qq.com/s?__biz=Mzg2MDAyNTk5Mg==&mid=2247507744&idx=1&sn=16bafc5b26369cd6ee3c20f30b7be6f1",
      "publisher": "微信公众号“河朔知事”",
      "license": "事实与图面参考，图片未直接转载",
      "use": "校内17个建筑体块、室外场地与景观相对位置"
    },
    {
      "id": "school_buildings_article",
      "title": "《新乡二中今貌：现有建筑、园林及其落成时间全记录》",
      "url": "https://mp.weixin.qq.com/s?__biz=Mzg2MDAyNTk5Mg==&mid=2247507785&idx=2&sn=a4d4b0af85d8b89c145d668090a1011b",
      "publisher": "微信公众号“河朔知事”",
      "license": "事实与造型参考，照片未直接转载",
      "use": "建筑落成时间、层数推断、立面主色和标志构件"
    },
    {
      "id": "osm",
      "title": "OpenStreetMap / Overpass 数据",
      "url": "https://www.openstreetmap.org/copyright",
      "publisher": "OpenStreetMap contributors",
      "license": "ODbL 1.0",
      "use": "校园边界、道路中心线、邻校边界、新乡体育馆轮廓与周边地标"
    },
    {
      "id": "xinxiang_edu",
      "title": "新乡市教育局公开招聘公告（和平大道14号）",
      "url": "https://jyj.xinxiang.gov.cn/page/recruitment/recruitment?recruitment_id=6510380",
      "publisher": "新乡市教育局",
      "license": "公开政务信息",
      "use": "学校现址与名称核验"
    },
    {
      "id": "esri",
      "title": "Esri World Imagery 卫星影像",
      "url": "https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9",
      "publisher": "Esri, Maxar, Earthstar Geographics",
      "license": "仅作定位/体量核对，未烘焙为游戏纹理",
      "use": "校门朝向、田径场、校园体育馆与新乡体育馆屋顶体量核对"
    },
    {
      "id": "xinxiang_gymnasium_2013",
      "title": "新乡市体育馆（全民健身中心）改造资料",
      "url": "https://xinxiang.cn/thread-199217-1-1.html",
      "publisher": "新乡信息港转载公开资料",
      "license": "事实参考",
      "use": "新乡体育馆高度23.9米、地上3层与竖向立面语汇"
    }
  ]
};
