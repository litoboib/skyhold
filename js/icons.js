// The game's icons: small pictures in assets/icons/, each under a plain name, in four lists:
// - spells: a spell's own picture, for its button and the skills list (a spell's `icon` in
//   skills.js, or PAINTED in skillart.js); the rest show their drawing there.
// - buffs: something helpful working on a champion (a heal over time, a party skill, a shield),
//   shown on the right of their portrait, outlined green, while it lasts (a spell's `buff` and
//   BUFF_ICON in skills.js).
// - debuffs: something harmful on a champion (a bleed, poison...), on the left of their
//   portrait, outlined red (an ailment's `icon` in AILMENTS, js/monsters.js).
// - curses: harmful dark magic on a champion, shown like debuffs (weakness...).
// To add one: put a small WebP (about 128 pixels across) in the folder of its list
// (assets/icons/spells/, buffs/, debuffs/ or curses/), add its name to that list, and name it
// where it is used. The single-file build carries every picture listed here.
export const ICONS = {
  /** @type {Record<string, string>} */
  spells: {
    // The Guardian's roar: a bearded man shouting (the owner's picture, 31 December 2026).
    taunt: 'assets/icons/spells/taunt.webp',
    // Shield Bash: a red shield with a golden sun, striking sparks (the owner's picture, 31 December 2026).
    'shield-bash': 'assets/icons/spells/shield-bash.webp',
    // The Guardian's other three and their attack (the owner's pictures, the same day): a sword's
    // burning sweep, three shields under a blue arrow, a kneeling man in green light, a sword in a
    // steel fist. (160 pixels across here; Godot has its own larger copies, godot/ui/icons/skills/.)
    'sweeping-slash': 'assets/icons/spells/sweeping-slash.webp',
    'shield-wall': 'assets/icons/spells/shield-wall.webp',
    'second-wind': 'assets/icons/spells/second-wind.webp',
    'guardian-strike': 'assets/icons/spells/guardian-strike.webp',
    // The Guardian's three paths, a picture for each of their 27 skills, under the skill's own key
    // (js/pathtables.js; the owner's, 1 January 2027).
    vanguard_shielded_strike: 'assets/icons/spells/vanguard-shielded-strike.webp',
    vanguard_commanding_roar: 'assets/icons/spells/vanguard-commanding-roar.webp',
    vanguard_crushing_bash: 'assets/icons/spells/vanguard-crushing-bash.webp',
    vanguard_whirlwind_slash: 'assets/icons/spells/vanguard-whirlwind-slash.webp',
    vanguard_iron_fortress: 'assets/icons/spells/vanguard-iron-fortress.webp',
    vanguard_unbreakable: 'assets/icons/spells/vanguard-unbreakable.webp',
    vanguard_sentry_cut: 'assets/icons/spells/vanguard-sentry-cut.webp',
    vanguard_shield_rush: 'assets/icons/spells/vanguard-shield-rush.webp',
    vanguard_hold_the_line: 'assets/icons/spells/vanguard-hold-the-line.webp',
    revenant_runeblade_strike: 'assets/icons/spells/revenant-runeblade-strike.webp',
    revenant_death_grip: 'assets/icons/spells/revenant-death-grip.webp',
    revenant_blood_strike: 'assets/icons/spells/revenant-blood-strike.webp',
    revenant_soul_cleave: 'assets/icons/spells/revenant-soul-cleave.webp',
    revenant_bone_armor: 'assets/icons/spells/revenant-bone-armor.webp',
    revenant_refuse_death: 'assets/icons/spells/revenant-refuse-death.webp',
    revenant_quick_draw: 'assets/icons/spells/revenant-quick-draw.webp',
    revenant_grave_step: 'assets/icons/spells/revenant-grave-step.webp',
    revenant_reaping_wheel: 'assets/icons/spells/revenant-reaping-wheel.webp',
    gravewarden_executioners_hammer: 'assets/icons/spells/gravewarden-executioners-hammer.webp',
    gravewarden_funeral_bell: 'assets/icons/spells/gravewarden-funeral-bell.webp',
    gravewarden_coffin_slam: 'assets/icons/spells/gravewarden-coffin-slam.webp',
    gravewarden_soul_harvest: 'assets/icons/spells/gravewarden-soul-harvest.webp',
    gravewarden_burial_shroud: 'assets/icons/spells/gravewarden-burial-shroud.webp',
    gravewarden_open_the_coffin: 'assets/icons/spells/gravewarden-open-the-coffin.webp',
    gravewarden_knell: 'assets/icons/spells/gravewarden-knell.webp',
    gravewarden_pallbearers_hook: 'assets/icons/spells/gravewarden-pallbearers-hook.webp',
    gravewarden_grave_circle: 'assets/icons/spells/gravewarden-grave-circle.webp',
    // The Mage's three paths and the healer's three, nine skills each, under the ids of the owner's
    // package (docs/proposals/mage-healer-package; the owner's pictures, 1 January 2027).
    hellbinder_wax_seal: 'assets/icons/spells/hellbinder-wax-seal.webp',
    hellbinder_chain_pact: 'assets/icons/spells/hellbinder-chain-pact.webp',
    hellbinder_burn_notice: 'assets/icons/spells/hellbinder-burn-notice.webp',
    hellbinder_foreclose: 'assets/icons/spells/hellbinder-foreclose.webp',
    hellbinder_gag_order: 'assets/icons/spells/hellbinder-gag-order.webp',
    hellbinder_hellfire_fan: 'assets/icons/spells/hellbinder-hellfire-fan.webp',
    hellbinder_iron_gate: 'assets/icons/spells/hellbinder-iron-gate.webp',
    hellbinder_brimstone: 'assets/icons/spells/hellbinder-brimstone.webp',
    hellbinder_the_devil_kneels: 'assets/icons/spells/hellbinder-the-devil-kneels.webp',
    veilweaver_fray: 'assets/icons/spells/veilweaver-fray.webp',
    veilweaver_draw_the_veil: 'assets/icons/spells/veilweaver-draw-the-veil.webp',
    veilweaver_borrowed_time: 'assets/icons/spells/veilweaver-borrowed-time.webp',
    veilweaver_last_bloom: 'assets/icons/spells/veilweaver-last-bloom.webp',
    veilweaver_sever: 'assets/icons/spells/veilweaver-sever.webp',
    veilweaver_ash_fan: 'assets/icons/spells/veilweaver-ash-fan.webp',
    veilweaver_shroud: 'assets/icons/spells/veilweaver-shroud.webp',
    veilweaver_midnight: 'assets/icons/spells/veilweaver-midnight.webp',
    veilweaver_a_century_in_a_breath: 'assets/icons/spells/veilweaver-a-century-in-a-breath.webp',
    storm_thief_storm_ink: 'assets/icons/spells/storm-thief-storm-ink.webp',
    storm_thief_false_name: 'assets/icons/spells/storm-thief-false-name.webp',
    storm_thief_ball_lightning: 'assets/icons/spells/storm-thief-ball-lightning.webp',
    storm_thief_crosscurrent: 'assets/icons/spells/storm-thief-crosscurrent.webp',
    storm_thief_thunderclap: 'assets/icons/spells/storm-thief-thunderclap.webp',
    storm_thief_forked_quill: 'assets/icons/spells/storm-thief-forked-quill.webp',
    storm_thief_storm_cage: 'assets/icons/spells/storm-thief-storm-cage.webp',
    storm_thief_black_lightning: 'assets/icons/spells/storm-thief-black-lightning.webp',
    storm_thief_the_sky_knows_my_name: 'assets/icons/spells/storm-thief-the-sky-knows-my-name.webp',
    briarsage_thorn_needle: 'assets/icons/spells/briarsage-thorn-needle.webp',
    briarsage_green_stitch: 'assets/icons/spells/briarsage-green-stitch.webp',
    briarsage_orchard_row: 'assets/icons/spells/briarsage-orchard-row.webp',
    briarsage_briar_snare: 'assets/icons/spells/briarsage-briar-snare.webp',
    briarsage_bitter_sap: 'assets/icons/spells/briarsage-bitter-sap.webp',
    briarsage_split_cane: 'assets/icons/spells/briarsage-split-cane.webp',
    briarsage_wild_graft: 'assets/icons/spells/briarsage-wild-graft.webp',
    briarsage_seedburst: 'assets/icons/spells/briarsage-seedburst.webp',
    briarsage_spring_unburied: 'assets/icons/spells/briarsage-spring-unburied.webp',
    sun_cantor_brass_chime: 'assets/icons/spells/sun-cantor-brass-chime.webp',
    sun_cantor_mercy_verse: 'assets/icons/spells/sun-cantor-mercy-verse.webp',
    sun_cantor_silence_break: 'assets/icons/spells/sun-cantor-silence-break.webp',
    sun_cantor_procession: 'assets/icons/spells/sun-cantor-procession.webp',
    sun_cantor_candle_circle: 'assets/icons/spells/sun-cantor-candle-circle.webp',
    sun_cantor_choir_bell: 'assets/icons/spells/sun-cantor-choir-bell.webp',
    sun_cantor_clear_voice: 'assets/icons/spells/sun-cantor-clear-voice.webp',
    sun_cantor_high_noon: 'assets/icons/spells/sun-cantor-high-noon.webp',
    sun_cantor_the_great_peal: 'assets/icons/spells/sun-cantor-the-great-peal.webp',
    red_doctor_ruby_needle: 'assets/icons/spells/red-doctor-ruby-needle.webp',
    red_doctor_open_vein: 'assets/icons/spells/red-doctor-open-vein.webp',
    red_doctor_heartseeker: 'assets/icons/spells/red-doctor-heartseeker.webp',
    red_doctor_shardburst: 'assets/icons/spells/red-doctor-shardburst.webp',
    red_doctor_last_dose: 'assets/icons/spells/red-doctor-last-dose.webp',
    red_doctor_scarlet_fan: 'assets/icons/spells/red-doctor-scarlet-fan.webp',
    red_doctor_cauterize: 'assets/icons/spells/red-doctor-cauterize.webp',
    red_doctor_clean_cut: 'assets/icons/spells/red-doctor-clean-cut.webp',
    red_doctor_glass_heart: 'assets/icons/spells/red-doctor-glass-heart.webp',
  },
  /** @type {Record<string, string>} */
  buffs: {
    // A glowing leaf in green and gold light (the owner's picture, its dark parts see-through).
    'heal-over-time': 'assets/icons/buffs/heal-over-time.webp',
    // The enhancers' party skills and the tank's Shield Wall (BUFF_ICON in skills.js); simple
    // stand-ins drawn by Claude: a flame, a lightning bolt, a blue shield with a cross, an eye,
    // a gleaming blade, an arrow through armor, a glowing bubble and a tower shield.
    fury: 'assets/icons/buffs/fury.webp',
    haste: 'assets/icons/buffs/haste.webp',
    ward: 'assets/icons/buffs/ward.webp',
    focus: 'assets/icons/buffs/focus.webp',
    edge: 'assets/icons/buffs/edge.webp',
    pierce: 'assets/icons/buffs/pierce.webp',
    shield: 'assets/icons/buffs/shield.webp',
    'shield-wall': 'assets/icons/buffs/shield-wall.webp',
    // Health of their own coming back (js/selfheal.js), drawn by Claude: a green heart in a gust
    // of air, and a drop of blood under two fangs.
    'second-wind': 'assets/icons/buffs/second-wind.webp',
    'blood-thirst': 'assets/icons/buffs/blood-thirst.webp',
  },
  /** @type {Record<string, string>} */
  debuffs: {
    // Drops of blood (a stand-in, drawn by Claude: replace the file to change it).
    bleed: 'assets/icons/debuffs/bleed.webp',
    // A green drop of poison (a stand-in, drawn by Claude).
    poison: 'assets/icons/debuffs/poison.webp',
    // A frosty snowflake: chilled, slowed (a stand-in, drawn by Claude).
    chill: 'assets/icons/debuffs/chill.webp',
  },
  /** @type {Record<string, string>} */
  curses: {
    // A pale sword on a dark purple glow: weakened (a stand-in, drawn by Claude).
    weakness: 'assets/icons/curses/weakness.webp',
  },
};
