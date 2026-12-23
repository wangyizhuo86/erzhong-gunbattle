// Context massing inferred from the Esri World Imagery reference crop and OSM outlines.
// These are intentionally LOD1 blocks and are excluded from detailed facade claims.
export const CONTEXT_BUILDINGS = [
  // West side of Heping Avenue: residential / street-front rows.
  { id: "ctx-w-n1", name: "和平大道西侧住宅组团", x: -202, z: -142, w: 38, d: 34, h: 22, color: "#b9a68d", roof: "#7e7a72", source: "esri", confidence: "medium" },
  { id: "ctx-w-n2", name: "和平大道西侧住宅组团", x: -202, z: -98, w: 38, d: 34, h: 26, color: "#c4b399", roof: "#74736c", source: "esri", confidence: "medium" },
  { id: "ctx-w-n3", name: "和平大道西侧住宅组团", x: -202, z: -54, w: 38, d: 34, h: 21, color: "#b7aa93", roof: "#77756e", source: "esri", confidence: "medium" },
  { id: "ctx-w-n4", name: "和平大道西侧住宅组团", x: -202, z: -9, w: 38, d: 34, h: 19, color: "#c0aa93", roof: "#6f716c", source: "esri", confidence: "medium" },
  { id: "ctx-w-n5", name: "和平大道西侧住宅组团", x: -202, z: 36, w: 38, d: 34, h: 24, color: "#b8ad9c", roof: "#73736e", source: "esri", confidence: "medium" },
  { id: "ctx-w-n6", name: "和平大道西侧住宅组团", x: -202, z: 82, w: 38, d: 34, h: 22, color: "#c3ad91", roof: "#7c756b", source: "esri", confidence: "medium" },
  { id: "ctx-w-n7", name: "和平大道西侧住宅组团", x: -202, z: 130, w: 38, d: 38, h: 26, color: "#bcb09c", roof: "#72736f", source: "esri", confidence: "medium" },
  { id: "ctx-w-s1", name: "中原路西南住宅组团", x: -202, z: 238, w: 38, d: 36, h: 25, color: "#bdac96", roof: "#706f6a", source: "esri", confidence: "medium" },
  { id: "ctx-w-s2", name: "中原路西南住宅组团", x: -202, z: 287, w: 38, d: 38, h: 20, color: "#b9aa95", roof: "#77746d", source: "esri", confidence: "medium" },
  { id: "ctx-w-s3", name: "中原路西南住宅组团", x: -202, z: 339, w: 38, d: 38, h: 24, color: "#c0b09a", roof: "#72716c", source: "esri", confidence: "medium" },
  { id: "ctx-w-s4", name: "中原路西南住宅组团", x: -202, z: 390, w: 38, d: 38, h: 22, color: "#b6a994", roof: "#77756f", source: "esri", confidence: "medium" },

  // East block north of the school.
  { id: "ctx-n-e1", name: "校园北侧居住区", x: -40, z: -153, w: 44, d: 18, h: 20, color: "#b7a68f", roof: "#7c766e", source: "esri", confidence: "medium" },
  { id: "ctx-n-e2", name: "校园北侧居住区", x: 18, z: -153, w: 48, d: 18, h: 24, color: "#c2ad90", roof: "#78736b", source: "esri", confidence: "medium" },
  { id: "ctx-n-e3", name: "校园北侧居住区", x: 78, z: -153, w: 50, d: 18, h: 21, color: "#b7aa98", roof: "#77756f", source: "esri", confidence: "medium" },
  { id: "ctx-n-e4", name: "校园北侧居住区", x: 136, z: -153, w: 48, d: 18, h: 23, color: "#bfa98e", roof: "#77736b", source: "esri", confidence: "medium" },

  // Row between campus south edge and Zhongyuan Road.
  { id: "ctx-s-a", name: "校园南侧沿街建筑", x: -105, z: 165, w: 28, d: 28, h: 19, color: "#b7a997", roof: "#7b766f", source: "esri", confidence: "medium" },
  { id: "ctx-s-b", name: "校园南侧沿街建筑", x: -72, z: 164, w: 28, d: 28, h: 23, color: "#c0ac93", roof: "#7a746c", source: "esri", confidence: "medium" },
  { id: "ctx-s-c", name: "校园南侧沿街建筑", x: -39, z: 164, w: 28, d: 28, h: 20, color: "#b7aa98", roof: "#77756e", source: "esri", confidence: "medium" },
  { id: "ctx-s-d", name: "校园南侧沿街建筑", x: -5, z: 164, w: 28, d: 28, h: 24, color: "#c0ad95", roof: "#78736b", source: "esri", confidence: "medium" },
  { id: "ctx-s-e", name: "校园南侧沿街建筑", x: 28, z: 164, w: 28, d: 28, h: 21, color: "#b8aa95", roof: "#77756e", source: "esri", confidence: "medium" },
  { id: "ctx-s-f", name: "校园南侧沿街建筑", x: 62, z: 164, w: 28, d: 28, h: 18, color: "#bfad95", roof: "#7b756d", source: "esri", confidence: "medium" },
  { id: "ctx-s-g", name: "校园南侧沿街建筑", x: 96, z: 164, w: 28, d: 28, h: 22, color: "#b7a993", roof: "#77756f", source: "esri", confidence: "medium" },
  { id: "ctx-s-h", name: "校园南侧沿街建筑", x: 130, z: 164, w: 28, d: 28, h: 20, color: "#c1ae95", roof: "#77736c", source: "esri", confidence: "medium" },
  { id: "ctx-s-i", name: "校园南侧沿街建筑", x: 164, z: 164, w: 28, d: 28, h: 23, color: "#b7aa97", roof: "#75746e", source: "esri", confidence: "medium" },
  { id: "ctx-s-j", name: "校园南侧沿街建筑", x: 198, z: 164, w: 28, d: 28, h: 19, color: "#bead96", roof: "#79756e", source: "esri", confidence: "medium" },

  // East of the public stadium, buildings registered in OSM as local outlines.
  { id: "ctx-st-e1", name: "中原路沿街楼 A", x: -12, z: 231, w: 17, d: 24, h: 15, color: "#d8cfbf", roof: "#77756e", source: "osm:706215804", confidence: "medium" },
  { id: "ctx-st-e2", name: "中原路沿街楼 B", x: -9, z: 267, w: 17, d: 58, h: 18, color: "#d3cbba", roof: "#77736b", source: "osm:706215806", confidence: "medium" },
  { id: "ctx-st-e3", name: "中原路沿街楼 C", x: -9, z: 318, w: 14, d: 60, h: 14, color: "#d9d1bf", roof: "#78746c", source: "osm:706215805", confidence: "medium" },

  // Third Middle School context buildings, OSM campus outline + satellite massing.
  { id: "ctx-t3-a", name: "新乡市第三中学教学组团 A", x: 138, z: 285, w: 30, d: 24, h: 17, color: "#d9c5a4", roof: "#7a766d", source: "osm:706215799+esri", confidence: "low" },
  { id: "ctx-t3-b", name: "新乡市第三中学教学组团 B", x: 180, z: 289, w: 34, d: 29, h: 19, color: "#dfc9a3", roof: "#7e776c", source: "osm:706215799+esri", confidence: "low" },
  { id: "ctx-t3-c", name: "新乡市第三中学教学组团 C", x: 126, z: 330, w: 28, d: 24, h: 16, color: "#d7c6a8", roof: "#78756d", source: "osm:706215799+esri", confidence: "low" },
  { id: "ctx-t3-d", name: "新乡市第三中学教学组团 D", x: 177, z: 397, w: 44, d: 52, h: 18, color: "#dfc9a7", roof: "#7a756d", source: "osm:706215799+esri", confidence: "low" },
];

export const THIRD_SCHOOL_TRACK = { x: 82, z: 365, w: 72, d: 128 };

export const PARK_ZONE = { x: -94, z: 351, w: 68, d: 77, name: "体育馆南侧绿地" };
