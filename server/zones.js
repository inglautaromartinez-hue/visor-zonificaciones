export const zones = [
  {label:'Urbano', provincial:'#d73032', atm:'#af414e'},
  {label:'Rural', provincial:'#399447', atm:'#21745b'},
  {label:'Interfaz', provincial:'#f4cf21', atm:'#d8a71c'},
  {label:'Secano', provincial:'#b99a70', atm:'#9c795c'},
  {label:'Sin clasificar', provincial:'#aab2b7', atm:'#87949c'}
];
export function classify(raw) {
  const text = String(raw ?? '').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  if (/SECAN|NO[ _-]+IRRIGAD/.test(text)) return zones[3].label;
  if (/INTERFA[ZS]/.test(text)) return zones[2].label;
  if (/RURAL/.test(text)) return zones[1].label;
  if (/URBAN/.test(text)) return zones[0].label;
  return zones[4].label;
}
