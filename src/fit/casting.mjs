// The 54 composite faces are new combinations, without
// reference images of their own. Each row names the barber's template,
// skull and jaw, orbits, nose, mouth, skin, age fraction, width bias in
// percent and a hair swatch. The neck opening follows the original sitter.
// Deliberately distribute extremes. Averaging every point of several heads
// together would pull the cast back towards the same face.
// prettier-ignore
export const cast = {
  rifle: [
    ['gunner','radio','archer','rocket','gunner','radio',.32,-3,0x181316],
    ['leader','halberdier','huscarl','longbow2','marksman','leader',.61,3,0x59453c],
    ['longbow','champion','longbow','legionary2','huscarl','longbow',.14,1,0x9c603b],
  ],
  huscarl: [
    ['champion','berserker','legionary2','marksman','champion','champion',.23,4,0x794539],
    ['halberdier2','handgunner','marksman','legionary','halberdier','longbow2',.79,-4,0x928077],
    ['berserker','champion','berserker','halberdier','longbow','huscarl',.41,-2,0x4c3831],
  ],
  swordsman: [
    ['samurai','ironmonk2','pathfinder','leader','swordsman','rifle',.672,5,0x453b32],
    ['pathfinder','samurai','ironmonk','swordsman','rifle','pathfinder',.42,-4,0x271c14],
    ['swordsman','legionary2','samurai','legionary','swordsman','leader',.56,0,0x20191a],
  ],
  legionary: [
    ['longbow','swordsman','falconer2','longbow','halberdier','longbow',.17,4,0x744328],
    ['ironmonk','halberdier2','falconer','handgunner','huscarl','handgunner',.73,-3,0x655e51],
  ],
  leader: [
    ['rifle','ironmonk2','legionary','pathfinder','samurai','rifle',.46,-1,0x251d17],
    ['marksman','handgunner','leader','champion','longbow2','longbow2',.82,-2,0x907766],
    ['rocket','gunner','rocket','archer','radio','archer',.41,3,0x1c1714],
  ],
  radio: [
    ['longbow','longbow','falconer2','marksman','leader','longbow',.16,4,0x96582e],
    ['ironmonk2','archer','legionary','rocket','gunner','rocket',.31,2,0x211815],
    ['rifle','swordsman','rifle','samurai','ironmonk2','swordsman',.23,1,0x19130f],
  ],
  marksman: [
    ['legionary','falconer2','archer','handgunner','legionary2','legionary',.33,-1,0x271716],
    ['rifle','berserker','huscarl','longbow','longbow2','champion',.26,2,0x713f28],
    ['ironmonk','leader','ironmonk2','leader','gunner','leader',.69,2,0x75665b],
  ],
  gunner: [
    ['rifle','halberdier','samurai','legionary2','ironmonk2','pathfinder',.36,4,0x1b110e],
    ['ironmonk2','falconer','rocket','falconer2','archer','gunner',.568,2,0x211818],
    ['leader','berserker','handgunner','huscarl','halberdier','halberdier2',.7,5,0x66574c],
  ],
  rocket: [
    ['marksman','falconer','huscarl','legionary2','longbow','marksman',.58,-4,0x563e30],
    ['gunner','berserker','radio','gunner','rocket','gunner',.19,3,0x1c1012],
    ['rifle','rifle','samurai','pathfinder','swordsman','samurai',.46,-2,0x221815],
  ],
  longbow: [
    ['champion','legionary2','marksman','halberdier2','longbow2','champion',.34,-5,0xbb8144],
    ['halberdier','gunner','longbow','huscarl','champion','halberdier',.27,1,0x362221],
  ],
  ironmonk: [
    ['ironmonk','samurai','pathfinder','ironmonk2','swordsman','ironmonk',.81,-6,0xafa190],
    ['ironmonk2','huscarl','samurai','ironmonk2','rifle','pathfinder',.48,-3,0x362c26],
  ],
  falconer: [
    ['handgunner','halberdier','archer','legionary','ironmonk2','legionary2',.49,2,0x291f18],
    ['archer','gunner','legionary2','radio','gunner','archer',.34,-3,0x191314],
  ],
  halberdier: [
    ['longbow','legionary2','champion','rifle','villager2','longbow',.13,-4,0xb18151],
    ['leader','handgunner','falconer2','champion','huscarl','marksman',.56,5,0x3a2421],
  ],
  handgunner: [
    ['champion','halberdier2','legionary2','longbow2','leader','legionary',.54,4,0x50342c],
    ['legionary','longbow','handgunner','longbow','falconer','falconer2',.2,-6,0x271c1c],
    ['longbow2','leader','halberdier','falconer','handgunner','leader',.78,0,0x695d54],
  ],
  berserker: [
    ['halberdier2','champion','berserker','longbow2','gunner','huscarl',.63,-3,0x8d633a],
    ['champion','halberdier','halberdier2','marksman','longbow','halberdier',.31,1,0xba895a],
    ['huscarl','leader','marksman','handgunner','berserker','champion',.52,3,0x613b29],
  ],
  samurai: [
    ['swordsman','samurai','swordsman','legionary','longbow2','rifle',.23,-3,0x181313],
    ['samurai','halberdier','ironmonk','samurai','ironmonk','ironmonk',.92,-1,0x7b6d60],
    ['swordsman','gunner','pathfinder','legionary2','rifle','pathfinder',.41,1,0x211610],
  ],
  pathfinder: [
    ['swordsman','longbow','pathfinder','ironmonk','ironmonk2','swordsman',.11,-4,0x201819],
    ['samurai','berserker','ironmonk2','ironmonk','rifle','samurai',.372,-2,0x1e1614],
    ['pathfinder','ironmonk','rifle','swordsman','pathfinder','ironmonk',.72,-3,0x554537],
  ],
  champion: [
    ['legionary','berserker','longbow','legionary','longbow','longbow',.2,3,0x7b4729],
    ['handgunner','falconer','leader','marksman','halberdier','leader',.64,-5,0x584539],
    ['longbow2','ironmonk2','halberdier','champion','legionary2','longbow2',.84,3,0x9e8874],
  ],
  archer: [
    ['falconer2','swordsman','archer','legionary','radio','falconer2',.22,2,0x211618],
    ['rocket','handgunner','gunner','archer','rocket','gunner',.57,-2,0x342822],
    ['legionary2','halberdier','legionary','falconer','falconer2','legionary2',.43,1,0x2e1c19],
  ],
  villager: [
    ['villager2','longbow','villager','swordsman','longbow','longbow',.1,-7,0x91532d],
    ['villager','halberdier2','ironmonk','longbow','villager2','ironmonk',.921,2,0xb5a495],
  ],
}
