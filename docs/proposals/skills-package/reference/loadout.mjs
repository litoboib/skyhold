// Pure rules for a UI integration test. No engine, storage, network or game clock.
export function createRules(data) {
  const paths = new Map(data.paths.map(p => [p.path_id, p]))
  const alias = id => Object.hasOwn(data.legacy_skill_ids, id) ? data.legacy_skill_ids[id] : id
  const starter = data.guardian_actions
  const wind = starter.find(a => a.slot === 6)
  const fail = error => ({valid: false, error})
  const checkLevel = level => Number.isSafeInteger(level) && level > 0

  // The draft covers assigned specializations after level 15.
  function defaults(level, pathId = null) {
    if (!checkLevel(level)) throw new RangeError('level')
    const path = paths.get(pathId)
    if (level < 15 && pathId !== null) throw new RangeError('path_locked')
    if (level >= 15 && !path) throw new RangeError('path_required')
    const ids = Array(6).fill(null)
    for (const a of path ? path.actions : starter) {
      if (a.default_slot && a.level <= level) ids[a.default_slot - 1] = a.id
    }
    if (path && level < 30) ids[5] = wind.id
    return {schema_version: 1, mode: 'Normal', level, path_id: pathId, skill_ids: ids, mastery_id: null}
  }

  function inspect(input) {
    if (!input || input.mode !== 'Normal' || input.schema_version !== 1) return fail('schema')
    const {level, path_id, mastery_id} = input
    if (!checkLevel(level)) return fail('level')
    if (level < 15 && path_id !== null) return fail('path_locked')
    const path = paths.get(path_id)
    if (level >= 15 && !path) return fail('path_required')
    if (!Array.isArray(input.skill_ids) || input.skill_ids.length !== 6) return fail('slot_count')
    const ids = Array.from(input.skill_ids, alias)
    if (ids.some(id => id !== null && typeof id !== 'string')) return fail('skill_id')
    const assigned = ids.filter(id => id !== null)
    if (new Set(assigned).size !== assigned.length) return fail('duplicate')
    const bank = path ? [...path.actions, ...(level < 30 ? [wind] : [])] : starter
    const roles = new Set()
    for (let i = 0; i < 6; i++) {
      const id = ids[i]
      if (id === null) {
        if (!path && starter.find(s => s.slot === i+1).level > level) continue
        return fail('empty_slot')
      }
      const a = bank.find(s => s.id === id)
      if (!a) return fail('foreign_skill')
      if (a.level > level) return fail('locked')
      if (!a.allowed_slots.includes(i+1)) return fail('wrong_slot')
      roles.add(a.role)
    }
    const warnings = []
    let mastery = null
    if (path && !roles.has('guard')) warnings.push('no_guard')
    if (path && !roles.has('interrupt')) warnings.push('no_interrupt')
    if (mastery_id != null) {
      if (!path || level < 40) return fail('mastery_locked')
      mastery = path.masteries.find(m => m.id === mastery_id)
      if (!mastery) return fail('foreign_mastery')
    } else if (level >= 40) {
      warnings.push('choose_mastery')
    }
    const missing = mastery ? mastery.requires_equipped.filter(id => !ids.includes(id)) : []
    if (missing.length) warnings.push('inactive_mastery')
    return {
      valid: true, skill_ids: ids, warnings, missing,
      passive_id: path?.passive_id ?? null,
      passive_rank: !path ? 0 : level >= 20 ? 2 : 1,
      mastery_active: !!mastery && !missing.length
    }
  }

  // One-based positions match the UI. A move swaps two skills. A replacement
  // carries the larger remaining cooldown. The caller owns elapsed time.
  function equip(input, skillId, slot, cooldowns = {}) {
    const original = inspect(input)
    if (!original.valid) return original
    if (!Number.isInteger(slot) || slot < 1 || slot > 6) return fail('wrong_slot')
    if (typeof skillId !== 'string') return fail('skill_id')
    const id = alias(skillId)
    const ids = [...original.skill_ids]
    const oldIndex = ids.indexOf(id)
    const displaced = ids[slot-1]
    if (oldIndex >= 0) ids[oldIndex] = displaced
    ids[slot-1] = id
    const state = {...input, skill_ids: ids}
    const result = inspect(state)
    if (!result.valid) return result
    const timers = {...cooldowns}
    if (oldIndex < 0) timers[id] = Math.max(timers[displaced] ?? 0, timers[id] ?? 0)
    return {...result, state, cooldowns: timers}
  }

  // Ignore the order of flexible buttons when counting different builds.
  function* builds(level, pathId) {
    const base = defaults(level, pathId)
    const available = paths.get(pathId).actions.filter(s => s.level <= level)
    const flex = available.filter(s => s.bank === 'flex')
    for (const primary of available.filter(s => s.bank === 'primary')) {
      for (let i = 0; i < flex.length; i++) {
        for (let j = i + 1; j < flex.length; j++) {
          for (let k = j + 1; k < flex.length; k++) {
            const ids = [...base.skill_ids]
            ids[0] = primary.id
            ids.splice(2, 3, flex[i].id, flex[j].id, flex[k].id)
            yield {...base, skill_ids: ids}
          }
        }
      }
    }
  }
  return {defaults, inspect, equip, builds}
}
