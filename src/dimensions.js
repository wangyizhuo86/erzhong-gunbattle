export const HUMAN_SCALE = Object.freeze({
  height: 1.8,
  eyeHeight: 1.68,
  radius: 0.35,
});

export const SCHOOL_DIMENSIONS = Object.freeze({
  storyHeight: 3.6,
  classroomClearHeight: 3.3,
  corridorWidth: 3.0,
  corridorClearWidth: 2.4,
  classroomDoorWidth: 1.1,
  classroomDoorHeight: 2.1,
  exteriorDoorWidth: 1.8,
  exteriorDoorHeight: 2.4,
  windowSill: 0.9,
  windowHeight: 1.9,
  stairRise: 0.15,
  stairTread: 0.28,
  stairLandingDepth: 1.4,
  stairRailHeight: 1.05,
  stepRise: 0.15,
  stepTread: 0.3,
});

export function calibratedBuildingHeight(building) {
  if (building.id === "gym") return building.height;
  if (building.id.startsWith("family") || building.id === "teacher_apt") {
    return (building.levels || 6) * 3.0;
  }
  return (building.levels || 3) * SCHOOL_DIMENSIONS.storyHeight;
}
