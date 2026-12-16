import { APPROACH, END, HOLD, HZ, currentBoss, distance, gateSide, ghostX, helicopter,
  incomingDrop, lockRadius, lockX, mounted, protectedTeam, random, rushing } from './game.js'
import { armPose, designs, palette } from './bosses.js'
import { bitmap, paintGate, spriteImage, stamp } from './sprites.js'
import { arenaTransition, dangerZones, formation, unit } from './staging.js'

const hex = value => `#${value.toString(16).padStart(6, '0')}`
const inks = Object.fromEntries(Object.entries(palette).map(([key, value]) => [key, hex(value)]))
const rabbit = [
  '...##......##...', '..#ww#....#ww#..', '..#wp#....#pw#..', '..#wp#....#pw#..',
  '..#ww#....#ww#..', '...#ww#..#ww#...', '...#ww####ww#...', '..#wwwwwwwwww#..',
  '.#wwwwwwwwwwws#.', '.#wwwwwwwwwwss#.', '#a############a#', '#ahhhhhhhhhhhha#',
  '#a#####aa#####a#', '.#swwwwwwwwwss#.', '..#ssssssssss#..', '..##aaaaaaaa##..',
  '.#w#hhhhhhhh#w#.', '.#s#kkkkkkkk#s#.', '..##kkwwwwkk##..', '...#kkwwwskk#...',
  '...#aksssska#...', '..#aaa####aaa#..', '..####....####..'
]
const beetle = [
  '.hh..........hh.', '..##........##..', '...##########...', '###yvvv##vvvy###',
  '..#yvlv##vlvy#..', '###ybbb##bbby###', '..#ybbb##bbby#..', '###oyaa##aayo###',
  '.#.#oyy##yyo#.#.', '....########....'
]
const chopper = [
  '.##...............', '.#y#....######....', '..#r#..#rrrrrr#...', '..#rr##rrr#####...',
  '...#rrrrrr#kkk##..', '....##r#rr#ykyk#..', '......#rrr######..', '.......########...',
  '.........#..#.....', '.......########...'
]
const themes = {
  forge: ['#5b0a22', '#ff8626', '#351729', '#ffb52a'],
  frost: ['#174984', '#bceeff', '#5289b3', '#efffff'],
  abyss: ['#007289', '#041c42', '#103953', '#61fff1'],
  storm: ['#21143e', '#57458b', '#221d46', '#dbc2ff']
}
const BURST_COLORS = ['#ffe461', '#fffcde', '#56ffdc']

// Tile once rather than rasterizing text or circuit traces on every frame.
function backdrop(ascii) {
  const rand = random(170)
  return bitmap(512, c => {
    c.fillStyle = ascii ? '#10020a' : '#084951'
    c.fillRect(0, 0, 512, 512)
    c.font = 'bold 13px monospace'
    for (let x = 8; x < 512; x += 16) {
      if (ascii) {
        const start = Math.floor(rand() * 32)
        for (let i = 0; i < 32; i++) {
          c.fillStyle = i === 0 ? '#ffad87' : i < 9 ? '#f62c43' : '#77112a'
          c.fillText('01{}+*><'[Math.floor(rand() * 8)], x - 4, ((i + start) % 32) * 16 + 13)
        }
        continue
      }
      const y = 48 + Math.floor(rand() * 5) * 72
      c.strokeStyle = rand() < .2 ? '#bf843a' : '#138078'
      c.lineWidth = 3
      c.beginPath()
      c.moveTo(x, 0)
      c.lineTo(x, y)
      c.lineTo(x + 32, y + 32)
      c.lineTo(x + 32, y + 96)
      c.moveTo(x, y + 128)
      c.lineTo(x, 512)
      c.stroke()
      c.strokeRect(x - 3, y + 122, 6, 6)
    }
  })
}

export function createCanvasView(canvas) {
  const c = canvas.getContext('2d', { alpha: false })
  if (!c) throw new Error('Canvas drawing is unavailable')
  const mobile = matchMedia('(pointer: coarse)').matches
  const images = new Map()
  const gradients = new Map()
  function image(key, make) {
    let img = images.get(key)
    if (!img) { img = make(); images.set(key, img) }
    return img
  }
  function pixels(rows, colors = inks, mirror = false) {
    const pattern = mirror ? rows.map(row => row + [...row].reverse().join('')) : rows
    return bitmap(pattern[0].length, ctx => stamp(ctx, pattern, 0, 0, colors), pattern.length)
  }
  const shadowDisc = bitmap(32, ctx => {
    ctx.fillStyle = '#05081d78'
    ctx.beginPath()
    ctx.ellipse(16, 16, 15, 7, 0, 0, 2 * Math.PI)
    ctx.fill()
  })
  const shell = pixels(beetle), heli = pixels(chopper)
  const board = c.createPattern(backdrop(false), 'repeat')
  let terminal
  let w = 0, h = 0, scale, perspective
  // The same perspective transform places actors, pickup shadows and lane edges.
  const depth = z => 1 / (1 + z * perspective)
  const size = z => scale * depth(z)
  const y = z => h * (.09 + .60 * depth(z))
  const x = (lane, z) => lane * size(z)
  function strip(left, right, near, far, color) {
    c.fillStyle = color
    c.beginPath()
    c.moveTo(x(left, near), y(near))
    c.lineTo(x(right, near), y(near))
    c.lineTo(x(right, far), y(far))
    c.lineTo(x(left, far), y(far))
    c.fill()
  }
  function oval(cx, cy, a, b, color, rim) {
    c.beginPath()
    c.ellipse(cx, cy, a, b, 0, 0, 2 * Math.PI)
    c.fillStyle = color
    c.fill()
    if (rim) {
      c.strokeStyle = rim
      c.lineWidth = Math.max(2, scale * .05)
      c.stroke()
    }
  }
  function softShadow(cx, cy, rx, ry) {
    c.drawImage(shadowDisc, cx - rx, cy - ry, rx * 2, ry * 2)
  }
  function blit(img, cx, bottom, width, height = width * img.height / img.width) {
    c.drawImage(img, cx - width / 2, bottom - height, width, height)
  }
  function sprite(kind, lane, z, width, lift = 0, frame = 0) {
    const img = image(kind + frame, () => spriteImage(kind, frame))
    blit(img, x(lane, z), y(z) - lift * size(z), width * size(z))
  }
  function gradient(key, make) {
    let g = gradients.get(key)
    if (!g) { g = make(); gradients.set(key, g) }
    return g
  }
  function track(run, scroll, t) {
    const { theme, weight, palette } = arenaTransition(run)
    const weather = themes[theme]
    const horizon = ['#29647a', '#474e95', '#a4563c'][palette]
    const shift = (scroll * 18) % 512
    c.save()
    c.translate(0, shift)
    c.fillStyle = board
    c.fillRect(-w / 2, -shift, w, h)
    c.restore()
    if (weight < 1) {
      for (let z = 54 - scroll % 10; z > -7; z -= 10) {
        for (const s of [-1, 1]) {
          strip(s * 5.9, s * 9.6, z - .54, z + 4, '#052f3c')
          strip(s * 6, s * 9.5, z, z + 4, '#0c172e')
          strip(s * 6.3, s * 9.2, z + .36, z + 3.64, '#294969')
          strip(s * 6.7, s * 8.8, z + .8, z + 3.2, '#101e36')
          for (let i = 0; i < 3; i++) strip(s * 7.1, s * 8.4, z + 1.3 + i * .52, z + 1.5 + i * .52, '#52d8c9')
          for (let i = 0; i < 8; i++) {
            const at = z + i / 2
            strip(s * 5.6, s * 6.2, at, at + .22, '#ffca68')
            strip(s * 9.3, s * 9.9, at, at + .22, '#ec9843')
          }
        }
      }
    }
    if (theme) {
      c.save()
      c.globalAlpha = weight
      if (weather) {
        c.fillStyle = gradient('w:' + theme, () => {
          const glow = c.createLinearGradient(0, 0, 0, h)
          glow.addColorStop(0, weather[0])
          glow.addColorStop(.27, weather[1])
          glow.addColorStop(1, weather[0])
          return glow
        })
        c.fillRect(-w / 2, 0, w, h)
      } else {
        terminal ??= c.createPattern(backdrop(true), 'repeat')
        c.fillStyle = terminal
        const dx = theme === 'ascii-wave' ? t * 90 % 512 : 0, dy = t * 120 % 512
        c.translate(dx, dy)
        c.fillRect(-w / 2 - dx, -dy, w, h)
      }
      c.restore()
    }
    const near = -0.36 / perspective
    strip(-4.46, 4.46, near, 70, '#0e1a2e')
    strip(-4, 4, near, 70, '#243650')
    if (weather) {
      c.globalAlpha = weight
      strip(-4, 4, near, 70, weather[2])
      c.globalAlpha = 1
    }
    for (const s of [-1, 1]) strip(s * 4.28, s * 4.42, near, 70, '#43edca')
    for (let z = 54 - scroll % 2; z > near - 2; z -= 2) {
      strip(-4, 4, z, z + .075, '#08193266')
      strip(-.04, .04, z + .6, z + 1.4, '#b9dfef42')
      for (const s of [-1, 1]) strip(s * 4.03, s * 4.24, z, z + 1.3, '#ffc666')
    }
    if (weight < 1) {
      c.globalAlpha = 1 - weight
      c.fillStyle = gradient('s:' + palette, () => {
        const sky = c.createLinearGradient(0, 0, 0, h * .34)
        sky.addColorStop(0, '#071431')
        sky.addColorStop(.53, horizon)
        sky.addColorStop(1, horizon + '00')
        return sky
      })
      c.fillRect(-w / 2, 0, w, h * .34)
      c.globalAlpha = 1
    }
    if (weather) {
      c.globalAlpha = weight * .8
      c.fillStyle = weather[3]
      for (let i = 0; i < 64; i++) {
        const speed = theme === 'storm' ? 1.1 : theme === 'frost' ? .27 : -.26
        const py = ((i * .311 + t * speed + 16) % 1) * h
        c.fillRect((i * .673 % 1 - .5) * w + Math.sin(t + i) * 14, py, 2, theme === 'storm' ? 16 : 3)
      }
      c.globalAlpha = 1
    }
  }

  function boss(fight, tick, t) {
    const { name, start, locks, end } = fight
    const [face, arm] = designs[name]
    const body = image(name, () => pixels(face, inks, true))
    const hand = image(name + ' arm', () => pixels(arm, inks, name === 'Fork Bomb'))
    const cue = unit((tick - start + 1) / 20) * unit((end - tick) / (end - locks.at(-1).tick))
    const pixel = Math.min(size(12) * .21, h * .17 / face.length) * cue
    c.save()
    c.translate(x(Math.sin(t * 3) * (name === 'Rotor Rex' ? 1 : .32), 12), h * .34 + Math.sin(t * 6) * pixel)
    c.scale(pixel, pixel)
    blit(body, 0, face.length / 2, body.width)
    for (const side of [-1, 1]) {
      const pose = armPose(name, side, t)
      c.save()
      c.translate(pose.x, -pose.y)
      c.rotate(-pose.angle)
      c.scale(-side, 1)
      if (name === 'Fork Bomb') c.scale(.48, .48)
      blit(hand, 0, hand.height / 2, hand.width)
      c.restore()
    }
    c.restore()
  }

  function lanes(run, fight) {
    for (const m of run.warnings) {
      strip(m.x - m.radius, m.x + m.radius, -1, m.z, '#ff234eaa')
      const u = (m.tick - run.tick) / m.delay
      sprite('decoy', m.x + (m.from - m.x) * u, m.z * u, m.heavy ? 1.6 : .94, .2)
    }
    const next = fight?.locks[fight.next]
    if (!next) return
    const left = next.tick - run.tick
    const bombing = fight.name === 'Rotor Rex'
    if (!bombing) {
      const cx = lockX(fight, next, run.tick), r = lockRadius(run)
      strip(cx - r, cx + r, -1, 11, next.held === HOLD ? '#75ffad' : '#22ed90bb')
      for (const edge of [cx - r, cx + r]) strip(edge - .04, edge + .04, -1, 11, '#bfffe2')
      if (fight.name !== 'Fork Bomb') sprite('lock', cx, left * .127, 1.24)
      if (fight.name === 'Kernel King') sprite('decoy', -cx, left * .127, 1.25)
    }
    for (const [lo, hi] of dangerZones(run, fight, next)) {
      strip(lo, hi, -1, 11, '#ef264bbb')
      const count = Math.ceil((hi - lo) / 1.15)
      for (let i = 0; i < count; i++) {
        sprite(bombing ? 'diver' : 'decoy', lo + (hi - lo) * (i + .5) / count, Math.min(10, left * .17), 1)
      }
    }
  }

  function air(run, d, t) {
    const wave = helicopter(run)
    if (wave) {
      const age = run.tick - wave.tick
      const bank = unit(-age / APPROACH) ** 2 - unit((age - 10) / 54) ** 2
      const s = size(12)
      c.save()
      c.translate(x(wave.start + wave.side * bank * 10, 12), y(12) - s * 2.8)
      c.scale(-wave.side * s, s)
      c.rotate(bank * .28)
      blit(heli, -.55, 0, 3.6)
      c.fillStyle = '#ffc732'
      const blade = 1.95 * Math.cos(t * 26)
      c.fillRect(-blade, -2.09, 2 * blade, .12)
      c.restore()
    }
    const drop = incomingDrop(run)
    if (!drop) return
    const z = distance(drop.tick, run.chip) - d, s = size(z)
    const lift = unit((drop.tick - run.tick - 16) / 80) * 2.8
    const color = { rush: '#ffce38', backup: '#36dcff', heart: '#5affb6' }[drop.kind]
    oval(x(drop.x, z), y(z), s, s * .29, '#10133366', color)
    c.save()
    c.translate(x(drop.x, z), y(z) - (.74 + lift) * s)
    c.scale(s, s)
    if (lift > 0) {
      c.strokeStyle = '#fff9d8'
      c.lineWidth = .06
      for (const side of [-1, 1]) {
        c.beginPath()
        c.moveTo(.46 * side, -.5)
        c.lineTo(1.2 * side, -1.6)
        c.stroke()
      }
      for (const r of [1.28, .63]) {
        c.beginPath()
        c.ellipse(0, -1.6, r, .91, 0, Math.PI, Math.PI * 2)
        c.fillStyle = r > 1 ? '#fff9d8' : color
        c.fill()
      }
    }
    c.fillStyle = '#101333'
    c.fillRect(-.7, -.7, 1.4, 1.4)
    c.fillStyle = color
    c.fillRect(-.6, -.6, 1.2, 1.2)
    c.restore()
    sprite(drop.kind === 'rush' ? 'carrot' : drop.kind, drop.x, z, 1, .24 + lift)
  }

  function team(run, t, scarf) {
    const { tick, squad } = run
    const color = hex(scarf.color), trim = hex(scarf.trim)
    const bunny = image(color, () => pixels(rabbit, { ...inks, a: color, h: trim }))
    const rider = image('rider', () => pixels(rabbit, { ...inks, a: '#ffae20' }))
    const cx = x(run.x, 0), cy = y(0)
    const hop = Math.abs(Math.sin(t * 10.5)) * scale * .23
    const active = rushing(run) ? '#ff8917' : protectedTeam(run) ? '#73ffe4' : '#ffcd47'
    if (run.challenge) {
      c.globalAlpha = .45
      blit(bunny, x(ghostX(run.challenge.trace, tick), .6), y(.6) - hop, scale)
      c.globalAlpha = 1
    }
    oval(cx, cy, scale * (mounted(run) ? 1.26 : .73), scale * .28, '#08112dbb', active)
    if (mounted(run)) blit(shell, cx, cy + scale * .14, scale * 2.21)
    const foot = cy - (mounted(run) ? scale * .68 : hop)
    for (let i = 0; i < 6; i++) {
      c.fillStyle = i === 4 ? trim : color
      const wave = Math.sin(t * 9 - i * .8) * i * .024
      c.fillRect(cx - scale * (.39 + i * .14), foot - scale * (.57 + wave), scale * .15, scale * .18)
    }
    blit(bunny, cx, foot, scale * 1.18)
    formation(run, t, true, (lane, jump, z, seat) => {
      const s = size(z), px = x(lane, z), py = y(z) - jump * s
      softShadow(px, y(z), s * .33, s * .14)
      blit(bunny, px, py, s * .56)
      if (seat >= 0) blit(rider, px, py - .58 * s, s * .61)
    })
    if (tick < run.secureEnd && !currentBoss(run)) {
      oval(cx * .76, cy, (2 + Math.min(squad / 18, 1)) * scale, 2 * scale, '#38ffca26', '#5cffdc')
    }
  }

  return (run, reduced, scarf, bestAt) => {
    const budget = mobile ? 650000 : 1000000
    const ratio = Math.min(devicePixelRatio || 1, mobile ? 1.5 : 1.75, Math.sqrt(budget / Math.max(1, canvas.clientWidth * canvas.clientHeight)))
    const nw = Math.max(1, Math.round(canvas.clientWidth * ratio))
    const nh = Math.max(1, Math.round(canvas.clientHeight * ratio))
    if (canvas.width !== nw || canvas.height !== nh) {
      w = canvas.width = nw
      h = canvas.height = nh
      gradients.clear()
    } else {
      w = nw; h = nh
    }
    c.setTransform(1, 0, 0, 1, w / 2, 0)
    c.imageSmoothingEnabled = false
    scale = Math.min(w / 9.2, h * .102)
    perspective = w < h ? .05 : .069
    const { tick, chip } = run
    const t = reduced ? 0 : tick / HZ
    const d = distance(tick, chip), fight = currentBoss(run)
    track(run, d + run.traveled, t)
    const target = bestAt - (chip - 1) * END
    if (target <= END && tick < target && target - tick < 85) {
      const z = distance(target, chip) - d
      strip(-4.25, -3.9, z, z + 1.2, '#faff53')
    }
    if (fight) boss(fight, tick, t)
    lanes(run, fight)
    for (const p of run.pulses) {
      const s = size(p.z)
      c.fillStyle = p.boost ? '#ff941c' : run.riders ? '#ffdd48' : '#83fff4'
      c.fillRect(x(p.x, p.z) - .062 * s, y(p.z) - .3 * s, .124 * s, -s * (p.boost ? .68 : .32))
    }
    for (let i = run.bugs.length - 1; i >= 0; i--) {
      const b = run.bugs[i]
      const step = reduced ? 0 : Math.sin(t * 19 + b.phase)
      const lift = b.kind === 'wasp' ? .46 : b.age < b.fall ? 2.7 * (1 - b.age / b.fall) : 0
      const width = b.critical ? 1.45 : b.armor || b.kind === 'splitter' ? 1.22 : b.kind === 'bit' ? .58 : .94
      softShadow(x(b.x, b.z), y(b.z), width * size(b.z) * .48, size(b.z) * .14)
      c.globalAlpha = b.flash > tick ? .66 : 1
      sprite(b.kind, b.x, b.z, width, lift + .11 * Math.abs(step), Number(step > 0))
      c.globalAlpha = 1
    }
    for (const item of run.pickups) {
      const z = distance(item.tick, chip) - d
      if (z > 27) break
      sprite('carrot', item.x, z, 1.08, .2 + Math.sin(t * 7 + item.tick) * .11)
    }
    air(run, d, t)
    const gate = run.gates[run.nextGate]
    const ahead = gate ? distance(gate.tick, chip) - d : Infinity
    if (ahead < 29 && !fight?.locks[fight.next]) {
      const s = size(ahead)
      c.imageSmoothingEnabled = true
      gate.options.forEach((option, i) => {
        const selected = gateSide(run.x) === i
        const panel = image(option + selected, () => bitmap(256, ctx => paintGate(ctx, option, selected), 128))
        blit(panel, x(i ? 2.06 : -2.06, ahead), y(ahead), 4.06 * s, 2.24 * s)
      })
      c.imageSmoothingEnabled = false
    }
    team(run, t, scarf)
    if (!reduced) for (const e of run.events) {
      const u = (tick - e.tick) / 24
      if (u >= 1) continue
      const s = size(e.z)
      const hurt = e.type === 'hurt' || e.type === 'life'
      for (let i = 0; i < 7; i++) {
        c.fillStyle = hurt ? '#ff385e' : BURST_COLORS[i % 3]
        c.fillRect(x(e.x, e.z) + Math.sin(i * 2.4) * s * u, y(e.z) - s * (.45 + Math.sin(Math.PI * u) + u * Math.cos(i * 2.4)),
          .14 * s * (1 - u), .14 * s * (1 - u))
      }
    }
  }
}
