// The one gate in front of the advanced ("Pro") features.
//
// For the launch everything is free: `canUse` always says yes.
// Later, a one-time unlock code goes HERE and nowhere else:
//   1. make `canUse` look at whether the code was entered (and remembered on the device);
//   2. set `Pro.onLocked` to show the "enter your code" panel.
// Every Pro feature already asks this gate before doing anything.

export const Pro = {
  /** The features that will sit behind the unlock code. */
  features: ['monteCarlo', 'compareScenarios', 'exportPDF', 'exportMarkdown'],

  /** Called when someone tries a feature they cannot use yet. Does nothing for now. */
  onLocked(feature) {},   // eslint-disable-line no-unused-vars
};

/** May this feature be used? If not, the "locked" panel is shown and the answer is no. */
export function canUse(feature) {
  const unlocked = true;   // launch: everything free
  if (!unlocked && Pro.features.includes(feature)) {
    Pro.onLocked(feature);
    return false;
  }
  return true;
}
