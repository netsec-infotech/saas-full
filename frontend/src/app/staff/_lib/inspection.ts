// The same 26 checks the admin dashboard records, so both produce one kind of inspection report.
export const CHECKS: [string, string][] = [
  ['Vehicle Functionality', 'Vehicle starts and operates properly; no abnormal functioning'],
  ['Physical Condition', 'No cracks, dents, breakage or physical damage'],
  ['Spare Parts / Accessories', 'All assigned spare parts and accessories are available'],
  ['Overall Vehicle Condition', 'No abnormal condition, loose components or visible defects'],
  ['Colour / Paint Condition', 'No major scratches, paint damage, colour fading or damage'],
  ['Wheel Condition', 'Wheels/rims free from damage, bending or abnormal looseness'],
  ['Tyre Condition', 'Tyre pressure satisfactory; no cuts, punctures or excessive wear'],
  ['Brake Condition', 'Front and rear brakes operate properly and effectively'],
  ['Brake Components', 'Brake pads/shoes, levers, cables and related components in good condition'],
  ['Throttle Condition', 'Smooth operation with automatic return to original position'],
  ['Seat Condition', 'Seat secure and free from cuts, tears or damage'],
  ['Front Light Condition', 'Headlight working properly'],
  ['Tail Light Condition', 'Tail light and rear visibility light working properly'],
  ['Side Light / Indicator Condition', 'Side lights and turn indicators working properly, if fitted'],
  ['Suspension Condition', 'No leakage, damage or abnormal noise'],
  ['Nut & Bolt Tightness', 'All accessible nuts, bolts and fasteners are secure'],
  ['Steering Condition', 'Smooth movement; no looseness, abnormal play or damage'],
  ['Horn Condition', 'Horn working properly'],
  ['Charging Socket Condition', 'Socket free from damage, overheating or loose connections'],
  ['Electrical Wiring Condition', 'No exposed, loose, cut or damaged wiring'],
  ['Display Condition', 'Display working properly; no abnormal error or warning indication'],
  ['Stand Condition', 'Side/centre stand secure and functioning properly'],
  ['Name Plate Condition', 'Name plate present, readable and securely mounted'],
  ['Sticker / Branding Condition', 'Stickers and branding present, readable and not torn, damaged or removed'],
  ['Vehicle Cleaning Condition', 'Vehicle properly cleaned and free from excessive dirt/mud'],
  ['Scooter Overall Assessment', 'Overall vehicle condition assessed and suitable for next deployment, or marked for maintenance'],
];

/** Starting penalty for a failed check; same default as the admin dashboard. */
export const DEFAULT_PENALTY = 200;
