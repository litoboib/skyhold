// The game's entry: loads every part in order and starts the game (js/main.js runs last).
// Each part is an ES module that imports what it uses from the others.
//
// Every part's names are also reachable from the page (window.S, window.draw(), ...) for the
// tests and the browser's console; the game itself never uses them that way. Read-only: change
// state through objects (S, UI, SET) or functions (setS, raidForget).
import * as m_text from './text.js';
import * as m_crash from './crash.js';
import * as m_champions from './champions.js';
import * as m_icons from './icons.js';
import * as m_classtables from './classtables.js';
import * as m_skills from './skills.js';
import * as m_roomtables from './roomtables.js';
import * as m_works from './works.js';
import * as m_buildings from './buildings.js';
import * as m_jobtables from './jobtables.js';
import * as m_gear from './gear.js';
import * as m_monsters from './monsters.js';
import * as m_dungeons from './dungeons.js';
import * as m_openingdata from './openingdata.js';
import * as m_economy from './economy.js';
import * as m_findkinds from './findkinds.js';
import * as m_life from './life.js';
import * as m_ingredients from './ingredients.js';
import * as m_packs from './packs.js';
import * as m_stonebridgesolids from './stonebridgesolids.js';
import * as m_stonebridge from './stonebridge.js';
import * as m_stonebridgelanes from './stonebridgelanes.js';
import * as m_stonebridgeground from './stonebridgeground.js';
import * as m_stonebridgespots from './stonebridgespots.js';
import * as m_stonebridgeblock from './stonebridgeblock.js';
import * as m_stonebridgebuilt from './stonebridgebuilt.js';
import * as m_stonebridgewalk from './stonebridgewalk.js';
import * as m_stonebridgeroute from './stonebridgeroute.js';
import * as m_platform from './platform.js';
import * as m_hooks from './hooks.js';
import * as m_hold from './hold.js';
import * as m_money from './money.js';
import * as m_market from './market.js';
import * as m_homes from './homes.js';
import * as m_jail from './jail.js';
import * as m_tax from './tax.js';
import * as m_contracts from './contracts.js';
import * as m_savecheck from './savecheck.js';
import * as m_core from './core.js';
import * as m_clock from './clock.js';
import * as m_dom from './dom.js';
import * as m_buttons from './buttons.js';
import * as m_pages from './pages.js';
import * as m_settings from './settings.js';
import * as m_anim from './anim.js';
import * as m_weather from './weather.js';
import * as m_units from './units.js';
import * as m_unitsview from './unitsview.js';
import * as m_pathview from './pathview.js';
import * as m_synthview from './synthview.js';
import * as m_inventory from './inventory.js';
import * as m_potions from './potions.js';
import * as m_relationships from './relationships.js';
import * as m_lodge from './lodge.js';
import * as m_lodgeview from './lodgeview.js';
import * as m_homesview from './homesview.js';
import * as m_town from './town.js';
import * as m_portal from './portal.js';
import * as m_posts from './posts.js';
import * as m_townview from './townview.js';
import * as m_wildgate from './wildgate.js';
import * as m_gatehome from './gatehome.js';
import * as m_thirtyview from './thirtyview.js';
import * as m_bowlview from './bowlview.js';
import * as m_doorstopview from './doorstopview.js';
import * as m_guildview from './guildview.js';
import * as m_defenses from './defenses.js';
import * as m_defensesview from './defensesview.js';
import * as m_burial from './burial.js';
import * as m_mode from './mode.js';
import * as m_hurt from './hurt.js';
import * as m_modeview from './modeview.js';
import * as m_deathnote from './deathnote.js';
import * as m_combat from './combat.js';
import * as m_tactics from './tactics.js';
import * as m_raid from './raid.js';
import * as m_raiddefense from './raiddefense.js';
import * as m_raidresults from './raidresults.js';
import * as m_raidmap from './raidmap.js';
import * as m_thirty from './thirty.js';
import * as m_bowl from './bowl.js';
import * as m_doorstop from './doorstop.js';
import * as m_opening from './opening.js';
import * as m_openingstreet from './openingstreet.js';
import * as m_pack from './pack.js';
import * as m_wear from './wear.js';
import * as m_tripgear from './tripgear.js';
import * as m_raidnews from './raidnews.js';
import * as m_mist from './mist.js';
import * as m_camping from './camping.js';
import * as m_mistfoes from './mistfoes.js';
import * as m_mistpack from './mistpack.js';
import * as m_mistrecovery from './mistrecovery.js';
import * as m_trip from './trip.js';
import * as m_tripmind from './tripmind.js';
import * as m_triptick from './triptick.js';
import * as m_raidfight from './raidfight.js';
import * as m_raidchampions from './raidchampions.js';
import * as m_raidmonsters from './raidmonsters.js';
import * as m_raidmove from './raidmove.js';
import * as m_raidhits from './raidhits.js';
import * as m_dash from './dash.js';
import * as m_raidskills from './raidskills.js';
import * as m_raidheals from './raidheals.js';
import * as m_pathtables2 from './pathtables2.js';
import * as m_pathtables4 from './pathtables4.js';
import * as m_pathtables from './pathtables.js';
import * as m_guardpath from './guardpath.js';
import * as m_pathfight from './pathfight.js';
import * as m_pathskills from './pathskills.js';
import * as m_pathspells from './pathspells.js';
import * as m_crumble from './crumble.js';
import * as m_rains from './rains.js';
import * as m_tightline from './tightline.js';
import * as m_setheels from './setheels.js';
import * as m_shotwho from './shotwho.js';
import * as m_seams from './seams.js';
import * as m_openings from './openings.js';
import * as m_backs from './backs.js';
import * as m_blades from './blades.js';
import * as m_chains from './chains.js';
import * as m_stormname from './stormname.js';
import * as m_pathtables3 from './pathtables3.js';
import * as m_pathheals from './pathheals.js';
import * as m_buds from './buds.js';
import * as m_reddoctor from './reddoctor.js';
import * as m_oldmana from './oldmana.js';
import * as m_oldtanks from './oldtanks.js';
import * as m_relearn from './relearn.js';
import * as m_classskillart from './classskillart.js';
import * as m_pathart2 from './pathart2.js';
import * as m_pathart4 from './pathart4.js';
import * as m_pathart from './pathart.js';
import * as m_classskillskit from './classskillskit.js';
import * as m_classskillsfx from './classskillsfx.js';
import * as m_classskillsover from './classskillsover.js';
import * as m_classskillsound from './classskillsound.js';
import * as m_classpick from './classpick.js';
import * as m_goblinprops from './goblinprops.js';
import * as m_townwalls from './townwalls.js';
import * as m_supportpick from './supportpick.js';
import * as m_classskills from './classskills.js';
import * as m_supportskills from './supportskills.js';
import * as m_raidcasts from './raidcasts.js';
import * as m_goblintricks from './goblintricks.js';
import * as m_troll from './troll.js';
import * as m_trollview from './trollview.js';
import * as m_warchief from './warchief.js';
import * as m_warchiefview from './warchiefview.js';
import * as m_ownarms from './ownarms.js';
import * as m_gearmodels from './gearmodels.js';
import * as m_wornmodels from './wornmodels.js';
import * as m_ownmoves from './ownmoves.js';
import * as m_fightkit from './fightkit.js';
import * as m_gather from './gather.js';
import * as m_aim from './aim.js';
import * as m_raidrest from './raidrest.js';
import * as m_raidorders from './raidorders.js';
import * as m_freeshot from './freeshot.js';
import * as m_tankswings from './tankswings.js';
import * as m_selfheal from './selfheal.js';
import * as m_potionwheel from './potionwheel.js';
import * as m_raidcontrol from './raidcontrol.js';
import * as m_raiddraw from './raiddraw.js';
import * as m_raidmonsterdraw from './raidmonsterdraw.js';
import * as m_raidfigures from './raidfigures.js';
import * as m_raidground from './raidground.js';
import * as m_raidscenery from './raidscenery.js';
import * as m_raidfxdraw from './raidfxdraw.js';
import * as m_raidunitmarks from './raidunitmarks.js';
import * as m_raidparty from './raidparty.js';
import * as m_fingers from './fingers.js';
import * as m_ahead from './ahead.js';
import * as m_raidscreen from './raidscreen.js';
import * as m_raidloop from './raidloop.js';
import * as m_raidhudmist from './raidhudmist.js';
import * as m_raidwheel from './raidwheel.js';
import * as m_raidtaps from './raidtaps.js';
import * as m_delve from './delve.js';
import * as m_delvemap from './delvemap.js';
import * as m_delvewalk from './delvewalk.js';
import * as m_findlast from './findlast.js';
import * as m_findmore from './findmore.js';
import * as m_findwait from './findwait.js';
import * as m_finds from './finds.js';
import * as m_findask from './findask.js';
import * as m_tripodds from './tripodds.js';
import * as m_follow from './follow.js';
import * as m_manner from './manner.js';
import * as m_aggro from './aggro.js';
import * as m_fightstand from './fightstand.js';
import * as m_delvedraw from './delvedraw.js';
import * as m_minimap from './minimap.js';
import * as m_loot from './loot.js';
import * as m_moninfo from './moninfo.js';
import * as m_fx from './fx.js';
import * as m_drawkit from './drawkit.js';
import * as m_hitfx from './hitfx.js';
import * as m_woundmarks from './woundmarks.js';
import * as m_groundmarks from './groundmarks.js';
import * as m_hitnumbers from './hitnumbers.js';
import * as m_castmarks from './castmarks.js';
import * as m_supportmarks from './supportmarks.js';
import * as m_restview from './restview.js';
import * as m_trickmarks from './trickmarks.js';
import * as m_aimview from './aimview.js';
import * as m_heldbutton from './heldbutton.js';
import * as m_seethrough from './seethrough.js';
import * as m_gatherview from './gatherview.js';
import * as m_newest from './newest.js';
import * as m_onewindow from './onewindow.js';
import * as m_store from './store.js';
import * as m_sbmap from './sbmap.js';
import * as m_farstart from './farstart.js';
import * as m_mapart from './mapart.js';
import * as m_mapmist from './mapmist.js';
import * as m_mappanel from './mappanel.js';
import * as m_map from './map.js';
import * as m_mapbuild from './mapbuild.js';
import * as m_wander from './wander.js';
import * as m_wanderview from './wanderview.js';
import * as m_interiorroom from './interiorroom.js';
import * as m_roomsay from './roomsay.js';
import * as m_interiorwalk from './interiorwalk.js';
import * as m_interiortalk from './interiortalk.js';
import * as m_interiordraw from './interiordraw.js';
import * as m_interiorbuild from './interiorbuild.js';
import * as m_interior from './interior.js';
import * as m_wishview from './wishview.js';
import * as m_townplaces from './townplaces.js';
import * as m_townwalk from './townwalk.js';
import * as m_townwalkwho from './townwalkwho.js';
import * as m_townwalkout from './townwalkout.js';
import * as m_townwalkpanel from './townwalkpanel.js';
import * as m_townwalkguide from './townwalkguide.js';
import * as m_stonebridgemodels from './stonebridgemodels.js';
import * as m_stonebridgeplaces from './stonebridgeplaces.js';
import * as m_square3dparts from './square3dparts.js';
import * as m_square3dlots from './square3dlots.js';
import * as m_square3dportal from './square3dportal.js';
import * as m_square3dnames from './square3dnames.js';
import * as m_square3dplaces from './square3dplaces.js';
import * as m_townsfolk from './townsfolk.js';
import * as m_square3dfolk from './square3dfolk.js';
import * as m_square3doutline from './square3doutline.js';
import * as m_square3dtalk from './square3dtalk.js';
import * as m_callbox from './callbox.js';
import * as m_talkbox from './talkbox.js';
import * as m_square3dworks from './square3dworks.js';
import * as m_square3dnight from './square3dnight.js';
import * as m_shade3d from './shade3d.js';
import * as m_squeeze3d from './squeeze3d.js';
import * as m_square3dground from './square3dground.js';
import * as m_square3dfall from './square3dfall.js';
import * as m_square3dclutter from './square3dclutter.js';
import * as m_square3dlife from './square3dlife.js';
import * as m_square3dkeepers from './square3dkeepers.js';
import * as m_square3dsight from './square3dsight.js';
import * as m_square3dramp from './square3dramp.js';
import * as m_stonebridgetrim from './stonebridgetrim.js';
import * as m_stonebridgeclutter from './stonebridgeclutter.js';
import * as m_square3dtrim from './square3dtrim.js';
import * as m_square3droofs from './square3droofs.js';
import * as m_square3dsmoke from './square3dsmoke.js';
import * as m_square3dbridge from './square3dbridge.js';
import * as m_square3dbuild from './square3dbuild.js';
import * as m_square3dview from './square3dview.js';
import * as m_square3d from './square3d.js';
import * as m_townfx from './townfx.js';
import * as m_town3dfree from './town3dfree.js';
import * as m_town3dkit from './town3dkit.js';
import * as m_town3dgfx from './town3dgfx.js';
import * as m_town3dcam from './town3dcam.js';
import * as m_forearms from './forearms.js';
import * as m_town3dart from './town3dart.js';
import * as m_town3d from './town3d.js';
import * as m_openingstage from './openingstage.js';
import * as m_openingtown from './openingtown.js';
import * as m_openingview from './openingview.js';
import * as m_openingstreetview from './openingstreetview.js';
import * as m_openingstreet3d from './openingstreet3d.js';
import * as m_town3drig from './town3drig.js';
import * as m_town3dfig from './town3dfig.js';
import * as m_delve3d from './delve3d.js';
import * as m_delve3dhalls from './delve3dhalls.js';
import * as m_delve3dtown from './delve3dtown.js';
import * as m_delve3dfield from './delve3dfield.js';
import * as m_delve3dprops from './delve3dprops.js';
import * as m_delve3dpaint from './delve3dpaint.js';
import * as m_beast3dclay from './beast3dclay.js';
import * as m_beast3dshape from './beast3dshape.js';
import * as m_beast3d from './beast3d.js';
import * as m_delve3dready from './delve3dready.js';
import * as m_delve3dfig from './delve3dfig.js';
import * as m_swingpose from './swingpose.js';
import * as m_delve3dpose from './delve3dpose.js';
import * as m_delve3dflow from './delve3dflow.js';
import * as m_battleshaders from './battleshaders.js';
import * as m_delve3dframe from './delve3dframe.js';
import * as m_delve3dlight from './delve3dlight.js';
import * as m_delve3doverlay from './delve3doverlay.js';
import * as m_inside3dparts from './inside3dparts.js';
import * as m_inside3dpieces from './inside3dpieces.js';
import * as m_inside3dcommon from './inside3dcommon.js';
import * as m_inside3dworkroom from './inside3dworkroom.js';
import * as m_inside3dstores from './inside3dstores.js';
import * as m_inside3dsmall from './inside3dsmall.js';
import * as m_inside3d from './inside3d.js';
import * as m_inside3dframe from './inside3dframe.js';
import * as m_hero from './hero.js';
import * as m_lobbymenu from './lobbymenu.js';
import * as m_tripview from './tripview.js';
import * as m_findart from './findart.js';
import * as m_findsview from './findsview.js';
import * as m_taxview from './taxview.js';
import * as m_jailview from './jailview.js';
import * as m_ask from './ask.js';
import * as m_ui from './ui.js';
import * as m_unitspage from './unitspage.js';
import * as m_audio from './audio.js';
import * as m_settingsview from './settingsview.js';
import * as m_keys from './keys.js';
import * as m_stick from './stick.js';
import * as m_slidedash from './slidedash.js';
import * as m_fireview from './fireview.js';
import * as m_switchview from './switchview.js';
import * as m_fig3d from './fig3d.js';
import * as m_flatface from './flatface.js';
import * as m_itemart from './itemart.js';
import * as m_skillart from './skillart.js';
import * as m_invview from './invview.js';
import * as m_brewview from './brewview.js';
import * as m_packview from './packview.js';
import * as m_nearby from './nearby.js';
import * as m_roadtable from './roadtable.js';
import * as m_roadland from './roadland.js';
import * as m_roadside from './roadside.js';
import * as m_road from './road.js';
import * as m_roadview from './roadview.js';
import * as m_main from './main.js';
// The developer panel (source only: scripts/build.js leaves it out of the built game).
import './dev.js';
// Drawn pictures where the wording has emoji.
import './pictos.js';

for (const m of [
  m_roadtable,
  m_roadland,
  m_roadside,
  m_road,
  m_text,
  m_crash,
  m_champions,
  m_icons,
  m_classtables,
  m_skills,
  m_roomtables,
  m_works,
  m_buildings,
  m_jobtables,
  m_gear,
  m_monsters,
  m_dungeons,
  m_openingdata,
  m_economy,
  m_findkinds,
  m_life,
  m_ingredients,
  m_packs,
  m_stonebridgesolids,
  m_stonebridge,
  m_stonebridgelanes,
  m_stonebridgeground,
  m_stonebridgespots,
  m_stonebridgeblock,
  m_stonebridgebuilt,
  m_stonebridgewalk,
  m_stonebridgeroute,
  m_platform,
  m_hooks,
  m_hold,
  m_money,
  m_market,
  m_homes,
  m_jail,
  m_tax,
  m_contracts,
  m_savecheck,
  m_core,
  m_clock,
  m_dom,
  m_buttons,
  m_pages,
  m_settings,
  m_anim,
  m_weather,
  m_units,
  m_unitsview,
  m_pathview,
  m_synthview,
  m_inventory,
  m_potions,
  m_relationships,
  m_lodge,
  m_lodgeview,
  m_homesview,
  m_town,
  m_portal,
  m_posts,
  m_townview,
  m_wildgate,
  m_gatehome,
  m_thirtyview,
  m_bowlview,
  m_doorstopview,
  m_guildview,
  m_defenses,
  m_defensesview,
  m_burial,
  m_mode,
  m_hurt,
  m_modeview,
  m_deathnote,
  m_combat,
  m_tactics,
  m_raid,
  m_raiddefense,
  m_raidresults,
  m_raidmap,
  m_thirty,
  m_bowl,
  m_doorstop,
  m_opening,
  m_openingstreet,
  m_pack,
  m_wear,
  m_tripgear,
  m_raidnews,
  m_mist,
  m_camping,
  m_mistfoes,
  m_mistpack,
  m_mistrecovery,
  m_trip,
  m_tripmind,
  m_triptick,
  m_raidfight,
  m_raidchampions,
  m_raidmonsters,
  m_raidmove,
  m_raidhits,
  m_dash,
  m_raidskills,
  m_raidheals,
  m_pathtables2,
  m_pathtables4,
  m_pathtables,
  m_guardpath,
  m_pathfight,
  m_pathskills,
  m_pathspells,
  m_crumble,
  m_rains,
  m_tightline,
  m_setheels,
  m_shotwho,
  m_seams,
  m_openings,
  m_backs,
  m_blades,
  m_chains,
  m_stormname,
  m_pathtables3,
  m_pathheals,
  m_buds,
  m_reddoctor,
  m_oldmana,
  m_oldtanks,
  m_relearn,
  m_classskillart,
  m_pathart2,
  m_pathart4,
  m_pathart,
  m_classskillskit,
  m_classskillsfx,
  m_classskillsover,
  m_classskillsound,
  m_classpick,
  m_goblinprops,
  m_townwalls,
  m_supportpick,
  m_classskills,
  m_supportskills,
  m_raidcasts,
  m_goblintricks,
  m_troll,
  m_trollview,
  m_warchief,
  m_warchiefview,
  m_ownarms,
  m_gearmodels,
  m_wornmodels,
  m_ownmoves,
  m_fightkit,
  m_gather,
  m_aim,
  m_raidrest,
  m_raidorders,
  m_freeshot,
  m_tankswings,
  m_selfheal,
  m_potionwheel,
  m_raidcontrol,
  m_raiddraw,
  m_raidmonsterdraw,
  m_raidfigures,
  m_raidground,
  m_raidscenery,
  m_raidfxdraw,
  m_raidunitmarks,
  m_raidparty,
  m_fingers,
  m_ahead,
  m_raidscreen,
  m_raidloop,
  m_raidhudmist,
  m_raidwheel,
  m_raidtaps,
  m_delve,
  m_delvemap,
  m_delvewalk,
  m_findlast,
  m_findmore,
  m_findwait,
  m_finds,
  m_findask,
  m_tripodds,
  m_follow,
  m_manner,
  m_aggro,
  m_fightstand,
  m_delvedraw,
  m_minimap,
  m_loot,
  m_moninfo,
  m_fx,
  m_drawkit,
  m_hitfx,
  m_woundmarks,
  m_groundmarks,
  m_hitnumbers,
  m_castmarks,
  m_supportmarks,
  m_restview,
  m_trickmarks,
  m_aimview,
  m_heldbutton,
  m_seethrough,
  m_gatherview,
  m_newest,
  m_onewindow,
  m_store,
  m_sbmap,
  m_farstart,
  m_mapart,
  m_mapmist,
  m_mappanel,
  m_map,
  m_mapbuild,
  m_wander,
  m_wanderview,
  m_interiorroom,
  m_roomsay,
  m_interiorwalk,
  m_interiortalk,
  m_interiordraw,
  m_interiorbuild,
  m_interior,
  m_wishview,
  m_townplaces,
  m_townwalk,
  m_townwalkwho,
  m_townwalkout,
  m_townwalkpanel,
  m_townwalkguide,
  m_stonebridgemodels,
  m_stonebridgeplaces,
  m_square3dparts,
  m_square3dlots,
  m_square3dportal,
  m_square3dnames,
  m_square3dplaces,
  m_townsfolk,
  m_square3dfolk,
  m_square3doutline,
  m_square3dtalk,
  m_callbox,
  m_talkbox,
  m_square3dworks,
  m_square3dnight,
  m_shade3d,
  m_squeeze3d,
  m_square3dground,
  m_square3dfall,
  m_square3dclutter,
  m_square3dlife,
  m_square3dkeepers,
  m_square3dsight,
  m_square3dramp,
  m_stonebridgetrim,
  m_stonebridgeclutter,
  m_square3dtrim,
  m_square3droofs,
  m_square3dsmoke,
  m_square3dbridge,
  m_square3dbuild,
  m_square3dview,
  m_square3d,
  m_townfx,
  m_town3dfree,
  m_town3dkit,
  m_town3dgfx,
  m_town3dcam,
  m_forearms,
  m_town3dart,
  m_town3d,
  m_openingstage,
  m_openingtown,
  m_openingview,
  m_openingstreetview,
  m_openingstreet3d,
  m_town3drig,
  m_town3dfig,
  m_delve3d,
  m_delve3dhalls,
  m_delve3dtown,
  m_delve3dfield,
  m_delve3dprops,
  m_delve3dpaint,
  m_beast3dclay,
  m_beast3dshape,
  m_beast3d,
  m_delve3dready,
  m_delve3dfig,
  m_swingpose,
  m_delve3dpose,
  m_delve3dflow,
  m_battleshaders,
  m_delve3dframe,
  m_delve3dlight,
  m_delve3doverlay,
  m_inside3dparts,
  m_inside3dpieces,
  m_inside3dcommon,
  m_inside3dworkroom,
  m_inside3dstores,
  m_inside3dsmall,
  m_inside3d,
  m_inside3dframe,
  m_hero,
  m_lobbymenu,
  m_tripview,
  m_findart,
  m_findsview,
  m_taxview,
  m_jailview,
  m_ask,
  m_ui,
  m_unitspage,
  m_audio,
  m_settingsview,
  m_keys,
  m_stick,
  m_slidedash,
  m_fireview,
  m_switchview,
  m_fig3d,
  m_flatface,
  m_itemart,
  m_skillart,
  m_invview,
  m_brewview,
  m_packview,
  m_nearby,
  m_roadview,
  m_main,
])
  for (const k of Object.keys(m))
    // (A part of the page with that id, #synth, would take the name otherwise.)
    if (!(k in window) || window[k] instanceof Element)
      Object.defineProperty(window, k, { get: () => m[k], configurable: true });
