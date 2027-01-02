import {
  drawArcadeText,
  drawBigArcadeDigits,
  drawMiniChromeBar,
  drawTachometerBar,
  measureArcadeText,
  type HudPalette,
} from './arcadeHud'
import { drawFarTrack, FAR_DISTANCE } from './farView'
import { drawSea, SEA_DEEP, setSeaFrame } from './sea'
import { drawNearTunnel, drawTunnel, drawTunnelFoot, drawWindscreen } from './tunnel'
import { drawBarrier, drawDropFace, drawLedge, drawRim, drawValley, hasValley, CLIFF_HAZE, PEAKS_TURN, slopeDepth, tintMist } from './valley'
import { drawSides, setViewEnd, sidePropY } from './sideTerrain'
import { drawCoastSprite, coastInView, coastPropY, drawCoastGround, recordCoastHorizon } from './coastTerrain'
import { BRIDGE_LENGTH, BRIDGE_SCALE, GATE_KINDS, LANDMARK_KINDS } from './routeLandmarks'
import { computeCrashPose } from './collision'
import { canvasChanged } from './pixiContext'
import type { DrawContext, GpuContext } from './pixiContext'
import { beatLineStrength, STRIPE_BUMP_TIME } from './roadBeats'
import { progressOf } from './traffic'
import { formatDelta, goldDelta, goldFor, parFor } from './par'
import { MAP_CROP, SATNAV, createSatnavFrame, routeMapFor } from './routeMap'
import flagGirlSheetUrl from '../assets/flagGirlSheet.webp'
import cockpitPipSheetUrl from '../assets/cockpitPipSheet.webp'
import { TRAFFIC_SHADOW_PAD } from '../assets/trafficShadow'
import { MAIN_MENU_ITEMS, mainMenuItemRect } from '../menuScreen'
import {
  ART_PX,
  PAL,
  TRIM_CYAN,
  TRIM_PINK,
  ditherRect,
  drawDisc,
  drawPanel,
  fitArcadeText,
  hasMenuTrees,
  setMenuTrees,
  logoArt,
  makeCanvas,
  menuScene,
  pixelText,
} from '../pixelUi'
import { backdropForZoneName, SEA_VISTAS, type BackdropId, type BackdropSet } from '../assets/backdrops'
import { CAR_CANVAS_HEIGHT, CAR_CANVAS_WIDTH, PLAYER_MAX_YAW_RAD, carFrameForYaw } from '../assets/carSprite'
import { TREAD_HEIGHT, TREAD_STEPS, type CarWheels } from '../assets/carWheels'
import { wheelBlur } from './wheels'
import { playerCarPose, type CarPiece } from './carPose'
import { sampleCrashFrames } from '../assets/heroCarCrashSprite'
import type {
  GameState,
  RoadSegment,
  RoadsideSpriteKind,
  RouteId,
  SelectView,
  SpriteAtlas,
  Track,
  TrafficCar,
} from '../types'
import {
  BASE_SCREEN_WIDTH,
  CAMERA_DEPTH,
  CAMERA_HEIGHT,
  CAR_HEIGHT_SCALE,
  CAR_WIDTH_SCALE,
  COUNTDOWN_SECONDS,
  DRAW_DISTANCE,
  DRIFT_LEVELS,
  driftLevel,
  FORK_SEPARATION,
  introBurnoutPose,
  MAX_SPEED,
  playerCarPlacement,
  PLAYER_Z,
  ROAD_HALF_WIDTH,
  ROAD_SPRITE_WIDTH_RATIO,
  SCREEN_HEIGHT,
  SCREEN_WIDTH,
  SEGMENT_LENGTH,
  SHADOW_CAM_DIST_M,
  SPRITE_WORLD_SCALE,
  streakVanishingPoint,
  TITLE_CARD_DURATION,
  TITLE_CARD_REVEAL_AT,
} from './constants'
import { IS_APP } from '../app'
import { COVER_PIXELS } from '../spotify/pixelArt'
import { courseKm } from './courseGen'
import { getRaceAtmosphere } from './daynight'
import { drawCourseMap, getCourseMap } from './minimap'
import {
  ROUTE_COLOURS,
  ROUTE_NAMES,
  forkOffset,
  segmentAt,
  siblingOf,
  sideOf,
} from './route'
import {
  HYPER_TIER,
  TIERS,
  grooveNeeded,
  isDraining,
  isHyper,
  tierMultiplier,
} from './score'
import type { Atmosphere } from './daynight'
import { clamp, lerp, projectPoint } from './projection'

/** Centered 16:9 HUD safe-area edges inside any wider Hor+ ultrawide viewport */
const hudLeft = (): number => Math.round((SCREEN_WIDTH - BASE_SCREEN_WIDTH) / 2)
const hudRight = (): number => hudLeft() + BASE_SCREEN_WIDTH

/** How far ahead the course is drawn (segments), and how much further it opens up per frame after a fork */
let viewEnd = DRAW_DISTANCE
const FAR_OPENS = 8

/**
 * Renders the 80s pseudo-3D scene at dynamic Hor+ resolution (960x540 on 16:9, wider on ultrawide phones):
 * 1. Synthwave sunset sky & glowing sliced sun
 * 2. Parallax background sprite layers (mountains + coastal hills)
 * 3. Undulating road rendered by slicing horizontal strips from the road sprite
 * 4. Perspective-scaled roadside sprites clipped behind hills
 * 5. Tire skid marks, smoke, high-detail 3D-rotated car sprite, brake glow & boost flames
 * 6. Retro arcade HUD with speed, gear, race clock, drift/turbo gauge, FPS, minimap
 */
export function renderFrame(
  ctx: GpuContext,
  track: Track,
  state: GameState,
  sprites: SpriteAtlas,
): void {
  // Single locked cockpit backdrop shared identically across every menu & pre-race screen
  if (
    state.phase === 'menu' ||
    state.phase === 'courseSelect' ||
    state.phase === 'options' ||
    state.phase === 'carSelect' ||
    state.phase === 'connect' ||
    (state.phase === 'select' && state.select)
  ) {
    ctx.setScreenFx(0, SCREEN_HEIGHT * 0.5, 0)
    drawCommonMenuBg(ctx, state.time, sprites)
    if (state.phase === 'menu') {
      renderMainMenu(ctx, state)
    } else if (state.phase === 'select' && state.select) {
      renderMusicSelect(ctx, state.select, state)
    }
    if (state.titleCard) {
      renderTitleCard(ctx, state)
    }
    return
  }
  const route = track.routes[state.routeId]
  const segments = route.segments
  const baseIndex =
    Math.floor(state.position / SEGMENT_LENGTH) % segments.length
  const baseSegment = segments[baseIndex]
  // Camera follows the road centre where a branch peels sideways
  const nextOnRoute = segments[baseIndex + 1]

  const basePercent = (state.position % SEGMENT_LENGTH) / SEGMENT_LENGTH

  const playerY = lerp(
    baseSegment.p1.world.y,
    baseSegment.p2.world.y,
    basePercent,
  )
  const cameraLateral = nextOnRoute
    ? lerp(baseSegment.lateral, nextOnRoute.lateral, basePercent)
    : baseSegment.lateral
  const slope =
    (baseSegment.p2.world.y - baseSegment.p1.world.y) / SEGMENT_LENGTH
  // Smoothly pitch the chase camera with the road under the car so hills feel dramatic while
  // keeping the road surface right beneath the Ferrari aligned with the camera's Z axis!
  const carSlope = measureCarRoadSlope(
    (n) => segments[baseIndex + n],
    basePercent,
    slope,
    state.time,
  )
  const cameraPitch = clamp(carSlope * 0.65, -0.26, 0.26)
  const residualSlope = carSlope - cameraPitch
  const horizonShift = clamp(cameraPitch * CAMERA_DEPTH * (SCREEN_HEIGHT / 2), -58, 58)

  // 1 & 2. Sky, Sun, and Parallax Background Layers (smoothly crossfading per biome/course)
  // H: full night whatever the race progress (sky only; the beat ramp still follows progress)
  updateBackdropBlend(baseSegment.zoneName, state.time)
  setSeaFrame(sprites.sea, state.time, state.position / SEGMENT_LENGTH)
  const atmosphere = getRaceAtmosphere(
    state.forceNight ? 1 : state.skyProgress,
    backdropBlend.from,
    backdropBlend.to,
    backdropBlend.mix,
  )
  nightLevel = nightFromStars(atmosphere.starAlpha)
  parseRgb(atmosphere.skyHorizon, hazeRgb)
  updateWeather(baseSegment.zoneName, state)
  // Rain: grey, thicker haze; Alpine snow: crisp pale glacier-white wintry haze
  hazeMax = lerp(lerp(HAZE_MAX, RAIN_HAZE_MAX, weather.wet), SNOW_HAZE_MAX, weather.snow)
  hazeNear = lerp(lerp(HAZE_NEAR, RAIN_HAZE_NEAR, weather.wet), SNOW_HAZE_NEAR, weather.snow)
  for (let i = 0; i < 3; i++) {
    hazeRgb[i] = lerp(lerp(hazeRgb[i], OVERCAST_LOW[i], weather.wet), SNOW_HAZE_RGB[i], weather.snow)
  }
  if (hasValley(baseSegment)) {
    hazeMax = CLIFF_HAZE
    tintMist(hazeRgb)
  }
  const gpu = ctx as Partial<GpuContext>
  const perfectWarp =
    state.phase === 'racing' && !state.crash && state.perfectBoostAge < 0.8
      ? Math.min(1, state.perfectBoostAge / 0.055) * Math.pow(1 - state.perfectBoostAge / 0.8, 1.55)
      : 0
  gpu.setScreenFx?.(weather.heat, SCREEN_HEIGHT * 0.5 + horizonShift, state.time, perfectWarp)
  // Subtle OutRun 2 horizon camera roll on deep skids + forward zoom punch on turbo exit
  // Applied to the 3D world only so the arcade HUD stays rock-steady and razor-sharp.
  const roll = state.cameraRoll
  const camZoom = state.cameraZoom
  const useCamFx = Math.abs(roll) > 0.0005 || Math.abs(camZoom - 1) > 0.0005
  if (useCamFx) {
    const overscan = 1 + Math.abs(roll) * 1.15
    const totalZoom = Math.max(overscan, camZoom * overscan)
    ctx.save()
    ctx.translate(SCREEN_WIDTH / 2, SCREEN_HEIGHT / 2)
    if (Math.abs(roll) > 0.0005) ctx.rotate(roll)
    ctx.scale(totalZoom, totalZoom)
    ctx.translate(-SCREEN_WIDTH / 2, -SCREEN_HEIGHT / 2)
  }

  // Forest fog swallows the backdrop first: it's the farthest thing there is
  setDistanceFog(ctx, state, Infinity)
  renderBackdrop(ctx, sprites, state, horizonShift, atmosphere, baseSegment.grassDark)
  setDistanceFog(ctx, state, 0)

  // 3. Project & Render Road Using Horizontal Slices of the Road Sprite
  // Dynamic speed-driven FOV widening: stretches perspective tunnel-vision as speed climbs
  // and opens wider on drift-exit turbo boosts for an unmistakable OutRun 2 sense of velocity!
  const fovBoost = state.cameraFov
  const liveCameraDepth = CAMERA_DEPTH / (1 + fovBoost)
  // Exact pitch that locks the road vanishing line to `SCREEN_HEIGHT/2 + horizonShift` even during FOV boost
  const effectivePitch = horizonShift / (liveCameraDepth * (SCREEN_HEIGHT / 2))
  const camX = (state.playerX + cameraLateral) * ROAD_HALF_WIDTH
  const camY = playerY + CAMERA_HEIGHT * (1 + fovBoost * 0.72)
  const entries: StrandEntry[] = []

  interface Cursor {
    curveX: number
    curveDx: number
    maxY: number
  }

  // The road not being followed stays visible: ahead of the junction while approaching a
  // fork, and trailing off to the side for a while after you've committed
  const kids = track.children[state.routeId]
  let junctionN = Infinity
  let altId: RouteId | null = null
  if (kids && segments.length - baseIndex < DRAW_DISTANCE) {
    junctionN = segments.length - baseIndex
    altId = state.forkChoice === 'left' ? kids.right : kids.left
  } else if (track.parent[state.routeId] && baseIndex < ALT_TRAIL_LENGTH) {
    junctionN = -baseIndex
    altId = siblingOf(track, state.routeId)
  }
  const hasAlt = Boolean(altId && junctionN < DRAW_DISTANCE)

  const coastalPass = !hasAlt && coastInView(route, baseIndex)

  interface VisibleSlice {
    seg: RoadSegment
    n: number
    clipY: number
  }

  /**
   * Projects one road strand near-to-far, computing hill clipping (`clipY`) and optionally
   * painting immediately (fast single-strand path) or collecting slices for far-to-near
   * interleaved rendering when a fork branch is visible.
   */
  const projectStrand = (
    getSeg: (n: number) => RoadSegment | undefined,
    fromN: number,
    start: Cursor,
    drawImmediately: boolean,
    isAlt: boolean,
    outVisible: VisibleSlice[] | null,
    centreOf?: (n: number, seg: RoadSegment) => [number, number],
    onStep?: (n: number, cursor: Cursor) => void,
    recordCorridor?: boolean,
  ): Cursor => {
    const cursor = { ...start }
    for (let n = fromN; n < DRAW_DISTANCE; n++) {
      const seg = getSeg(n)
      if (!seg) break
      onStep?.(n, cursor)

      // Distance ahead is n segments minus how far we are into the current one,
      // regardless of which route the segment belongs to
      const camZ = seg.p1.world.z - (n - basePercent) * SEGMENT_LENGTH
      const [x1, x2] = centreOf
        ? centreOf(n, seg)
        : [cursor.curveX, cursor.curveX + cursor.curveDx]

      projectPoint(
        seg.p1,
        camX - x1,
        camY,
        camZ,
        liveCameraDepth,
        SCREEN_WIDTH,
        SCREEN_HEIGHT,
        ROAD_HALF_WIDTH,
        effectivePitch,
      )
      projectPoint(
        seg.p2,
        camX - x2,
        camY,
        camZ,
        liveCameraDepth,
        SCREEN_WIDTH,
        SCREEN_HEIGHT,
        ROAD_HALF_WIDTH,
        effectivePitch,
      )

      cursor.curveX += cursor.curveDx
      cursor.curveDx += seg.curve

      seg.clip = cursor.maxY
      entries.push({ seg, n, isAlt })

      if (
        seg.p1.camera.z <= CAMERA_DEPTH ||
        seg.p2.screen.y >= seg.p1.screen.y ||
        seg.p2.screen.y >= cursor.maxY
      ) {
        continue
      }

      const clipY = cursor.maxY
      if (recordCorridor) {
        recordChosenRoadSpan(seg, clipY)
      }
      if (drawImmediately) {
        setDistanceFog(ctx, state, seg.p1.camera.z)
        renderRoadSegmentFromSprite(ctx, seg, clipY, sprites)
      } else if (outVisible) {
        outVisible.push({ seg, n, clipY })
      }
      cursor.maxY = seg.p2.screen.y
    }
    return cursor
  }

  const startCursor: Cursor = {
    curveX: 0,
    curveDx: -(baseSegment.curve * basePercent),
    maxY: SCREEN_HEIGHT,
  }
  const chosen = (n: number): RoadSegment | undefined =>
    segmentAt(track, state.routeId, baseIndex + n, state.forkChoice)
  const chosenSeg = (n: number): RoadSegment => chosen(n) ?? baseSegment

  // Beyond the draw distance the course carries on, painted simply. It stops where the road
  // ends, or divides and you've yet to choose; when more of it opens up it comes into view steadily.
  const roadLeft = segments.length - baseIndex
  const farEnd = Math.max(DRAW_DISTANCE, kids && state.forkLocked ? FAR_DISTANCE : Math.min(FAR_DISTANCE, roadLeft))
  viewEnd = Math.min(farEnd, Math.max(DRAW_DISTANCE, viewEnd + FAR_OPENS))
  setViewEnd(viewEnd)
  const farSegs: RoadSegment[] = []
  const paintFar = (cursor: Cursor): void => {
    drawFarTrack(
      ctx,
      chosen,
      (seg, n) => {
        const camZ = seg.p1.world.z - (n - basePercent) * SEGMENT_LENGTH
        for (const p of [seg.p1, seg.p2]) {
          projectPoint(p, camX - cursor.curveX, camY, camZ, liveCameraDepth, SCREEN_WIDTH, SCREEN_HEIGHT, ROAD_HALF_WIDTH, effectivePitch)
          if (p === seg.p1) cursor.curveX += cursor.curveDx
        }
        cursor.curveDx += seg.curve
      },
      DRAW_DISTANCE,
      viewEnd,
      cursor.maxY,
      SCREEN_HEIGHT * 0.5 + horizonShift,
      (z) => setDistanceFog(ctx, state, z),
      farSegs,
    )
  }

  // Followed road's curve offset at every distance ahead, so the other branch can be placed relative to it
  const chosenX: number[] = []
  if (!hasAlt) {
    // Fast single-strand path: no fork branch in view. Over a valley, that and the cliff below
    // the road come first, so the road's drawn after it's all been placed
    const valley = hasValley(baseSegment)
    const ledge: VisibleSlice[] = []
    const end = (
      projectStrand(chosen, 0, startCursor, !coastalPass && !valley, false, valley ? ledge : null, undefined, (n, cursor) => {
        chosenX[n] = cursor.curveX
        chosenX[n + 1] = cursor.curveX + cursor.curveDx
      })
    )
    if (valley) {
      drawValley(ctx, sprites.sides, {
        camY, depth: liveCameraDepth, pitch: effectivePitch, turned: state.mountainOffset * PEAKS_TURN,
        position: state.position, across: camX, horizon: SCREEN_HEIGHT * 0.5 + horizonShift, haze: hazeRgb,
      })
    }
    paintFar(end)
    if (valley) {
      for (let i = farSegs.length - 1; i >= 0; i--) {
        setDistanceFog(ctx, state, farSegs[i].p1.camera.z)
        drawDropFace(ctx, farSegs[i], sprites.sides)
      }
      for (let i = entries.length - 1; i >= 0; i--) {
        setDistanceFog(ctx, state, entries[i].seg.p1.camera.z)
        drawDropFace(ctx, entries[i].seg, sprites.sides)
        drawTunnelFoot(ctx, entries[i].seg, sprites.sides)
        if (entries[i].n < 1 || entries[i].seg.p1.camera.z <= CAMERA_DEPTH * 220) continue
        sceneryAlpha = smoothstep01((DRAW_DISTANCE - entries[i].n) / SCENERY_FADE_SEGMENTS)
        slopePass = true
        renderSegmentSprites(ctx, entries[i].seg, sprites, state, -1, atmosphere, entries[i].n)
        slopePass = false
        sceneryAlpha = 1
      }
      for (const { seg, clipY } of ledge) {
        setDistanceFog(ctx, state, seg.p1.camera.z)
        renderRoadSegmentFromSprite(ctx, seg, clipY, sprites)
      }
    }
  } else {
    // Fork branch visible: project both strands, record the chosen road's screen corridor,
    // and paint both strands strictly far-to-near so nearer chosen road and chosen asphalt
    // are never painted over by an elevated or curving unchosen branch.
    chosenRoadLeft.fill(Infinity)
    chosenRoadRight.fill(-Infinity)

    const chosenVisible: VisibleSlice[] = []
    const chosenClipAt: number[] = []
    const chosenEnd = projectStrand(
      chosen,
      0,
      startCursor,
      false,
      false,
      chosenVisible,
      undefined,
      (n, cursor) => {
        chosenX[n] = cursor.curveX
        chosenX[n + 1] = cursor.curveX + cursor.curveDx
        chosenClipAt[n] = cursor.maxY
      },
      true,
    )

    paintFar(chosenEnd)

    const alt = track.routes[altId!].segments
    const rel = relativeOffsets(track, altId!)
    const altSide: -1 | 1 = sideOf(track, altId!) < 0 ? -1 : 1
    const fromN = Math.max(0, junctionN)
    const sharedCursor: Cursor = {
      curveX: 0,
      curveDx: 0,
      maxY: chosenClipAt[fromN] ?? SCREEN_HEIGHT,
    }
    const altVisible: VisibleSlice[] = []

    projectStrand(
      (n) => alt[n - junctionN],
      fromN,
      sharedCursor,
      false,
      true,
      altVisible,
      (n, seg) => {
        // Followed road's centre, plus how far the two branches' curves have pulled apart
        // since the junction, plus the side-by-side separation
        const k = n - junctionN
        const at = (j: number, nn: number): number =>
          (chosenX[nn] ?? 0) +
          (rel[j] ?? rel[rel.length - 1]) +
          (chosenSeg(nn).lateral + altSide * 2 * FORK_SEPARATION) * ROAD_HALF_WIDTH
        // projectPoint adds world.x back on, so return only the offset beyond it
        return [at(k, n) - seg.p1.world.x, at(k + 1, n + 1) - seg.p2.world.x]
      },
    )

    // Clip alt-branch sprites behind any closer hill crest on the chosen road
    for (const entry of entries) {
      if (entry.isAlt) {
        const cClip = chosenClipAt[entry.n]
        if (cClip !== undefined && cClip < entry.seg.clip) {
          entry.seg.clip = cClip
        }
      }
    }

    // Interleave far-to-near by segment distance `n` (both arrays are strictly ascending in `n`)
    let ci = chosenVisible.length - 1
    let ai = altVisible.length - 1
    while (ci >= 0 || ai >= 0) {
      const cn = ci >= 0 ? chosenVisible[ci].n : -1
      const an = ai >= 0 ? altVisible[ai].n : -1
      if (cn === an) {
        const cItem = chosenVisible[ci--]
        const aItem = altVisible[ai--]
        // 1. Chosen road's full-width ground & sea (prevents any sky gaps between hillsides)
        setDistanceFog(ctx, state, cItem.seg.p1.camera.z)
        renderRoadGroundOnly(ctx, cItem.seg, cItem.clipY)
        // 2. Unchosen branch (strictly clipped outside the chosen road corridor on every scanline)
        setDistanceFog(ctx, state, aItem.seg.p1.camera.z)
        renderAltRoadSegment(ctx, aItem.seg, aItem.clipY, sprites, altSide, chosenSeg(an))
        // 3. Chosen road's asphalt, kerbs & markings on top
        setDistanceFog(ctx, state, cItem.seg.p1.camera.z)
        renderRoadDeckOnly(ctx, cItem.seg, cItem.clipY, sprites)
      } else if (an > cn) {
        const aItem = altVisible[ai--]
        setDistanceFog(ctx, state, aItem.seg.p1.camera.z)
        renderAltRoadSegment(ctx, aItem.seg, aItem.clipY, sprites, altSide, chosenSeg(an))
      } else {
        const cItem = chosenVisible[ci--]
        setDistanceFog(ctx, state, cItem.seg.p1.camera.z)
        renderRoadSegmentFromSprite(ctx, cItem.seg, cItem.clipY, sprites)
      }
    }
  }

  // Farthest first so nearer scenery covers distant scenery, across both strands (chosen wins ties)
  entries.sort((a, b) => b.n - a.n || (a.isAlt ? -1 : 1))

  if (coastalPass) {
    // Terrain can rise above a road crest or fall below it. Paint the relief in depth
    // order, keeping the existing asphalt pass, projection and clipping untouched.
    for (let i = entries.length - 1; i >= 0; i--) recordCoastHorizon(entries[i].seg, entries[i].n)
    for (const { seg } of entries) {
      if (seg.p1.camera.z <= CAMERA_DEPTH) continue
      setDistanceFog(ctx, state, seg.p1.camera.z)
      if (!drawCoastGround(ctx, seg)) renderRoadGroundOnly(ctx, seg, seg.clip)
      renderRoadDeckOnly(ctx, seg, seg.clip, sprites)
    }
  }

  setDistanceFog(ctx, state, 0)
  // Wet road at night: the sky glow shines off the far road
  renderWetSheen(ctx, chosen)
  // Night: the car's headlights light the road ahead
  renderHeadlights(ctx, state, chosen, sprites, slope)
  // Super mode: beat stripes painted on the road, one per beat
  renderRoadWave(ctx, track, state, chosen)
  renderCheckpointWave(ctx, track, state, chosen)

  // Traffic cars grouped by the segment they're on, so they sort in with the scenery
  const carsBySeg = new Map<RoadSegment, TrafficCar[]>()
  for (const car of state.traffic) {
    const seg =
      track.routes[car.route].segments[Math.floor(car.z / SEGMENT_LENGTH)]
    if (!seg) continue
    const list = carsBySeg.get(seg)
    if (list) list.push(car)
    else carsBySeg.set(seg, [car])
  }
  const projected = new Set(entries.map((e) => e.seg))

  // The land beside the far road, behind everything nearer
  const windowLight = smoothstep01((nightLevel - 0.1) / 0.5)
  for (let i = farSegs.length - 1; i >= 0; i--) {
    setDistanceFog(ctx, state, farSegs[i].p1.camera.z)
    drawSides(ctx, farSegs[i], sprites, windowLight)
  }

  // Reset per-frame Stage 1 sunbeam pass-through tracker
  frameShaftPass = 0

  // 4. Back-to-Front Roadside Sprites and traffic ahead of the player car
  for (const { seg, n, isAlt } of entries) {
    if (n < 1 || seg.p1.camera.z < PLAYER_Z) continue
    setDistanceFog(ctx, state, seg.p1.camera.z)
    // Scenery fades in out of the distance instead of popping in at the draw limit
    sceneryAlpha = smoothstep01((DRAW_DISTANCE - n) / SCENERY_FADE_SEGMENTS)
    drawSides(ctx, seg, sprites, windowLight)
    if (seg.bridgeStep !== undefined) renderBridgeCables(ctx, seg, seg.bridgeStep)
    if (seg.sprites.length > 0) renderSegmentSprites(ctx, seg, sprites, state, coastalPass ? n : -1, atmosphere, n)
    drawBarrier(ctx, seg, sprites.sides, sceneryAlpha)
    drawTunnel(ctx, seg, sprites.sides, state.time, Math.min(1, state.beatPulse))
    sceneryAlpha = 1
    if (seg.divider) renderForkDivider(ctx, seg, seg.divider, sprites, state)
    if (seg.checkpoint) renderCheckpointGate(ctx, seg, state, !isAlt, isAlt ? gateColour(altId) : gateColour(kids ? kids[state.forkChoice] : null))
    if (seg.pickups.length > 0) renderSegmentPickups(ctx, seg, sprites, state)
    const cars = carsBySeg.get(seg)
    if (cars && projected.has(seg))
      renderTraffic(ctx, track, seg, cars, sprites, state)
  }

  setDistanceFog(ctx, state, 0)

  // 5. Tire Skid Marks, Smoke, Start-Grid Flag Girl, High-Detail 3D-Rotated Car Sprite & Drift Sparks
  renderSkidMarks(ctx, state)
  renderParticles(ctx, state, 'back')
  renderStartFlagGirl(ctx, state, segments, camX, camY, horizonShift, 'far')
  renderPlayerCar(
    ctx,
    state,
    sprites,
    residualSlope,
    horizonShift,
    baseSegment.curve,
    atmosphere,
    chosen,
    basePercent,
    cameraLateral,
  )
  renderCheckpointBurst(ctx, track, state)
  renderPickupFlash(ctx, state)
  renderParticles(ctx, state, 'front')
  renderLightStreaks(ctx, state)

  // Very close roadside sprites passing between the car and camera
  for (const { seg, n, isAlt } of entries) {
    if (
      n < 1 ||
      seg.p1.camera.z >= PLAYER_Z ||
      seg.p1.camera.z <= CAMERA_DEPTH * 220
    ) {
      continue
    }
    if (seg.bridgeStep !== undefined) renderBridgeCables(ctx, seg, seg.bridgeStep)
    if (seg.sprites.length > 0) renderSegmentSprites(ctx, seg, sprites, state, coastalPass ? n : -1, atmosphere, n)
    drawBarrier(ctx, seg, sprites.sides, 1)
    drawNearTunnel(ctx, seg, sprites.sides, state.time, Math.min(1, state.beatPulse))
    if (seg.divider) renderForkDivider(ctx, seg, seg.divider, sprites, state)
    if (seg.checkpoint) renderCheckpointGate(ctx, seg, state, !isAlt, isAlt ? gateColour(altId) : gateColour(kids ? kids[state.forkChoice] : null))
    if (seg.pickups.length > 0) renderSegmentPickups(ctx, seg, sprites, state)
    const cars = carsBySeg.get(seg)
    if (cars) renderTraffic(ctx, track, seg, cars, sprites, state)
  }
  renderStartFlagGirl(ctx, state, segments, camX, camY, horizonShift, 'near')
  // Stage 1 gamified sunbeam blast-through specular sheen & arcade lens glint
  renderShaftPassFlash(ctx, state)

  // Forest mist
  if (state.fogMix > 0.01) {
    const horizonY = Math.round(SCREEN_HEIGHT * 0.5 + horizonShift)
    const mist = ctx.createLinearGradient(0, horizonY - 90, 0, horizonY + 150)
    mist.addColorStop(0, 'rgba(150, 210, 190, 0)')
    mist.addColorStop(
      0.45,
      `rgba(150, 210, 190, ${(0.16 * state.fogMix).toFixed(3)})`,
    )
    mist.addColorStop(1, 'rgba(150, 210, 190, 0)')
    ctx.fillStyle = mist
    ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT)
    ctx.fillStyle = `rgba(4, 28, 22, ${(0.12 * state.fogMix).toFixed(3)})`
    ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT)
  }

  // Rain, Alpine snowfall & Autumn leaves over everything in the scene
  renderRain(ctx, state, chosen)
  renderSnow(ctx, state)
  renderLeaves(ctx, state)

  // Day/night colour grade over the whole scene (HUD stays unaffected), lifted where the headlights reach
  renderColourGrade(ctx, atmosphere, chosen)
  // Crisp peripheral arcade wind / speed lines radiating from the horizon at high velocity & turbo
  renderSpeedLines(ctx, state, horizonShift, baseSegment.curve)
  drawWindscreen(ctx, route, state.position, state.speed, state.time, sprites.sides)
  if (useCamFx) ctx.restore()
  gpu.endWorld?.()

  // Floating arcade skid callouts (CHAIN X2!, CLOSE CALL!, PERFECT BOOST!)
  renderDriftCallout(ctx, state)

  // 6. Retro Arcade HUD (hidden on full-screen menus, route preview & title card hold), minimap, race overlays
  const hideRaceHud =
    Boolean(state.startScreen) ||
    (state.titleCard !== null && state.titleCard.age < TITLE_CARD_REVEAL_AT + 0.14)
  if (!hideRaceHud) {
    renderLowTimeWarning(ctx, state)
    const stageNum = track.arcadeCourse ? state.nextCheckpointIdx + 1 : (track.depth[state.routeId] ?? 0) + 1
    renderHud(ctx, state, track, baseSegment.zoneName, stageNum)
    renderMusicCard(ctx, state)
    renderCockpitPip(ctx, state)
  }
  // Course map and minimap are hidden for now (to be improved); flip SHOW_COURSE_MAPS to bring them back
  if (SHOW_COURSE_MAPS && !hideRaceHud) {
    const courseMap = getCourseMap(track)
    if (state.showMap || state.phase === 'countdown') {
      drawCourseMap(ctx, courseMap, state, 'full')
    } else {
      drawCourseMap(ctx, courseMap, state, 'mini')
    }
  }
  if (!hideRaceHud) {
    renderRaceOverlay(ctx, state, track)
  }
  renderStartScreen(ctx, state, track, sprites)
  if (state.titleCard) {
    renderTitleCard(ctx, state)
  }
  if (state.paused) renderPaused(ctx, state, track, baseSegment.zoneName, baseIndex)
}

/** A strip along the bottom edge saying exactly where this is (so a screenshot can be found again) */
function renderPaused(ctx: GpuContext, state: GameState, track: Track, zone: string, segment: number): void {
  ctx.globalAlpha = 1
  ctx.fillStyle = 'rgba(10, 4, 28, 0.85)'
  ctx.fillRect(0, SCREEN_HEIGHT - 30, SCREEN_WIDTH, 30)
  if (IS_APP) {
    drawArcadeText(ctx, 'PAUSED - TAP TO CARRY ON', SCREEN_WIDTH / 2, SCREEN_HEIGHT - 26, 'gold', 1, 'center')
    return
  }
  const where = `${(track.arcadeCourse?.id ?? 'song').toUpperCase()} / ${state.routeId.toUpperCase()} / ${zone} / ${segment} / X ${state.playerX.toFixed(2)}`
  drawArcadeText(ctx, state.touchControls ? 'PAUSED - TAP TO CARRY ON' : 'PAUSED - Y TO CARRY ON', 16, SCREEN_HEIGHT - 26, 'gold', 1, 'left')
  drawArcadeText(ctx, where, SCREEN_WIDTH - 16, SCREEN_HEIGHT - 26, 'cyan', 1, 'right')
}

/**
 * The backdrop shared by every menu screen (main menu, options, car select, connect, music
 * select, course map): the pixel-art OutRun sunset road from pixelUi.ts, drawn at art
 * resolution and scaled up 2x.
 */
function drawCommonMenuBg(ctx: DrawContext, time: number, sprites: SpriteAtlas): void {
  if (!hasMenuTrees()) {
    const p = sprites.props
    setMenuTrees(
      [p.palmLeftUpright, p.royalPalm, p.palmLeftArch, p.palmLeftUpright, p.royalPalm],
      [p.palmRightUpright, p.royalPalm, p.palmRightArch, p.palmRightUpright, p.royalPalm],
    )
  }
  const w = Math.ceil(SCREEN_WIDTH / ART_PX)
  const h = Math.ceil(SCREEN_HEIGHT / ART_PX)
  const { canvas, changed } = menuScene(w, h, time)
  if (changed) canvasChanged(canvas)
  ctx.drawImage(canvas, 0, 0, w * ART_PX, h * ART_PX)
}

/**
 * Main menu, OutRun title-screen style: the chrome BEAT RACER logo over the sunset, a neon
 * arcade window holding START / OPTIONS / CAR SELECT (the selected row on a hot-pink bar
 * with a blinking cursor), key hints and a copyright line along the bottom.
 */
function renderMainMenu(ctx: GpuContext, state: GameState): void {
  const t = state.time
  const P = ART_PX
  const cx = Math.round(SCREEN_WIDTH / 2 / P)

  // Logo, bobbing gently, with a glint sweeping across it
  const logo = logoArt()
  const lx = cx - Math.floor(logo.width / 2)
  const ly = 18 + Math.round(Math.sin(t * 1.6) * 1)
  ctx.drawImage(logo, lx * P, ly * P, logo.width * P, logo.height * P)
  const glint = ((t * 0.45) % 1.6) / 1.2
  if (glint <= 1) {
    const gx = lx + Math.round(glint * logo.width)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)'
    ctx.fillRect((gx - 1) * P, (ly + 18) * P, P, 3 * P)
    ctx.fillRect((gx - 2) * P, (ly + 19) * P, 5 * P, P)
  }
  drawArcadeText(ctx, 'DRIVE TO THE BEAT', cx * P, (ly + logo.height + 6) * P, 'pink', 1, 'center')

  // Menu window
  const first = mainMenuItemRect(0, SCREEN_WIDTH)
  const last = mainMenuItemRect(MAIN_MENU_ITEMS.length - 1, SCREEN_WIDTH)
  const px0 = first.x / P - 12
  const py0 = first.y / P - 10
  const pw = first.w / P + 24
  const ph = (last.y + last.h - first.y) / P + 20
  drawPanel(ctx, px0, py0, pw, ph, { trim: TRIM_CYAN, fill: 'rgba(16, 8, 40, 0.86)', scanlines: true }, P)

  const blink = Math.floor(t * 3) % 2 === 0
  for (let i = 0; i < MAIN_MENU_ITEMS.length; i++) {
    const r = mainMenuItemRect(i, SCREEN_WIDTH)
    const x = r.x / P
    const y = r.y / P
    const w = r.w / P
    const h = r.h / P
    const sel = i === state.menuIndex
    if (sel) {
      // Hot-pink bar, light along the top, dithered into purple at the bottom
      ctx.fillStyle = PAL.pinkLo
      ctx.fillRect(x * P, y * P, w * P, h * P)
      ctx.fillStyle = PAL.pink
      ctx.fillRect(x * P, y * P, w * P, Math.round(h * 0.55) * P)
      ditherRect(ctx, x, y + Math.round(h * 0.55), w, 2, PAL.pink, P)
      ctx.fillStyle = PAL.pinkHi
      ctx.fillRect(x * P, y * P, w * P, P)
      ctx.fillStyle = PAL.ink
      ctx.fillRect(x * P, (y + h - 1) * P, w * P, P)
      // Cursor arrows, nudging in and out
      const nudge = Math.floor(t * 4) % 2
      drawArcadeText(ctx, '▶', (x + 6 + nudge) * P, (y + h / 2 - 9) * P, 'gold', 2, 'left')
      drawArcadeText(ctx, '◀', (x + w - 6 - nudge) * P, (y + h / 2 - 9) * P, 'gold', 2, 'right')
    }
    drawArcadeText(
      ctx,
      MAIN_MENU_ITEMS[i].label,
      (x + w / 2) * P,
      (y + h / 2 - 9) * P,
      sel ? (blink ? 'white' : 'gold') : 'cyan',
      2,
      'center',
    )
  }

  // Footer: key hints and an arcade copyright line
  const hintY = (py0 + ph + 7) * P
  const hint = state.touchControls ? 'TAP TO CHOOSE' : '↑↓ SELECT     ENTER CONFIRM'
  drawArcadeText(ctx, hint, cx * P, hintY, 'white', 1, 'center')
  if (blink) drawArcadeText(ctx, 'FREE PLAY', cx * P, hintY + 14 * P, 'gold', 1, 'center')
  drawArcadeText(ctx, '© 1986 BEAT RACER', cx * P, hintY + 26 * P, 'pink', 1, 'center')
}

const flagGirlImg = new Image()
flagGirlImg.decoding = 'async'
flagGirlImg.src = flagGirlSheetUrl

const FLAG_GIRL_OFFSET = -0.58
const FLAG_GIRL_FRAME_W = 260
const FLAG_GIRL_FRAME_H = 260
const FLAG_GIRL_COLS = 3
const FLAG_GIRL_ANCHOR_X = 115
const FLAG_GIRL_FOOT_Y = 252
const FLAG_GIRL_WORLD_SCALE = 1550

/**
 * Animated 16-bit OutRun starting-grid flag girl in true 3D road perspective: stands ahead-left
 * of the pole slot during the burnout & 3-2-1 countdown, whips the checkered flag down on GO!,
 * and waves goodbye as the Ferrari blasts past her in full perspective.
 */
function renderStartFlagGirl(
  ctx: DrawContext,
  state: GameState,
  segments: readonly RoadSegment[],
  camX: number,
  camY: number,
  horizonShift: number,
  pass: 'far' | 'near',
): void {
  if (state.routeId !== 'trunk') return
  if (state.phase !== 'countdown' && state.phase !== 'racing') return
  if (!flagGirlImg.complete || flagGirlImg.naturalWidth === 0) return

  const flagGirlZ = PLAYER_Z * 2.15
  const camZ = flagGirlZ - state.position
  if (pass === 'far' && camZ < PLAYER_Z) return
  if (pass === 'near' && (camZ >= PLAYER_Z || camZ <= CAMERA_DEPTH * 220)) return
  if (camZ > SEGMENT_LENGTH * 90) return

  const scale = CAMERA_DEPTH / camZ
  const segIdx = Math.min(segments.length - 1, Math.max(0, Math.floor(flagGirlZ / SEGMENT_LENGTH)))
  const segPct = (flagGirlZ % SEGMENT_LENGTH) / SEGMENT_LENGTH
  const seg = segments[segIdx]
  const groundWorldY = seg ? lerp(seg.p1.world.y, seg.p2.world.y, segPct) : 0

  const worldX = FLAG_GIRL_OFFSET * ROAD_HALF_WIDTH
  const screenX = SCREEN_WIDTH / 2 + scale * (worldX - camX) * (BASE_SCREEN_WIDTH / 2)
  const screenY = SCREEN_HEIGHT / 2 + horizonShift - scale * (groundWorldY - camY) * (SCREEN_HEIGHT / 2)

  // Choose animation frame synced to burnout, 3-2-1 countdown, GO! flag whip, and goodbye wave
  let frame = 0
  if (state.phase === 'countdown') {
    if (state.startScreen || isTitleCardHolding(state) || state.phaseTime < 0) frame = 0
    else if (state.phaseTime < 1) frame = 1
    else if (state.phaseTime < 2) frame = 2
    else frame = 3
  } else {
    frame = state.raceTime < 0.28 ? 4 : 5
  }

  const destW = FLAG_GIRL_FRAME_W * scale * FLAG_GIRL_WORLD_SCALE
  const destH = FLAG_GIRL_FRAME_H * scale * FLAG_GIRL_WORLD_SCALE
  if (destW < 4 || screenX + destW < 0 || screenX - destW > SCREEN_WIDTH) return

  // Subtle coastal breeze sway while staging, crisp explosive pose on GO!
  const sway = frame <= 3 ? Math.sin(state.time * 4.5) * 1.4 * scale * FLAG_GIRL_WORLD_SCALE : 0
  const destX = screenX - (FLAG_GIRL_ANCHOR_X / FLAG_GIRL_FRAME_W) * destW
  const destY = screenY - (FLAG_GIRL_FOOT_Y / FLAG_GIRL_FRAME_H) * destH + sway

  // Ground-locked perspective contact shadow beneath her sandals
  const shadowRx = Math.max(4, destW * 0.17)
  const shadowRy = Math.max(2, destH * 0.032)
  ctx.fillStyle = `rgba(6, 3, 14, ${(0.44 * (1 - nightLevel * 0.35)).toFixed(3)})`
  ctx.beginPath()
  ctx.ellipse(screenX + 2, screenY, shadowRx, shadowRy, 0, 0, Math.PI * 2)
  ctx.fill()

  const col = frame % FLAG_GIRL_COLS
  const row = Math.floor(frame / FLAG_GIRL_COLS)
  ctx.drawImage(
    flagGirlImg,
    col * FLAG_GIRL_FRAME_W,
    row * FLAG_GIRL_FRAME_H,
    FLAG_GIRL_FRAME_W,
    FLAG_GIRL_FRAME_H,
    Math.round(destX),
    Math.round(destY),
    Math.round(destW),
    Math.round(destH),
  )
}

/** Seconds for the map to come in, and to fly off once start is pressed */
const START_IN = 0.45
const START_OUT = 0.55
/** Seconds for a comet to run from the start line to its goal, and between comets */
const COMET_RUN = 2.2
const COMET_GAP = 0.32
const COMET_TRAIL = 22
const COMET_COLOURS = ['44, 246, 255', '255, 42, 133', '255, 233, 107']

/**
 * The start screen: the route map on an 80s satnav set into the screen like the other
 * dashboard screens, with comets of light racing out along every route to the goals, the
 * song and its par in a status bar, and a flashing PRESS START below. When start is pressed
 * the screen flashes and the unit drops away as the countdown begins.
 */
function renderStartScreen(ctx: DrawContext, state: GameState, track: Track, sprites: SpriteAtlas): void {
  const screen = state.startScreen
  const launching = !screen && state.launchAge < START_OUT
  if (!screen && !launching) return
  const map = routeMapFor(track, sprites)
  const frame = createSatnavFrame()
  const ease = (t: number): number => 1 - Math.pow(1 - clamp(t, 0, 1), 3)
  const inT = screen ? ease(screen.age / START_IN) : 1
  const outT = launching ? clamp(state.launchAge / START_OUT, 0, 1) : 0
  const alpha = screen ? inT : 1 - outT
  const t = screen ? screen.age : 0

  // Full-screen GPS unit: fills the 960x540 viewport with its retro satnav bezel right on the edges
  const ux = Math.round((SCREEN_WIDTH - SATNAV.w) / 2)
  const uy = Math.round((-(1 - inT) * 28 + outT * outT * 120) / ART_PX) * ART_PX
  const sc = SATNAV.screen
  const sx = ux + sc.x
  const sy = uy + sc.y
  // Status bar across the top of the satnav screen, the full-size map filling the LCD below it
  const barH = 32
  const mapScale = Math.min(sc.w / MAP_CROP.w, (sc.h - barH) / MAP_CROP.h)
  const mw = Math.round(MAP_CROP.w * mapScale)
  const mh = Math.round(MAP_CROP.h * mapScale)
  const mx = sx + Math.round((sc.w - mw) / 2)
  const my = sy + barH + Math.round((sc.h - barH - mh) / 2)

  ctx.save()
  // Fade the common cockpit backdrop behind the satnav on ultrawide or slide-in/out
  const bgAlpha = screen ? inT : Math.max(0, 1 - outT * 1.9)
  if (bgAlpha > 0.01 && (SCREEN_WIDTH > SATNAV.w || inT < 0.99 || launching)) {
    ctx.globalAlpha = bgAlpha
    drawCommonMenuBg(ctx, state.time, sprites)
  }
  ctx.globalAlpha = alpha
  // The satnav screen: the map's own night sky, then the full-size course
  ctx.fillStyle = '#0d0526'
  ctx.fillRect(sx, sy, sc.w, sc.h)
  ctx.drawImage(map.canvas, MAP_CROP.x, MAP_CROP.y, MAP_CROP.w, MAP_CROP.h, mx, my, mw, mh)

  // Comets: a light runs out along each route in turn, from START to its GOAL
  if (screen) {
    const routes = Object.values(map.paths)
    const at = (p: [number, number]): [number, number] => [mx + (p[0] - MAP_CROP.x) * mapScale, my + (p[1] - MAP_CROP.y) * mapScale]
    routes.forEach((pts, i) => {
      if (!pts || pts.length < 2) return
      const cycle = routes.length * COMET_GAP + COMET_RUN
      const local = (t - i * COMET_GAP) % cycle
      if (local < 0 || local > COMET_RUN) return
      const head = Math.floor((local / COMET_RUN) * (pts.length - 1))
      const colour = COMET_COLOURS[i % COMET_COLOURS.length]
      // Tail first, thinning and fading behind the head
      for (let k = COMET_TRAIL - 1; k >= 1; k--) {
        const raw = pts[head - k]
        if (!raw) continue
        const p = at(raw)
        const fade = 1 - k / COMET_TRAIL
        const size = 2 + fade * 3
        ctx.fillStyle = `rgba(${colour}, ${(0.85 * fade * alpha).toFixed(3)})`
        ctx.fillRect(Math.round(p[0] - size / 2), Math.round(p[1] - size / 2), Math.round(size), Math.round(size))
      }
      // Head: a soft halo, a coloured core and a white-hot centre
      const p = at(pts[head])
      for (const [r, a] of [[13, 0.12], [9, 0.22], [6, 0.5]] as const) {
        ctx.fillStyle = `rgba(${colour}, ${(a * alpha).toFixed(3)})`
        ctx.fillRect(Math.round(p[0] - r / 2), Math.round(p[1] - r / 2), r, r)
      }
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`
      ctx.fillRect(Math.round(p[0] - 1.5), Math.round(p[1] - 1.5), 3, 3)
    })
  }

  // Status bar: route header or song + artist + par
  if (screen) {
    ctx.fillStyle = PAL.ink
    ctx.fillRect(sx, sy, sc.w, barH)
    ctx.fillStyle = 'rgba(43, 23, 87, 0.95)'
    ctx.fillRect(sx, sy, sc.w, barH - 4)
    ctx.fillStyle = PAL.cyan
    ctx.fillRect(sx, sy + barH - 4, sc.w, 2)
    const right = [screen.artist.toUpperCase().slice(0, 24), screen.par !== null ? `PAR ${formatRaceTime(screen.par).slice(0, 5)}` : '']
      .filter(Boolean)
      .join(' · ')
    const rightW = measureArcadeText(right, 1)
    const leftText = screen.nextAction === 'select' ? screen.title : `♫ ${screen.title}`
    drawArcadeText(ctx, fitArcadeText(leftText, sc.w - rightW - 60), sx + 12, sy + 6, 'gold', 1, 'left')
    drawArcadeText(ctx, right, sx + sc.w - 12, sy + 6, 'cyan', 1, 'right')
  }

  // The frame on top (its screen window is see-through), drawn 2x from art resolution
  ctx.drawImage(frame, ux, uy, SATNAV.w, SATNAV.h)
  ctx.restore()

  if (screen) {
    // Bottom prompt along the frame's bottom strip, clear of the map
    const label =
      screen.nextAction === 'select'
        ? state.touchControls
          ? 'TAP TO SELECT MUSIC'
          : 'PRESS A OR ENTER FOR MUSIC'
        : state.touchControls
          ? 'TAP TO START'
          : 'PRESS A OR ENTER TO START'
    const on = Math.floor(t * 3.2) % 2 === 0
    const half = measureArcadeText(label, 1) / 2
    const ty = sy + sc.h + 2
    ctx.globalAlpha = inT
    if (on || t < START_IN) drawArcadeText(ctx, label, SCREEN_WIDTH / 2, ty, Math.floor(t * 1.6) % 2 === 0 ? 'gold' : 'pink', 1, 'center')
    const slide = (Math.floor(t * 6) % 3) * ART_PX
    drawArcadeText(ctx, '▶▶', SCREEN_WIDTH / 2 - half - 48 + slide, ty, 'cyan', 1, 'left')
    drawArcadeText(ctx, '◀◀', SCREEN_WIDTH / 2 + half + 48 - slide, ty, 'cyan', 1, 'right')
    ctx.globalAlpha = 1
  }

  // Launch: a white flash as the unit drops away
  if (launching) {
    ctx.fillStyle = `rgba(255, 255, 255, ${(0.75 * Math.pow(1 - outT, 2)).toFixed(3)})`
    ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT)
  }
}

const isTitleCardHolding = (state: GameState): boolean =>
  state.titleCard !== null && state.titleCard.age < TITLE_CARD_REVEAL_AT

/** Wraps a song title cleanly across 1–2 arcade text lines so long titles never clip */
function wrapTitleLines(text: string, maxW: number, scale: number): string[] {
  const clean = text.trim() || 'NOW PLAYING'
  if (measureArcadeText(clean, scale) <= maxW) return [clean]
  const words = clean.split(/\s+/)
  if (words.length <= 1) return [fitArcadeText(clean, maxW)]
  let line1 = ''
  let split = 0
  for (let i = 0; i < words.length; i++) {
    const candidate = line1 ? `${line1} ${words[i]}` : words[i]
    if (measureArcadeText(candidate, scale) <= maxW || !line1) {
      line1 = candidate
      split = i + 1
    } else {
      break
    }
  }
  const rest = words.slice(split).join(' ')
  if (!rest) return [fitArcadeText(line1, maxW)]
  // Fit line 2 with ellipsis if still longer than maxW
  let line2 = rest
  while (line2.length > 1 && measureArcadeText(`${line2}…`, scale) > maxW) {
    line2 = line2.slice(0, -1)
  }
  if (line2 !== rest) line2 = `${line2.trimEnd()}…`
  return [line1, line2]
}

/**
 * Sonic-esque 16-bit Zone Title Card animating directly over Track Selection after picking a
 * track: midnight shutters swallow the radio screen, iconic SEGA blue vertical ribbon + hot
 * magenta checkered racing bar slam in, the album artwork locks boldly over the carousel with
 * a golden ring emblem & song title, holds to the beat, then whips off to reveal the Ferrari
 * sliding sideways onto the starting grid!
 */
function renderTitleCard(ctx: DrawContext, state: GameState): void {
  const card = state.titleCard
  if (!card) return
  const age = card.age
  if (age >= TITLE_CARD_DURATION) return

  const easeOut3 = (t: number): number => 1 - Math.pow(1 - clamp(t, 0, 1), 3)
  const easeIn3 = (t: number): number => Math.pow(clamp(t, 0, 1), 3)
  const backOut = (t: number): number => {
    const u = clamp(t, 0, 1) - 1
    const c1 = 1.65
    const c3 = c1 + 1
    return 1 + c3 * u * u * u + c1 * u * u
  }

  const revealing = age >= TITLE_CARD_REVEAL_AT
  const revealT = revealing ? clamp((age - TITLE_CARD_REVEAL_AT) / (TITLE_CARD_DURATION - TITLE_CARD_REVEAL_AT), 0, 1) : 0

  // 1. Midnight synthwave shutter curtains (close over Track Select 0..0.40s, split open 2.15..2.52s)
  const closeIn = easeOut3(age / 0.38)
  const openOut = easeIn3((age - TITLE_CARD_REVEAL_AT) / 0.36)
  const halfH = Math.ceil(SCREEN_HEIGHT / 2)
  const shutterCov = revealing ? 1 - openOut : closeIn
  if (shutterCov > 0.005) {
    const topH = Math.ceil(halfH * shutterCov)
    const botY = SCREEN_HEIGHT - topH
    ctx.fillStyle = '#090420'
    ctx.fillRect(0, 0, SCREEN_WIDTH, topH)
    ctx.fillRect(0, botY, SCREEN_WIDTH, topH + 2)

    // Subtle animated neon synth speed-streaks racing across the dark shutter during hold
    const holdStreakAlpha = clamp(shutterCov * (revealing ? 1 - openOut : closeIn), 0, 1)
    if (holdStreakAlpha > 0.15) {
      ctx.save()
      ctx.globalAlpha = holdStreakAlpha * 0.22
      for (let i = 0; i < 8; i++) {
        const sy = 36 + i * 64
        const inTop = sy < topH - 6
        const inBot = sy > botY + 6
        if (!inTop && !inBot) continue
        const speed = 420 + (i % 3) * 180
        const len = 140 + (i % 4) * 55
        const sx = SCREEN_WIDTH - ((state.time * speed + i * 217) % (SCREEN_WIDTH + len + 120))
        ctx.fillStyle = i % 2 === 0 ? PAL.cyan : PAL.pink
        ctx.fillRect(Math.round(sx), sy, len, 2)
      }
      ctx.restore()
    }

    // Glowing neon leading edge on the shutters as they slam shut or split open
    if (shutterCov < 0.995) {
      ctx.fillStyle = PAL.cyan
      ctx.fillRect(0, Math.max(0, topH - 4), SCREEN_WIDTH, 4)
      ctx.fillStyle = PAL.pink
      ctx.fillRect(0, Math.min(SCREEN_HEIGHT - 4, botY), SCREEN_WIDTH, 4)
    }
  }

  // 2. Iconic Sonic Vertical Electric-Blue Ribbon (left side, slams DOWN then shoots UP)
  const ribbonIn = easeOut3((age - 0.04) / 0.32)
  const ribbonOut = easeIn3((age - TITLE_CARD_REVEAL_AT) / 0.44)
  const ribbonY = revealing
    ? Math.round(-ribbonOut * (SCREEN_HEIGHT + 40))
    : Math.round(-(1 - ribbonIn) * (SCREEN_HEIGHT + 40))
  const ribbonX = 56
  const ribbonW = 132
  if (ribbonY < SCREEN_HEIGHT && ribbonY + SCREEN_HEIGHT > -10) {
    // Deep ink shadow
    ctx.fillStyle = 'rgba(5, 2, 16, 0.75)'
    ctx.fillRect(ribbonX + 8, ribbonY, ribbonW, SCREEN_HEIGHT)
    // Layered SEGA electric royal blue panels
    ctx.fillStyle = '#0e28a8'
    ctx.fillRect(ribbonX, ribbonY, ribbonW, SCREEN_HEIGHT)
    ctx.fillStyle = '#1b4bf0'
    ctx.fillRect(ribbonX + 10, ribbonY, ribbonW - 22, SCREEN_HEIGHT)
    ctx.fillStyle = '#3b7aff'
    ctx.fillRect(ribbonX + 20, ribbonY, 18, SCREEN_HEIGHT)
    // Crisp Sonic gold & cyan vertical edge stripes
    ctx.fillStyle = PAL.gold
    ctx.fillRect(ribbonX, ribbonY, 6, SCREEN_HEIGHT)
    ctx.fillStyle = PAL.cyan
    ctx.fillRect(ribbonX + ribbonW - 6, ribbonY, 6, SCREEN_HEIGHT)
    // Subtle repeating chevron speed bars inside the blue ribbon
    const scrollY = Math.floor(state.time * 90) % 36
    ctx.fillStyle = 'rgba(10, 20, 90, 0.4)'
    for (let y = -36 + scrollY; y < SCREEN_HEIGHT; y += 36) {
      ctx.fillRect(ribbonX + 6, ribbonY + y, ribbonW - 12, 8)
    }
    // Badge stamps on the ribbon
    drawArcadeText(ctx, 'BEAT', ribbonX + ribbonW / 2, ribbonY + 46, 'gold', 1, 'center')
    drawArcadeText(ctx, 'RACER', ribbonX + ribbonW / 2, ribbonY + 66, 'white', 1, 'center')
    drawArcadeText(ctx, 'STAGE', ribbonX + ribbonW / 2, ribbonY + SCREEN_HEIGHT - 86, 'cyan', 1, 'center')
    drawArcadeText(ctx, '01', ribbonX + ribbonW / 2, ribbonY + SCREEN_HEIGHT - 64, 'gold', 2, 'center')
  }

  // 3. Iconic Sonic Horizontal Hot-Magenta / Checkered Racing Bar (slams IN from right, shoots RIGHT)
  const barIn = easeOut3((age - 0.08) / 0.32)
  const barOut = easeIn3((age - (TITLE_CARD_REVEAL_AT + 0.04)) / 0.46)
  const barX = revealing
    ? Math.round(barOut * (SCREEN_WIDTH + 60))
    : Math.round((1 - barIn) * (SCREEN_WIDTH + 60))
  const barY = 356
  const barH = 84
  if (barX < SCREEN_WIDTH + 20) {
    // Drop shadow
    ctx.fillStyle = 'rgba(5, 2, 16, 0.72)'
    ctx.fillRect(barX, barY + 8, SCREEN_WIDTH, barH)
    // Magenta / crimson arcade band
    ctx.fillStyle = '#a80f52'
    ctx.fillRect(barX, barY, SCREEN_WIDTH, barH)
    ctx.fillStyle = '#e81e72'
    ctx.fillRect(barX, barY + 12, SCREEN_WIDTH, barH - 24)
    ctx.fillStyle = '#ff5c9e'
    ctx.fillRect(barX, barY + 14, SCREEN_WIDTH, 6)
    // Scrolling 16-bit black & white checkered racing strips along top & bottom of the bar
    const chk = 12
    const chkShift = Math.floor(state.time * 120) % (chk * 2)
    for (let x = -chk * 2; x < SCREEN_WIDTH + chk * 2; x += chk) {
      const colIdx = Math.floor((x + chk * 4) / chk)
      const isWhiteTop = colIdx % 2 === 0
      const px = barX + x - chkShift
      ctx.fillStyle = isWhiteTop ? '#fff8e8' : PAL.ink
      ctx.fillRect(px, barY, chk, 10)
      ctx.fillStyle = isWhiteTop ? PAL.ink : '#fff8e8'
      ctx.fillRect(px, barY + barH - 10, chk, 10)
    }
    // Artist name + BPM / KM metadata inside the bar
    const metaParts: string[] = []
    if (card.bpm) metaParts.push(`${Math.round(card.bpm)} BPM`)
    if (card.km > 0) metaParts.push(`${card.km.toFixed(1)} KM`)
    const metaText = metaParts.join(' · ') || 'MIAMI COAST'
    const metaW = measureArcadeText(metaText, 1)
    const artistMaxW = SCREEN_WIDTH - 230 - metaW - 44
    drawArcadeText(
      ctx,
      fitArcadeText(card.artist.toUpperCase() || 'BEAT RACER OST', Math.max(120, artistMaxW)),
      barX + 218,
      barY + 34,
      'white',
      1,
      'left',
    )
    drawArcadeText(ctx, metaText, barX + SCREEN_WIDTH - 32, barY + 34, 'gold', 1, 'right')
  }

  // 4. Hero Album Artwork Showcase (boldly covering the track selection carousel!)
  const artIn = backOut((age - 0.1) / 0.34)
  const artOut = easeIn3((age - (TITLE_CARD_REVEAL_AT + 0.02)) / 0.42)
  const artBaseSize = 166
  const beatPop = !revealing && age > 0.44 ? 1 + state.beatPulse * 0.045 : 1
  const artScale = revealing ? Math.max(0.01, (1 - artOut * 0.72) * beatPop) : Math.max(0.01, artIn * beatPop)
  const artCx = revealing
    ? Math.round(290 - artOut * 420)
    : Math.round(290 + (1 - easeOut3((age - 0.1) / 0.32)) * 180)
  const artCy = 202
  if (artScale > 0.04 && artCx > -140) {
    ctx.save()
    ctx.translate(artCx, artCy)
    ctx.scale(artScale, artScale)

    // Sonic-style pulsing golden emblem ring behind the album artwork
    const ringR = artBaseSize * 0.64 + state.beatPulse * 6
    ctx.save()
    ctx.rotate(state.time * 0.7)
    ctx.fillStyle = PAL.gold
    ctx.fillRect(-ringR, -ringR, ringR * 2, ringR * 2)
    ctx.fillStyle = '#0b0524'
    ctx.fillRect(-(ringR - 8), -(ringR - 8), (ringR - 8) * 2, (ringR - 8) * 2)
    ctx.restore()

    // Chunky 16-bit framed album cover
    const half = artBaseSize / 2
    ctx.fillStyle = 'rgba(4, 1, 14, 0.85)'
    ctx.fillRect(-half + 8, -half + 8, artBaseSize, artBaseSize)
    ctx.fillStyle = PAL.ink
    ctx.fillRect(-half - 8, -half - 8, artBaseSize + 16, artBaseSize + 16)
    ctx.fillStyle = PAL.gold
    ctx.fillRect(-half - 5, -half - 5, artBaseSize + 10, artBaseSize + 10)
    ctx.fillStyle = PAL.ink
    ctx.fillRect(-half - 2, -half - 2, artBaseSize + 4, artBaseSize + 4)

    const smoothing = ctx.imageSmoothingEnabled
    ctx.imageSmoothingEnabled = false
    if (card.cover) {
      ctx.drawImage(card.cover, -half, -half, artBaseSize, artBaseSize)
    } else {
      ctx.fillStyle = '#1d1044'
      ctx.fillRect(-half, -half, artBaseSize, artBaseSize)
      drawArcadeText(ctx, '♫', 0, -14, 'cyan', 2, 'center')
    }
    ctx.imageSmoothingEnabled = smoothing

    // Cyan arcade corner brackets
    ctx.fillStyle = PAL.cyan
    const cb = 16
    ctx.fillRect(-half - 6, -half - 6, cb, 4)
    ctx.fillRect(-half - 6, -half - 6, 4, cb)
    ctx.fillRect(half + 6 - cb, -half - 6, cb, 4)
    ctx.fillRect(half + 2, -half - 6, 4, cb)
    ctx.fillRect(-half - 6, half + 2, cb, 4)
    ctx.fillRect(-half - 6, half + 6 - cb, 4, cb)
    ctx.fillRect(half + 6 - cb, half + 2, cb, 4)
    ctx.fillRect(half + 2, half + 6 - cb, 4, cb)

    // Brief glossy sheen sweep across the artwork during the hold
    const sheenT = (age - 0.62) / 0.55
    if (sheenT > 0 && sheenT < 1) {
      const sx = lerp(-half - 20, half + 20, sheenT)
      ctx.globalAlpha = (1 - Math.abs(sheenT - 0.5) * 2) * 0.42
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(sx - 10, -half, 20, artBaseSize)
      ctx.globalAlpha = 1
    }
    ctx.restore()
  }

  // 5. Giant Sonic-style Song Title Banner (zips IN from right, whips LEFT on reveal)
  const textIn = easeOut3((age - 0.14) / 0.3)
  const textOut = easeIn3((age - (TITLE_CARD_REVEAL_AT + 0.01)) / 0.42)
  const textShiftX = revealing
    ? Math.round(-textOut * (SCREEN_WIDTH + 60))
    : Math.round((1 - textIn) * 580)
  const titleX = 408 + textShiftX
  const titleMaxW = SCREEN_WIDTH - 408 - 28
  if (titleX < SCREEN_WIDTH + 40 && titleX + titleMaxW > -40) {
    // Eyebrow badge: NOW PLAYING
    const blink = Math.floor(state.time * 5) % 2 === 0
    drawArcadeText(ctx, '▶ NOW PLAYING', titleX, 114, blink ? 'cyan' : 'gold', 1, 'left')

    // Bold 2x Sonic-style song title (auto-wraps up to 2 crisp lines)
    const lines = wrapTitleLines(card.title.toUpperCase(), titleMaxW, 2)
    const lineStep = 40
    const startY = lines.length > 1 ? 148 : 168
    lines.forEach((line, idx) => {
      const ly = startY + idx * lineStep
      drawArcadeText(ctx, line, titleX, ly, idx === 0 ? 'white' : 'gold', 2, 'left')
    })

    // Classic Sonic "ACT 1" style zone badge underneath the title
    const zoneY = startY + lines.length * lineStep + 14
    ctx.fillStyle = PAL.gold
    ctx.fillRect(titleX, zoneY, 72, 22)
    ctx.fillStyle = PAL.ink
    ctx.fillRect(titleX + 2, zoneY + 2, 68, 18)
    drawArcadeText(ctx, 'ACT 1', titleX + 36, zoneY + 4, 'gold', 1, 'center')
    drawArcadeText(ctx, 'MIAMI COAST', titleX + 86, zoneY + 4, 'cyan', 1, 'left')
  }

  // 6. Crisp golden-white impact flash right as the Sonic bars slam into place
  if (age >= 0.34 && age < 0.5) {
    const f = 1 - (age - 0.34) / 0.16
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.fillStyle = `rgba(255, 248, 214, ${(f * f * 0.48).toFixed(3)})`
    ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT)
    ctx.restore()
  }
  // Suppress unused revealT warning cleanly if compiler checks it
  void revealT
}

/** Course map (countdown / M key) and the corner minimap. Hidden for now. */
const SHOW_COURSE_MAPS = false

/**
 * How dark it is, 0 (day) to 1 (night), for the current frame. Set once at the start of
 * renderFrame: lit building windows and the car's tail lights glow with it.
 */
let nightLevel = 0
const nightFromStars = (starAlpha: number): number =>
  clamp((starAlpha - 0.1) / 0.7, 0, 1)
/** Buildings smaller than this on screen (pixels wide) skip their glow layer */
const WINDOW_GLOW_MIN_WIDTH = 14
/**
 * Glow strength, where 1 is one full-brightness additive pass. Above 1 the glow is drawn again
 * (up to 2 passes) so it still shows through the night colour grade laid over the scene.
 */
const WINDOW_GLOW_STRENGTH = 1.8
/** How strongly lit windows bloom (headlights and other lights bloom at 1) */
const WINDOW_BLOOM = 0.7

/** Trees are drawn larger than their base sprite: taller than wide so they tower over the road. */
/** Trees are drawn larger than other props, by the same amount both ways so their shapes keep */
const TREE_WIDTH_SCALE = 1.45
const TREE_HEIGHT_SCALE = 1.45
/**
 * Real-world size corrections per kind (uniform), measured against the car: one road
 * half-width is about 10 m, so at scale 1 a sprite pixel is about 3.6 cm. Buildings come
 * out at their real heights (hotel ~19 m, condo tower ~29 m), billboards at roadside-boarding
 * size, beach props at human size, and mesas big enough to read as landforms.
 */
const KIND_SCALE: Partial<Record<string, number>> = {
  // Nano Banana 3 HD sprites calibrated to exact real-world heights at 2x–4x pixel density
  // Miami
  miamiHotel: 0.9,
  miamiClub: 0.78,
  miamiTower: 0.88,
  palmLeftUpright: 0.88,
  palmRightUpright: 0.88,
  palmLeftArch: 0.86,
  palmRightArch: 0.86,
  palmLeftOverhang: 1.06,
  palmRightOverhang: 1.06,
  royalPalm: 0.82,
  fanPalm: 0.45,
  bush: 0.26,
  billboardTurbo: 0.42,
  billboardSynth: 0.42,
  billboardBeach: 0.42,
  sunsetMarquee: 0.82,
  column: 0.34,
  chevronLeft: 0.24,
  chevronRight: 0.24,
  startBanner: 0.76,
  jacaranda: 0.54,
  // Shared Banners & Fork Gantries (low-slung Nano Banana steel span)
  finishBanner: 0.76,
  forkGantry: 1.38,
  forkGantryForest: 1.38,
  forkGantryBeach: 1.38,
  forkGantryShore: 1.38,
  forkGantryRuins: 1.38,
  forkGantryWoods: 1.38,
  forkGantryNeon: 1.38,
  // Beach & Coastal
  beachHutPink: 0.48,
  beachHutMint: 0.48,
  tikiBar: 0.44,
  beachUmbrella: 0.32,
  lifeguardTower: 0.4,
  surfboards: 0.32,
  volleyballNet: 0.36,
  sailboat: 0.45,
  lighthouse: 0.96,
  seaRock: 0.36,
  // Forest & Autumn Trees
  pine: 0.48,
  cypress: 0.52,
  banyan: 0.54,
  birch: 0.58,
  autumnMaple: 0.56,
  umbrellaPine: 0.62,
  // Neon City
  neonTowerPink: 0.78,
  neonTowerCyan: 0.78,
  neonSignArcade: 0.44,
  neonSignDisco: 0.44,
  streetLight: 0.54,
  // Desert & Canyon
  cactus: 0.54,
  mesa: 0.82,
  dryShrub: 0.24,
  joshuaTree: 0.5,
  // Valley of Kings (Egypt)
  egyptPyramid: 1.12,
  sphinx: 0.66,
  templePylon: 0.78,
  pharaohColossus: 0.72,
  lotusColumn: 0.59,
  anubisShrine: 0.48,
  papyrus: 0.42,
  // Lake District
  fell: 1.22,
  waterfall: 0.72,
  crag: 0.46,
  kirkstoneInn: 0.69,
  lakesCottage: 0.62,
  lakesBarn: 0.62,
  lakesTerrace: 0.62,
  drystoneWall: 0.29,
  woodenFence: 0.3,
  herdwick: 0.16,
  bracken: 0.18,
  // Alpine Snow Pass
  snowPine: 0.48,
  alpineChalet: 0.66,
  glacierSpire: 1.05,
  skiSign: 0.36,
  snowDrift: 0.28,
  snowCrag: 0.48,
  // Volcanic Surf Atoll
  tikiTotem: 0.52,
  volcanicRock: 0.56,
  lavaCliff: 0.88,
  tropicalFern: 0.32,
  outriggerCanoe: 0.38,
  coralArch: 0.64,
  // Mojave Neon Strip
  vegasMotel: 0.72,
  neonDiner: 0.64,
  vegasSign: 0.68,
  desertTower: 0.78,
  routeSign: 0.42,
  desertPalm: 0.76,
  // Amalfi / Tuscan Cliffs
  tuscanVilla: 0.74,
  stoneViaduct: 0.78,
  bellTower: 0.84,
  oliveTree: 0.54,
  lemonGrove: 0.32,
  terracottaWall: 0.28,
  // Midnight Expressway
  flyoverPillar: 0.88,
  sodiumLamp: 0.56,
  neonBillTower: 0.9,
  soundBarrier: 0.34,
  tollBooth: 0.54,
  metroSign: 0.46,
  expresswayGantry: 0.92,
  // Ancient Ruins
  ruinTemple: 0.6,
  ruinPyramid: 0.63,
  ruinArch: 0.58,
  ruinStatue: 0.66,
  ruinWall: 0.46,
  obelisk: 0.59,
  ruinColumn: 0.54,
  ruinColumnBroken: 0.52,
  ruinBrazier: 0.46,
  ruinFallenColumn: 0.32,
  ruinMonolith: 0.54,
  rubble: 0.28,
  // Unique Route Landmarks (bridgeTower & bridgeHanger are exact 1:1 with cable geometry!)
  boardwalkWheel: 0.78,
  neonJukebox: 0.78,
  decoCrown: 0.78,
  marinaSails: 0.82,
  surfWave: 0.82,
  forestLookout: 0.8,
  sunDial: 0.8,
  jackalGate: 0.78,
  autumnMill: 0.75,
  timberTrestle: 0.83,
  mistViaduct: 0.78,
  canyonNeedle: 0.8,
  desertObservatory: 0.8,
}
const TREE_KINDS: ReadonlySet<string> = new Set([
  'palmLeftUpright',
  'palmRightUpright',
  'palmLeftArch',
  'palmRightArch',
  'palmLeftOverhang',
  'palmRightOverhang',
  'pine',
  'snowPine',
  'cypress',
  'jacaranda',
  'banyan',
  'royalPalm',
  'fanPalm',
  'joshuaTree',
  'birch',
  'autumnMaple',
  'umbrellaPine',
  'oliveTree',
  'desertPalm',
])

interface StrandEntry {
  seg: RoadSegment
  n: number
  isAlt: boolean
}

/** Per-scanline horizontal bounds of the chosen road corridor (used to clip an unchosen fork branch) */
const chosenRoadLeft = new Float32Array(SCREEN_HEIGHT)
const chosenRoadRight = new Float32Array(SCREEN_HEIGHT)

function recordChosenRoadSpan(seg: RoadSegment, clipY: number): void {
  const yTop = Math.max(0, Math.floor(seg.p2.screen.y))
  const yBottom = Math.min(SCREEN_HEIGHT, Math.ceil(Math.min(seg.p1.screen.y, clipY)))
  const spanY = seg.p1.screen.y - seg.p2.screen.y
  if (yBottom <= yTop || spanY <= 0.0001) return
  for (let y = yTop; y < yBottom; y++) {
    const t = clamp((y - seg.p2.screen.y) / spanY, 0, 1)
    const centerX = lerp(seg.p2.screen.x, seg.p1.screen.x, t)
    const halfRoadW = lerp(seg.p2.screen.w, seg.p1.screen.w, t)
    const destHalfW = halfRoadW * ROAD_SPRITE_WIDTH_RATIO
    const splitPx = seg.fork * FORK_SEPARATION * halfRoadW
    const left = centerX - splitPx - destHalfW
    const right = centerX + splitPx + destHalfW
    if (left < chosenRoadLeft[y]) chosenRoadLeft[y] = left
    if (right > chosenRoadRight[y]) chosenRoadRight[y] = right
  }
}

/** Keep drawing the other branch for this many segments after the junction */
const ALT_TRAIL_LENGTH = 480

/**
 * For the road `altId`, how far its curves have carried it sideways (relative to the
 * other road at the same fork) at each segment after the junction. Cached per track.
 *
 * The two routes are laid out separately, so their bends can bring them back towards each
 * other and even cross. The drawn offset only ever moves away from the road you're on:
 * wherever the curves would bring the roads closer, the other road just runs alongside.
 */
const relCache = new WeakMap<Track, Partial<Record<RouteId, number[]>>>()
function relativeOffsets(track: Track, altId: RouteId): number[] {
  const cached = relCache.get(track)?.[altId]
  if (cached) return cached
  const alt = track.routes[altId].segments
  const other = track.routes[siblingOf(track, altId) ?? altId].segments
  const out: number[] = [0]
  let dxAlt = 0
  let dxOther = 0
  let xAlt = 0
  let xOther = 0
  const away = sideOf(track, altId) < 0 ? -1 : 1
  const count = Math.min(alt.length, other.length)
  let prevRaw = 0
  let drawn = 0
  const step = (raw: number): number => {
    // Keep only the part of each step that carries the roads further apart
    drawn += away * Math.max(0, away * (raw - prevRaw))
    prevRaw = raw
    return drawn
  }
  for (let k = 0; k < count; k++) {
    xAlt += dxAlt
    xOther += dxOther
    out[k] = step(xAlt - xOther)
    dxAlt += alt[k].curve
    dxOther += other[k].curve
  }
  out[count] = step(xAlt + dxAlt - (xOther + dxOther))
  const entry = relCache.get(track) ?? {}
  entry[altId] = out
  relCache.set(track, entry)
  return out
}


/**
 * Hyper mode: laser beams fanning up from behind the sun. The fan sweeps slowly, jumps on
 * every beat and brightens on the first beat of a bar.
 */
function renderLaserFan(
  ctx: DrawContext,
  state: GameState,
  originX: number,
  horizonY: number,
  hyper: number,
): void {
  const sweep =
    Math.sin(state.time * 0.7) * 0.25 +
    (state.beatIndex % 2 === 0 ? 0.06 : -0.06)
  const length = 700
  ctx.globalCompositeOperation = 'lighter'
  for (let i = 0; i < HYPER_BEAMS; i++) {
    const spread = (i / (HYPER_BEAMS - 1) - 0.5) * 2.6 // about -75° to +75° from straight up
    const angle = -Math.PI / 2 + spread + sweep
    const ex = originX + Math.cos(angle) * length
    const ey = horizonY + Math.sin(angle) * length
    const colour = i % 2 === 0 ? '255, 42, 133' : '44, 246, 255'
    const a = hyper * (0.12 + 0.3 * state.beatPulse + 0.25 * state.barPulse)
    const beam = ctx.createLinearGradient(originX, horizonY, ex, ey)
    beam.addColorStop(0, `rgba(255, 255, 255, ${a.toFixed(3)})`)
    beam.addColorStop(0.2, `rgba(${colour}, ${(a * 0.9).toFixed(3)})`)
    beam.addColorStop(1, `rgba(${colour}, 0)`)
    ctx.fillStyle = beam
    taper(ctx, originX, horizonY, 2, ex, ey, 46)
  }
  ctx.globalCompositeOperation = 'source-over'
}

/**
 * Beat stripes: glowing bands painted across the road, one per beat, each reaching the car on
 * its beat (see roadBeats.ts for where they go). They're drawn through the road's own projection, so they
 * follow bends, hills and forks.
 *
 * Colour: the beat colour split into separate red, green and blue copies a little apart
 * along the road, adding back to the beat colour where they overlap and fringing at the
 * edges. Bar downbeats get a wider, brighter stripe. Every stripe flares on each beat.
 */
/** How long before its beat a stripe starts to show (beats), and its brightness at the car */
const STRIPE_LEAD_BEATS = 0.75
const STRIPE_GLOW = 1.3

function renderRoadWave(
  ctx: DrawContext,
  track: Track,
  state: GameState,
  roadAt: (n: number) => RoadSegment | undefined,
): void {
  const strength = beatLineStrength(state)
  if (state.roadBeats.length === 0 || strength <= 0) return
  const camera = progressOf(track, state.routeId, state.position)
  const flare = 1 + ROAD_STRIPE_FLARE * state.beatPulse

  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = ROAD_WAVE_OPACITY
  // Farthest first, so nearer stripes add on top
  for (let i = state.roadBeats.length - 1; i >= 0; i--) {
    const stripe = state.roadBeats[i]
    const depth = stripe.at - camera
    // Only the last cue: you follow the beat by ear, and its line lights up over the final
    // STRIPE_LEAD_BEATS before it's under the car
    const lead = STRIPE_LEAD_BEATS * state.beatPeriod * state.roadBeatPace
    const near = lead > 0 ? clamp(1 - (depth - PLAYER_Z) / lead, 0, 1) : 0
    const glow = near * near * STRIPE_GLOW * strength
    // Just driven over: its white edge flashes briefly
    const hit =
      stripe.crossedAge >= 0 ? Math.max(0, 1 - stripe.crossedAge / ROAD_STRIPE_HIT_TIME) : 0
    drawRoadStripe(ctx, roadAt, depth, stripe.beat, glow * flare, hit)
  }
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}

/** Checkpoint hologram: squares across and up, and how far it floats off the road (road half-widths) */
const GATE_COLS = 14
const GATE_ROWS = 3
const GATE_FLOAT = 0.07
/** Half its width (road half-widths) */
const GATE_HALF = 0.98
/** How long its squares scatter after you drive through (seconds) */
const GATE_BURST_TIME = 0.85
/** How long the ripple takes to cross the screen, and its light to run off down the road (seconds) */
const GATE_RIPPLE_TIME = 0.9
const GATE_WAVE_TIME = 1.3

/**
 * Checkpoint: a glowing deep purple chequered pane of light floating across the road, which
 * you drive through. It stands upright, so it's drawn at one depth, and hills hide its foot.
 * On the GPU it also bends the view behind it (`bends`: only one pane a frame can).
 */
function renderCheckpointGate(ctx: DrawContext, seg: RoadSegment, state: GameState, bends: boolean, glow: Rgb): void {
  const { x, y, w } = seg.p1.screen
  const z = seg.p1.camera.z
  if (w < 3 || z <= CAMERA_DEPTH) return
  const clip = seg.clip
  const cell = (w * GATE_HALF * 2) / GATE_COLS
  const left = x - w * GATE_HALF
  const right = x + w * GATE_HALF
  const bottom = y - w * (GATE_FLOAT + 0.012 * Math.sin(state.time * 2.4))
  const top = bottom - cell * GATE_ROWS
  if (top >= clip || right < 0 || left > SCREEN_WIDTH) return
  // Thins out as it sweeps past the camera, so it never blots out the screen
  const near = clamp(z / PLAYER_Z, 0, 1)
  const a = near * near * (0.9 + 0.1 * Math.sin(state.time * 23)) * (0.85 + 0.15 * state.beatPulse)
  const rect = (x0: number, y0: number, x1: number, y1: number): void => {
    y1 = Math.min(y1, clip)
    x0 = Math.max(x0, 0)
    x1 = Math.min(x1, SCREEN_WIDTH)
    if (y1 > y0 && x1 > x0) ctx.fillRect(x0, y0, x1 - x0, y1 - y0)
  }

  const gpu = ctx as Partial<GpuContext>
  if (bends && cell >= 3) gpu.setGlassPane?.(left, top, right, bottom, GATE_COLS, GATE_ROWS, clip, near)
  const squares = (odd: number): void => {
    for (let r = 0; r < GATE_ROWS; r++) {
      for (let c = (r + odd) % 2; c < GATE_COLS; c += 2) rect(left + c * cell, top + r * cell, left + (c + 1) * cell, top + (r + 1) * cell)
    }
  }

  // Deep purple squares with clear, faintly tinted ones between, solid enough for a bright sky
  setFill(ctx, 46, 4, 104, a * (cell < 1.5 ? 0.6 : 0.84))
  if (cell < 1.5) rect(left, top, right, bottom)
  else {
    squares(0)
    setFill(ctx, 40, 8, 90, a * 0.18)
    squares(1)
  }

  // It's made of light: the squares glow, more so in the dark, and the whole pane blooms
  ctx.globalCompositeOperation = 'lighter'
  gpu.setEmissive?.(true)
  setFill(ctx, 60 + glow[0] * 0.4, 8 + glow[1] * 0.25, 90 + glow[2] * 0.6, a * (0.26 + 0.24 * nightLevel + 0.16 * state.beatPulse))
  if (cell < 1.5) rect(left, top, right, bottom)
  else squares(0)
  // Light it throws on the road below
  setFill(ctx, ...glow, a * 0.4)
  rect(left, y - w * 0.012, right, y + w * 0.04)
  // A bright scan line rising through it
  const height = bottom - top
  const line = Math.max(1, w * 0.012)
  const scan = bottom - ((state.time * 0.8) % 1) * height
  setFill(ctx, ...glow, a * 0.7)
  rect(left, scan - line, right, scan)
  // Glowing top and bottom edges, and an emitter up each side, each in a softer halo
  const post = Math.max(1, w * 0.022)
  for (const [grow, alpha] of [[6, 0.12], [2.5, 0.26], [0, 0.95]] as const) {
    const g = line * grow
    setFill(ctx, ...glow, a * alpha)
    rect(left, top - line - g, right, top + g)
    rect(left, bottom - g, right, bottom + line + g)
    rect(left - post - g, top - line * 3, left + g, y)
    rect(right - g, top - line * 3, right + post + g, y)
  }
  ctx.globalCompositeOperation = 'source-over'
}

type Rgb = readonly [number, number, number]
/** Violet, or at a fork the colour of the road the pane stands on */
function gateColour(route: RouteId | null): Rgb {
  if (!route) return [170, 80, 255]
  const n = parseInt(ROUTE_COLOURS[route].slice(1), 16)
  return [n >> 16, (n >> 8) & 255, n & 255]
}

/** Where the two name boards are on a fork gantry's picture [x, y, w, h], as shares of its size */
const GANTRY_BOARDS = [
  [0.158, 0.07, 0.309, 0.47],
  [0.533, 0.07, 0.309, 0.47],
] as const

/** The point of no return at a fork: crash barrels, flashing chevrons and both roads' name boards */
function renderForkDivider(
  ctx: DrawContext,
  seg: RoadSegment,
  gantry: RoadsideSpriteKind,
  sprites: SpriteAtlas,
  state: GameState,
): void {
  const { x, y, w } = seg.p1.screen
  if (w < 12) return
  const u = w / 100 // 1/100 of the road's half width
  const rect = (x0: number, up: number, width: number, height: number): void => {
    const top = y - (up + height) * u
    const bottom = Math.min(seg.clip, y - up * u)
    if (bottom > top) ctx.fillRect(x + x0 * u, top, width * u, bottom - top)
  }
  // Name boards, one towards each road, up on two posts
  ctx.fillStyle = '#2b1757'
  rect(-15, 0, 2.5, 52)
  rect(12.5, 0, 2.5, 52)
  const img = sprites.props[gantry]
  GANTRY_BOARDS.forEach(([bx, by, bw, bh], k) => {
    const width = 62 * u
    const height = (width * bh * img.height) / (bw * img.width)
    ctx.drawImage(
      img,
      bx * img.width, by * img.height, bw * img.width, bh * img.height,
      x + (k === 0 ? -width - u : u), y - 47 * u - height, width, height,
    )
  })
  ctx.fillStyle = '#ffe96b'
  rect(-24, 23, 48, 21)
  ctx.fillStyle = '#1b0a48'
  rect(-22.5, 24.5, 45, 18)
  // Barrels
  for (const bx of [-20, -6.5, 7]) {
    ctx.fillStyle = '#ff7b29'
    rect(bx, 0, 13, 19)
    ctx.fillStyle = '#c94f12'
    rect(bx + 9.5, 0, 3.5, 19)
    ctx.fillStyle = '#fff8e8'
    rect(bx, 4, 13, 3.5)
    rect(bx, 11, 13, 3.5)
  }
  // Chevrons pointing each way, chasing outwards
  const lit = Math.floor(state.time * 8) % 3
  for (const side of [-1, 1] as const) {
    for (let k = 0; k < 2; k++) {
      const on = lit > k
      const chevron = (colour: string): void => {
        ctx.fillStyle = colour
        for (let row = 0; row < 7; row++) {
          const tip = 3 + k * 9 + (3 - Math.abs(row - 3)) * 1.7
          rect(side > 0 ? tip : -tip - 4.5, 26.5 + row * 2, 4.5, 2)
        }
      }
      ctx.globalCompositeOperation = 'source-over'
      chevron(on ? '#e0600c' : '#5a2440')
      if (!on) continue
      ctx.globalCompositeOperation = 'lighter'
      chevron('#50280a')
    }
  }
  ctx.globalCompositeOperation = 'source-over'
}

/** Just through a checkpoint: seconds since (null once it's all over), and the pane's colour */
function checkpointBurst(track: Track, state: GameState): { age: number; glow: Rgb } | null {
  if (state.parSplit === null || state.parSplitAge >= GATE_WAVE_TIME || state.crash) return null
  return { age: state.parSplitAge, glow: gateColour(track.arcadeCourse ? null : state.routeId) }
}

/**
 * The pane bursts, part 1, under the car: a wave of light races away down the road, rings
 * spread over the tarmac, and (on the GPU) a ripple bends the whole view
 */
function renderCheckpointWave(ctx: DrawContext, track: Track, state: GameState, roadAt: (n: number) => RoadSegment | undefined): void {
  const burst = checkpointBurst(track, state)
  if (!burst) return
  const { age, glow } = burst
  const cx = SCREEN_WIDTH / 2
  const cy = SCREEN_HEIGHT - 60
  const gpu = ctx as Partial<GpuContext>
  const r = age / GATE_RIPPLE_TIME
  // (It starts already clear of the car, which would only be a smear)
  if (r < 1) gpu.setShockwave?.(cx, cy - 40, 150 + 780 * r ** 0.85, Math.min(1, age / 0.05) * (1 - r), ...glow)

  ctx.globalCompositeOperation = 'lighter'
  gpu.setEmissive?.(true)
  // Down the road: a white-hot front with a long tail of the pane's colour
  const t = age / GATE_WAVE_TIME
  const front = PLAYER_Z + 32000 * t ** 2.2 + 3000 * t
  const tail = 500 + 9000 * t
  const fade = Math.min(1, age / 0.05) * (1 - t) ** 0.6
  for (let k = 0; k < 7; k++) {
    setFill(ctx, ...glow, 0.5 * fade * (1 - k / 7) ** 1.6)
    fillRoadBand(ctx, roadAt, front - (tail * (k + 1)) / 7, front - (tail * k) / 7, 1)
  }
  setFill(ctx, 255, 240, 255, 0.85 * fade)
  fillRoadBand(ctx, roadAt, front, front + 120 + front * 0.02, 1)

  // Rings on the tarmac, one after the other
  for (const delay of [0, 0.12, 0.24]) {
    const q = (age - delay) / 0.7
    if (q <= 0 || q >= 1) continue
    const reach = 110 + 560 * q ** 0.8
    ctx.strokeStyle = `rgb(${glow[0]}, ${glow[1]}, ${glow[2]})`
    ctx.globalAlpha = 0.95 * (1 - q)
    ctx.lineWidth = 3 + 9 * (1 - q)
    ctx.beginPath()
    ctx.ellipse(cx, cy + 22, reach, reach * 0.2, 0, 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}

/** The pane bursts, part 2, in front of the car: its squares scatter outwards, among streaks of energy */
function renderCheckpointBurst(ctx: DrawContext, track: Track, state: GameState): void {
  const burst = checkpointBurst(track, state)
  const t = state.parSplitAge / GATE_BURST_TIME
  if (!burst || t >= 1) return
  const { glow } = burst
  const out = t ** 0.65
  const cx = SCREEN_WIDTH / 2
  const cy = SCREEN_HEIGHT - 95
  ctx.globalCompositeOperation = 'lighter'
  ;(ctx as Partial<GpuContext>).setEmissive?.(true)
  // Streaks, thin at the inner end: quick, and gone before the squares are
  const s = t * 1.8
  if (s < 1) {
    for (let i = 0; i < 26; i++) {
      const angle = Math.PI * (0.97 + 1.06 * ((i * 0.618) % 1))
      const from = 120 + SCREEN_WIDTH * 0.5 * (1 - (1 - s) ** 2) * (0.6 + 0.4 * ((i * 0.377) % 1))
      const long = (50 + 130 * ((i * 0.733) % 1)) * (1 - s * 0.5)
      const [dx, dy] = [Math.cos(angle), Math.sin(angle) * 0.72]
      if (i % 3 === 0) setFill(ctx, 255, 235, 255, 0.8 * (1 - s))
      else setFill(ctx, ...glow, 0.85 * (1 - s))
      taper(ctx, cx + dx * from, cy + dy * from, 0.5, cx + dx * (from + long), cy + dy * (from + long), 2.5)
    }
  }
  for (let i = 0; i < 54; i++) {
    const angle = Math.PI * (1.02 + 0.96 * ((i * 0.618) % 1)) // fans out above the road
    const reach = 165 + out * SCREEN_WIDTH * (0.12 + 0.38 * ((i * 0.377) % 1))
    const size = (8 + 15 * ((i * 0.733) % 1)) * (1 - 0.6 * t)
    if (i % 3 === 0) setFill(ctx, 200 + glow[0] * 0.2, 170, 255, 0.85 * (1 - t))
    else setFill(ctx, ...glow, 0.85 * (1 - t))
    ctx.fillRect(cx + Math.cos(angle) * reach - size / 2, cy + Math.sin(angle) * reach * 0.6 - size / 2, size, size)
  }
  ctx.globalCompositeOperation = 'source-over'
}

/** Beat colour: pink and cyan in turn */
const roadWaveColour = (beat: number): [number, number, number] =>
  beat % 2 === 0 ? [255, 42, 133] : [44, 246, 255]

/** One stripe whose front edge is `depth` ahead of the camera (world units) */
function drawRoadStripe(
  ctx: DrawContext,
  roadAt: (n: number) => RoadSegment | undefined,
  depth: number,
  beat: number,
  boost: number,
  hit = 0,
): void {
  const downbeat = ((beat % 4) + 4) % 4 === 0
  const accent = downbeat ? 1.5 : 1
  const strength = ROAD_WAVE_BRIGHTNESS * boost * accent
  if (strength < 0.01) return

  // Fixed size on the road, so perspective shrinks distant stripes like real markings, but never
  // thinner than STRIPE_MIN_PX: you have to see them coming to time a drift release by them
  const z = Math.max(depth, ROAD_WAVE_NEAREST)
  const pxPerUnit = (CAMERA_HEIGHT * CAMERA_DEPTH * (SCREEN_HEIGHT / 2)) / (z * z)
  const length = Math.max(ROAD_STRIPE_LENGTH * (downbeat ? 1.3 : 1), STRIPE_MIN_PX / pxPerUnit)
  // Fewer, thicker steps far away (steps under half a pixel aren't drawn)
  const steps = clamp(Math.floor(length * pxPerUnit), 1, ROAD_WAVE_STEPS)
  const split = length * ROAD_WAVE_SPLIT * accent
  const [cr, cg, cb] = roadWaveColour(beat)
  const width = ROAD_WAVE_WIDTH * (downbeat ? 1.15 : 1)

  // Red copy nearest, blue farthest: each a bright near edge fading off along the road
  for (let ch = 0; ch < 3; ch++) {
    const dz = (ch - 1) * split
    for (let k = 0; k < steps; k++) {
      const alpha = strength * ROAD_WAVE_FALLOFF[Math.floor((k * ROAD_WAVE_STEPS) / steps)]
      if (alpha < 0.01) continue
      setFill(ctx, ch === 0 ? cr : 0, ch === 1 ? cg : 0, ch === 2 ? cb : 0, Math.min(1, alpha))
      const z0 = depth + dz + (k / steps) * length
      const z1 = depth + dz + ((k + 1) / steps) * length
      fillRoadBand(ctx, roadAt, z0, z1, width)
    }
  }
  // Soft wide glow over the verges, and a white-hot edge where the copies meet
  setFill(ctx, cr, cg, cb, Math.min(1, strength * 0.25))
  fillRoadBand(ctx, roadAt, depth, depth + length * 0.6, width * 1.35)
  setFill(ctx, 255, 255, 255, Math.min(1, strength * (0.85 + 0.5 * hit)))
  fillRoadBand(ctx, roadAt, depth, depth + Math.max(length / ROAD_WAVE_STEPS / 2, 0.8 / pxPerUnit), width)
}

/** Stripe brightness along its length, step by step (bright near edge, fading off) */
const ROAD_WAVE_FALLOFF = Array.from({ length: 8 }, (_, k) => Math.pow(1 - k / 8, 1.3) * (k === 0 ? 1.4 : 1))

/** Solid fill from numbers: the GPU context takes them as they are, a 2D canvas gets a string */
function setFill(ctx: DrawContext, r: number, g: number, b: number, a: number): void {
  const gpu = ctx as Partial<GpuContext>
  if (gpu.fillRGBA) gpu.fillRGBA(r, g, b, a)
  else ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${a.toFixed(3)})`
}

/** Where the road is on screen at a depth ahead of the camera (from this frame's projection) */
function sampleRoad(
  roadAt: (n: number) => RoadSegment | undefined,
  z: number,
  out: RoadSample = { x: 0, y: 0, w: 0, clip: 0 },
): RoadSample | null {
  for (let n = 0; n < DRAW_DISTANCE; n++) {
    const seg = roadAt(n)
    if (!seg) return null
    const z1 = seg.p1.camera.z
    const z2 = seg.p2.camera.z
    if (z < z1 || z >= z2 || z2 <= z1) continue
    if (z1 <= CAMERA_DEPTH) return null
    const t = (z - z1) / (z2 - z1)
    out.x = lerp(seg.p1.screen.x, seg.p2.screen.x, t)
    out.y = lerp(seg.p1.screen.y, seg.p2.screen.y, t)
    // Widen over both roads where the road has split in two
    out.w = lerp(seg.p1.screen.w, seg.p2.screen.w, t) * (1 + forkOffset(seg) / ROAD_WAVE_WIDTH)
    out.clip = seg.clip
    return out
  }
  return null
}

interface RoadSample {
  x: number
  y: number
  w: number
  clip: number
}
/** Reused by fillRoadBand, which samples the road twice per band, hundreds of times a frame */
const bandNear: RoadSample = { x: 0, y: 0, w: 0, clip: 0 }
const bandFar: RoadSample = { x: 0, y: 0, w: 0, clip: 0 }

/** Fills the strip of road between two depths ahead, `width` road half-widths each side of centre */
function fillRoadBand(
  ctx: DrawContext,
  roadAt: (n: number) => RoadSegment | undefined,
  zNear: number,
  zFar: number,
  width: number,
  centre = 0,
): void {
  // Anything nearer than this is below the bottom of the screen; clamping keeps the visible
  // part of a band that reaches under the car
  zNear = Math.max(zNear, ROAD_WAVE_NEAREST)
  if (zFar <= zNear) return
  const a = sampleRoad(roadAt, zNear, bandNear)
  const b = sampleRoad(roadAt, zFar, bandFar)
  if (!a || !b) return
  // Hidden behind a hill crest
  if (b.y >= b.clip && a.y >= a.clip) return
  const ay = Math.min(a.y, a.clip)
  const by = Math.min(b.y, b.clip)
  if (ay - by < 0.5) return
  const ax = a.x + a.w * centre
  const bx = b.x + b.w * centre
  const gpu = ctx as Partial<GpuContext>
  if (gpu.fillQuad) {
    gpu.fillQuad(ax - a.w * width, ay, ax + a.w * width, ay, bx + b.w * width, by, bx - b.w * width, by)
    return
  }
  ctx.beginPath()
  ctx.moveTo(ax - a.w * width, ay)
  ctx.lineTo(ax + a.w * width, ay)
  ctx.lineTo(bx + b.w * width, by)
  ctx.lineTo(bx - b.w * width, by)
  ctx.closePath()
  ctx.fill()
}

/** Like fillRoadBand, but `w0` half-widths wide at the near end and `w1` at the far end */
function fillRoadSpan(
  ctx: DrawContext,
  roadAt: (n: number) => RoadSegment | undefined,
  zNear: number,
  zFar: number,
  w0: number,
  w1: number,
  centre: number,
): void {
  zNear = Math.max(zNear, ROAD_WAVE_NEAREST)
  if (zFar <= zNear || (w0 <= 0 && w1 <= 0)) return
  const a = sampleRoad(roadAt, zNear, bandNear)
  const b = sampleRoad(roadAt, zFar, bandFar)
  if (!a || !b) return
  if (b.y >= b.clip && a.y >= a.clip) return
  const ay = Math.min(a.y, a.clip)
  const by = Math.min(b.y, b.clip)
  if (ay - by < 0.5) return
  const ax = a.x + a.w * centre
  const bx = b.x + b.w * centre
  const aw = a.w * w0
  const bw = b.w * w1
  const gpu = ctx as Partial<GpuContext>
  if (gpu.fillQuad) {
    gpu.fillQuad(ax - aw, ay, ax + aw, ay, bx + bw, by, bx - bw, by)
    return
  }
  ctx.beginPath()
  ctx.moveTo(ax - aw, ay)
  ctx.lineTo(ax + aw, ay)
  ctx.lineTo(bx + bw, by)
  ctx.lineTo(bx - bw, by)
  ctx.closePath()
  ctx.fill()
}

/**
 * Draws white traffic cars on a segment, at the same size the player car would be at
 * that distance. On the split part of the fork each car follows its own branch's road.
 */
function renderTraffic(
  ctx: DrawContext,
  track: Track,
  seg: RoadSegment,
  cars: TrafficCar[],
  sprites: SpriteAtlas,
  state: GameState,
): void {
  const wheelFrame: 0 | 1 = Math.floor(state.time * 14) % 2 === 0 ? 0 : 1
  // Nearest last, within this segment
  const ordered = cars.length > 1 ? [...cars].sort((a, b) => a.z - b.z) : cars

  for (const car of ordered) {
    const set =
      car.kind === 'truck'
        ? sprites.trafficTruck
        : car.kind === 'camper'
          ? sprites.trafficCampers[car.paint % sprites.trafficCampers.length]
          : car.kind === 'superbike'
            ? sprites.trafficSuperbike
            : car.kind === 'police'
              ? sprites.trafficPolice
              : car.kind === 'surfWagon'
                ? sprites.trafficSurfWagon
                : sprites.trafficCars[car.paint % sprites.trafficCars.length]
    const t = (car.z % SEGMENT_LENGTH) / SEGMENT_LENGTH
    const scale = lerp(seg.p1.screen.scale, seg.p2.screen.scale, t)
    if (scale <= 0 || seg.p1.camera.z <= CAMERA_DEPTH) continue
    const roadX = lerp(seg.p1.screen.x, seg.p2.screen.x, t)
    const roadW = lerp(seg.p1.screen.w, seg.p2.screen.w, t)
    const groundY = lerp(seg.p1.screen.y, seg.p2.screen.y, t)
    const side = car.choices[track.depth[car.route]] === 'left' ? -1 : 1
    const x = roadX + (car.lane + side * forkOffset(seg)) * roadW

    // Turn the car to match what the camera sees: the road's heading here (so cars lean
    // into bends with the road) minus the direction we're looking at it from (so a car
    // off to one side shows its near flank). Superbikes also lean noticeably into lane changes!
    const laneX = (car.lane + side * forkOffset(seg)) * ROAD_HALF_WIDTH
    const camX = lerp(seg.p1.camera.x, seg.p2.camera.x, t) + laneX
    const camZ = lerp(seg.p1.camera.z, seg.p2.camera.z, t)
    const heading = Math.atan2(
      seg.p2.camera.x - seg.p1.camera.x,
      seg.p2.camera.z - seg.p1.camera.z,
    )
    const laneLean =
      car.kind === 'superbike'
        ? clamp((car.targetLane - car.lane) * 0.45, -0.28, 0.28)
        : 0
    const yaw = heading - Math.atan2(camX, camZ) + laneLean
    const frame = carFrameForYaw(set, yaw)
    const img = set.frames[frame][wheelFrame]

    // Exact 1:1 scale relative to the player car (size === 1.0 when camZ === PLAYER_Z, regardless of CAMERA_HEIGHT or FOV boost)
    const size = PLAYER_Z / Math.max(1, camZ)
    const w = img.width * CAR_WIDTH_SCALE * size
    const h = img.height * CAR_HEIGHT_SCALE * size
    if (w < 2 || x + w / 2 < 0 || x - w / 2 > SCREEN_WIDTH) continue

    // Hide the part behind a hill crest, like the scenery
    const top = groundY - h + 8 * size
    const visibleH = Math.min(h, seg.clip - top)
    if (visibleH <= 0) continue
    if (weather.dust > 0.01) renderTrafficDust(ctx, x, groundY, w, car, state)
    const a = set.anchors[frame]
    const sx = x - w / 2
    const kx = w / img.width
    const ky = h / img.height
    const isTall = car.kind === 'truck' || car.kind === 'camper' || car.kind === 'surfWagon'
    // Road-locked pixel-exact contact shadow under traffic vehicles
    const shadow = set.shadows?.[frame]
    if (shadow && w >= 6) {
      const shX = sx - TRAFFIC_SHADOW_PAD * kx
      const shY = top - TRAFFIC_SHADOW_PAD * ky
      const shW = (img.width + TRAFFIC_SHADOW_PAD * 2) * kx
      const shH = (img.height + TRAFFIC_SHADOW_PAD * 2) * ky
      const shVisibleH = Math.min(shH, seg.clip - shY)
      if (shVisibleH > 0) {
        const prevAlpha = ctx.globalAlpha
        ctx.globalAlpha = prevAlpha * (1 - nightLevel * 0.35)
        ctx.drawImage(
          shadow,
          0,
          0,
          shadow.width,
          shadow.height * (shVisibleH / shH),
          shX,
          shY,
          shW,
          shVisibleH,
        )
        ctx.globalAlpha = prevAlpha
      }
    }
    ctx.drawImage(
      img,
      0,
      0,
      img.width,
      img.height * (visibleH / h),
      Math.round(x - w / 2),
      Math.round(top),
      Math.round(w),
      Math.round(visibleH),
    )
    if (car.kind === 'police' && a.roofLights && a.roofLights.length === 2 && visibleH >= h * 0.38) {
      const redPt = [sx + a.roofLights[0].x * kx, top + a.roofLights[0].y * ky] as const
      const bluePt = [sx + a.roofLights[1].x * kx, top + a.roofLights[1].y * ky] as const
      renderPoliceBeaconLights(ctx, redPt, bluePt, groundY, w, Boolean(car.pursuit), state.time + car.paint * 0.37)
    }
    if ((car.signal !== 0 || car.braking) && visibleH >= h * 0.6) renderSignals(ctx, car, a, sx, top, kx, ky, w)
    if (nightLevel > 0.05 && visibleH >= h * 0.6) {
      const lcx = sx + (a.leftLight.x + a.leftLight.w * 0.5) * kx
      const lcy = top + (a.leftLight.y + a.leftLight.h * 0.5) * ky
      const rcx = sx + (a.rightLight.x + a.rightLight.w * 0.5) * kx
      const rcy = top + (a.rightLight.y + a.rightLight.h * 0.5) * ky
      const roofPts =
        car.kind !== 'police' && a.roofLights
          ? a.roofLights.map((p) => [sx + p.x * kx, top + p.y * ky] as const)
          : undefined
      renderTrafficLights(ctx, lcx, lcy, rcx, rcy, groundY, w, h, isTall, roofPts)
    }
  }
}

/** A street lamp's pool of light: how far from the road's centre, and its radius (road half-widths) */
const LIGHT_POOL_AT = 0.7
const LIGHT_POOL_R = 0.55
/** Lamps that light the road, and in their own zone throw a shaft of light and light up the car */
interface Lamp {
  zone: string
  /** Middle of the bulb over the road, for a lamp on the left (shares of the picture; mirrored on the right) */
  bulbX: number
  bulbY: number
  /** Width of the bulb (share of the picture's) */
  bulbW: number
  /** Light colours: at the bulb, part-way, and at the edge */
  hot: string
  mid: string
  edge: string
  /** Which of the car's light masks it uses */
  mask: 2 | 3
}
const LAMPS: Partial<Record<RoadsideSpriteKind, Lamp>> = {
  streetLight: {
    zone: 'NEON CAUSEWAY', bulbX: 0.83, bulbY: 0.1, bulbW: 0.26,
    hot: '255, 205, 235', mid: '255, 130, 195', edge: '255, 80, 165', mask: 2,
  },
  sodiumLamp: {
    zone: 'MIDNIGHT EXPRESSWAY', bulbX: 0.805, bulbY: 0.125, bulbW: 0.1,
    hot: '255, 226, 165', mid: '255, 184, 92', edge: '255, 140, 40', mask: 3,
  },
}
const LAMP_SHAFT_ALPHA = 0.34
/** The car is lit within this many segments of a lamp */
const LAMP_REACH = 8

/** Light falling from a lamp's bulb to its pool, as nested cones so the edges are soft */
function renderLampShaft(ctx: DrawContext, seg: RoadSegment, lamp: Lamp, offset: number, bulbX: number, bulbY: number, bulbW: number): void {
  const { x, y, w } = seg.p1.screen
  const bottom = Math.min(y, seg.clip)
  if (w < 14 || bottom - bulbY < 6) return
  const a = smoothstep01((nightLevel - 0.05) / 0.4) * LAMP_SHAFT_ALPHA * sceneryAlpha
  const reach = (bottom - bulbY) / (y - bulbY) // short of the ground where a hill hides the foot
  const footX = lerp(bulbX, x + (Math.sign(offset) || 1) * w * LIGHT_POOL_AT, reach)
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  ;(ctx as Partial<GpuContext>).setEmissive?.(0.35)
  ctx.globalAlpha = a / 3
  const light = ctx.createLinearGradient(0, bulbY, 0, y)
  light.addColorStop(0, `rgba(${lamp.hot}, 1)`)
  light.addColorStop(0.35, `rgba(${lamp.mid}, 0.6)`)
  light.addColorStop(1, `rgba(${lamp.edge}, 0.22)`)
  ctx.fillStyle = light
  for (const spread of [1, 0.72, 0.44]) {
    const top = bulbW * 0.5 * spread
    const foot = lerp(bulbW * 0.5, w * LIGHT_POOL_R * 0.85, reach) * spread
    ctx.beginPath()
    ctx.moveTo(bulbX - top, bulbY)
    ctx.lineTo(bulbX + top, bulbY)
    ctx.lineTo(footX + foot, bottom)
    ctx.lineTo(footX - foot, bottom)
    ctx.closePath()
    ctx.fill()
  }
  ;(ctx as Partial<GpuContext>).setEmissive?.(true)
  ctx.restore()
}

/** How much of one kind of lamp's light falls on the car, 0..1: rises and falls as it passes through each pool */
function lampLightOnCar(kind: RoadsideSpriteKind, lamp: Lamp, chosen: (n: number) => RoadSegment | undefined, carSegment: number, worldX: number): number {
  const night = smoothstep01((nightLevel - 0.05) / 0.4)
  if (night <= 0) return 0
  let most = 0
  for (let n = Math.max(0, Math.ceil(carSegment - LAMP_REACH)); n <= carSegment + LAMP_REACH; n++) {
    const seg = chosen(n)
    if (seg?.zoneName !== lamp.zone) continue
    for (const item of seg.sprites) {
      if (item.kind !== kind) continue
      const along = (carSegment - n) / LAMP_REACH
      const across = seg.lateral + (Math.sign(item.offset) || 1) * LIGHT_POOL_AT - worldX
      most = Math.max(most, (1 - along * along) ** 2 * smoothstep01(1.35 - Math.abs(across) / 0.8))
    }
  }
  return most * night * 0.8
}

/** Street light at night: a pool of pink-white light on the road under its head */
function renderLightPool(ctx: DrawContext, seg: RoadSegment, offset: number, amber: boolean): void {
  const roadW = seg.p1.screen.w
  if (roadW < 4) return
  const side = Math.sign(offset) || 1
  const cx = seg.p1.screen.x + side * roadW * LIGHT_POOL_AT
  const cy = seg.p1.screen.y
  const rx = roadW * LIGHT_POOL_R
  const ry = Math.max(2, roadW * 0.09)
  const a = smoothstep01((nightLevel - 0.05) / 0.4) * 0.5 * wetBoost()
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  ctx.translate(cx, cy)
  ctx.scale(1, ry / rx)
  const pool = ctx.createRadialGradient(0, 0, 0, 0, 0, rx)
  pool.addColorStop(0, `rgba(${amber ? '255, 214, 150' : '255, 190, 225'}, ${a.toFixed(2)})`)
  pool.addColorStop(0.45, `rgba(${amber ? '255, 150, 50' : '255, 80, 160'}, ${(a * 0.45).toFixed(2)})`)
  pool.addColorStop(1, amber ? 'rgba(255, 120, 20, 0)' : 'rgba(255, 42, 133, 0)')
  ctx.fillStyle = pool
  ctx.fillRect(-rx, -rx, rx * 2, rx * 2)
  ctx.restore()
}

/** Brake lights, and the flashing indicator before and during a lane change */
function renderSignals(
  ctx: DrawContext,
  car: TrafficCar,
  a: { leftLight: { x: number; y: number; w: number; h: number }; rightLight: { x: number; y: number; w: number; h: number } },
  sx: number,
  top: number,
  kx: number,
  ky: number,
  w: number,
): void {
  const flash = car.signal !== 0 && (car.signalTime * 3.2) % 1 < 0.6
  for (const side of [-1, 1] as const) {
    const amber = flash && car.signal === side
    if (!amber && !car.braking) continue
    const l = side < 0 ? a.leftLight : a.rightLight
    const cx = sx + (l.x + l.w / 2) * kx
    const cy = top + (l.y + l.h / 2) * ky
    // Big enough to read from a long way back
    const lw = Math.max(3, l.w * kx * (amber ? 0.9 : 1))
    const lh = Math.max(3, l.h * ky)
    ctx.fillStyle = amber ? '#ffb52e' : '#ff3b46'
    ctx.fillRect(Math.round(cx - lw / 2), Math.round(cy - lh / 2), Math.round(lw), Math.round(lh))
    const r = Math.max(5, w * (amber ? 0.16 : 0.12))
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = amber ? 0.95 : 0.7
    ctx.drawImage(amber ? getAmberGlow() : getTailGlow(), cx - r, cy - r * 0.8, r * 2, r * 1.6)
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
  }
}

let amberGlowCanvas: HTMLCanvasElement | null = null
function getAmberGlow(): HTMLCanvasElement {
  if (amberGlowCanvas) return amberGlowCanvas
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')!
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  grad.addColorStop(0, 'rgba(255, 190, 60, 0.95)')
  grad.addColorStop(0.4, 'rgba(255, 140, 20, 0.4)')
  grad.addColorStop(1, 'rgba(255, 120, 0, 0)')
  g.fillStyle = grad
  g.fillRect(0, 0, 64, 64)
  amberGlowCanvas = c
  return c
}

/** Traffic tail lights & roof clearance markers at night, plus wet-road streaks */
function renderTrafficLights(
  ctx: DrawContext,
  lx0: number,
  ly0: number,
  lx1: number,
  ly1: number,
  groundY: number,
  w: number,
  h: number,
  isTall: boolean,
  roofLights?: ReadonlyArray<readonly [number, number]>,
): void {
  const halo = getTailGlow()
  ctx.globalCompositeOperation = 'lighter'
  const r = Math.max(2, w * (isTall ? 0.065 : 0.09))
  const streakH = isTall ? w * 0.45 : h * 0.9
  for (const [lx, ly] of [[lx0, ly0], [lx1, ly1]] as const) {
    ctx.globalAlpha = nightLevel * 0.75
    ctx.drawImage(halo, lx - r * 1.6, ly - r, r * 3.2, r * 2)
    if (weather.wet > 0.01) {
      // A long red streak down the road, broken up like a reflection in a wet surface
      ctx.globalAlpha = nightLevel * weather.wet * 0.55
      ctx.drawImage(halo, lx - r * 0.7, groundY - r * 0.2, r * 1.4, streakH)
    }
  }
  if (roofLights) {
    const mr = Math.max(1.5, w * 0.036)
    ctx.globalAlpha = nightLevel * 0.7
    for (const [mx, my] of roofLights) {
      ctx.drawImage(halo, mx - mr * 1.6, my - mr, mr * 3.2, mr * 2)
    }
  }
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}

let policeBlueGlowCanvas: HTMLCanvasElement | null = null
function getPoliceBlueGlow(): HTMLCanvasElement {
  if (policeBlueGlowCanvas) return policeBlueGlowCanvas
  const s = 64
  const c = document.createElement('canvas')
  c.width = s
  c.height = s
  const g = c.getContext('2d')!
  const grad = g.createRadialGradient(s / 2, s / 2, 1, s / 2, s / 2, s / 2)
  grad.addColorStop(0, 'rgba(235, 250, 255, 1)')
  grad.addColorStop(0.28, 'rgba(72, 178, 255, 0.85)')
  grad.addColorStop(0.65, 'rgba(24, 96, 255, 0.32)')
  grad.addColorStop(1, 'rgba(16, 64, 255, 0)')
  g.fillStyle = grad
  g.fillRect(0, 0, s, s)
  policeBlueGlowCanvas = c
  return c
}

/** Alternating red/blue Highway Patrol roof lightbar strobe (rapid pursuit flash + wet road reflections) */
function renderPoliceBeaconLights(
  ctx: DrawContext,
  redPt: readonly [number, number],
  bluePt: readonly [number, number],
  groundY: number,
  w: number,
  pursuit: boolean,
  phaseTime: number,
): void {
  const redHalo = getTailGlow()
  const blueHalo = getPoliceBlueGlow()
  const hz = pursuit ? 11.5 : 5.2
  const cycle = (phaseTime * hz) % 2
  const redOn = cycle < 1
  const pulse = 0.55 + 0.45 * Math.sin((cycle % 1) * Math.PI)
  const baseA = (pursuit ? 0.92 : 0.62) + nightLevel * 0.25
  const r = Math.max(2.5, w * (pursuit ? 0.14 : 0.1))

  ctx.globalCompositeOperation = 'lighter'
  ;(ctx as Partial<GpuContext>).setEmissive?.(pursuit ? 0.85 : 0.5)

  // Active beacon flares brightly while the off-side keeps a faint warm ember
  ctx.globalAlpha = clamp(baseA * (redOn ? pulse : 0.18), 0, 1)
  ctx.drawImage(redHalo, redPt[0] - r * 1.45, redPt[1] - r * 0.95, r * 2.9, r * 1.9)

  ctx.globalAlpha = clamp(baseA * (!redOn ? pulse : 0.18), 0, 1)
  ctx.drawImage(blueHalo, bluePt[0] - r * 1.45, bluePt[1] - r * 0.95, r * 2.9, r * 1.9)

  // Cast alternating red/blue light reflection onto wet midnight asphalt!
  if (nightLevel > 0.12 && weather.wet > 0.05) {
    const activeHalo = redOn ? redHalo : blueHalo
    const activeX = redOn ? redPt[0] : bluePt[0]
    ctx.globalAlpha = clamp(nightLevel * weather.wet * pulse * (pursuit ? 0.55 : 0.35), 0, 0.7)
    ctx.drawImage(activeHalo, activeX - w * 0.36, groundY - r * 0.35, w * 0.72, w * 0.28)
  }

  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
  ;(ctx as Partial<GpuContext>).setEmissive?.(true)
}

/** Desert: dust kicked up behind a car, puffs drifting out and fading */
function renderTrafficDust(ctx: DrawContext, x: number, groundY: number, w: number, car: TrafficCar, state: GameState): void {
  const seed = car.lane * 7.3 + car.z * 0.001
  for (let i = 0; i < 4; i++) {
    const phase = (state.time * 1.6 + i / 4 + seed) % 1
    const side = i % 2 === 0 ? -1 : 1
    const px = x + side * w * (0.28 + phase * 0.35)
    const py = groundY - w * (0.02 + phase * 0.12)
    const r = w * (0.12 + phase * 0.22)
    const a = weather.dust * (1 - phase) * 0.32
    const puff = ctx.createRadialGradient(px, py, 0, px, py, r)
    puff.addColorStop(0, `rgba(214, 178, 128, ${a.toFixed(2)})`)
    puff.addColorStop(1, 'rgba(214, 178, 128, 0)')
    ctx.fillStyle = puff
    ctx.fillRect(px - r, py - r, r * 2, r * 2)
  }
}

/**
 * Weather by zone, eased in and out as you drive between zones:
 * - heat: desert by day (heat shimmer in the final pass)
 * - dust: desert, behind traffic
 * - wet: the neon city zones at night (rain, wet road reflections)
 * - snow: Alpine Snow Pass (3D drifting snowflakes, crisp wintry haze & snowy tyre flurries)
 * - leaves: Autumn Roads (3D tumbling maple leaves & golden leaf wake behind the car)
 */
const weather = { heat: 0, dust: 0, wet: 0, snow: 0, leaves: 0 }
/** Zones by the name segments carry (see ZONES in track.ts) */
const DESERT_ZONES: ReadonlySet<string> = new Set(['DESERT HIGHWAY', 'VALLEY OF KINGS'])
const RAIN_ZONES: ReadonlySet<string> = new Set(['NEON CITY', 'MIDNIGHT EXPRESSWAY', 'NEON CAUSEWAY', 'MIDTOWN STRIP', 'NEON FORK'])
const SNOW_ZONES: ReadonlySet<string> = new Set(['ALPINE SNOW PASS'])
const AUTUMN_ZONES: ReadonlySet<string> = new Set(['AUTUMN ROADS'])
let weatherTime = 0
function updateWeather(zone: string, state: GameState): void {
  const dt = Math.min(0.1, Math.max(0, state.time - weatherTime))
  weatherTime = state.time
  const ease = (v: number, target: number): number => v + (target - v) * Math.min(1, dt * 0.8)
  const desert = DESERT_ZONES.has(zone) ? 1 : 0
  const snow = SNOW_ZONES.has(zone) ? 1 : 0
  const leaves = AUTUMN_ZONES.has(zone) ? 1 : 0
  weather.heat = ease(weather.heat, desert * (1 - nightLevel))
  weather.dust = ease(weather.dust, desert)
  weather.snow = ease(weather.snow, snow)
  weather.leaves = ease(weather.leaves, leaves)
  // Rain zones at night, or anywhere with U (forced rain)
  const zoneRain = RAIN_ZONES.has(zone) ? smoothstep01((nightLevel - 0.2) / 0.5) : 0
  weather.wet = ease(weather.wet, state.forceRain ? 1 : zoneRain)
  if (weather.heat < 0.005) weather.heat = 0
  if (weather.snow < 0.005) weather.snow = 0
  if (weather.leaves < 0.005) weather.leaves = 0
}
const smoothstep01 = (t: number): number => {
  const c = Math.min(1, Math.max(0, t))
  return c * c * (3 - 2 * c)
}

/**
 * Forest fog by distance: the farther something is, the more it fades into the mist.
 * `z` is distance ahead of the camera (Infinity = the backdrop).
 */
const FOG_RGB = [150, 196, 182] as const
const FOG_NEAR = 900
const FOG_FAR = 15000
const FOG_MAX = 0.85
function setDistanceFog(ctx: DrawContext, state: GameState, z: number): void {
  const gpu = ctx as Partial<GpuContext>
  if (!gpu.setFog) return
  const amount = state.fogMix > 0.01 && z > 0 ? state.fogMix * FOG_MAX * smoothstep01((z - FOG_NEAR) / (FOG_FAR - FOG_NEAR)) : 0
  // Everywhere else, a light haze of the horizon's colour on the far road and scenery
  // (aerial perspective), so distance reads as distance
  const haze = Number.isFinite(z) && z > 0 ? hazeMax * smoothstep01((z - hazeNear) / (HAZE_FAR - hazeNear)) : 0
  if (haze > amount) gpu.setFog(hazeRgb[0], hazeRgb[1], hazeRgb[2], haze)
  else gpu.setFog(FOG_RGB[0], FOG_RGB[1], FOG_RGB[2], amount)
}
/** Haze: from this far (world units) it builds up to HAZE_MAX at the draw limit */
const HAZE_NEAR = DRAW_DISTANCE * SEGMENT_LENGTH * 0.35
const HAZE_FAR = DRAW_DISTANCE * SEGMENT_LENGTH
const HAZE_MAX = 0.3
/** Rain: the haze turns to grey spray and mist, thicker and starting nearer */
const RAIN_HAZE_MAX = 0.62
const RAIN_HAZE_NEAR = DRAW_DISTANCE * SEGMENT_LENGTH * 0.12
/** Alpine snow: crisp pale glacier-white winter haze */
const SNOW_HAZE_MAX = 0.44
const SNOW_HAZE_NEAR = DRAW_DISTANCE * SEGMENT_LENGTH * 0.22
const SNOW_HAZE_RGB = [225, 240, 255] as const
/** This frame's haze strength and start (set in renderFrame) */
let hazeMax = HAZE_MAX
let hazeNear = HAZE_NEAR
/** The horizon colour this frame (the haze colour) */
const hazeRgb: [number, number, number] = [255, 136, 77]
/** Far scenery fades in over this many segments before the draw limit */
const SCENERY_FADE_SEGMENTS = 30
/** Opacity for the scenery being drawn (below 1 only near the draw limit) */
let sceneryAlpha = 1
/** Reads an 'rgb(r, g, b)' or '#rrggbb' colour into `out` */
function parseRgb(colour: string, out: [number, number, number]): void {
  if (colour[0] === '#') {
    out[0] = parseInt(colour.slice(1, 3), 16)
    out[1] = parseInt(colour.slice(3, 5), 16)
    out[2] = parseInt(colour.slice(5, 7), 16)
    return
  }
  const m = colour.match(/\d+/g)
  if (m && m.length >= 3) {
    out[0] = Number(m[0])
    out[1] = Number(m[1])
    out[2] = Number(m[2])
  }
}

/**
 * Rain you drive through: drops live in the space ahead of the camera (world units), fall,
 * and rush towards you at the car's speed. Each is drawn as a streak between where it is and
 * where it was a moment ago, through the same perspective as the road, so at speed they fan
 * out from the horizon and whip past the screen edges; stopped, they just fall. Splashes pop
 * on the road and the light turns a little gloomier. About 300 flat quads at full strength.
 */
const RAIN_DROPS = 300
const RAIN_SPLASHES = 40
/** Storm light: the scene dims towards this colour by up to RAIN_GLOOM */
const RAIN_GLOOM = 0.14
/** The volume the drops fill, relative to the camera (world units; the road is at -CAMERA_HEIGHT) */
const RAIN_X = 4200
const RAIN_TOP = 2600
const RAIN_NEAR = 260
const RAIN_FAR = 9000
/** How fast drops fall, and how much of the car's speed they rush past at (world units/s) */
const RAIN_FALL = 5200
const RAIN_RUSH = 0.55
/** Length of each streak: the drop's path over this long (seconds), like motion blur */
const RAIN_TRAIL = 0.03
const rainDrops: { x: number; y: number; z: number; v: number }[] = []
let rainTime = 0
const rainSample: RoadSample = { x: 0, y: 0, w: 0, clip: 0 }
function spawnDrop(d: { x: number; y: number; z: number; v: number }, anywhere: boolean): void {
  d.x = (Math.random() * 2 - 1) * RAIN_X
  d.z = anywhere ? RAIN_NEAR + Math.random() * (RAIN_FAR - RAIN_NEAR) : RAIN_FAR * (0.6 + Math.random() * 0.4)
  d.y = anywhere ? -CAMERA_HEIGHT + Math.random() * (RAIN_TOP + CAMERA_HEIGHT) : RAIN_TOP * Math.random()
  d.v = 0.8 + Math.random() * 0.4
}
function renderRain(
  ctx: DrawContext,
  state: GameState,
  roadAt: (n: number) => RoadSegment | undefined,
): void {
  const dt = Math.min(0.1, Math.max(0, state.time - rainTime))
  rainTime = state.time
  const wet = weather.wet
  if (wet < 0.02) return
  const gpu = ctx as Partial<GpuContext>
  // Overcast: everything a little darker and bluer while it rains
  setFill(ctx, 28, 36, 58, RAIN_GLOOM * wet)
  ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT)

  ctx.globalCompositeOperation = 'lighter'
  gpu.setEmissive?.(false)

  // Splashes: little crowns of spray that pop up on the road and fade
  for (let i = 0; i < Math.round(RAIN_SPLASHES * wet); i++) {
    const cycle = state.time * (2.2 + hash01(i * 1.7) * 1.4) + hash01(i * 9.1)
    const life = cycle % 1
    const seed = i * 13.7 + Math.floor(cycle) * 0.618
    const z = PLAYER_Z * 0.9 + hash01(seed) * 9000
    const s = sampleRoad(roadAt, z, rainSample)
    if (!s || s.y >= s.clip) continue
    const x = s.x + s.w * (hash01(seed + 3.3) * 2.2 - 1.1)
    const size = Math.max(1.2, s.w * 0.022)
    const rise = size * (0.4 + life)
    setFill(ctx, 190, 210, 255, (1 - life) * 0.28 * wet)
    fillStreak(ctx, x, s.y - rise, x - size * 0.7, s.y, 1)
    fillStreak(ctx, x, s.y - rise, x + size * 0.7, s.y, 1)
  }

  // Drops: move them, then draw each as its recent path in perspective
  while (rainDrops.length < RAIN_DROPS) {
    const d = { x: 0, y: 0, z: 0, v: 1 }
    spawnDrop(d, true)
    rainDrops.push(d)
  }
  const rush = state.speed * RAIN_RUSH
  // Steering slides the world sideways past the camera, drops included
  const side = state.lateralVelocity * ROAD_HALF_WIDTH
  const n = Math.round(RAIN_DROPS * wet)
  const half = SCREEN_WIDTH / 2
  const halfBase = BASE_SCREEN_WIDTH / 2
  const mid = SCREEN_HEIGHT / 2
  const hor = mid
  // Added light barely shows on a bright day scene, so the drops are stronger by day
  const daylightBoost = 1 + 1.4 * (1 - nightLevel)
  for (let i = 0; i < n; i++) {
    const d = rainDrops[i]
    const fall = RAIN_FALL * d.v
    d.z -= rush * dt
    d.y -= fall * dt
    d.x -= side * dt
    if (d.z < RAIN_NEAR || d.y < -CAMERA_HEIGHT || Math.abs(d.x) > RAIN_X) spawnDrop(d, d.z >= RAIN_NEAR)
    // Where it was RAIN_TRAIL ago (higher up and further away)
    const z0 = d.z + rush * RAIN_TRAIL
    const y0 = d.y + fall * RAIN_TRAIL
    const x0 = d.x + side * RAIN_TRAIL
    const k1 = CAMERA_DEPTH / d.z
    const k0 = CAMERA_DEPTH / z0
    const sx1 = half + k1 * d.x * halfBase
    const sy1 = hor - k1 * d.y * mid
    const sx0 = half + k0 * x0 * halfBase
    const sy0 = hor - k0 * y0 * mid
    // Nearer drops are thicker and brighter; far ones are faint specks
    const near = clamp(1 - d.z / RAIN_FAR, 0, 1)
    setFill(ctx, 180, 205, 255, (0.06 + 0.3 * near * near) * daylightBoost * wet)
    fillSegment(ctx, sx0, sy0, sx1, sy1, 0.6 + 1.6 * near * near)
  }
  gpu.setEmissive?.(true)
  ctx.globalCompositeOperation = 'source-over'
}

/**
 * Alpine snowfall you drive through: 3D snowflakes drift lazily across the pass with
 * sinusoidal mountain wind gusts and rush past the windscreen in true pinhole perspective
 * as you tear through the snow at speed.
 */
const SNOW_FLAKES = 320
const SNOW_X = 4600
const SNOW_TOP = 2800
const SNOW_NEAR = 240
const SNOW_FAR = 9600
const SNOW_FALL = 980
const SNOW_RUSH = 0.36
interface SnowFlake {
  x: number
  y: number
  z: number
  v: number
  phase: number
  size: number
}
const snowFlakes: SnowFlake[] = []
let snowTime = 0
function spawnSnowFlake(f: SnowFlake, anywhere: boolean): void {
  f.x = (Math.random() * 2 - 1) * SNOW_X
  f.z = anywhere ? SNOW_NEAR + Math.random() * (SNOW_FAR - SNOW_NEAR) : SNOW_FAR * (0.65 + Math.random() * 0.35)
  f.y = anywhere ? -CAMERA_HEIGHT + Math.random() * (SNOW_TOP + CAMERA_HEIGHT) : SNOW_TOP * (0.3 + Math.random() * 0.7)
  f.v = 0.7 + Math.random() * 0.6
  f.phase = Math.random() * Math.PI * 2
  f.size = 0.75 + Math.random() * 0.85
}
function renderSnow(ctx: DrawContext, state: GameState): void {
  const dt = Math.min(0.1, Math.max(0, state.time - snowTime))
  snowTime = state.time
  const snow = weather.snow
  if (snow < 0.02) return
  const gpu = ctx as Partial<GpuContext>

  // Subtle crisp arctic sheen across the upper sky & frame
  setFill(ctx, 215, 236, 255, 0.06 * snow)
  ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT)

  while (snowFlakes.length < SNOW_FLAKES) {
    const f: SnowFlake = { x: 0, y: 0, z: 0, v: 1, phase: 0, size: 1 }
    spawnSnowFlake(f, true)
    snowFlakes.push(f)
  }

  const rush = state.speed * SNOW_RUSH
  const side = state.lateralVelocity * ROAD_HALF_WIDTH
  const gust = Math.sin(state.time * 0.65) * 420
  const count = Math.round(SNOW_FLAKES * snow)
  const half = SCREEN_WIDTH / 2
  const halfBase = BASE_SCREEN_WIDTH / 2
  const mid = SCREEN_HEIGHT / 2
  const hor = mid

  ctx.globalCompositeOperation = 'source-over'
  gpu.setEmissive?.(false)
  for (let i = 0; i < count; i++) {
    const f = snowFlakes[i]
    const flutter = Math.sin(state.time * (1.8 + f.v) + f.phase) * 320 + gust
    f.z -= rush * dt
    f.y -= SNOW_FALL * f.v * dt
    f.x += (flutter - side) * dt
    if (f.z < SNOW_NEAR || f.y < -CAMERA_HEIGHT || Math.abs(f.x) > SNOW_X) {
      spawnSnowFlake(f, f.z >= SNOW_NEAR)
    }
    const k = CAMERA_DEPTH / f.z
    const sx = half + k * f.x * halfBase
    const sy = hor - k * f.y * mid
    if (sx < -12 || sx > SCREEN_WIDTH + 12 || sy < -12 || sy > SCREEN_HEIGHT + 12) continue
    const near = clamp(1 - f.z / SNOW_FAR, 0, 1)
    const r = (1.1 + 4.4 * near * near) * f.size
    const alpha = (0.28 + 0.64 * near) * snow
    // Crisp glacier-white flake with soft icy-blue halo for nearer flakes
    if (near > 0.45) {
      setFill(ctx, 190, 228, 255, alpha * 0.35)
      ctx.fillRect(sx - r * 0.85, sy - r * 0.85, r * 1.7, r * 1.7)
    }
    setFill(ctx, 248, 252, 255, alpha)
    ctx.fillRect(sx - r * 0.5, sy - r * 0.5, r, r)
  }
  gpu.setEmissive?.(true)
}

/**
 * Autumn Roads falling leaves: 3D crimson, tangerine, and gold maple leaves flutter and
 * tumble across the highway in swirling crosswinds, rushing past the windscreen at speed.
 */
const AUTUMN_LEAVES = 220
const LEAF_X = 4600
const LEAF_TOP = 2600
const LEAF_NEAR = 240
const LEAF_FAR = 9200
const LEAF_FALL = 680
const LEAF_RUSH = 0.34
const LEAF_PALETTE: ReadonlyArray<readonly [number, number, number]> = [
  [235, 58, 38],   // fiery crimson
  [255, 124, 30],  // vibrant tangerine
  [255, 198, 52],  // sunlit maple gold
  [202, 52, 40],   // deep russet red
]
interface AutumnLeaf {
  x: number
  y: number
  z: number
  v: number
  phase: number
  spin: number
  size: number
  colorIdx: number
}
const autumnLeaves: AutumnLeaf[] = []
let leafTime = 0
function spawnAutumnLeaf(l: AutumnLeaf, anywhere: boolean): void {
  l.x = (Math.random() * 2 - 1) * LEAF_X
  l.z = anywhere ? LEAF_NEAR + Math.random() * (LEAF_FAR - LEAF_NEAR) : LEAF_FAR * (0.62 + Math.random() * 0.38)
  l.y = anywhere ? -CAMERA_HEIGHT + Math.random() * (LEAF_TOP + CAMERA_HEIGHT) : LEAF_TOP * (0.25 + Math.random() * 0.75)
  l.v = 0.72 + Math.random() * 0.58
  l.phase = Math.random() * Math.PI * 2
  l.spin = (Math.random() < 0.5 ? -1 : 1) * (2.6 + Math.random() * 3.4)
  l.size = 0.8 + Math.random() * 0.75
  l.colorIdx = Math.floor(Math.random() * LEAF_PALETTE.length)
}
function renderLeaves(ctx: DrawContext, state: GameState): void {
  const dt = Math.min(0.1, Math.max(0, state.time - leafTime))
  leafTime = state.time
  const leaves = weather.leaves
  if (leaves < 0.02) return
  const gpu = ctx as Partial<GpuContext>

  while (autumnLeaves.length < AUTUMN_LEAVES) {
    const l: AutumnLeaf = { x: 0, y: 0, z: 0, v: 1, phase: 0, spin: 3, size: 1, colorIdx: 0 }
    spawnAutumnLeaf(l, true)
    autumnLeaves.push(l)
  }

  const rush = state.speed * LEAF_RUSH
  const side = state.lateralVelocity * ROAD_HALF_WIDTH
  const gust = Math.sin(state.time * 0.52) * 520 + Math.cos(state.time * 1.15) * 180
  const count = Math.round(AUTUMN_LEAVES * leaves)
  const half = SCREEN_WIDTH / 2
  const halfBase = BASE_SCREEN_WIDTH / 2
  const mid = SCREEN_HEIGHT / 2
  const hor = mid

  ctx.globalCompositeOperation = 'source-over'
  gpu.setEmissive?.(false)
  for (let i = 0; i < count; i++) {
    const l = autumnLeaves[i]
    const sway = Math.sin(state.time * (1.7 + l.v) + l.phase) * 460 + gust
    const lift = Math.cos(state.time * 2.3 + l.phase) * 160
    l.z -= rush * dt
    l.y -= (LEAF_FALL * l.v - lift) * dt
    l.x += (sway - side) * dt
    if (l.z < LEAF_NEAR || l.y < -CAMERA_HEIGHT || Math.abs(l.x) > LEAF_X) {
      spawnAutumnLeaf(l, l.z >= LEAF_NEAR)
    }
    const k = CAMERA_DEPTH / l.z
    const sx = half + k * l.x * halfBase
    const sy = hor - k * l.y * mid
    if (sx < -16 || sx > SCREEN_WIDTH + 16 || sy < -16 || sy > SCREEN_HEIGHT + 16) continue

    const near = clamp(1 - l.z / LEAF_FAR, 0, 1)
    const len = (2.6 + 9.2 * near * near) * l.size
    const rot = state.time * l.spin + l.phase
    // Tumbling 3D foreshortening: leaf visibly flips flat-on and edge-on as it spins
    const flip = 0.35 + 0.65 * Math.abs(Math.sin(rot * 0.72 + l.phase))
    const dx = Math.cos(rot) * len * 0.5
    const dy = Math.sin(rot) * len * 0.5
    const width = Math.max(1.2, len * 0.56 * flip)
    const [cr, cg, cb] = LEAF_PALETTE[l.colorIdx]
    const alpha = (0.36 + 0.62 * near) * leaves
    // Warm sunlit glint on flat-on faces
    const glint = flip > 0.8 ? 28 : 0
    setFill(ctx, Math.min(255, cr + glint), Math.min(255, cg + glint), Math.min(255, cb + glint * 0.4), alpha)
    fillSegment(ctx, sx - dx, sy - dy, sx + dx, sy + dy, width)
  }
  gpu.setEmissive?.(true)
}

/** A line of any angle as a filled quad, `width` across */
function fillSegment(ctx: DrawContext, x0: number, y0: number, x1: number, y1: number, width: number): void {
  const dx = x1 - x0
  const dy = y1 - y0
  const len = Math.hypot(dx, dy)
  if (len < 0.01) return
  const nx = (-dy / len) * width * 0.5
  const ny = (dx / len) * width * 0.5
  const gpu = ctx as Partial<GpuContext>
  if (gpu.fillQuad) {
    gpu.fillQuad(x0 + nx, y0 + ny, x1 + nx, y1 + ny, x1 - nx, y1 - ny, x0 - nx, y0 - ny)
    return
  }
  ctx.beginPath()
  ctx.moveTo(x0 + nx, y0 + ny)
  ctx.lineTo(x1 + nx, y1 + ny)
  ctx.lineTo(x1 - nx, y1 - ny)
  ctx.lineTo(x0 - nx, y0 - ny)
  ctx.closePath()
  ctx.fill()
}

/** A thin line as a filled quad (cheap on the GPU context) */
function fillStreak(ctx: DrawContext, x0: number, y0: number, x1: number, y1: number, width: number): void {
  const gpu = ctx as Partial<GpuContext>
  const hw = width / 2
  if (gpu.fillQuad) {
    gpu.fillQuad(x0 - hw, y0, x0 + hw, y0, x1 + hw, y1, x1 - hw, y1)
    return
  }
  ctx.fillRect(x0 - hw, y0, width, y1 - y0)
}

/** Wet road at night: a soft sheen of the sky's neon glow on the far road */
function renderWetSheen(ctx: DrawContext, roadAt: (n: number) => RoadSegment | undefined): void {
  const wet = weather.wet
  if (wet < 0.02) return
  ctx.globalCompositeOperation = 'lighter'
  const gpu = ctx as Partial<GpuContext>
  gpu.setEmissive?.(false)
  for (let k = 0; k < 6; k++) {
    const z0 = 3000 + k * 4000
    setFill(ctx, 120, 60, 170, wet * 0.05 * (1 - k / 7))
    fillRoadBand(ctx, roadAt, z0, z0 + 4000, 0.95)
  }
  gpu.setEmissive?.(true)
  ctx.globalCompositeOperation = 'source-over'
}

/**
 * Night: one big, soft pool of warm light on the road ahead from the car's headlights. It's
 * a circle on the road (drawn in perspective, so an ellipse on screen) made of nested,
 * slightly smaller circles added on top of each other, so it's brightest in the middle and
 * feathers out at the rim. It follows the road's curve and the car's sideways position.
 */
const HEADLIGHT_STEPS = 36
const HEADLIGHT_LAYERS = 12
/** How far down from the top of the car sprite the light starts (0..1 of its height) */
const HEADLIGHT_START_DOWN = 0.55
/** The pool of light: a circle on the road this big (radius, world units; scaled for the wider road) */
const HEADLIGHT_POOL_R = 2150
/**
 * Where its centre sits past the start (share of the radius). Just under 1, so at the car the
 * circle is only about the car's width: the car hides the join and the pool opens out ahead.
 */
const HEADLIGHT_POOL_AHEAD = 0.96
/** Half-width of a circle of radius `r` centred at depth `zc`, at depth `z` (road half-widths) */
const circleHalf = (r: number, zc: number, z: number): number =>
  Math.sqrt(Math.max(0, r * r - (z - zc) * (z - zc))) / ROAD_HALF_WIDTH
/**
 * Depth ahead of the camera at which the visible road crosses screen row `y`, so a beam can
 * start exactly level with the car on hills as well as on the flat. Falls back to the flat-road
 * formula when the road doesn't reach that row (e.g. on a crest right in front of the car).
 */
function roadDepthAtScreenY(roadAt: (n: number) => RoadSegment | undefined, y: number): number {
  for (let n = 0; n < DRAW_DISTANCE; n++) {
    const seg = roadAt(n)
    if (!seg) break
    const z1 = seg.p1.camera.z
    const z2 = seg.p2.camera.z
    if (z1 <= CAMERA_DEPTH || z2 <= z1) continue
    const y1 = seg.p1.screen.y
    const y2 = seg.p2.screen.y
    if (y1 >= y && y2 < y) return lerp(z1, z2, (y1 - y) / (y1 - y2))
    // Already past the row: the road nearest us is above it
    if (y1 < y) break
  }
  return (CAMERA_DEPTH * CAMERA_HEIGHT * (SCREEN_HEIGHT / 2)) / Math.max(1, y - SCREEN_HEIGHT / 2)
}

/** This frame's headlight pool, shared with the night grade so it can lift the dark there */
const beamPool = { on: false, night: 0, near: 0, far: 0, from: 0, centre: 0, zc: 0 }

/** Share of the night grade removed at the heart of the headlight pool */
const BEAM_REVEAL = 0.75
/** Soft spill outside the beams' edges (road half-widths) */
const BEAM_POOL_MARGIN = 0.15
/** Feathering: nested strips from the pool's edge to its middle */
const BEAM_POOL_LAYERS = 10
const BEAM_POOL_STEPS = 24
const poolRows = Array.from({ length: BEAM_POOL_STEPS + 1 }, () => ({ y: 0, x: 0, w: 0, t: 0, lift: 0 }))
const poolSample: RoadSample = { x: 0, y: 0, w: 0, clip: 0 }

/**
 * The day/night colour grade. On the GPU it darkens solid things only (see gradeScene), so
 * anything added as light (lamps, neon, windows, stars, the moon's halo, headlights) keeps
 * its full brightness. At night the headlights carve a pool out of the grade: it is drawn in
 * strips that get lighter towards the beams, so the road ahead of the car shows through.
 * The strips tile the screen exactly, about 400 flat quads into a quarter-size map.
 */
function renderColourGrade(
  ctx: DrawContext,
  atmosphere: Atmosphere,
  roadAt: (n: number) => RoadSegment | undefined,
): void {
  const a = atmosphere.tintRgba[3]
  if (a <= 0.001) return
  const gpu = ctx as Partial<GpuContext>
  // GPU: the grade darkens solid things only, so lights keep their full brightness
  if (gpu.gradeScene) gpu.gradeScene(() => drawGradeMap(ctx, atmosphere, roadAt, true), a)
  else drawGradeMap(ctx, atmosphere, roadAt, false)
}

/** The grade: flat, with the headlight pool carved out of it where the GPU can draw quads */
function drawGradeMap(
  ctx: DrawContext,
  atmosphere: Atmosphere,
  roadAt: (n: number) => RoadSegment | undefined,
  pool: boolean,
): void {
  const [r, g, b, a] = atmosphere.tintRgba
  setFill(ctx, r, g, b, a)
  const gpu = ctx as Partial<GpuContext>
  if (!pool || !beamPool.on || !gpu.fillQuad) {
    ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT)
    return
  }
  // Rows up the screen from the car's roof to the end of the beams, while the road keeps rising
  const { near, far, from } = beamPool
  let count = 0
  for (let k = 0; k <= BEAM_POOL_STEPS; k++) {
    const u = k / BEAM_POOL_STEPS
    const z = from + u * (far - from)
    const s = sampleRoad(roadAt, Math.max(z, ROAD_WAVE_NEAREST), poolSample)
    if (!s) break
    const y = Math.min(s.y, s.clip)
    if (count > 0 && y > poolRows[count - 1].y - 0.5) break
    const t = (z - near) / (far - near)
    const row = poolRows[count++]
    row.y = y
    row.x = s.x + s.w * beamPool.centre
    row.w = s.w * (circleHalf(HEADLIGHT_POOL_R, beamPool.zc, z) + BEAM_POOL_MARGIN)
    row.t = t
    // Eases in from the roof line, brightest just ahead of the car, gone by the end of the beams
    row.lift = BEAM_REVEAL * beamPool.night * smoothstep01(u / 0.12) * Math.pow(1 - u, 1.2)
  }
  if (count < 2) {
    ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT)
    return
  }
  // Full grade below the pool (the car and the road under it) and above it
  ctx.fillRect(0, poolRows[0].y, SCREEN_WIDTH, SCREEN_HEIGHT - poolRows[0].y)
  ctx.fillRect(0, 0, SCREEN_WIDTH, poolRows[count - 1].y)
  const L = BEAM_POOL_LAYERS
  for (let k = 0; k < count - 1; k++) {
    const lo = poolRows[k]
    const hi = poolRows[k + 1]
    const lift = (lo.lift + hi.lift) / 2
    // Outside the pool on each side: the full grade
    setFill(ctx, r, g, b, a)
    gpu.fillQuad(0, lo.y, lo.x - lo.w, lo.y, hi.x - hi.w, hi.y, 0, hi.y)
    gpu.fillQuad(lo.x + lo.w, lo.y, SCREEN_WIDTH, lo.y, SCREEN_WIDTH, hi.y, hi.x + hi.w, hi.y)
    // Nested strips, lighter towards the middle
    for (let j = 0; j < L; j++) {
      setFill(ctx, r, g, b, a * (1 - lift * smoothstep01((j + 1) / L)))
      const fo = 1 - j / L
      const fi = 1 - (j + 1) / L
      if (j === L - 1) {
        gpu.fillQuad(lo.x - lo.w * fo, lo.y, lo.x + lo.w * fo, lo.y, hi.x + hi.w * fo, hi.y, hi.x - hi.w * fo, hi.y)
      } else {
        gpu.fillQuad(lo.x - lo.w * fo, lo.y, lo.x - lo.w * fi, lo.y, hi.x - hi.w * fi, hi.y, hi.x - hi.w * fo, hi.y)
        gpu.fillQuad(lo.x + lo.w * fi, lo.y, lo.x + lo.w * fo, lo.y, hi.x + hi.w * fo, hi.y, hi.x + hi.w * fi, hi.y)
      }
    }
  }
}

function renderHeadlights(
  ctx: DrawContext,
  state: GameState,
  roadAt: (n: number) => RoadSegment | undefined,
  sprites: SpriteAtlas,
  slope: number,
): void {
  beamPool.on = false
  const night = smoothstep01((nightLevel - 0.15) / 0.5)
  if (
    night < 0.02 ||
    state.phase === 'select' ||
    state.phase === 'menu' ||
    state.phase === 'courseSelect' ||
    state.phase === 'options' ||
    state.phase === 'carSelect'
  )
    return
  ctx.globalCompositeOperation = 'lighter'
  // The beams leave the car's nose. Seen from behind that is hidden under the roof line, so
  // start them where the road meets a point just inside the top of the car sprite, at the
  // lamps' sideways position on the car. The car is drawn after, so it covers the join.
  const car = sprites.car.frames[0][0]
  const place = playerCarPlacement(state.visualYaw, state.driftDepth, car.width, car.height)
  const carH = place.h
  // Same top edge the car is drawn at (including its bounce and hill tilt), so the beams ride with it
  const carTop = place.groundY + playerCarBob(state, slope)
  const near = roadDepthAtScreenY(roadAt, carTop + carH * HEADLIGHT_START_DOWN)
  const zc = near + HEADLIGHT_POOL_R * HEADLIGHT_POOL_AHEAD
  const far = zc + HEADLIGHT_POOL_R
  // Lock the pool to the car on screen (it shifts sideways when drifting) rather than to the
  // road's centre line: work out where the car sits on the road at that distance, and keep
  // that offset from there on so the pool then follows the road's curve
  const start = sampleRoad(roadAt, near, bandNear)
  if (!start) {
    ctx.globalCompositeOperation = 'source-over'
    return
  }
  const carCentreX = place.x + place.w / 2
  const centreOffset = (carCentreX - start.x) / start.w
  // Where the night grade is lifted (see renderColourGrade): from the car's roof line out
  beamPool.on = true
  beamPool.night = night
  beamPool.near = near
  beamPool.far = far
  beamPool.from = Math.max(near, roadDepthAtScreenY(roadAt, carTop))
  beamPool.centre = centreOffset
  beamPool.zc = zc
  // Nested circles, each a little smaller, added on top of each other: soft at the rim and
  // brightest in the middle. A little brighter nearer the car.
  for (let j = 0; j < HEADLIGHT_LAYERS; j++) {
    const r = HEADLIGHT_POOL_R * (1 - (j / HEADLIGHT_LAYERS) * 0.85)
    const z0 = Math.max(near, zc - r)
    const z1 = zc + r
    for (let k = 0; k < HEADLIGHT_STEPS; k++) {
      const za = z0 + ((z1 - z0) * k) / HEADLIGHT_STEPS
      const zb = z0 + ((z1 - z0) * (k + 1)) / HEADLIGHT_STEPS
      const fade = 1 - 0.55 * clamp(((za + zb) / 2 - near) / (far - near), 0, 1)
      setFill(ctx, 255, 236, 196, night * 0.022 * fade * wetBoost())
      fillRoadSpan(ctx, roadAt, za, zb, circleHalf(r, zc, za), circleHalf(r, zc, zb), centreOffset)
    }
  }
  ctx.globalCompositeOperation = 'source-over'
}
/** Wet roads reflect more light */
const wetBoost = (): number => 1 + weather.wet * 0.6

/**
 * Beat bounce for roadside scenery: sprites stretch up from the ground on each beat. It is
 * subtle at the start of a race and grows with the boost tier and race progress, peaking in
 * HYPER mode near the finish. Sides take turns leading (left on
 * even beats, right on odd) for a bit of rhythm.
 * Just a size change on the existing draw, so it costs nothing extra.
 */
const BEAT_PROP_STRETCH = 0.3
const BEAT_PROP_WIDEN = 0.1
/** Scenery bounce strength by boost tier (GROOVE, SUPER, ULTRA, HYPER) at the end of the race */
const BEAT_PROP_TIER_ENERGY = [0.3, 0.5, 0.75, 1] as const
/** Share of the strength present at the start of the race: the rest ramps in with progress */
const BEAT_PROP_START_ENERGY = 0.15
/** How strongly the bounce is held back early on (higher = more of it saved for the end) */
const BEAT_PROP_PROGRESS_CURVE = 2.5
/** 0..1: how hard the roadside scenery bounces. Subtle early on, energetic with tier and towards the finish */
const sceneryBounceEnergy = (state: GameState): number => {
  const tier =
    BEAT_PROP_TIER_ENERGY[
      Math.min(state.boostTier, BEAT_PROP_TIER_ENERGY.length - 1)
    ]
  const late = Math.pow(
    clamp(state.skyProgress, 0, 1),
    BEAT_PROP_PROGRESS_CURVE,
  )
  return tier * (BEAT_PROP_START_ENERGY + (1 - BEAT_PROP_START_ENERGY) * late)
}
const BEAT_PROP_OFFBEAT_SIDE = 0.45
/** Overhead signs and banners stay still so they remain readable */
const STATIC_PROPS: ReadonlySet<string> = new Set([
  ...LANDMARK_KINDS,
  ...GATE_KINDS,
  'forkGantry',
  'forkGantryForest',
  'forkGantryBeach',
  'forkGantryShore',
  'forkGantryRuins',
  'forkGantryWoods',
  'forkGantryNeon',
  'startBanner',
  'finishBanner',
  'expresswayGantry',
])

// Heights and lateral offsets in bridge sprite pixels, measured from bottom centre.
// The main cables sag between the 404px tower saddles. The hangers meet the same curve.
function cableHeight(step: number): number {
  const t = 2 * step / BRIDGE_LENGTH - 1
  return 116 + 288 * t * t
}

function renderBridgeCables(ctx: DrawContext, seg: RoadSegment, step: number): void {
  if (step >= BRIDGE_LENGTH) return
  const a = seg.p1.screen, b = seg.p2.screen
  const sa = a.scale * SPRITE_WORLD_SCALE * BRIDGE_SCALE, sb = b.scale * SPRITE_WORLD_SCALE * BRIDGE_SCALE
  const ay = a.y - cableHeight(step) * sa, by = b.y - cableHeight(step + 1) * sb
  if (Math.min(ay, by) >= seg.clip || Math.max(ay, by) < -12) return
  ctx.save()
  ctx.globalAlpha = sceneryAlpha
  ctx.strokeStyle = '#f49a6d'
  ctx.lineWidth = Math.max(0.8, (sa + sb) * 1.7)
  for (const side of [-228, 228]) {
    const ax = a.x + side * sa, bx = b.x + side * sb
    // Clip the sloping cable at the same hill crest as its tower sprite.
    const cut = ay === by ? 0 : clamp((seg.clip - ay) / (by - ay), 0, 1)
    ctx.beginPath()
    ctx.moveTo(ay > seg.clip ? lerp(ax, bx, cut) : ax, Math.min(ay, seg.clip))
    ctx.lineTo(by > seg.clip ? lerp(ax, bx, cut) : bx, Math.min(by, seg.clip))
    ctx.stroke()
  }
  ctx.restore()
}

/** Stage 1 palm-lined zones that receive sunlit volumetric light shafts between trees */
const STAGE_ONE_SHAFT_ZONES: ReadonlySet<string> = new Set([
  'OCEAN DRIVE',
  'SUNSET PROMENADE',
  'PALM CANOPY',
])

let dayShaftCanvas: HTMLCanvasElement | null = null
let sunsetShaftCanvas: HTMLCanvasElement | null = null
let hyperShaftCanvas: HTMLCanvasElement | null = null
let roadSunPoolCanvas: HTMLCanvasElement | null = null
let sunGlintCanvas: HTMLCanvasElement | null = null
let carSheenCanvas: HTMLCanvasElement | null = null

/** Per-frame tracker for blasting through a Stage 1 light shaft */
let frameShaftPass = 0
let frameShaftSide = 1
let shaftFlashLevel = 0
let shaftFlashPhase = 0
let lastShaftFlashTime = 0

/**
 * Cached 128×256 crisp arcade sunbeam shaft texture: sharp trapezoidal primary shaft
 * with blazing inner core + crisp parallel frond-sliver ray and subtle outer glow.
 */
function getLightShaftSprite(variant: 'day' | 'sunset' | 'hyper'): HTMLCanvasElement {
  if (variant === 'day' && dayShaftCanvas) return dayShaftCanvas
  if (variant === 'sunset' && sunsetShaftCanvas) return sunsetShaftCanvas
  if (variant === 'hyper' && hyperShaftCanvas) return hyperShaftCanvas

  const w = 128
  const h = 256
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')!
  const img = g.createImageData(w, h)
  const d = img.data

  const edgeR = 255
  const edgeG = variant === 'hyper' ? 158 : variant === 'sunset' ? 190 : 236
  const edgeB = variant === 'hyper' ? 216 : variant === 'sunset' ? 104 : 168
  const coreR = 255
  const coreG = variant === 'hyper' ? 244 : variant === 'sunset' ? 244 : 254
  const coreB = variant === 'hyper' ? 236 : variant === 'sunset' ? 212 : 234

  for (let y = 0; y < h; y++) {
    const v = y / (h - 1)
    // Emerges cleanly from inside the palm canopy and terminates right at the roadside tarmac
    const vIn = smoothstep01(v / 0.1)
    const vOut = Math.pow(smoothstep01((1 - v) / 0.22), 0.9) * lerp(1, 0.58, v)
    const vFade = vIn * vOut
    // Crisp tight sunbeam fanning gently from the canopy gap down to the verge
    const halfW = lerp(0.18, 0.42, v)
    for (let x = 0; x < w; x++) {
      const u = (x / (w - 1) - 0.5) / halfW
      if (Math.abs(u) >= 1.25) continue

      // 1. Primary sharp-edged trapezoidal sunbeam shaft
      const mainEdge = smoothstep01((0.36 - Math.abs(u + 0.18)) / 0.075)
      const mainCore = Math.exp(-Math.pow((u + 0.18) / 0.16, 2))
      const mainBeam = mainEdge * (0.64 + 0.36 * mainCore)

      // 2. Razor-clean parallel sliver ray separated by a crisp frond gap
      const sliverEdge = smoothstep01((0.14 - Math.abs(u - 0.46)) / 0.055)
      const sliverBeam = sliverEdge * 0.72

      // 3. Subtle outer volumetric aura so the crisp rays sit naturally in the air
      const aura = Math.exp(-u * u * 4.2) * 0.22

      const beam = clamp(Math.max(mainBeam, sliverBeam) + aura * (1 - mainEdge * 0.5), 0, 1)
      const a = clamp(vFade * beam, 0, 1)
      if (a <= 0.002) continue

      // Hot white-gold inner core transitioning to golden/synthwave outer beam
      const hot = clamp(mainEdge * mainCore * 0.85 + sliverEdge * 0.45, 0, 1)
      const idx = (y * w + x) * 4
      d[idx] = Math.round(lerp(edgeR, coreR, hot))
      d[idx + 1] = Math.round(lerp(edgeG, coreG, hot))
      d[idx + 2] = Math.round(lerp(edgeB, coreB, hot))
      d[idx + 3] = Math.round(a * 255)
    }
  }
  g.putImageData(img, 0, 0)
  if (variant === 'day') dayShaftCanvas = c
  else if (variant === 'sunset') sunsetShaftCanvas = c
  else hyperShaftCanvas = c
  return c
}

/** Crisp angled dual-stripe tarmac sun-band where a light shaft slices across the asphalt */
function getRoadSunPoolSprite(): HTMLCanvasElement {
  if (roadSunPoolCanvas) return roadSunPoolCanvas
  const w = 160
  const h = 36
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')!

  // Primary crisp golden road band
  const g1 = g.createLinearGradient(0, 0, w, 0)
  g1.addColorStop(0, 'rgba(255, 224, 148, 0)')
  g1.addColorStop(0.16, 'rgba(255, 240, 188, 0.72)')
  g1.addColorStop(0.42, 'rgba(255, 252, 228, 0.94)')
  g1.addColorStop(0.58, 'rgba(255, 232, 168, 0.55)')
  g1.addColorStop(0.66, 'rgba(255, 224, 148, 0.06)')
  g1.addColorStop(0.74, 'rgba(255, 248, 214, 0.75)')
  g1.addColorStop(0.84, 'rgba(255, 236, 176, 0.58)')
  g1.addColorStop(1, 'rgba(255, 224, 148, 0)')
  g.fillStyle = g1
  g.beginPath()
  g.moveTo(16, h * 0.18)
  g.lineTo(w - 4, h * 0.18)
  g.lineTo(w - 18, h * 0.84)
  g.lineTo(2, h * 0.84)
  g.closePath()
  g.fill()

  // Soft vertical edge feather so the band sits cleanly on the asphalt
  g.globalCompositeOperation = 'destination-in'
  const vg = g.createLinearGradient(0, 0, 0, h)
  vg.addColorStop(0, 'rgba(255,255,255,0)')
  vg.addColorStop(0.26, 'rgba(255,255,255,1)')
  vg.addColorStop(0.74, 'rgba(255,255,255,1)')
  vg.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = vg
  g.fillRect(0, 0, w, h)
  roadSunPoolCanvas = c
  return c
}

/** Crisp horizontal anamorphic sun-glint star sprite for Stage 1 shaft blast-throughs */
function getSunGlintSprite(): HTMLCanvasElement {
  if (sunGlintCanvas) return sunGlintCanvas
  const w = 256
  const h = 96
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')!
  const cx = w / 2
  const cy = h / 2

  // Razor-thin horizontal arcade anamorphic streak
  const streak = g.createLinearGradient(0, cy, w, cy)
  streak.addColorStop(0, 'rgba(255, 220, 150, 0)')
  streak.addColorStop(0.32, 'rgba(255, 236, 186, 0.35)')
  streak.addColorStop(0.5, 'rgba(255, 255, 245, 0.95)')
  streak.addColorStop(0.68, 'rgba(255, 236, 186, 0.35)')
  streak.addColorStop(1, 'rgba(255, 220, 150, 0)')
  g.fillStyle = streak
  g.fillRect(0, cy - 2, w, 4)

  // Warm central sun-glint bloom dot
  const orb = g.createRadialGradient(cx, cy, 1, cx, cy, h * 0.48)
  orb.addColorStop(0, 'rgba(255, 255, 245, 0.95)')
  orb.addColorStop(0.25, 'rgba(255, 236, 180, 0.48)')
  orb.addColorStop(0.6, 'rgba(255, 198, 120, 0.12)')
  orb.addColorStop(1, 'rgba(255, 180, 100, 0)')
  g.fillStyle = orb
  g.fillRect(cx - h * 0.5, 0, h, h)

  sunGlintCanvas = c
  return c
}

/** Cached soft-feathered golden-white specular slash for sweeping across the car */
function getCarSheenSprite(): HTMLCanvasElement {
  if (carSheenCanvas) return carSheenCanvas
  const w = 64
  const h = 128
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')!
  const grad = g.createLinearGradient(0, 0, w, 0)
  grad.addColorStop(0, 'rgba(255, 232, 168, 0)')
  grad.addColorStop(0.32, 'rgba(255, 244, 206, 0.45)')
  grad.addColorStop(0.5, 'rgba(255, 255, 244, 1)')
  grad.addColorStop(0.68, 'rgba(255, 244, 206, 0.45)')
  grad.addColorStop(1, 'rgba(255, 232, 168, 0)')
  g.fillStyle = grad
  g.fillRect(0, 0, w, h)
  g.globalCompositeOperation = 'destination-in'
  const vg = g.createLinearGradient(0, 0, 0, h)
  vg.addColorStop(0, 'rgba(255,255,255,0)')
  vg.addColorStop(0.24, 'rgba(255,255,255,1)')
  vg.addColorStop(0.76, 'rgba(255,255,255,1)')
  vg.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = vg
  g.fillRect(0, 0, w, h)
  carSheenCanvas = c
  return c
}

/**
 * Sporadic, crisp, beat-reactive arcade light shafts slicing diagonally between Stage 1
 * coastal palms across the road. Grouped into dramatic 1–3 shaft pockets separated by open
 * stretches, with unified sun-side alignment and pass-through flash triggers.
 */
function renderTreeLightShaft(
  ctx: DrawContext,
  seg: RoadSegment,
  segN: number,
  offset: number,
  spriteX: number,
  spriteY: number,
  destW: number,
  destH: number,
  clip: number,
  visibleRatio: number,
  state: GameState,
  atmosphere: Atmosphere,
): void {
  if (!STAGE_ONE_SHAFT_ZONES.has(seg.zoneName)) return
  if (Math.abs(offset) > 2.35 || destH < 20 || visibleRatio < 0.45) return

  // Fades cleanly at night or during heavy rain
  const sunVis =
    smoothstep01((atmosphere.sunAltitude + 0.1) / 0.35) *
    (1 - 0.85 * weather.wet) *
    (1 - nightLevel * 0.92)
  if (sunVis <= 0.02) return

  // Rhythmic block/cluster gating: rich 3–4 palm sunlit pockets separated by brief open breaks
  const BLOCK_LEN = 30
  const block = Math.floor(seg.index / BLOCK_LEN)
  const local = seg.index - block * BLOCK_LEN
  // Guarantee abundant opening sunbeam pockets right from the start line through Ocean Drive
  const isWelcomePocket = block <= 2 && seg.zoneName === 'OCEAN DRIVE'
  const blockChance =
    seg.zoneName === 'PALM CANOPY'
      ? 0.76
      : seg.zoneName === 'OCEAN DRIVE'
        ? 0.75
        : 0.62
  if (!isWelcomePocket && hash01(block * 19.37 + 3.1) >= blockChance) return

  const winStart = isWelcomePocket ? 2 : 2 + Math.floor(hash01(block * 7.3 + 1.9) * 8)
  const winLen =
    seg.zoneName === 'OCEAN DRIVE' ? 21 : seg.zoneName === 'PALM CANOPY' ? 19 : 18
  if (local < winStart || local > winStart + winLen) return

  // Unified sun direction per pocket so shafts slice in crisp parallel diagonals (no X-clutter)
  const side = Math.sign(offset) || 1
  const pocketSide =
    seg.zoneName === 'PALM CANOPY'
      ? hash01(block * 11.3 + 1.7) < 0.72
        ? 1
        : -1
      : 1
  if (side !== pocketSide) return

  // Beat-reactive arcade flare & Super Mode boost
  const boost = superBoost(state)
  const beatFlare = 1 + 0.48 * state.beatPulse + 0.24 * state.barPulse + 0.22 * boost
  const sunsetMix = smoothstep01((0.55 - atmosphere.sunAltitude) / 0.45)

  // Trigger subtle roadside glint as you rip past an active shaft pocket
  const camZ = seg.p1.camera.z
  if (camZ > PLAYER_Z * 0.58 && camZ < PLAYER_Z * 1.48) {
    const passWeight =
      clamp(1 - Math.abs(camZ - PLAYER_Z * 1.0) / (PLAYER_Z * 0.48), 0, 1) *
      sunVis *
      Math.min(1.25, beatFlare)
    if (passWeight > frameShaftPass) {
      frameShaftPass = passWeight
      frameShaftSide = side
    }
  }

  const farFade = smoothstep01((DRAW_DISTANCE * 0.74 - segN) / 26)
  const nearFade = smoothstep01((camZ - PLAYER_Z * 0.56) / (PLAYER_Z * 0.95))
  const zoneStrength = seg.zoneName === 'PALM CANOPY' ? 0.43 : 0.37
  const alpha = clamp(
    sunVis * farFade * nearFade * visibleRatio * sceneryAlpha * zoneStrength * beatFlare,
    0,
    0.68,
  )
  if (alpha < 0.014) return

  const h2 = hash01(seg.index * 7.1 + offset * 3.3)
  const h3 = hash01(seg.index * 3.9 + offset * 9.1)

  // Anchor strictly INSIDE the palm canopy (never poking up into the open sky above the tree)
  // and angle naturally outward away from the road (radiating from the horizon sun)
  const topX = spriteX + side * destW * (0.04 + h3 * 0.08)
  const topY = spriteY - destH * (0.7 + h2 * 0.12)
  const groundY = Math.min(spriteY, clip)
  const verticalDrop = groundY - topY
  if (verticalDrop < 10) return

  // Natural radial sun perspective: ~22° outward down the road, bending smoothly to ~37° away from the road as trees pass
  const proximity = smoothstep01(1 - (camZ - PLAYER_Z) / (PLAYER_Z * 8.5))
  const absAngle = lerp(0.36, 0.62, proximity) + h2 * 0.05
  const angle = -side * absAngle
  const shaftLen = (verticalDrop / Math.cos(absAngle)) * 1.04
  const shaftW = destW * (0.34 + h2 * 0.13)

  const variant: 'day' | 'sunset' | 'hyper' =
    boost > 0.25 && state.beatCount % 2 === 1
      ? 'hyper'
      : sunsetMix > 0.48
        ? 'sunset'
        : 'day'
  const shaftImg = getLightShaftSprite(variant)
  const poolImg = getRoadSunPoolSprite()
  const emissive = clamp(0.22 + 0.24 * state.beatPulse + 0.14 * boost, 0.16, 0.62)

  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  ;(ctx as Partial<GpuContext>).setEmissive?.(emissive)

  // 1. Crisp diagonal shaft emerging out from behind the tree canopy angling away from the road
  ctx.globalAlpha = alpha
  ctx.translate(topX, topY)
  ctx.rotate(angle)
  ctx.drawImage(shaftImg, -shaftW * 0.5, 0, shaftW, shaftLen)
  ctx.restore()

  // 2. Subtle sunlit highlight right along the shoulder/verge where the shaft meets the ground
  if (spriteY <= clip + 2) {
    const landX = topX - Math.sin(angle) * shaftLen * 0.94
    const poolW = shaftW * 0.82
    const poolH = Math.max(3, shaftW * 0.15)
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ;(ctx as Partial<GpuContext>).setEmissive?.(emissive * 0.5)
    ctx.globalAlpha = clamp(alpha * 0.28, 0, 0.26)
    ctx.translate(landX, spriteY)
    if (side > 0) ctx.scale(-1, 1)
    ctx.drawImage(poolImg, -poolW * 0.5, -poolH * 0.55, poolW, poolH)
    ctx.restore()
  }

  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
  ;(ctx as Partial<GpuContext>).setEmissive?.(true)
}

/**
 * Gamified roadside blast-through payoff when passing a Stage 1 tree light shaft:
 * draws a crisp tree-side edge sun-glint plus a fleeting golden sheen across the Ferrari
 * whenever you hug the sunlit outer lane beside the palms.
 */
function renderShaftPassFlash(ctx: DrawContext, state: GameState): void {
  const dt = clamp(state.time - lastShaftFlashTime, 0, 0.05)
  lastShaftFlashTime = state.time

  if (frameShaftPass > shaftFlashLevel) {
    shaftFlashLevel = lerp(shaftFlashLevel, frameShaftPass, 0.58)
    shaftFlashPhase = 0
  } else {
    shaftFlashLevel = Math.max(0, shaftFlashLevel - dt * 6.2)
    shaftFlashPhase = Math.min(1, shaftFlashPhase + dt * 6.2)
  }

  if (shaftFlashLevel < 0.015) return

  const intensity = clamp(shaftFlashLevel, 0, 1)
  const side = frameShaftSide
  const glint = getSunGlintSprite()

  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  ;(ctx as Partial<GpuContext>).setEmissive?.(0.32 + 0.22 * intensity)

  // 1. Crisp anamorphic glint tucked right at canopy height on the tree side of the screen
  const gx = side > 0 ? SCREEN_WIDTH * 0.93 : SCREEN_WIDTH * 0.07
  const gy = SCREEN_HEIGHT * 0.36
  const gw = 190 + intensity * 110
  const gh = 68 + intensity * 30
  ctx.globalAlpha = intensity * 0.33
  ctx.drawImage(glint, gx - gw * 0.5, gy - gh * 0.5, gw, gh)

  // 2. Fleeting sunlit sheen across the Ferrari when hugging the sunlit side of the road
  const edgeProximity = smoothstep01((state.playerX * side - 0.05) / 0.85)
  if (edgeProximity > 0.04) {
    const place = playerCarPlacement(
      state.visualYaw,
      state.driftDepth,
      CAR_CANVAS_WIDTH,
      CAR_CANVAS_HEIGHT,
    )
    const carCx = place.x + place.w * 0.5
    const carCy = place.groundY + place.h * 0.46
    const sweep = (shaftFlashPhase - 0.5) * side * place.w * 0.65
    const sheen = getCarSheenSprite()
    ctx.save()
    ctx.translate(carCx + sweep, carCy)
    ctx.rotate(side * 0.72)
    const sheenW = place.w * 0.3
    const sheenH = place.h * 0.88
    ctx.globalAlpha = intensity * edgeProximity * 0.3
    ctx.drawImage(sheen, -sheenW * 0.5, -sheenH * 0.5, sheenW, sheenH)
    ctx.restore()
  }

  ctx.restore()
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
  ;(ctx as Partial<GpuContext>).setEmissive?.(true)
}

/**
 * Trees on a slope below the road are drawn twice: whole, before the road's painted over their
 * feet (this pass, nothing else is drawn), then with the rest of the scenery from road level up
 */
let slopePass = false
function renderSegmentSprites(
  ctx: DrawContext,
  seg: RoadSegment,
  sprites: SpriteAtlas,
  state: GameState,
  coastRow: number,
  atmosphere: Atmosphere,
  segN: number,
): void {
  const scale = seg.p1.screen.scale
  if (scale <= 0) return
  const pulse = state.sceneryBounce
    ? state.beatPulse * sceneryBounceEnergy(state)
    : 0
  const leadSide = state.beatCount % 2 === 0 ? -1 : 1

  for (const item of seg.sprites) {
    const depth = slopeDepth(seg, item.offset)
    if (slopePass && depth === 0) continue
    const spriteX =
      seg.p1.screen.x +
      scale * item.offset * ROAD_HALF_WIDTH * (SCREEN_WIDTH / 2)
    const spriteY = (coastRow < 0 ? sidePropY(seg, item.offset) : coastPropY(seg, item.offset)) + (depth * scale * SCREEN_HEIGHT) / 2

    const variants = sprites.propVariants[item.kind]
    const variantIdx = variants ? (item.variant ?? 0) % variants.length : 0
    const spriteCanvas = variants
      ? variants[variantIdx]
      : sprites.props[item.kind]
    const isTree = TREE_KINDS.has(item.kind)
    const kindScale = KIND_SCALE[item.kind] ?? 1
    const beat =
      pulse > 0.01 && !STATIC_PROPS.has(item.kind)
        ? pulse *
          (Math.sign(item.offset) === leadSide ? 1 : BEAT_PROP_OFFBEAT_SIDE)
        : 0
    const destW =
      spriteCanvas.width *
      scale *
      SPRITE_WORLD_SCALE *
      item.scale *
      kindScale *
      (isTree ? TREE_WIDTH_SCALE : 1) *
      (1 + BEAT_PROP_WIDEN * beat)
    const destH =
      spriteCanvas.height *
      scale *
      SPRITE_WORLD_SCALE *
      item.scale *
      kindScale *
      (isTree ? TREE_HEIGHT_SCALE : 1) *
      (1 + BEAT_PROP_STRETCH * beat) *
      (item.kind === 'bridgeHanger' && seg.bridgeStep !== undefined ? cableHeight(seg.bridgeStep) / 222 : 1)
    if (destW < 1 || destH < 1) continue

    const destX = spriteX - destW / 2
    const destY = spriteY - destH

    if (destX + destW < 0 || destX > SCREEN_WIDTH) continue

    const clip = coastRow < 0 && !slopePass ? seg.clip : SCREEN_HEIGHT
    const clipH = Math.max(0, spriteY - clip)
    if (clipH >= destH) continue

    const visibleDestH = destH - clipH
    const visibleSrcH = spriteCanvas.height * (visibleDestH / destH)

    const lamp = nightLevel > 0.05 ? LAMPS[item.kind] : undefined
    const inLampZone = lamp !== undefined && seg.zoneName === lamp.zone
    // (Neon City's street lights have pools too, but no shafts)
    if (item.kind === 'streetLight' ? lamp : inLampZone) renderLightPool(ctx, seg, item.offset, item.kind === 'sodiumLamp')

    // Draw tree light shafts right behind the tree sprite so palm fronds & trunks naturally
    // silhouette the shaft origin and light only emerges out from the trees onto the roadside
    if (isTree && !seg.fork && depth === 0) {
      renderTreeLightShaft(
        ctx,
        seg,
        segN,
        item.offset,
        spriteX,
        spriteY,
        destW,
        destH,
        clip,
        visibleDestH / destH,
        state,
        atmosphere,
      )
    }

    ctx.globalAlpha = sceneryAlpha
    if (coastRow >= 0) drawCoastSprite(ctx, spriteCanvas, coastRow, destX, destY, destW, destH)
    else ctx.drawImage(
      spriteCanvas,
      0,
      0,
      spriteCanvas.width,
      visibleSrcH,
      Math.round(destX),
      Math.round(destY),
      Math.round(destW),
      Math.round(visibleDestH),
    )

    if (lamp && inLampZone) {
      const bulbX = item.offset < 0 ? lamp.bulbX : 1 - lamp.bulbX
      renderLampShaft(ctx, seg, lamp, item.offset, destX + destW * bulbX, destY + destH * lamp.bulbY, destW * lamp.bulbW)
    }

    // Night: lit windows glow (their baked halo sprite, drawn additively). Each building
    // switches on at its own point through dusk, so the city lights up gradually
    const switchOn = 0.08 + hash01(seg.index * 5.7 + item.offset * 3.1) * 0.5
    const lit = smoothstep01((nightLevel - switchOn) / 0.12)
    const glow =
      lit > 0.02 && destW >= WINDOW_GLOW_MIN_WIDTH
        ? sprites.propGlow[item.kind]?.[variantIdx]
        : undefined
    if (glow) {
      ctx.globalCompositeOperation = 'lighter'
      ;(ctx as Partial<GpuContext>).setEmissive?.(WINDOW_BLOOM)
      for (
        let left = lit * WINDOW_GLOW_STRENGTH;
        left > 0.01;
        left -= 1
      ) {
        ctx.globalAlpha = Math.min(1, left) * sceneryAlpha
        if (coastRow >= 0) drawCoastSprite(ctx, glow, coastRow, destX, destY, destW, destH)
        else ctx.drawImage(
          glow,
          0,
          0,
          glow.width,
          visibleSrcH,
          Math.round(destX),
          Math.round(destY),
          Math.round(destW),
          Math.round(visibleDestH),
        )
      }
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'source-over'
      ;(ctx as Partial<GpuContext>).setEmissive?.(true)
    }
  }
  ctx.globalAlpha = 1
}

/** Music pickups: size, how high they float over the road, and how much they pulse on the beat */
const PICKUP_SCALE = 0.6
const PICKUP_HOVER = 0.45
const PICKUP_BEAT_GROW = 0.3

/** Music pickups still to collect on a segment, floating over the road and pulsing on the beat */
function renderSegmentPickups(
  ctx: DrawContext,
  seg: RoadSegment,
  sprites: SpriteAtlas,
  state: GameState,
): void {
  const scale = seg.p1.screen.scale
  if (scale <= 0) return
  for (const p of seg.pickups) {
    if (state.collected.has(p.id)) continue
    const img = sprites.pickups[p.kind]
    const grow = 1 + PICKUP_BEAT_GROW * state.beatPulse
    const destH = img.height * scale * SPRITE_WORLD_SCALE * PICKUP_SCALE * grow
    // Records spin like coins; notes sway
    const spin =
      p.kind === 'vinyl'
        ? Math.max(0.2, Math.abs(Math.cos(state.time * 4 + p.id)))
        : 1
    const destW =
      img.width * scale * SPRITE_WORLD_SCALE * PICKUP_SCALE * grow * spin
    if (destH < 2) continue
    const bob = Math.sin(state.time * 5 + p.id * 0.7) * 0.12
    const x =
      seg.p1.screen.x +
      scale * p.x * ROAD_HALF_WIDTH * (SCREEN_WIDTH / 2) -
      destW / 2
    const y = seg.p1.screen.y - destH * (1 + PICKUP_HOVER + bob)
    if (x + destW < 0 || x > SCREEN_WIDTH) continue
    // Hidden behind a hill crest
    const visibleH = Math.min(destH, seg.clip - y)
    if (visibleH <= 0) continue
    ctx.drawImage(
      img,
      0,
      0,
      img.width,
      img.height * (visibleH / destH),
      Math.round(x),
      Math.round(y),
      Math.round(destW),
      Math.round(visibleH),
    )
  }
}

interface PickupBurst {
  bornAt: number
  kind: GameState['lastPickupKind']
  points: number
  cx: number
  cy: number
}

const PICKUP_BURST_DURATION = 0.72
const pickupBursts: PickupBurst[] = []
let lastSeenPickupCount = 0

const PICKUP_PALETTES: Record<GameState['lastPickupKind'], HudPalette> = {
  note: 'gold',
  doubleNote: 'cyan',
  vinyl: 'pink',
}

/**
 * Clean floating arcade "+PTS" popup right above the car when collecting a note, double note,
 * or vinyl (the collected note itself disappears immediately from the road).
 */
function renderPickupFlash(
  ctx: DrawContext,
  state: GameState,
): void {
  if (state.pickupCount < lastSeenPickupCount) {
    pickupBursts.length = 0
    lastSeenPickupCount = state.pickupCount
  } else if (state.pickupCount > lastSeenPickupCount) {
    const place = playerCarPlacement(state.visualYaw, state.driftDepth, CAR_CANVAS_WIDTH, CAR_CANVAS_HEIGHT)
    const cx = place.x + place.w / 2
    const cy = place.groundY + place.h * 0.44
    pickupBursts.push({
      bornAt: state.time,
      kind: state.lastPickupKind,
      points: state.lastPickupPoints,
      cx,
      cy,
    })
    if (pickupBursts.length > 6) pickupBursts.shift()
    lastSeenPickupCount = state.pickupCount
  }

  for (let i = pickupBursts.length - 1; i >= 0; i--) {
    const b = pickupBursts[i]
    const age = state.time - b.bornAt
    if (age < 0 || age > PICKUP_BURST_DURATION) {
      pickupBursts.splice(i, 1)
      continue
    }

    const t = age / PICKUP_BURST_DURATION
    const easeOut = 1 - Math.pow(1 - t, 2.5)
    const pop = t < 0.16 ? 0.65 + (t / 0.16) * 0.55 : 1.2 - ((t - 0.16) / 0.84) * 0.28
    const alpha = t < 0.62 ? 1 : 1 - (t - 0.62) / 0.38
    const label = b.kind === 'vinyl' ? `VINYL +${b.points}!` : `+${b.points}`
    const py = b.cy - 44 - easeOut * 54
    ctx.globalAlpha = Math.max(0, alpha)
    drawArcadeText(
      ctx,
      label,
      b.cx,
      py,
      PICKUP_PALETTES[b.kind],
      pop * (b.kind === 'vinyl' ? 1.05 : 0.92),
      'center',
    )
    ctx.globalAlpha = 1
  }
}

/** Asphalt strip inside the edge lines, as a fraction of the road half-width */
const ASPHALT_RATIO = 0.94

const SEA_LIGHT = '#1bc9f2'
const SEA_DARK = '#12a4d6'
const SEA_SHALLOW = '#4ee8ff'
const FOAM_LIGHT = '#f7feff'
const FOAM_DARK = '#c4f5ff'

/** Draws only the full-width ground + sea for a chosen road segment (used before interleaving an alt branch) */
function renderRoadGroundOnly(
  ctx: DrawContext,
  seg: RoadSegment,
  clipY: number,
): void {
  const yTop = Math.max(0, Math.floor(seg.p2.screen.y))
  const yBottom = Math.min(SCREEN_HEIGHT, Math.ceil(Math.min(seg.p1.screen.y, clipY)))
  const spanY = seg.p1.screen.y - seg.p2.screen.y
  if (yBottom <= yTop || spanY <= 0.0001) return

  ctx.fillStyle = seg.isLight ? seg.grassLight : seg.grassDark
  const a = seg.p1.screen
  const b = seg.p2.screen
  const tf = clamp((yTop - b.y) / spanY, 0, 1)
  const tn = clamp((yBottom - b.y) / spanY, 0, 1)
  const xn = lerp(b.x, a.x, tn), wn = lerp(b.w, a.w, tn), xf = lerp(b.x, a.x, tf), wf = lerp(b.w, a.w, tf)
  if (drawLedge(ctx, seg, tn, tf, xn, wn, yBottom, xf, wf, yTop)) {
    drawRim(ctx, seg, tn, tf, xn, wn, yBottom, xf, wf, yTop)
    return
  }
  ctx.fillRect(0, yTop, SCREEN_WIDTH, yBottom - yTop)

  // Forks: right of centre is the ground of the area that road leads to
  if (seg.vergeRight) {
    ctx.fillStyle = seg.isLight ? seg.vergeRight.light : seg.vergeRight.dark
    for (let y = yTop; y < yBottom; y++) {
      const x = Math.max(0, lerp(seg.p2.screen.x, seg.p1.screen.x, clamp((y - seg.p2.screen.y) / spanY, 0, 1)))
      if (x < SCREEN_WIDTH) ctx.fillRect(x, y, SCREEN_WIDTH - x, 1)
    }
  }

  if (seg.waterSide !== 0 && !drawSea(ctx, seg, clipY)) {
    for (let y = yTop; y < yBottom; y++) {
      const t = clamp((y - seg.p2.screen.y) / spanY, 0, 1)
      const centerX = lerp(seg.p2.screen.x, seg.p1.screen.x, t)
      const halfRoadW = lerp(seg.p2.screen.w, seg.p1.screen.w, t)
      const edge = centerX + seg.waterSide * halfRoadW * seg.waterEdge
      const foamW = Math.max(1.5, halfRoadW * 0.085)
      const shallowW = Math.max(2, halfRoadW * 0.24)
      const x0 = seg.waterSide > 0 ? edge : 0
      const w = seg.waterSide > 0 ? SCREEN_WIDTH - edge : edge
      if (w > 0) {
        ctx.fillStyle = seg.isLight ? SEA_LIGHT : SEA_DARK
        ctx.fillRect(x0, y, w, 1)
        // Bright turquoise shallow-water band just off the surf line
        if (seg.isLight) {
          ctx.fillStyle = SEA_SHALLOW
          ctx.fillRect(
            seg.waterSide > 0 ? edge + foamW : Math.max(0, edge - foamW - shallowW),
            y,
            Math.min(shallowW, w),
            1,
          )
        }
        // Crisp white surf foam edge
        ctx.fillStyle = seg.isLight ? FOAM_LIGHT : FOAM_DARK
        ctx.fillRect(seg.waterSide > 0 ? edge : edge - foamW, y, foamW, 1)
      }
    }
  }
}

// Surface detail is authored in road-half-widths and fractions of a segment, never
// screen pixels. Share the same scanline clipping as the deck, including the other fork.
function asphaltWear(seg: RoadSegment, spanY: number) {
  if (seg.checker || seg.fork > 0) return null
  const farWidth = seg.p2.screen.w
  const visibility = smoothstep01((farWidth - 45) / 110)
  if (visibility === 0) return null

  const bite = smoothstep01((Math.abs(seg.curve) - 1.45) / 1.4)
  // One repair per block, with irregular spacing. Its thickness is 0.10 segments;
  // fade while it still covers a couple of pixels, including at half resolution.
  const block = Math.floor(seg.index / 208)
  const seam = seg.index % 208 === 32 + Math.floor(hash01(block + 17) * 140)
    ? smoothstep01((spanY * 0.10 - 1.5) / 3) : 0
  if (bite === 0 && seam === 0) return null

  const side = Math.sign(seg.curve)
  const line = (index: number) => side * (0.58 + 0.075 * Math.sin(index * 0.037))
  return {
    nearLine: line(seg.index), farLine: line(seg.index + 1),
    rubber: bite > 0 ? `rgba(19, 15, 28, ${(0.33 * bite * visibility).toFixed(2)})` : '',
    tar: seam > 0 ? `rgba(17, 15, 24, ${(0.53 * seam * visibility).toFixed(2)})` : '',
  }
}

function drawWearRow(
  ctx: DrawContext, wear: NonNullable<ReturnType<typeof asphaltWear>>, seg: RoadSegment,
  t: number, x: number, w: number, y: number, minX: number, maxX: number,
): void {
  // t is the screen-space fraction toward the near edge. Recover the world-space
  // fraction toward the far edge so the tar joint doesn't swim as a segment passes.
  const z0 = seg.p1.camera.z, z1 = seg.p2.camera.z
  const along = (1 - t) * z0 / lerp(z0, z1, t)
  if (wear.rubber) {
    const line = lerp(wear.nearLine, wear.farLine, along)
    ctx.fillStyle = wear.rubber
    for (let tyre = -1; tyre <= 1; tyre += 2) {
      const cx = x + w * (line + tyre * 0.092)
      const left = Math.max(minX, cx - w * 0.025)
      const right = Math.min(maxX, cx + w * 0.025)
      if (right > left) ctx.fillRect(left, y, right - left, 1)
    }
  }
  if (wear.tar) {
    ctx.fillStyle = wear.tar
    // Two lengths of tar meet slightly out of true at the middle of the road.
    for (let half = 0; half <= 1; half++) {
      const u = (along - 0.20 - half * 0.065) / 0.24 - 0.92
      const a = Math.max(half === 0 ? -0.92 : 0, u - 0.10 / 0.24)
      const b = Math.min(half === 0 ? 0 : 0.92, u)
      const left = Math.max(minX, x + w * a), right = Math.min(maxX, x + w * b)
      if (right > left) ctx.fillRect(left, y, right - left, 1)
    }
  }
}

/** Draws only the asphalt, kerbs & chequered markings for a chosen road segment */
function renderRoadDeckOnly(
  ctx: DrawContext,
  seg: RoadSegment,
  clipY: number,
  sprites: SpriteAtlas,
): void {
  const yTop = Math.max(0, Math.floor(seg.p2.screen.y))
  const yBottom = Math.min(SCREEN_HEIGHT, Math.ceil(Math.min(seg.p1.screen.y, clipY)))
  const spanY = seg.p1.screen.y - seg.p2.screen.y
  if (yBottom <= yTop || spanY <= 0.0001) return

  const wear = asphaltWear(seg, spanY)
  const roadSprite = seg.isLight ? sprites.roadLight : sprites.roadDark
  const spriteW = roadSprite.width
  const spriteH = roadSprite.height

  for (let y = yTop; y < yBottom; y++) {
    const t = clamp((y - seg.p2.screen.y) / spanY, 0, 1)
    const centerX = lerp(seg.p2.screen.x, seg.p1.screen.x, t)
    const halfRoadW = lerp(seg.p2.screen.w, seg.p1.screen.w, t)
    const destHalfW = halfRoadW * ROAD_SPRITE_WIDTH_RATIO
    const srcY = Math.min(spriteH - 1, Math.floor(t * spriteH))
    const splitPx = seg.fork * FORK_SEPARATION * halfRoadW

    // Sample the vertical midpoint of row `srcY` (0.25..0.75) so linear filtering never
    // bleeds across row borders or into the 1px transparent gutter on the packed sprite page
    const sliceY = srcY + 0.25
    const sliceH = 0.5
    if (splitPx < 1) {
      ctx.drawImage(
        roadSprite,
        0,
        sliceY,
        spriteW,
        sliceH,
        centerX - destHalfW,
        y,
        destHalfW * 2,
        1,
      )
    } else {
      for (const dir of [-1, 1]) {
        ctx.drawImage(
          roadSprite,
          0,
          sliceY,
          spriteW,
          sliceH,
          centerX + dir * splitPx - destHalfW,
          y,
          destHalfW * 2,
          1,
        )
      }
      const coreSrcHalf =
        (spriteW / 2) * (ASPHALT_RATIO / ROAD_SPRITE_WIDTH_RATIO)
      for (const dir of [-1, 1]) {
        ctx.drawImage(
          roadSprite,
          spriteW / 2 - coreSrcHalf,
          sliceY,
          coreSrcHalf * 2,
          sliceH,
          centerX + dir * splitPx - halfRoadW * ASPHALT_RATIO,
          y,
          halfRoadW * ASPHALT_RATIO * 2,
          1,
        )
      }
    }

    if (wear) drawWearRow(ctx, wear, seg, t, centerX, halfRoadW, y, 0, SCREEN_WIDTH)
    if (seg.checker) {
      const cols = 14
      const left = centerX - halfRoadW * ASPHALT_RATIO
      const cw = (halfRoadW * ASPHALT_RATIO * 2) / cols
      const row = (t < 0.5 ? 0 : 1) + (seg.index % 2)
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = (c + row) % 2 === 0 ? '#f8f6ff' : '#14101f'
        ctx.fillRect(left + c * cw, y, cw + 0.5, 1)
      }
    }
  }
}

/**
 * Draws an unchosen fork branch segment, clipping its grass, sea, and road sprite per scanline
 * so it can never paint over the chosen road corridor—even when the unchosen branch sits on a
 * higher 3D elevation plane or curves behind the road you are driving on.
 */
function renderAltRoadSegment(
  ctx: DrawContext,
  seg: RoadSegment,
  clipY: number,
  sprites: SpriteAtlas,
  altSide: -1 | 1,
  partner: RoadSegment,
): void {
  const yTop = Math.max(0, Math.floor(seg.p2.screen.y))
  const yBottom = Math.min(SCREEN_HEIGHT, Math.ceil(Math.min(seg.p1.screen.y, clipY)))
  const spanY = seg.p1.screen.y - seg.p2.screen.y
  if (yBottom <= yTop || spanY <= 0.0001) return

  const wear = asphaltWear(seg, spanY)
  const roadSprite = seg.isLight ? sprites.roadLight : sprites.roadDark
  const grassColor = seg.isLight ? seg.grassLight : seg.grassDark
  const spriteW = roadSprite.width
  const spriteH = roadSprite.height
  const midNear = (seg.p1.screen.x + partner.p1.screen.x) / 2
  const midFar = (seg.p2.screen.x + partner.p2.screen.x) / 2

  for (let y = yTop; y < yBottom; y++) {
    const t = clamp((y - seg.p2.screen.y) / spanY, 0, 1)
    const centerX = lerp(seg.p2.screen.x, seg.p1.screen.x, t)
    const halfRoadW = lerp(seg.p2.screen.w, seg.p1.screen.w, t)
    const destHalfW = halfRoadW * ROAD_SPRITE_WIDTH_RATIO
    const midX = lerp(midFar, midNear, t)

    // Hard barrier at the chosen road's outer edge on this scanline (even if at a different depth/elevation)
    const barrier = altSide > 0 ? chosenRoadRight[y] : chosenRoadLeft[y]

    // 1. Clipped hillside grass on the unchosen branch's side
    ctx.fillStyle = grassColor
    if (altSide > 0) {
      const gx0 = Math.max(0, Math.max(midX, barrier))
      if (gx0 < SCREEN_WIDTH) ctx.fillRect(gx0, y, SCREEN_WIDTH - gx0, 1)
    } else {
      const gx1 = Math.min(SCREEN_WIDTH, Math.min(midX, barrier))
      if (gx1 > 0) ctx.fillRect(0, y, gx1, 1)
    }

    // 2. Outer sea only on the unchosen branch's far side, never crossing the chosen road
    if (seg.waterSide !== 0 && altSide === seg.waterSide) {
      const edge = centerX + seg.waterSide * halfRoadW * seg.waterEdge
      const foamW = Math.max(1, halfRoadW * 0.07)
      if (altSide > 0) {
        const sx0 = Math.max(edge, barrier)
        const sw = SCREEN_WIDTH - sx0
        if (sw > 0) {
          ctx.fillStyle = SEA_DEEP
          ctx.fillRect(sx0, y, sw, 1)
          if (edge >= barrier) {
            ctx.fillStyle = seg.isLight ? FOAM_LIGHT : FOAM_DARK
            ctx.fillRect(edge, y, foamW, 1)
          }
        }
      } else {
        const sx1 = Math.min(edge, barrier)
        if (sx1 > 0) {
          ctx.fillStyle = SEA_DEEP
          ctx.fillRect(0, y, sx1, 1)
          if (edge <= barrier) {
            ctx.fillStyle = seg.isLight ? FOAM_LIGHT : FOAM_DARK
            ctx.fillRect(edge - foamW, y, foamW, 1)
          }
        }
      }
    }

    // 3. Unchosen road sprite, horizontally cropped if it would encroach on the chosen road
    const rx0 = centerX - destHalfW
    const rx1 = centerX + destHalfW
    const rawW = rx1 - rx0
    if (rawW <= 0.01) continue
    const clipX0 = altSide > 0 ? Math.max(rx0, barrier) : rx0
    const clipX1 = altSide < 0 ? Math.min(rx1, barrier) : rx1
    const drawW = clipX1 - clipX0
    if (drawW <= 0.5) continue

    const srcY = Math.min(spriteH - 1, Math.floor(t * spriteH))
    const srcX = ((clipX0 - rx0) / rawW) * spriteW
    const srcW = (drawW / rawW) * spriteW
    ctx.drawImage(roadSprite, srcX, srcY + 0.25, srcW, 0.5, clipX0, y, drawW, 1)
    if (wear) drawWearRow(ctx, wear, seg, t, centerX, halfRoadW, y, clipX0, clipX1)
  }
}

function renderRoadSegmentFromSprite(
  ctx: DrawContext,
  seg: RoadSegment,
  clipY: number,
  sprites: SpriteAtlas,
): void {
  renderRoadGroundOnly(ctx, seg, clipY)
  renderRoadDeckOnly(ctx, seg, clipY, sprites)
}

/**
 * Super points mode turns the music visuals up: 0 normally, 1 in super mode (fading out
 * over its last second).
 */
const superBoost = (state: GameState): number =>
  state.superTimer > 0 ? Math.min(1, state.superTimer) : 0
/** In super mode every beat effect is this much stronger */
const SUPER_BEAT_BOOST = 0.7
/** Once-a-bar sky flash strength in super mode */
const SUPER_BAR_FLASH = 0.3
/**
 * Beat stripes: length along the road (world units), how far the red and blue copies sit
 * from the green one (share of the length), width in road half-widths, how many steps the
 * fading glow is drawn in, and how much every stripe flares on each beat
 */
const ROAD_STRIPE_LENGTH = SEGMENT_LENGTH * 3
const ROAD_WAVE_SPLIT = 0.16
const ROAD_WAVE_WIDTH = 1.15
const ROAD_WAVE_STEPS = 8
const ROAD_STRIPE_FLARE = 0.8
/** How long a stripe flashes after you drive over it (seconds) */
const ROAD_STRIPE_HIT_TIME = 0.35
/** Distant stripes are drawn at least this tall (screen pixels) */
const STRIPE_MIN_PX = 2.5
/** Stripe peak brightness (additive) */
const ROAD_WAVE_BRIGHTNESS = 0.8
/** Opacity of the stripes, applied on top of their brightness */
const ROAD_WAVE_OPACITY = 0.5
const ROAD_WAVE_NEAREST = SEGMENT_LENGTH * 2

/**
 * HYPER mode (the 3rd super mode in a run, and every one after): 0 normally, 1 in hyper
 * mode, fading out with super mode.
 */
const hyperBoost = (state: GameState): number =>
  isHyper(state) ? superBoost(state) : 0
/**
 * Overcast while it rains: a smooth grey cloud deck over the whole sky, darker overhead and
 * paler towards the horizon (where the light gets through), with a few huge, very soft
 * patches drifting across it so it isn't flat. The sun and moon fade behind it. A mist band
 * at the horizon (renderStormMist) blends the mountains into it.
 */
const OVERCAST_TOP = [40, 44, 56] as const
const OVERCAST_LOW = [104, 110, 124] as const
const OVERCAST_MAX = 0.94
/** Soft patches: count, and how much lighter or darker than the deck they are */
const OVERCAST_PATCHES = 9
const OVERCAST_PATCH_ALPHA = 0.1
function renderStormSky(ctx: DrawContext, state: GameState, horizonY: number): void {
  const wet = weather.wet
  if (wet < 0.02) return
  const a = OVERCAST_MAX * wet
  const top = Math.max(0, horizonY - 330)
  const deck = ctx.createLinearGradient(0, top, 0, horizonY + 10)
  deck.addColorStop(0, `rgba(${OVERCAST_TOP.join(', ')}, ${a.toFixed(3)})`)
  deck.addColorStop(1, `rgba(${OVERCAST_LOW.join(', ')}, ${a.toFixed(3)})`)
  ctx.fillStyle = deck
  ctx.fillRect(0, 0, SCREEN_WIDTH, horizonY + 10)
  // Drifting soft patches: wide, flattened, barely there
  for (let i = 0; i < OVERCAST_PATCHES; i++) {
    const light = i % 3 !== 0
    const rx = 160 + hash01(i * 4.1) * 220
    const speed = 3 + hash01(i * 2.3) * 6
    const span = SCREEN_WIDTH + rx * 2
    const x = ((((hash01(i * 7.7) * span + state.skyOffset * 0.15 + state.time * speed) % span) + span) % span) - rx
    const y = horizonY - 40 - hash01(i * 5.9) * (horizonY - 60)
    const c = light ? '150, 156, 172' : '20, 22, 32'
    const patch = ctx.createRadialGradient(x, y, 0, x, y, rx)
    patch.addColorStop(0, `rgba(${c}, ${(OVERCAST_PATCH_ALPHA * wet).toFixed(3)})`)
    patch.addColorStop(1, `rgba(${c}, 0)`)
    ctx.fillStyle = patch
    ctx.save()
    // Flattened: clouds spread sideways
    ctx.translate(x, y)
    ctx.scale(1, 0.35)
    ctx.translate(-x, -y)
    ctx.fillRect(x - rx, y - rx, rx * 2, rx * 2)
    ctx.restore()
  }
}

/** Rain: mist on the horizon, so the mountains and hills fade into the overcast */
function renderStormMist(ctx: DrawContext, horizonY: number): void {
  const wet = weather.wet
  if (wet < 0.02) return
  const mist = ctx.createLinearGradient(0, horizonY - 120, 0, horizonY + 40)
  mist.addColorStop(0, `rgba(${OVERCAST_LOW.join(', ')}, 0)`)
  mist.addColorStop(0.72, `rgba(${OVERCAST_LOW.join(', ')}, ${(0.6 * wet).toFixed(3)})`)
  mist.addColorStop(1, `rgba(${OVERCAST_LOW.join(', ')}, 0)`)
  ctx.fillStyle = mist
  ctx.fillRect(0, horizonY - 120, SCREEN_WIDTH, 160)
}

/** Hyper mode: laser beams fanning out from the sun */
const HYPER_BEAMS = 9

/** How strongly a music beat pulses the backdrop (see renderBackdrop) */
const BEAT_SUN_GROW = 0.12
const BEAT_SKY_GLOW = 0.32
/** Mountains/hills jump up by this share of their height */
const BEAT_MOUNTAIN_STRETCH = 0.06
const BEAT_HILL_STRETCH = 0.04
/** Additive neon flash on the mountains/hills */
const BEAT_LAYER_GLOW = 0.6
/** Chromatic aberration: red shifts left and blue right by up to this many pixels */
const BEAT_RGB_SPLIT = 18
/** Glitch: the layers are cut into horizontal bands that slide by up to this many pixels */
const BEAT_GLITCH_SHIFT = 34
const BEAT_GLITCH_BANDS = 7

/** Smooth crossfade state between course backdrops when crossing into a new biome */
const backdropBlend: {
  from: BackdropId
  to: BackdropId
  mix: number
  lastTime: number
  initialized: boolean
} = {
  from: 'miami',
  to: 'miami',
  mix: 1,
  lastTime: 0,
  initialized: false,
}
const BACKDROP_CROSSFADE_SECONDS = 2.4

function updateBackdropBlend(zoneName: string, time: number): void {
  const target = backdropForZoneName(zoneName)
  const dt = Math.min(0.1, Math.max(0, time - backdropBlend.lastTime))
  backdropBlend.lastTime = time
  if (!backdropBlend.initialized) {
    backdropBlend.from = target
    backdropBlend.to = target
    backdropBlend.mix = 1
    backdropBlend.initialized = true
    return
  }
  if (target !== backdropBlend.to) {
    backdropBlend.from = backdropBlend.mix >= 0.5 ? backdropBlend.to : backdropBlend.from
    backdropBlend.to = target
    backdropBlend.mix = 0
  } else if (backdropBlend.mix < 1) {
    backdropBlend.mix = Math.min(1, backdropBlend.mix + dt / BACKDROP_CROSSFADE_SECONDS)
    if (backdropBlend.mix >= 1) backdropBlend.from = backdropBlend.to
  }
}

function renderBackdrop(
  ctx: DrawContext,
  sprites: SpriteAtlas,
  state: GameState,
  horizonShift: number,
  atmosphere: Atmosphere,
  horizonGroundColor: string,
): void {
  const horizonY = Math.round(SCREEN_HEIGHT * 0.5 + horizonShift)
  const boost = superBoost(state)
  // Music pulses on the backdrop only run in super points mode (and fade out with it)
  const pulse = Math.min(1.5, state.beatPulse * (1 + SUPER_BEAT_BOOST) * boost)

  const sky = ctx.createLinearGradient(0, 0, 0, Math.max(80, horizonY + 48))
  sky.addColorStop(0, atmosphere.skyTop)
  sky.addColorStop(0.38, atmosphere.skyMid)
  sky.addColorStop(0.74, atmosphere.skyLow)
  sky.addColorStop(1, atmosphere.skyHorizon)
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT)

  // Luminous classic-arcade horizon colour band glowing softly above the mountain line
  const hGlowH = Math.round(135 + 35 * (1 - nightLevel))
  const hGlow = ctx.createLinearGradient(0, horizonY + 8, 0, horizonY - hGlowH)
  hGlow.addColorStop(0, atmosphere.horizonGlow)
  hGlow.addColorStop(0.45, atmosphere.skyLow)
  hGlow.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ctx.globalAlpha = (0.34 + 0.14 * (1 - nightLevel)) * (1 - 0.7 * weather.wet)
  ctx.fillStyle = hGlow
  ctx.fillRect(0, horizonY - hGlowH, SCREEN_WIDTH, hGlowH + 8)
  ctx.globalAlpha = 1

  // Super mode: the whole sky flashes on the first beat of every bar, pink and cyan in turn
  if (boost > 0 && state.barPulse > 0.01) {
    ctx.fillStyle =
      state.barCount % 2 === 0 ? 'rgb(255, 42, 133)' : 'rgb(44, 246, 255)'
    ctx.globalAlpha = SUPER_BAR_FLASH * state.barPulse * boost
    ctx.fillRect(0, 0, SCREEN_WIDTH, horizonY)
    ctx.globalAlpha = 1
  }

  // Beat: neon glow rises off the horizon
  if (pulse > 0.01) {
    const glow = ctx.createLinearGradient(0, horizonY, 0, horizonY - 240)
    glow.addColorStop(
      0,
      `rgba(255, 42, 133, ${(BEAT_SKY_GLOW * pulse).toFixed(3)})`,
    )
    glow.addColorStop(
      0.5,
      `rgba(44, 246, 255, ${(BEAT_SKY_GLOW * 0.35 * pulse).toFixed(3)})`,
    )
    glow.addColorStop(1, 'rgba(44, 246, 255, 0)')
    ctx.fillStyle = glow
    ctx.fillRect(0, horizonY - 240, SCREEN_WIDTH, 240)
  }

  // Rain clouds hide most of the stars
  renderStars(ctx, state, atmosphere.starAlpha * (1 - 0.85 * weather.wet), horizonY, pulse)
  renderMoon(ctx, sprites.moon, state, atmosphere.sunAltitude, horizonY)

  const sunX = Math.round(
    SCREEN_WIDTH * 0.5 + ((state.skyOffset * 0.25) % 280) * 0.15,
  )
  const alt = atmosphere.sunAltitude
  const sunY = Math.round(horizonY - 52 - (alt >= 0 ? alt * 126 : alt * 122))
  const sunR = Math.round(62 * (1 + BEAT_SUN_GROW * pulse))

  // Warm radiant sun corona (always present while sun is above horizon, boosted on beats)
  if (alt > -0.35) {
    const sunVis = clamp((alt + 0.35) / 0.55, 0, 1) * (1 - 0.75 * weather.wet)
    const coronaR = sunR * (2.3 + 0.5 * pulse)
    const corona = ctx.createRadialGradient(sunX, sunY, sunR * 0.4, sunX, sunY, coronaR)
    corona.addColorStop(0, atmosphere.sunTop)
    corona.addColorStop(0.45, atmosphere.sunMid)
    corona.addColorStop(1, 'rgba(0, 0, 0, 0)')
    ctx.globalAlpha = Math.min(0.85, (0.36 + 0.45 * pulse) * sunVis)
    ctx.fillStyle = corona
    ctx.fillRect(sunX - coronaR, sunY - coronaR, coronaR * 2, coronaR * 2)
    ctx.globalAlpha = 1
  }

  const hyper = hyperBoost(state)
  drawSun(ctx, atmosphere, sunX, sunY, sunR, hyper, state.time)
  if (hyper > 0) renderLaserFan(ctx, state, sunX, horizonY, hyper)

  // Stylized classic OutRun / SEGA Super Scaler cumulus clouds drifting across the sky
  const activeSet = sprites.backdrops[backdropBlend.to]
  const prevSet = sprites.backdrops[backdropBlend.from]
  const crossfading = backdropBlend.from !== backdropBlend.to && backdropBlend.mix < 0.995
  const cloudFade = atmosphere.cloudAlpha * (1 - 0.85 * weather.wet)
  const cloudScroll = state.skyOffset * 0.48 + state.time * 4.5
  if (cloudFade > 0.02) {
    if (crossfading) {
      ctx.globalAlpha = cloudFade * (1 - backdropBlend.mix)
      drawWrappedLayer(ctx, prevSet.clouds, cloudScroll, horizonY - 22)
      ctx.globalAlpha = cloudFade * backdropBlend.mix
      drawWrappedLayer(ctx, activeSet.clouds, cloudScroll, horizonY - 22)
    } else {
      ctx.globalAlpha = cloudFade
      drawWrappedLayer(ctx, activeSet.clouds, cloudScroll, horizonY - 22)
    }
    ctx.globalAlpha = 1
  }

  // Rain: a darker, greyer sky (dimming the sun and moon) and banks of cloud rolling over
  renderStormSky(ctx, state, horizonY)

  // Match the horizon ground strip cleanly to the active biome ground
  ctx.fillStyle = horizonGroundColor
  ctx.fillRect(0, horizonY, SCREEN_WIDTH, SCREEN_HEIGHT - horizonY)

  // Beat: mountains and hills jump up, split into red/green/blue (chromatic aberration),
  // glitch into sliding bands, and flash brighter. Hills react a little less (nearer = steadier).
  // Strength follows the same boost tier and race progress ramp as the roadside scenery.
  const layerPulse = Math.min(
    1,
    state.beatPulse * sceneryBounceEnergy(state) * (1 + SUPER_BEAT_BOOST),
  )
  const fx = (stretch: number, strength: number): LayerFx => ({
    stretch: 1 + stretch * layerPulse,
    split: BEAT_RGB_SPLIT * layerPulse * strength,
    glitch: BEAT_GLITCH_SHIFT * layerPulse * layerPulse * strength,
    glow: BEAT_LAYER_GLOW * layerPulse,
    seed: state.beatCount,
  })
  const mtnFx = fx(BEAT_MOUNTAIN_STRETCH, 1)
  const hillFx = fx(BEAT_HILL_STRETCH, 0.6)

  const drawMountains = (set: BackdropSet): void => {
    const water = SEA_VISTAS[set.id]
    const below = water ? water * mtnFx.stretch : 8
    drawWrappedLayer(ctx, set.mountains, state.mountainOffset * (set.id === 'cliffs' ? PEAKS_TURN : 1), horizonY + below, mtnFx)
  }
  const drawHills = (set: BackdropSet): void => {
    if (!SEA_VISTAS[set.id]) drawWrappedLayer(ctx, set.hills, state.hillOffset, horizonY + 12, hillFx)
  }
  // Between zones the new land fades in over the old, then the old fades out from behind it:
  // one is always solid, so the sky never shows through the mountains
  if (crossfading) {
    ctx.globalAlpha = Math.min(1, 2 - 2 * backdropBlend.mix)
    drawMountains(prevSet)
    ctx.globalAlpha = Math.min(1, 2 * backdropBlend.mix)
    drawMountains(activeSet)
    ctx.globalAlpha = 1
  } else {
    drawMountains(activeSet)
  }

  // Painted sea stops at the horizon: the real sea, or the land beside it, carries on from there
  if (SEA_VISTAS[activeSet.id] || (crossfading && SEA_VISTAS[prevSet.id])) {
    ctx.fillStyle = horizonGroundColor
    ctx.fillRect(0, horizonY, SCREEN_WIDTH, SCREEN_HEIGHT - horizonY)
  }

  // Soft atmospheric horizon mist between far mountains and closer hills for rich arcade depth
  const depthMist = ctx.createLinearGradient(0, horizonY - 56, 0, horizonY + 8)
  depthMist.addColorStop(0, 'rgba(0, 0, 0, 0)')
  depthMist.addColorStop(1, atmosphere.skyHorizon)
  ctx.globalAlpha = (0.26 - 0.12 * nightLevel) * (1 - 0.6 * weather.wet)
  ctx.fillStyle = depthMist
  ctx.fillRect(0, horizonY - 56, SCREEN_WIDTH, 64)
  ctx.globalAlpha = 1

  if (crossfading) {
    ctx.globalAlpha = Math.min(1, 2 - 2 * backdropBlend.mix)
    drawHills(prevSet)
    ctx.globalAlpha = Math.min(1, 2 * backdropBlend.mix)
    drawHills(activeSet)
    ctx.globalAlpha = 1
  } else {
    drawHills(activeSet)
  }
  renderStormMist(ctx, horizonY)
}

/** Offscreen canvas the sun is drawn on, so its bands can be cut out as real gaps */
let sunCanvas: HTMLCanvasElement | null = null
/** What the sun canvas last showed */
let sunKey = ''
const SUN_CANVAS = 200

/**
 * The synthwave sun: a gradient disc with horizontal gaps across its lower half. The gaps
 * are cut out (not painted on), so the sky, halo and lasers show through them and they
 * follow the round edge. In hyper mode the gaps slide down and widen as they go.
 */
function drawSun(
  ctx: DrawContext,
  atmosphere: Atmosphere,
  x: number,
  y: number,
  r: number,
  hyper: number,
  time: number,
): void {
  if (!sunCanvas) {
    sunCanvas = document.createElement('canvas')
    sunCanvas.width = SUN_CANVAS
    sunCanvas.height = SUN_CANVAS
  }
  const c = SUN_CANVAS / 2
  // Redraw (and re-upload) only when it looks different: the bands scroll in whole pixels
  const scrollPx = hyper > 0 ? Math.floor((time * 22) % 10) : 0
  const key = `${atmosphere.sunTop}|${atmosphere.sunMid}|${atmosphere.sunBottom}|${r}|${hyper > 0 ? hyper.toFixed(2) : 0}|${scrollPx}`
  if (key === sunKey) {
    ctx.drawImage(sunCanvas, x - c, y - c)
    return
  }
  sunKey = key
  const g = sunCanvas.getContext('2d')
  if (!g) return
  g.clearRect(0, 0, SUN_CANVAS, SUN_CANVAS)

  const grad = g.createLinearGradient(c, c - r, c, c + r)
  grad.addColorStop(0, atmosphere.sunTop)
  grad.addColorStop(0.55, atmosphere.sunMid)
  grad.addColorStop(1, atmosphere.sunBottom)
  g.fillStyle = grad
  g.beginPath()
  g.arc(c, c, r, 0, Math.PI * 2)
  g.fill()

  g.globalCompositeOperation = 'destination-out'
  g.fillStyle = '#000'
  if (hyper > 0) {
    const scroll = scrollPx
    for (let band = -1; band < 9; band++) {
      const by = c - r * 0.15 + band * 10 + scroll
      const t = (by - (c - r * 0.15)) / (r * 1.15)
      if (t < 0 || by > c + r) continue
      g.fillRect(0, by, SUN_CANVAS, 1 + t * 7 * hyper)
    }
  } else {
    // Gaps get wider towards the bottom
    for (let band = 0; band < 6; band++) {
      g.fillRect(0, c + 8 + band * 9, SUN_CANVAS, 2 + Math.floor(band * 1.1))
    }
  }
  g.globalCompositeOperation = 'source-over'

  canvasChanged(sunCanvas)
  ctx.drawImage(sunCanvas, x - c, y - c)
}

interface Star {
  x: number
  /** 0 = top of the sky, 1 = just above the horizon */
  depth: number
  size: number
  colour: string
  twinkleSpeed: number
  phase: number
  /** A few bright stars get a 4-point sparkle */
  sparkle: boolean
}

/** Fixed starfield (same every run), built the first time it's drawn */
let starfield: Star[] | null = null
const buildStars = (): Star[] =>
  Array.from({ length: 190 }, (_, i) => {
    const h = (n: number): number => hash01(i * 17.3 + n)
    const roll = h(4)
    return {
      x: h(1),
      depth: Math.pow(h(2), 1.4), // more stars high up
      size: roll > 0.8 ? 2 : 1,
      colour:
        roll < 0.12
          ? '255, 170, 220'
          : roll < 0.24
            ? '160, 240, 255'
            : '255, 250, 240',
      twinkleSpeed: 1.5 + h(3) * 4,
      phase: h(5) * Math.PI * 2,
      sparkle: i % 19 === 0,
    }
  })

/**
 * Starfield: fades in at dusk, full at night, gone by day. Stars twinkle, fade towards the
 * horizon, drift slowly with the road's curves, and a few bright ones sparkle.
 */
function renderStars(
  ctx: DrawContext,
  state: GameState,
  visibility: number,
  horizonY: number,
  pulse: number,
): void {
  if (visibility < 0.02) return
  const skyH = Math.max(60, horizonY - 30)
  const drift = state.skyOffset * 0.15
  starfield ??= buildStars()
  // Stars are lights: added on top, so the night grade (solid things only) leaves them bright
  ctx.globalCompositeOperation = 'lighter'
  for (const s of starfield) {
    const x = (((s.x * SCREEN_WIDTH + drift) % SCREEN_WIDTH) + SCREEN_WIDTH) % SCREEN_WIDTH
    const y = 8 + s.depth * skyH
    const twinkle =
      0.55 + 0.45 * Math.sin(state.time * s.twinkleSpeed + s.phase)
    const a = Math.min(
      1,
      1.3 * visibility * twinkle * (1 - s.depth * 0.6) * (1 + 0.6 * pulse),
    )
    if (a < 0.03) continue
    ctx.fillStyle = `rgba(${s.colour}, ${a.toFixed(3)})`
    const size = s.size + (pulse > 0.5 && s.size > 1 ? 1 : 0)
    ctx.fillRect(Math.round(x), Math.round(y), size, size)
    if (s.sparkle) {
      const arm = Math.round(2 + 3 * twinkle)
      ctx.fillStyle = `rgba(${s.colour}, ${(a * 0.6).toFixed(3)})`
      ctx.fillRect(Math.round(x) - arm, Math.round(y), arm * 2 + 1, 1)
      ctx.fillRect(Math.round(x), Math.round(y) - arm, 1, arm * 2 + 1)
    }
  }
  ctx.globalCompositeOperation = 'source-over'
}

/**
 * Crescent moon on the opposite side of the sky to the sun: it rises as the sun sets, is
 * high at night and sinks at sunrise, with a soft glow. Hills and mountains cover it near
 * the horizon.
 */
function renderMoon(
  ctx: DrawContext,
  moon: HTMLCanvasElement,
  state: GameState,
  sunAltitude: number,
  horizonY: number,
): void {
  const alt = -sunAltitude // up when the sun is down
  if (alt < -0.25) return
  const x = Math.round(
    SCREEN_WIDTH * 0.27 + ((state.skyOffset * 0.12) % 220) * 0.1,
  )
  const y = Math.round(horizonY - 30 - alt * 170)
  const visible = Math.min(1, (alt + 0.25) * 1.6)

  const glow = ctx.createRadialGradient(x, y, 8, x, y, 70)
  glow.addColorStop(0, `rgba(220, 210, 255, ${(0.35 * visible).toFixed(3)})`)
  glow.addColorStop(1, 'rgba(220, 210, 255, 0)')
  // The halo is light, so it's added (the night grade leaves added light alone)
  ctx.globalCompositeOperation = 'lighter'
  ctx.fillStyle = glow
  ctx.fillRect(x - 70, y - 70, 140, 140)
  ctx.globalCompositeOperation = 'source-over'

  // Solid disc (hides the stars behind it), then the same again added on top so it shines
  ctx.globalAlpha = visible
  ctx.drawImage(moon, x - moon.width / 2, y - moon.height / 2)
  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = visible * MOON_SHINE
  ctx.drawImage(moon, x - moon.width / 2, y - moon.height / 2)
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
}
/** How much of the moon's disc is added back on top as light */
const MOON_SHINE = 0.7

interface LayerFx {
  /** Vertical scale from the base (1 = normal) */
  stretch: number
  /** Red/blue offset in pixels */
  split: number
  /** Max sideways slide of each glitch band in pixels */
  glitch: number
  /** Additive brightness 0..1 */
  glow: number
  /** Changes the glitch pattern each beat */
  seed: number
}

/** Red, green and blue-only copies of a layer (alpha kept), made once per layer. */
const channelCache = new WeakMap<
  HTMLCanvasElement,
  [HTMLCanvasElement, HTMLCanvasElement, HTMLCanvasElement]
>()
function channelsOf(
  layer: HTMLCanvasElement,
): [HTMLCanvasElement, HTMLCanvasElement, HTMLCanvasElement] {
  const hit = channelCache.get(layer)
  if (hit) return hit
  const make = (colour: string): HTMLCanvasElement => {
    const c = document.createElement('canvas')
    c.width = layer.width
    c.height = layer.height
    const g = c.getContext('2d')
    if (!g) throw new Error('Could not create channel canvas')
    g.drawImage(layer, 0, 0)
    g.globalCompositeOperation = 'multiply'
    g.fillStyle = colour
    g.fillRect(0, 0, c.width, c.height)
    g.globalCompositeOperation = 'destination-in'
    g.drawImage(layer, 0, 0)
    return c
  }
  const out: [HTMLCanvasElement, HTMLCanvasElement, HTMLCanvasElement] = [
    make('#ff0000'),
    make('#00ff00'),
    make('#0000ff'),
  ]
  channelCache.set(layer, out)
  return out
}

/** Deterministic 0..1 hash */
const hash01 = (n: number): number => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}

/**
 * Draws a horizontally wrapping layer whose bottom edge sits at `baseY`, with optional
 * beat effects. With the effects at zero the three colour copies line up exactly and
 * add back up to the original image.
 */
function drawWrappedLayer(
  ctx: DrawContext,
  layer: HTMLCanvasElement,
  offset: number,
  baseY: number,
  fx?: LayerFx,
): void {
  const w = layer.width
  const stretch = fx?.stretch ?? 1
  const h = layer.height * stretch
  const top = baseY - h
  const scrollX = ((Math.round(offset) % w) + w) % w
  // Tile across the full dynamic Hor+ viewport (960..1400px) plus 1 spare tile on each side for glitch shifts
  const tiles: number[] = []
  for (let tx = -w - scrollX; tx < SCREEN_WIDTH + w; tx += w) tiles.push(tx)

  const split = fx && fx.split > 0.5 ? fx.split : 0
  const glitch = fx && fx.glitch > 0.5 ? fx.glitch : 0
  const bands = glitch ? BEAT_GLITCH_BANDS : 1
  // The additive drawing here is colour mixing, not light: keep it out of the bloom
  const gpu = ctx as Partial<GpuContext>
  gpu.setEmissive?.(false)

  const drawBand = (img: HTMLCanvasElement, band: number, dx: number): void => {
    const sy = Math.floor((layer.height * band) / bands)
    const sh = Math.floor((layer.height * (band + 1)) / bands) - sy
    const dy = Math.round(top + sy * stretch)
    const dh = Math.round(top + (sy + sh) * stretch) - dy
    for (const tx of tiles) {
      if (tx + dx > SCREEN_WIDTH || tx + dx + w < 0) continue
      ctx.drawImage(img, 0, sy, w, sh, Math.round(tx + dx), dy, w, dh)
    }
  }

  for (let band = 0; band < bands; band++) {
    // Each band slides by its own amount; the pattern changes every beat
    const slide = glitch ? (hash01(fx!.seed * 13 + band) * 2 - 1) * glitch : 0
    if (split) {
      const [r, g, b] = channelsOf(layer)
      drawBand(r, band, slide - split)
      ctx.globalCompositeOperation = 'lighter'
      drawBand(g, band, slide)
      drawBand(b, band, slide + split)
      ctx.globalCompositeOperation = 'source-over'
    } else {
      drawBand(layer, band, slide)
    }
  }

  if (fx && fx.glow > 0.01) {
    // Additive pass brightens the neon edges (preserves outer crossfade alpha)
    const prevAlpha = ctx.globalAlpha
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = prevAlpha * fx.glow
    for (let band = 0; band < bands; band++) {
      const slide = glitch ? (hash01(fx.seed * 13 + band) * 2 - 1) * glitch : 0
      drawBand(layer, band, slide)
    }
    ctx.globalAlpha = prevAlpha
    ctx.globalCompositeOperation = 'source-over'
  }
  gpu.setEmissive?.(true)
}

function renderSkidMarks(
  ctx: DrawContext,
  state: GameState,
): void {
  if (state.skidMarks.length < 2) return

  ctx.lineWidth = 15
  for (let i = 1; i < state.skidMarks.length; i++) {
    const prev = state.skidMarks[i - 1]
    const curr = state.skidMarks[i]
    if (Math.abs(curr.y1 - prev.y1) > 48 || Math.abs(curr.y2 - prev.y2) > 48) continue

    ctx.strokeStyle = `rgba(14, 10, 22, ${curr.alpha.toFixed(2)})`
    ctx.beginPath()
    ctx.moveTo(prev.x1, prev.y1)
    ctx.lineTo(curr.x1, curr.y1)
    ctx.moveTo(prev.x2, prev.y2)
    ctx.lineTo(curr.x2, curr.y2)
    ctx.stroke()
  }
}

/** Cached 3D-shaded billowing cumulus smoke puff sprite (OutRun 2 volumetric tyre smoke) */
let smokePuffCanvas: HTMLCanvasElement | null = null
let smokePuffPinkCanvas: HTMLCanvasElement | null = null
function getSmokePuff(tintedPink = false): HTMLCanvasElement {
  if (tintedPink && smokePuffPinkCanvas) return smokePuffPinkCanvas
  if (!tintedPink && smokePuffCanvas) return smokePuffCanvas
  const size = 128
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  const g = c.getContext('2d')!
  const shadowRgb = tintedPink ? '194, 146, 178' : '148, 154, 174'
  const midRgb = tintedPink ? '248, 206, 232' : '226, 230, 240'
  const litRgb = tintedPink ? '255, 242, 250' : '255, 255, 255'

  const drawLobe = (lx: number, ly: number, lr: number, rgb: string, a: number): void => {
    const grad = g.createRadialGradient(lx, ly, lr * 0.08, lx, ly, lr)
    grad.addColorStop(0, `rgba(${rgb}, ${a.toFixed(3)})`)
    grad.addColorStop(0.55, `rgba(${rgb}, ${(a * 0.52).toFixed(3)})`)
    grad.addColorStop(1, `rgba(${rgb}, 0)`)
    g.fillStyle = grad
    g.fillRect(0, 0, size, size)
  }

  // Shaded underside belly for 3D cloud volume
  drawLobe(68, 80, 44, shadowRgb, 0.42)
  drawLobe(48, 78, 36, shadowRgb, 0.34)
  drawLobe(84, 72, 34, shadowRgb, 0.32)

  // Soft billowing cumulus mid-body lobes
  drawLobe(64, 62, 46, midRgb, 0.56)
  drawLobe(42, 64, 34, midRgb, 0.44)
  drawLobe(86, 60, 36, midRgb, 0.44)
  drawLobe(56, 44, 34, midRgb, 0.42)
  drawLobe(76, 48, 32, midRgb, 0.38)

  // Sunlit upper-left crown highlights so overlapping puffs read as distinct 3D billows
  drawLobe(52, 44, 28, litRgb, 0.54)
  drawLobe(70, 48, 24, litRgb, 0.42)
  drawLobe(40, 56, 22, litRgb, 0.34)

  if (tintedPink) smokePuffPinkCanvas = c
  else smokePuffCanvas = c
  return c
}

function renderParticles(
  ctx: DrawContext,
  state: GameState,
  layer: 'back' | 'front',
): void {
  const puff = getSmokePuff(false)
  const pinkPuff = getSmokePuff(true)
  for (const p of state.particles) {
    const isFront = p.kind === 'spark' || Boolean(p.front)
    if ((layer === 'front') !== isFront) continue

    const progress = p.life / p.maxLife
    if (p.kind === 'smoke') {
      // Airy rising OutRun 2 tyre smoke: emerges softly at the tyre, curls up and expands behind the car
      const fadeIn = Math.min(1, progress / 0.14)
      const fadeOut = Math.pow(clamp(1 - progress, 0, 1), 1.5)
      ctx.globalAlpha = fadeIn * fadeOut * 0.36
      const w = Math.max(8, p.size * 1.12)
      const h = Math.max(8, p.size)
      const img = p.color === '#ffe0f1' ? pinkPuff : puff
      // Gentle curl & horizontal mirror variety while keeping sunlit crown on top and shaded belly underneath
      const seed = (p.maxLife * 31.7) % 1
      const flipX = seed > 0.5 ? -1 : 1
      const tilt = (seed - 0.5) * 0.45 + (p.vx >= 0 ? 1 : -1) * progress * 0.25
      ctx.save()
      ctx.translate(p.x, p.y)
      ctx.rotate(tilt)
      ctx.scale(flipX, 1)
      ctx.drawImage(img, -w / 2, -h / 2, w, h)
      ctx.restore()
      continue
    }

    const alpha = clamp(1 - progress, 0, 1)
    ctx.globalAlpha = p.kind === 'spark' ? alpha : alpha * 0.72
    ctx.fillStyle = p.color

    const s = Math.max(2, Math.round(p.size))
    ctx.fillRect(Math.round(p.x - s / 2), Math.round(p.y - s / 2), s, s)
  }
  ctx.globalAlpha = 1
}

/** Vertical shift of the player car on screen: suspension bounce, hill tilt and beat-stripe bumps */
function playerCarBob(state: GameState, slope: number): number {
  const speedRatio = clamp(state.speed / MAX_SPEED, 0, 1.2)
  const offRoad = Math.abs(state.playerX) > 1.03
  const bounceAmp = offRoad
    ? 4.6
    : Math.abs(state.driftAngle) > 0.3
      ? 1.5
      : 1.2
  const bounce =
    speedRatio > 0.02 ? Math.sin(state.time * 46) * bounceAmp * speedRatio : 0
  const slopeOffset = clamp(-slope * 10, -5, 5)
  // Bump over a beat stripe: the car dips onto its springs and rebounds
  const bumpT = state.stripeBumpAge / STRIPE_BUMP_TIME
  const stripeBump =
    bumpT < 1
      ? Math.cos(bumpT * Math.PI * 3) * (1 - bumpT) * (1 - bumpT) * 7 * state.stripeBumpSize
      : 0
  return bounce + slopeOffset + stripeBump
}

/**
 * 3D Ferrari Testarossa shadow caster mesh in car-local meters (origin at rear axle midpoint on ground):
 * +X = right, +Y = up from road, +Z = forward (nose).
 * Includes wide rear haunches, tapered nose overhang, cabin roof, and rear wing.
 */
const CAR_3D_FLOOR_POLY: ReadonlyArray<readonly [number, number]> = [
  [-0.99, -0.92], // rear-left bumper corner
  [0.99, -0.92],  // rear-right bumper corner
  [1.01, -0.15],  // rear-right wide Testarossa haunch
  [0.96, 2.05],   // front-right fender
  [0.82, 3.35],   // front-right nose overhang
  [-0.82, 3.35],  // front-left nose overhang
  [-0.96, 2.05],  // front-left fender
  [-1.01, -0.15], // rear-left wide Testarossa haunch
]

const CAR_3D_BODY_VERTS: ReadonlyArray<readonly [number, number, number]> = [
  // Lower sills (ground clearance ~0.16m)
  [-0.99, 0.16, -0.92], [0.99, 0.16, -0.92],
  [1.01, 0.18, 0.2], [-1.01, 0.18, 0.2],
  [0.94, 0.18, 2.3], [-0.94, 0.18, 2.3],
  [0.80, 0.22, 3.35], [-0.80, 0.22, 3.35],
  // Beltline / rear decklid / sloped wedge nose
  [-0.98, 0.80, -0.88], [0.98, 0.80, -0.88],
  [0.96, 0.78, 0.55], [-0.96, 0.78, 0.55],
  [0.90, 0.64, 2.35], [-0.90, 0.64, 2.35],
  [0.78, 0.52, 3.30], [-0.78, 0.52, 3.30],
  // Cabin roof
  [-0.64, 1.12, 0.25], [0.64, 1.12, 0.25],
  [0.60, 1.10, 1.45], [-0.60, 1.10, 1.45],
  // Rear arcade wing
  [-0.97, 1.06, -0.86], [0.97, 1.06, -0.86],
  [0.97, 1.04, -0.52], [-0.97, 1.04, -0.52],
]

/** Real 3D wheel contact centres in car-local meters (rear axle at z=0, front axle at z=+2.55m) */
const CAR_3D_WHEELS: ReadonlyArray<{ x: number; z: number; rx: number; rz: number; side: -1 | 1; isFront: boolean }> = [
  { x: -0.84, z: 0.0, rx: 0.24, rz: 0.44, side: -1, isFront: false },
  { x: 0.84, z: 0.0, rx: 0.24, rz: 0.44, side: 1, isFront: false },
  { x: -0.80, z: 2.55, rx: 0.21, rz: 0.40, side: -1, isFront: true },
  { x: 0.80, z: 2.55, rx: 0.21, rz: 0.40, side: 1, isFront: true },
]

/** Distance between the rear tyres in the straight-ahead sprite (pixels) */
const REAR_TRACK_SPRITE_PX = 176.8
const REAR_TRACK_METERS = 1.68

interface ShadowPt {
  x: number
  y: number
}

/** Andrew's monotone chain 2D convex hull for clean shadow-volume silhouettes */
function convexHull2D(pts: ShadowPt[]): ShadowPt[] {
  if (pts.length <= 3) return pts
  const sorted = pts.slice().sort((a, b) => (a.x !== b.x ? a.x - b.x : a.y - b.y))
  const cross = (o: ShadowPt, a: ShadowPt, b: ShadowPt): number =>
    (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x)
  const lower: ShadowPt[] = []
  for (const p of sorted) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop()
    lower.push(p)
  }
  const upper: ShadowPt[] = []
  for (let i = sorted.length - 1; i >= 0; i--) {
    const p = sorted[i]
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop()
    upper.push(p)
  }
  lower.pop()
  upper.pop()
  return lower.concat(upper)
}

/** Computes the live 3D light direction vector (Lx, Ly, Lz) pointing toward the active sun or moon */
function computeSceneLight3D(
  state: GameState,
  atmosphere: Atmosphere,
  roadCurve: number,
): { lx: number; ly: number; lz: number; strength: number; tint: string } {
  const isNight = atmosphere.sunAltitude < -0.05
  // Heading rotates smoothly as the road bends (skyOffset tracks cumulative heading + curve lean)
  const headingAz = state.skyOffset * 0.0024 + roadCurve * 0.06
  if (!isNight) {
    // Sun sweeps across the front hemisphere; angled slightly right by default for crisp sculptural shadows
    const sunAz = 0.58 + Math.sin(headingAz) * 0.85
    // High sun at midday (~52°) -> low dramatic sunset shadow (~16°) at dusk
    const elev = clamp(0.28 + Math.max(0, atmosphere.sunAltitude) * 0.62, 0.28, 0.90)
    const cosE = Math.cos(elev)
    const overcast = 1 - weather.wet * 0.72
    const duskMix = clamp(1 - atmosphere.sunAltitude * 2.2, 0, 1)
    return {
      lx: Math.sin(sunAz) * cosE,
      ly: Math.sin(elev),
      lz: Math.cos(sunAz) * cosE,
      strength: clamp((0.72 + 0.28 * atmosphere.sunAltitude) * overcast, 0.16, 1),
      tint: duskMix > 0.35 ? '18, 6, 30' : '8, 6, 22',
    }
  }
  // Moonlight comes from the opposite upper-left hemisphere (matching renderMoon)
  const moonAz = -0.62 + Math.sin(headingAz) * 0.65
  const moonElev = clamp(0.42 + Math.max(0, -atmosphere.sunAltitude) * 0.35, 0.42, 0.78)
  const cosE = Math.cos(moonElev)
  const moonStrength = clamp((-atmosphere.sunAltitude) * 0.45 * (1 - weather.wet * 0.7), 0.12, 0.42)
  return {
    lx: Math.sin(moonAz) * cosE,
    ly: Math.sin(moonElev),
    lz: Math.cos(moonAz) * cosE,
    strength: moonStrength,
    tint: '4, 6, 20',
  }
}

/** Traces a smoothly rounded closed curve through a polygon's edge midpoints (zero boxy corners!) */
function traceSmoothClosedPoly(ctx: CanvasRenderingContext2D, pts: readonly ShadowPt[]): void {
  const n = pts.length
  if (n < 3) return
  const midX = (pts[n - 1].x + pts[0].x) * 0.5
  const midY = (pts[n - 1].y + pts[0].y) * 0.5
  ctx.beginPath()
  ctx.moveTo(midX, midY)
  for (let i = 0; i < n; i++) {
    const curr = pts[i]
    const next = pts[(i + 1) % n]
    ctx.quadraticCurveTo(curr.x, curr.y, (curr.x + next.x) * 0.5, (curr.y + next.y) * 0.5)
  }
  ctx.closePath()
}

/** Reusable half-resolution offscreen canvas for silky Gaussian-feathered 3D car shadows */
const SHADOW_BUF_W = 320
const SHADOW_BUF_H = 160
const SHADOW_BUF_SCALE = 0.5 // 640×320 logical screen footprint, bilinear-upscaled on GPU
let carShadowCanvas: HTMLCanvasElement | null = null
let carShadowCtx: CanvasRenderingContext2D | null = null
let carShadowKey = ''
let smoothedCarSlope = 0
let lastSlopeTime = 0

/**
 * Measures the actual local road slope (`dy / dz`) directly beneath the player car's wheelbase
 * (`PLAYER_Z` ± a couple of segments) and smooths it gently so hill crests and valleys never snap.
 */
function measureCarRoadSlope(
  chosen: (n: number) => RoadSegment | undefined,
  basePercent: number,
  fallbackSlope: number,
  time: number,
): number {
  const segA = chosen(2)
  const segB = chosen(6)
  let raw = fallbackSlope
  if (segA && segB) {
    const yA = lerp(segA.p1.world.y, segA.p2.world.y, basePercent)
    const yB = lerp(segB.p1.world.y, segB.p2.world.y, basePercent)
    raw = (yB - yA) / (4 * SEGMENT_LENGTH)
  }
  const dt = Math.min(0.1, Math.max(0, time - lastSlopeTime))
  lastSlopeTime = time
  smoothedCarSlope += (raw - smoothedCarSlope) * Math.min(1, dt * 14 + 0.05)
  return clamp(smoothedCarSlope, -0.65, 0.65)
}

function getCarShadowBuffer(): { canvas: HTMLCanvasElement; g: CanvasRenderingContext2D } {
  if (!carShadowCanvas) {
    carShadowCanvas = document.createElement('canvas')
    carShadowCanvas.width = SHADOW_BUF_W
    carShadowCanvas.height = SHADOW_BUF_H
    carShadowCtx = carShadowCanvas.getContext('2d')!
  }
  return { canvas: carShadowCanvas, g: carShadowCtx! }
}

/**
 * Draws the true 3D ray-projected, Gaussian-feathered ground shadow & road-contact layer
 * beneath the player car:
 * 1. Softly feathered 3D directional cast shadow of the Ferrari body, cabin & rear wing from
 *    the live sun/moon light vector (rotating smoothly as you corner, lengthening at sunset)
 * 2. Inverted wet-asphalt reflection in rain
 * 3. Subtle feathered under-chassis ambient occlusion hugging the rounded Testarossa footprint
 * 4. Soft feathered 3D wheel contact shadows with cornering weight transfer onto loaded tires
 * 5. Continuous wet-road tire spray plumes in rain and warm dust wisps on desert roads
 */
function renderPlayerCarGroundLayer(
  ctx: DrawContext,
  state: GameState,
  car: HTMLCanvasElement,
  anchors: SpriteAtlas['car']['anchors'][number],
  carX: number,
  groundY: number,
  carY: number,
  carDrawW: number,
  carDrawH: number,
  scaleX: number,
  scaleY: number,
  bob: number,
  squat: number,
  carSlope: number,
  horizonShift: number,
  roadCurve: number,
  atmosphere: Atmosphere,
  ghost: boolean,
): void {
  const rearL = {
    x: carX + anchors.leftTire.x * scaleX,
    y: groundY + anchors.leftTire.y * scaleY,
  }
  const rearR = {
    x: carX + anchors.rightTire.x * scaleX,
    y: groundY + anchors.rightTire.y * scaleY,
  }
  const front = anchors.frontTire
    ? {
        x: carX + anchors.frontTire.x * scaleX,
        y: groundY + anchors.frontTire.y * scaleY,
      }
    : null

  // True 3D sloped-road pinhole projector locked to the exact rear-axle contact point & live hill pitch
  const rearMidX = (rearL.x + rearR.x) * 0.5
  const rearMidY = (rearL.y + rearR.y) * 0.5 + 1.5
  const vpX = SCREEN_WIDTH * 0.5 + clamp(roadCurve * 26, -75, 75)
  const vpY = SCREEN_HEIGHT * 0.5 + horizonShift
  const pxPerMeter = (REAR_TRACK_SPRITE_PX * scaleX) / REAR_TRACK_METERS

  // World-space origin of the offscreen feathered shadow buffer (centered on car's footprint)
  const bufOriginX = rearMidX - SHADOW_BUF_W / (2 * SHADOW_BUF_SCALE)
  const bufOriginY = rearMidY - 20 - SHADOW_BUF_H / (2 * SHADOW_BUF_SCALE)

  const projectToBuf = (wx: number, wz: number): ShadowPt => {
    const camZ = Math.max(1.45, SHADOW_CAM_DIST_M + wz)
    const persp = SHADOW_CAM_DIST_M / camZ
    const sx = vpX + (rearMidX - vpX) * persp + wx * pxPerMeter * persp
    // Follow the actual hill elevation along the car's longitudinal depth (`wz * carSlope`)!
    const hillDy = wz * carSlope * 0.62 * pxPerMeter * persp
    const sy = vpY + (rearMidY - vpY) * persp - hillDy
    return {
      x: (sx - bufOriginX) * SHADOW_BUF_SCALE,
      y: (sy - bufOriginY) * SHADOW_BUF_SCALE,
    }
  }

  // Exact 3D car rotation (yaw + outward cornering body roll)
  const yawRad = state.visualYaw * PLAYER_MAX_YAW_RAD
  const cosY = Math.cos(yawRad)
  const sinY = Math.sin(yawRad)
  const rollRad = clamp(-state.visualYaw * 0.055 - state.lateralVelocity * 0.012, -0.09, 0.09)
  const cosR = Math.cos(rollRad)
  const sinR = Math.sin(rollRad)
  const rideDrop = clamp((bob + squat) * 0.012, -0.06, 0.08)

  const localToWorld3D = (lx: number, ly: number, lz: number): [number, number, number] => {
    const ry0 = ly - 0.22
    const rx = lx * cosR - ry0 * sinR
    const ry = Math.max(0.02, lx * sinR + ry0 * cosR + 0.22 - rideDrop)
    const wx = rx * cosY + lz * sinY
    const wz = -rx * sinY + lz * cosY
    return [wx, ry, wz]
  }

  const compress = clamp((bob + squat) / 8, -1, 1)
  const ghostScale = ghost ? 0.35 : 1
  const light = computeSceneLight3D(state, atmosphere, roadCurve)
  // Restrained 3D shadow throw so sunset shadows stretch gracefully without looking blocky
  const castFactorX = clamp(light.lx / light.ly, -1.35, 1.35) * 0.72
  const castFactorZ = clamp(light.lz / light.ly, -1.1, 1.1) * 0.58

  // 1. Render silky, Gaussian-feathered 3D shadow (cast + under-car AO + tire patches) to offscreen buffer
  const { canvas: sCanvas, g } = getCarShadowBuffer()
  const key = `${Math.round(state.visualYaw * 120)}|${Math.round(carSlope * 30)}|${Math.round(castFactorX * 40)}|${Math.round(castFactorZ * 40)}|${Math.round(horizonShift)}|${Math.round(roadCurve * 10)}|${Math.round(compress * 10)}|${Math.round(scaleX * 100)}|${Math.round(light.strength * 20)}|${Math.round(weather.wet * 10)}|${light.tint}`
  if (key !== carShadowKey) {
    carShadowKey = key
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.clearRect(0, 0, SHADOW_BUF_W, SHADOW_BUF_H)

    // Pass A: Softly feathered directional 3D cast shadow (body hull + cabin + rear wing)
    const castPts: ShadowPt[] = []
    for (const [lx, ly, lz] of CAR_3D_BODY_VERTS) {
      const [wx, wy, wz] = localToWorld3D(lx * 0.96, ly, lz)
      castPts.push(projectToBuf(wx - wy * castFactorX, wz - wy * castFactorZ))
    }
    const castHull = convexHull2D(castPts)
    const castBlur = 7.5 + weather.wet * 4.5
    const castAlpha = 0.14 + 0.18 * light.strength
    g.save()
    g.filter = `blur(${castBlur.toFixed(1)}px)`
    g.fillStyle = `rgba(${light.tint}, ${castAlpha.toFixed(3)})`
    traceSmoothClosedPoly(g, castHull)
    g.fill()
    g.restore()

    // Pass B: Subtle feathered under-chassis ambient occlusion tucked beneath the rounded Testarossa body
    const floorPts: ShadowPt[] = []
    for (const [fx, fz] of CAR_3D_FLOOR_POLY) {
      const wx = fx * 0.90 * cosY + fz * 0.94 * sinY
      const wz = -fx * 0.90 * sinY + fz * 0.94 * cosY
      floorPts.push(projectToBuf(wx, wz))
    }
    const aoAlpha = 0.28 + 0.08 * compress
    g.save()
    g.filter = 'blur(5px)'
    g.fillStyle = `rgba(10, 6, 22, ${aoAlpha.toFixed(3)})`
    traceSmoothClosedPoly(g, floorPts)
    g.fill()
    g.restore()

    // Pass C: Soft feathered 3D tire contact shadows with subtle cornering weight transfer
    const driftLoad = clamp(state.visualYaw * 1.25, -1, 1)
    g.save()
    g.filter = 'blur(2.5px)'
    for (const w of CAR_3D_WHEELS) {
      const weightTransfer = -driftLoad * w.side * 0.14
      const tireAlpha = clamp((w.isFront ? 0.30 : 0.42) + weightTransfer + 0.06 * compress, 0.2, 0.56)
      const pts: ShadowPt[] = []
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2
        const lx = w.x + Math.cos(a) * w.rx * (1.1 + Math.max(0, weightTransfer) * 0.25)
        const lz = w.z + Math.sin(a) * w.rz * 1.05
        const wx = lx * cosY + lz * sinY
        const wz = -lx * sinY + lz * cosY
        pts.push(projectToBuf(wx, wz))
      }
      g.fillStyle = `rgba(8, 4, 18, ${tireAlpha.toFixed(3)})`
      traceSmoothClosedPoly(g, pts)
      g.fill()
    }
    // Soft contact kiss directly beneath the sprite's visible rubber treads
    const padScale = (scaleX / 0.9) * SHADOW_BUF_SCALE
    g.fillStyle = 'rgba(6, 3, 14, 0.38)'
    for (const [pt, rx, ry] of [
      [rearL, 19 * padScale, 4.2 * padScale],
      [rearR, 19 * padScale, 4.2 * padScale],
      ...(front ? ([[front, 13 * padScale, 3.4 * padScale]] as const) : []),
    ] as const) {
      g.beginPath()
      g.ellipse(
        (pt.x - bufOriginX) * SHADOW_BUF_SCALE,
        (pt.y + 1 - bufOriginY) * SHADOW_BUF_SCALE,
        rx,
        ry,
        0,
        0,
        Math.PI * 2,
      )
      g.fill()
    }
    g.restore()
    canvasChanged(sCanvas)
  }

  // Draw the feathered 3D shadow smoothly onto the tarmac
  ctx.save()
  ctx.globalAlpha = ghostScale
  ctx.drawImage(
    sCanvas,
    bufOriginX,
    bufOriginY,
    SHADOW_BUF_W / SHADOW_BUF_SCALE,
    SHADOW_BUF_H / SHADOW_BUF_SCALE,
  )
  ctx.restore()

  // 2. Wet-asphalt inverted reflection of the car body in rain
  if (weather.wet > 0.01) {
    const axisY = (rearL.y + rearR.y) / 2
    ctx.save()
    ctx.translate(0, axisY)
    ctx.scale(1, -0.46)
    ctx.translate(0, -axisY)
    ctx.globalAlpha = weather.wet * (0.16 + nightLevel * 0.14) * ghostScale
    ctx.drawImage(car, carX, carY, carDrawW, carDrawH)
    ctx.restore()
  }

  // 3. Continuous road-contact tire spray (rain) and dust wisps (desert) at speed
  const speedRatio = clamp(state.speed / MAX_SPEED, 0, 1.2)
  if (weather.wet > 0.05 && speedRatio > 0.12) {
    const sprayStrength = weather.wet * Math.min(1, speedRatio * 1.15)
    const tires = [
      { pt: rearL, side: -1, scale: 1 },
      { pt: rearR, side: 1, scale: 1 },
      ...(front ? [{ pt: front, side: front.x < rearL.x ? -1 : 1, scale: 0.6 }] : []),
    ]
    for (const { pt, side, scale } of tires) {
      for (let i = 0; i < 4; i++) {
        const phase = (state.time * (3.6 + speedRatio * 2.4) + i / 4 + (side > 0 ? 0.37 : 0)) % 1
        const px = pt.x + side * (4 + phase * 26 * scale) - state.visualYaw * phase * 18
        const py = pt.y + 1 - phase * 18 * scale + phase * phase * 12 * scale
        const r = (5 + phase * 13) * scale
        const a = sprayStrength * (1 - phase) * 0.24
        const mist = ctx.createRadialGradient(px, py, 0, px, py, r)
        mist.addColorStop(0, `rgba(205, 228, 250, ${a.toFixed(3)})`)
        mist.addColorStop(1, 'rgba(205, 228, 250, 0)')
        ctx.fillStyle = mist
        ctx.fillRect(px - r, py - r, r * 2, r * 2)
      }
    }
  }
  if (weather.dust > 0.05 && speedRatio > 0.15) {
    const dustStrength = weather.dust * Math.min(1, speedRatio)
    for (const [pt, side] of [
      [rearL, -1],
      [rearR, 1],
    ] as const) {
      for (let i = 0; i < 3; i++) {
        const phase = (state.time * (2.4 + speedRatio * 1.6) + i / 3 + (side > 0 ? 0.5 : 0)) % 1
        const px = pt.x + side * (6 + phase * 30) - state.visualYaw * phase * 16
        const py = pt.y + 1 - phase * 12
        const r = 7 + phase * 16
        const a = dustStrength * (1 - phase) * 0.22
        const puff = ctx.createRadialGradient(px, py, 0, px, py, r)
        puff.addColorStop(0, `rgba(218, 182, 132, ${a.toFixed(3)})`)
        puff.addColorStop(1, 'rgba(218, 182, 132, 0)')
        ctx.fillStyle = puff
        ctx.fillRect(px - r, py - r, r * 2, r * 2)
      }
    }
  }
  // Crisp white powdery snow flurries kicked up behind the tyres on Alpine Snow Pass
  if (weather.snow > 0.05 && speedRatio > 0.14) {
    const snowStrength = weather.snow * Math.min(1, speedRatio * 1.1)
    for (const [pt, side] of [
      [rearL, -1],
      [rearR, 1],
    ] as const) {
      for (let i = 0; i < 4; i++) {
        const phase = (state.time * (3.0 + speedRatio * 2.0) + i / 4 + (side > 0 ? 0.42 : 0)) % 1
        const px = pt.x + side * (5 + phase * 28) - state.visualYaw * phase * 18
        const py = pt.y + 1 - phase * 16 + phase * phase * 9
        const r = 6 + phase * 15
        const a = snowStrength * (1 - phase) * 0.28
        const puff = ctx.createRadialGradient(px, py, 0, px, py, r)
        puff.addColorStop(0, `rgba(235, 246, 255, ${a.toFixed(3)})`)
        puff.addColorStop(1, 'rgba(235, 246, 255, 0)')
        ctx.fillStyle = puff
        ctx.fillRect(px - r, py - r, r * 2, r * 2)
      }
    }
  }
  // Swirling autumn leaves kicked up off the road in the Ferrari's wake on Autumn Roads
  if (weather.leaves > 0.05 && speedRatio > 0.18) {
    const wakeStrength = weather.leaves * Math.min(1, speedRatio * 1.15)
    for (const [pt, side] of [
      [rearL, -1],
      [rearR, 1],
    ] as const) {
      for (let i = 0; i < 4; i++) {
        const phase = (state.time * (2.6 + speedRatio * 2.2) + i / 4 + (side > 0 ? 0.31 : 0)) % 1
        const swirl = Math.sin(phase * Math.PI * 3 + i) * 7
        const px = pt.x + side * (8 + phase * 44) - state.visualYaw * phase * 22 + swirl
        const py = pt.y + 1 - Math.sin(phase * Math.PI) * 24 + phase * 6
        const angle = state.time * 7 * side + i * 1.9
        const len = 6.5 - phase * 2.2
        const dx = Math.cos(angle) * len * 0.5
        const dy = Math.sin(angle) * len * 0.5
        const [cr, cg, cb] = LEAF_PALETTE[(i + (side > 0 ? 2 : 0)) % LEAF_PALETTE.length]
        setFill(ctx, cr, cg, cb, wakeStrength * (1 - phase) * 0.85)
        fillSegment(ctx, px - dx, py - dy, px + dx, py + dy, 3.2 - phase * 1.1)
      }
    }
  }
}

/** Draws the player's car, or one of its light masks (`top` is its first row), or a strip of one, at its exact angle */
function drawCarLayer(ctx: DrawContext, pieces: CarPiece[], img: HTMLCanvasElement, top: number, from = 0, to = img.width): void {
  for (const { x0, x1, y0, y1, move } of pieces) {
    const a = Math.max(x0, from)
    const w = Math.min(x1, to) - a
    if (w <= 0) continue
    ctx.save()
    ctx.transform(...move)
    ctx.drawImage(img, a, top + y0, w, y1 - y0, a, y0, w, y1 - y0)
    ctx.restore()
  }
}

/** The rims and rear tread of the player's car, rolling: the spokes smear with speed, and a glint goes on turning */
function drawCarWheels(ctx: DrawContext, pieces: CarPiece[], wheels: CarWheels, frame: number, state: GameState): void {
  const turn = state.wheelTurn
  const solid = ctx.globalAlpha
  const { strips, top } = wheels.treads[frame]
  // (0.33: under half a block a frame, so they never seem to roll back. See MAX_STEP in wheels.ts)
  const step = Math.floor((turn[0] * 0.33 % 1) * TREAD_STEPS)
  for (const { x0, x1, y0, move } of pieces) {
    if (y0 > top || y0 === 0 && pieces.length > 1) continue
    ctx.save()
    ctx.transform(...move)
    ctx.globalAlpha = solid * (1 - 0.4 * wheelBlur(state, 0))
    ctx.drawImage(strips, x0, step * TREAD_HEIGHT, x1 - x0, TREAD_HEIGHT, x0, top, x1 - x0, TREAD_HEIGHT)
    ctx.restore()
  }
  wheels.rims[frame]?.forEach(([x, y, ux, uy, vx, vy], i) => {
    const piece = pieces.find((p) => x >= p.x0 && x < p.x1 && y >= p.y0 && y < p.y1)
    if (!piece) return
    const blur = wheelBlur(state, i as 0 | 1)
    const layer = (img: HTMLCanvasElement, alpha: number, angle: number): void => {
      if (alpha < 0.01) return
      ctx.save()
      ctx.globalAlpha = solid * alpha
      ctx.transform(...piece.move)
      ctx.transform(ux, uy, vx, vy, x, y)
      ctx.rotate(angle)
      ctx.drawImage(img, -1, -1, 2, 2)
      ctx.restore()
    }
    layer(wheels.blurred, 1, 0)
    layer(wheels.disc, 1 - blur, turn[i])
    layer(wheels.glint, blur, turn[i])
  })
}

// Each sign sweeps a narrow strip from the rear glass towards its side of the car.
// Work in sprite coordinates: body roll, bob and drift perspective apply to both passes.
function renderSceneryGlints(
  ctx: DrawContext, pieces: CarPiece[], mask: HTMLCanvasElement, chosen: (n: number) => RoadSegment | undefined,
  carSegment: number, worldX: number, rearCentre: number, driftYaw: number,
): void {
  const reach = 18 // segments on either side of the car, ~0.29 s total at top speed
  const height = mask.height / 2
  ctx.save()
  const opacity = ctx.globalAlpha * (0.38 + 0.58 * nightLevel)
  ctx.globalCompositeOperation = 'lighter'
  for (let n = Math.ceil(carSegment - reach); n <= carSegment + reach; n++) {
    const seg = chosen(n)
    if (!seg) continue
    const pass = (carSegment - n) / reach // -1 approaching .. +1 passed
    for (const item of seg.sprites) {
      const pink = item.kind === 'miamiHotel' || item.kind === 'neonSignArcade'
      if (!pink && item.kind !== 'miamiClub' && item.kind !== 'neonSignDisco') continue
      const lateral = seg.lateral + item.offset - worldX
      const strength = (1 - pass * pass) ** 2 * clamp(1 - Math.abs(lateral) / 4.5, 0, 1)
      if (strength < 0.015) continue
      const side = Math.sign(lateral)
      const straightSweep = side * (32 + pass * 120)
      // In a slide the glass catches the sign first, then the outside shoulder turns through it.
      const outside = -Math.sign(driftYaw)
      const driftSweep = outside * (28 + pass * 115) + side * 15 * (1 - pass) / 2
      const centre = rearCentre + lerp(straightSweep, driftSweep, smoothstep01(Math.abs(driftYaw) / 0.55))
      const x = Math.round(centre - 10)
      const row = pink ? 0 : height
      ctx.globalAlpha = strength * opacity
      drawCarLayer(ctx, pieces, mask, row, x, x + 18)
      ctx.globalAlpha *= 0.46
      drawCarLayer(ctx, pieces, mask, row, x + 22, x + 25)
    }
  }
  ctx.restore()
}

/** A beat line passing under the car: how quickly its light fades, and when it's gone (seconds) */
const BEAT_LIGHT_FADE = 0.14
const BEAT_LIGHT_TIME = 0.6

/** How bright the light from the line just crossed is: 0 = none, 1 = the first beat of a bar */
function beatLight(state: GameState): number {
  if (state.stripeBumpAge >= BEAT_LIGHT_TIME) return 0
  return (state.roadBeatLast % 4 === 0 ? 1 : 0.75) * beatLineStrength(state)
}

/** One of the car's light masks (0 pink, 1 blue, 2 pink lamplight, 3 amber lamplight), at strength `a`. In car pixels. */
function drawCarLight(ctx: DrawContext, pieces: CarPiece[], masks: HTMLCanvasElement, which: 0 | 1 | 2 | 3, a: number): void {
  if (a < 0.01) return
  const height = masks.height / 4
  ctx.save()
  ;(ctx as Partial<GpuContext>).setEmissive?.(0.45)
  // Mixed into the paint first: light only added on top washes the paint out
  ctx.globalAlpha = a * 0.85
  drawCarLayer(ctx, pieces, masks, which * height)
  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = a * 0.6
  drawCarLayer(ctx, pieces, masks, which * height)
  ;(ctx as Partial<GpuContext>).setEmissive?.(true)
  ctx.restore()
}

/** The same light on the tarmac under the car, drawn before the car */
function renderBeatUnderglow(ctx: DrawContext, state: GameState, cx: number, y: number, w: number): void {
  const a = beatLight(state) * Math.exp(-state.stripeBumpAge / (BEAT_LIGHT_FADE * 1.5))
  if (a < 0.01) return
  const [r, g, b] = roadWaveColour(state.roadBeatLast)
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = a
  ctx.translate(cx, y)
  ctx.scale(1, 0.24)
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, w)
  glow.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.9)`)
  glow.addColorStop(0.45, `rgba(${r}, ${g}, ${b}, 0.45)`)
  glow.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`)
  ctx.fillStyle = glow
  ctx.fillRect(-w, -w, w * 2, w * 2)
  ctx.restore()
}

function renderPlayerCar(
  ctx: DrawContext,
  state: GameState,
  sprites: SpriteAtlas,
  residualSlope: number,
  horizonShift: number,
  roadCurve: number,
  atmosphere: Atmosphere,
  chosen: (n: number) => RoadSegment | undefined,
  basePercent: number,
  cameraLateral: number,
): void {
  const burnout = introBurnoutPose(state.phase, state.phaseTime, Boolean(state.startScreen) || isTitleCardHolding(state))
  const { frame: frameIdx, anchors, pieces, last } = playerCarPose(state, sprites.car)
  const { wheels } = sprites.car
  const wheelFrame: 0 | 1 = wheels
    ? 0
    : burnout.active
    ? Math.floor(state.time * 28) % 2 === 0
      ? 0
      : 1
    : Math.floor(state.position / 65) % 2 === 0
      ? 0
      : 1
  const car = sprites.car.frames[frameIdx][wheelFrame]

  // Keep the car planted on the tarmac across hills & crests (subtle nose pitch only, never floating up)
  const hillLift = clamp(-residualSlope * 14, -6, 6)
  const basePlace = playerCarPlacement(state.visualYaw, state.driftDepth, car.width, car.height)
  const scaleX = basePlace.scaleX * burnout.scaleMult
  const scaleY = basePlace.scaleY * burnout.scaleMult
  const carDrawW = car.width * scaleX
  const carDrawH = car.height * scaleY
  // (Not rounded to whole pixels sideways: that shows as a shiver while the car glides round)
  const carX = basePlace.x + (basePlace.w - carDrawW) * 0.5 + burnout.offsetX
  const groundY = Math.round(basePlace.groundY + (basePlace.h - carDrawH) + burnout.offsetY + hillLift)

  const bob = playerCarBob(state, 0)
  // V12 idle rev tremble & blip squat on 3-2-1, plus deep launch squat off the line
  const stagingRev =
    state.phase === 'countdown' && !state.startScreen && !isTitleCardHolding(state) && state.phaseTime >= 0 && state.phaseTime % 1 < 0.24
  const revTremble =
    burnout.active
      ? Math.sin(state.time * 72) * 1.1
      : stagingRev
        ? Math.sin(state.time * 68) * 0.85
        : 0
  const launchSquat =
    state.phase === 'racing' && state.raceTime < 0.45 ? 3.5 * (1 - state.raceTime / 0.45) : 0
  // Suspension squat under hard braking, turbo boost, cornering drift load, burnout, or launch
  const brakeSquat = state.isBraking && state.speed > 400 ? 2.4 : 0
  const boostSquat = state.boostTimer > 0 ? 1.8 : 0
  const driftLoadSquat = Math.abs(state.driftAngle) * 2.2
  const revSquat = stagingRev ? 2.0 : 0
  const squat = brakeSquat + boostSquat + driftLoadSquat + burnout.squat + revSquat + launchSquat
  const carY = Math.round(groundY + bob + squat + revTremble)

  // Full 3D crash rollover: ballistic 3D trajectory (parabolic height + forward depth into
  // pinhole perspective + lateral arc), 16-angle 3D barrel-flip frames with sub-frame roll
  // smoothing, ground-locked perspective shadow, and a spring-damped rebound landing back on wheels.
  if (state.crash) {
    const c = state.crash
    const pose = computeCrashPose(c)
    const depthZoom = PLAYER_Z / (PLAYER_Z + pose.worldZ)
    const horizonY = SCREEN_HEIGHT * 0.5 + horizonShift
    const restTireY = groundY + ((anchors.leftTire.y + anchors.rightTire.y) * 0.5) * scaleY
    // Project ground-contact point (worldY = 0) through the same pinhole horizon perspective
    const groundShadowX = SCREEN_WIDTH / 2 + pose.screenDx * depthZoom
    const groundShadowY = horizonY + (restTireY - horizonY) * depthZoom
    // Project 3D height above tarmac into screen pixels at this depth
    const airPx = pose.worldY * (CAMERA_DEPTH / (PLAYER_Z + pose.worldZ)) * (SCREEN_HEIGHT / 2)

    // 1. Ground-locked 3D directional perspective shadow (tracks live 3D sun/moon angle & airborne height!)
    const heightFade = 1 / (1 + pose.worldY / 340)
    const crashLight = computeSceneLight3D(state, atmosphere, roadCurve)
    const castX = (-crashLight.lx / crashLight.ly) * (12 + pose.worldY * 0.11) * depthZoom
    const castY = (crashLight.lz / crashLight.ly) * (3 + pose.worldY * 0.025) * depthZoom
    const shadowRx = carDrawW * 0.40 * depthZoom * (0.62 + 0.38 * heightFade) * pose.squashX
    const shadowRy = Math.max(4, 14 * depthZoom * (0.55 + 0.45 * heightFade))
    ctx.fillStyle = `rgba(${crashLight.tint}, ${((0.46 + 0.14 * crashLight.strength) * heightFade).toFixed(3)})`
    ctx.beginPath()
    ctx.ellipse(groundShadowX + castX, groundShadowY + castY, shadowRx, shadowRy, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = `rgba(3, 1, 8, ${(0.38 * heightFade * heightFade).toFixed(3)})`
    ctx.beginPath()
    ctx.ellipse(groundShadowX, groundShadowY, shadowRx * 0.72, shadowRy * 0.68, 0, 0, Math.PI * 2)
    ctx.fill()

    if (pose.phase === 'air') {
      // 2. Airborne Nano Banana 3 3D crash sprite with 60fps angle-aligned dual-frame crossfade:
      //    - Barrel roll ('roll'): both bracketing frames are rotated to the exact continuous roll angle
      //    - Forward flip ('flip'): physical pitch-angle timing + smooth foreshortening crossfade!
      const isForwardFlip = c.mode === 'flip'
      const crashSet = isForwardFlip ? sprites.carCrashFlip : sprites.carCrash
      const sample = sampleCrashFrames(crashSet, pose.spinTurns)
      const s = smoothstep01(sample.t)

      // Keep tall end-over-end forward-flip silhouettes cleanly proportioned mid-air (no looming at camera)
      const flipCompact = isForwardFlip ? 1 - 0.12 * Math.sin(Math.PI * pose.airProgress) : 1
      const drawScaleX = scaleX * depthZoom * pose.squashX * flipCompact
      const drawScaleY = scaleY * depthZoom * pose.squashY * flipCompact
      const fw = crashSet.width * drawScaleX
      const fh = crashSet.height * drawScaleY
      const pivotFromTire = (crashSet.tirePlaneY - crashSet.pivotY) * drawScaleY
      const centerX = groundShadowX
      const centerY = groundShadowY - pivotFromTire - airPx

      // Seamless handoff into upright Ferrari sprite right at launch (0..5%) & touchdown (93..100%)
      const uprightMix =
        pose.airProgress > 0.93
          ? smoothstep01((pose.airProgress - 0.93) / 0.07)
          : pose.airProgress < 0.05
            ? 1 - smoothstep01(pose.airProgress / 0.05)
            : 0

      const drawFlipFrame = (frameIdx: number, alpha: number, rotRad: number, stretchY = 1): void => {
        if (alpha <= 0.01) return
        const img = crashSet.frames[frameIdx]
        ctx.save()
        ctx.globalAlpha = alpha
        ctx.translate(centerX, centerY)
        if (rotRad !== 0) ctx.rotate(rotRad)
        if (!isForwardFlip && c.dir < 0) ctx.scale(-1, 1)
        if (Math.abs(stretchY - 1) > 0.002) ctx.scale(1, stretchY)
        ctx.drawImage(img, -fw / 2, -crashSet.pivotY * drawScaleY, fw, fh)
        ctx.restore()
      }

      // (One of the two is always solid here too)
      const crashAlpha = Math.min(1, 2 - 2 * uprightMix)
      if (crashAlpha > 0.01) {
        if (isForwardFlip) {
          // Gentle vertical foreshortening bridge between consecutive pitch frames
          const h0 = crashSet.frameHeights[sample.idx0]
          const h1 = crashSet.frameHeights[sample.idx1]
          const stretch0 = lerp(1, clamp(h1 / h0, 0.88, 1.12), s * 0.28)
          const stretch1 = lerp(clamp(h0 / h1, 0.88, 1.12), 1, 0.72 + s * 0.28)
          // One of the two is always solid, so the road never shows through the car
          drawFlipFrame(sample.idx0, crashAlpha * Math.min(1, 2 - 2 * s), 0, stretch0)
          drawFlipFrame(sample.idx1, crashAlpha * Math.min(1, 2 * s), 0, stretch1)
        } else {
          // Both frames turned to the exact roll angle, one of them always solid
          drawFlipFrame(sample.idx0, crashAlpha * Math.min(1, 2 - 2 * s), c.dir * sample.delta0Rad)
          drawFlipFrame(sample.idx1, crashAlpha * Math.min(1, 2 * s), c.dir * sample.delta1Rad)
        }
      }

      // Crossfade cleanly with the normal upright car sprite right at launch & wheel touchdown
      if (uprightMix > 0.01) {
        const lw = car.width * drawScaleX
        const lh = car.height * drawScaleY
        const tireOffsetY = ((anchors.leftTire.y + anchors.rightTire.y) * 0.5) * drawScaleY
        ctx.save()
        ctx.globalAlpha = Math.min(1, 2 * uprightMix)
        ctx.translate(groundShadowX, groundShadowY - airPx)
        ctx.drawImage(car, -lw / 2, -tireOffsetY, lw, lh)
        ctx.restore()
      }
      ctx.globalAlpha = 1
    } else {
      // 3. Touchdown rebound hop & wheel-down suspension settle using the crisp upright Ferrari sprite
      const drawScaleX = scaleX * depthZoom * pose.squashX
      const drawScaleY = scaleY * depthZoom * pose.squashY
      const lw = car.width * drawScaleX
      const lh = car.height * drawScaleY
      const tireOffsetY = ((anchors.leftTire.y + anchors.rightTire.y) * 0.5) * drawScaleY
      const pivotX = groundShadowX
      const pivotY = groundShadowY - airPx

      ctx.save()
      ctx.translate(pivotX, pivotY)
      ctx.rotate(pose.residualRoll)
      ctx.drawImage(car, -lw / 2, -tireOffsetY, lw, lh)
      ctx.restore()
    }
    return
  }

  // Ghosting after a crash: the car blinks and traffic passes through it
  const ghost = state.ghostTimer > 0 && Math.floor(state.ghostTimer * 12) % 2 === 0

  // Real 3D directional cast shadow, wet reflection, floor-pan AO, loaded tire pads & road spray
  renderPlayerCarGroundLayer(
    ctx,
    state,
    car,
    anchors,
    carX,
    groundY,
    carY,
    carDrawW,
    carDrawH,
    scaleX,
    scaleY,
    bob,
    squat,
    residualSlope,
    horizonShift,
    roadCurve,
    atmosphere,
    ghost,
  )

  if (!ghost) renderBeatUnderglow(ctx, state, carX + carDrawW / 2, carY + carDrawH * 0.9, carDrawW * 0.95)

  // Keep the rear bumper & wing planted; add a subtle OutRun 2 body lean into deep ~45° slides
  const subRoll = clamp(-state.driftAngle * 0.032, -0.05, 0.05)
  const pitchScaleY = 1 + clamp(residualSlope * 0.08, -0.03, 0.03)
  const pivotX = carX + ((anchors.leftTire.x + anchors.rightTire.x) * 0.5) * scaleX
  const pivotY = carY + ((anchors.leftTire.y + anchors.rightTire.y) * 0.5) * scaleY

  ctx.save()
  ctx.translate(pivotX, pivotY)
  if (Math.abs(subRoll) > 0.001) ctx.rotate(subRoll)
  if (Math.abs(pitchScaleY - 1) > 0.002) ctx.scale(1, pitchScaleY)
  ctx.translate(-pivotX, -pivotY)

  ctx.save()
  if (ghost) ctx.globalAlpha = 0.35
  ctx.translate(carX, carY)
  ctx.scale(scaleX, scaleY)
  if (last) {
    // One of the two is always solid, so the road never shows through the car
    const solid = ctx.globalAlpha
    ctx.globalAlpha = solid * Math.min(1, 2 - 2 * last.gone)
    drawCarLayer(ctx, last.pieces, sprites.car.frames[last.frame][wheelFrame], 0)
    if (wheels) drawCarWheels(ctx, last.pieces, wheels, last.frame, state)
    ctx.globalAlpha = solid * Math.min(1, 2 * last.gone)
    drawCarLayer(ctx, pieces, car, 0)
    if (wheels) drawCarWheels(ctx, pieces, wheels, frameIdx, state)
    ctx.globalAlpha = solid
  } else {
    drawCarLayer(ctx, pieces, car, 0)
    if (wheels) drawCarWheels(ctx, pieces, wheels, frameIdx, state)
  }
  const mask = sprites.car.reflectionMasks?.[frameIdx]
  if (mask) {
    const { leftLight, rightLight } = sprites.car.anchors[frameIdx]
    const rearCentre = (leftLight.x + rightLight.x + rightLight.w) / 2
    renderSceneryGlints(ctx, pieces, mask, chosen, basePercent + PLAYER_Z / SEGMENT_LENGTH,
      state.playerX + cameraLateral, rearCentre, state.driftDir ? state.visualYaw : 0)
  }
  const light = sprites.car.lightMasks?.[frameIdx]
  if (light) {
    const alpha = ctx.globalAlpha
    for (const kind of ['streetLight', 'sodiumLamp'] as const) {
      const lamp = LAMPS[kind]!
      const lit = lampLightOnCar(kind, lamp, chosen, basePercent + PLAYER_Z / SEGMENT_LENGTH, state.playerX + cameraLateral)
      drawCarLight(ctx, pieces, light, lamp.mask, lit * alpha)
    }
    drawCarLight(ctx, pieces, light, state.roadBeatLast % 2 === 0 ? 0 : 1, beatLight(state) * Math.exp(-state.stripeBumpAge / BEAT_LIGHT_FADE) * alpha)
  }
  ctx.restore()

  // OutRun 2 SP Slipstream wind-rush lines streaming past the Ferrari when drafting behind traffic
  if (state.slipstream > 0.14 && state.phase === 'racing' && !state.crash) {
    const s = state.slipstream
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    for (let k = 0; k < 6; k++) {
      const side = k % 2 === 0 ? -1 : 1
      const phase = ((state.time * 4.2 + k * 0.37) % 1)
      const x0 = carX + carDrawW * (side < 0 ? 0.18 : 0.82) + side * phase * 95
      const y0 = carY + carDrawH * 0.22 + phase * 110
      const len = (24 + phase * 46) * (0.6 + 0.4 * s)
      ctx.strokeStyle = `rgba(140, 248, 255, ${(s * (1 - phase) * 0.55).toFixed(3)})`
      ctx.lineWidth = 1.5 + phase * 1.5
      ctx.beginPath()
      ctx.moveTo(x0, y0)
      ctx.lineTo(x0 + side * len * 0.45, y0 + len)
      ctx.stroke()
    }
    ctx.restore()
  }

  // Boost lasers: twin light beams run back from each rear tyre towards the camera
  // (widening with perspective) with glowing tyres—pink left, cyan right—only during a boost.
  if (state.boostTimer > 0 && state.driftDir === 0) {
    const boostFade = clamp(state.boostTimer / Math.min(0.28, Math.max(0.1, state.boostDuration)), 0, 1)
    const fade =
      boostFade *
      (0.65 + 0.15 * Math.sin(state.time * 30) + 0.4 * state.beatPulse)
    const tyres = [anchors.leftTire, anchors.rightTire].map((tyre) => ({
      x: carX + tyre.x * scaleX,
      y: carY + tyre.y * scaleY,
    }))
    const { vpX, vpY } = streakVanishingPoint(tyres[0].x, tyres[0].y, tyres[1].x, tyres[1].y, state.visualYaw)
    ctx.globalCompositeOperation = 'lighter'
    tyres.forEach((t, i) => {
      const dx = t.x - vpX
      const dy = t.y - vpY
      const len = Math.hypot(dx, dy)
      const ex = t.x + (dx / len) * 420
      const ey = t.y + (dy / len) * 420
      const beam = ctx.createLinearGradient(t.x, t.y, ex, ey)
      beam.addColorStop(0, `rgba(255, 255, 255, ${(0.75 * fade).toFixed(3)})`)
      beam.addColorStop(
        0.15,
        `rgba(${STREAK_COLOURS[i]}, ${(0.6 * fade).toFixed(3)})`,
      )
      beam.addColorStop(1, `rgba(${STREAK_COLOURS[i]}, 0)`)
      ctx.fillStyle = beam
      taper(ctx, t.x, t.y, 6, ex, ey, 120)
      // Hot core line
      ctx.fillStyle = `rgba(255, 255, 255, ${(0.55 * fade).toFixed(3)})`
      taper(
        ctx,
        t.x,
        t.y,
        2,
        t.x + (dx / len) * 160,
        t.y + (dy / len) * 160,
        10,
      )

      const glow = ctx.createRadialGradient(t.x, t.y, 2, t.x, t.y, 30)
      glow.addColorStop(0, `rgba(255, 255, 255, ${(0.9 * fade).toFixed(3)})`)
      glow.addColorStop(
        0.35,
        `rgba(${STREAK_COLOURS[i]}, ${(0.7 * fade).toFixed(3)})`,
      )
      glow.addColorStop(1, `rgba(${STREAK_COLOURS[i]}, 0)`)
      ctx.fillStyle = glow
      ctx.fillRect(t.x - 30, t.y - 30, 60, 60)
    })
    ctx.globalCompositeOperation = 'source-over'
  }

  const litLamps = sprites.car.litLamps?.[frameIdx]
  const drawLitLamp = (light: typeof anchors.leftLight, lamp: HTMLCanvasElement): void =>
    ctx.drawImage(lamp, carX + light.x * scaleX, carY + light.y * scaleY, light.w * scaleX, light.h * scaleY)

  // Night: tail lights glow red (brighter when braking), with a faint red wash on the road behind
  if (nightLevel > 0.02) {
    const halo = getTailGlow()
    const strength = nightLevel * (state.isBraking ? 1 : 0.75)
    ctx.globalCompositeOperation = 'lighter'
    for (const baseLight of [anchors.leftLight, anchors.rightLight]) {
      const lw = baseLight.w * scaleX
      const lh = baseLight.h * scaleY
      const cx = carX + baseLight.x * scaleX + lw / 2
      const cy = carY + baseLight.y * scaleY + lh / 2
      ctx.globalAlpha = strength * 0.9
      ctx.drawImage(halo, cx - lw * 1.6, cy - lh * 2.4, lw * 3.2, lh * 4.8)
      ctx.globalAlpha = strength
      if (litLamps) {
        ctx.globalAlpha = strength * 0.45
        drawLitLamp(baseLight, litLamps[baseLight === anchors.leftLight ? 0 : 1])
        continue
      }
      ctx.fillStyle = '#ff3a5c'
      ctx.fillRect(
        Math.round(cx - lw / 2 + 2),
        Math.round(cy - lh / 2 + 1),
        Math.max(2, Math.round(lw - 4)),
        Math.max(2, Math.round(lh - 3)),
      )
    }
    ctx.globalAlpha = strength * 0.4
    ctx.drawImage(
      halo,
      carX - carDrawW * 0.1,
      carY + carDrawH - 26,
      carDrawW * 1.2,
      44,
    )
    if (weather.wet > 0.01) {
      // Wet road: each tail light streaks down the tarmac below the car
      ctx.globalAlpha = strength * weather.wet * 0.6
      for (const baseLight of [anchors.leftLight, anchors.rightLight]) {
        const lw = baseLight.w * scaleX
        const cx = carX + baseLight.x * scaleX + lw / 2
        ctx.drawImage(halo, cx - lw * 0.5, carY + carDrawH - 18, lw, 90)
      }
    }
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
  }

  // Dynamic glowing brake lights locked to rotated 3D taillight clusters
  if (state.isBraking && litLamps) {
    const halo = getTailGlow()
    for (const [i, light] of [anchors.leftLight, anchors.rightLight].entries()) {
      const w = light.w * scaleX
      const h = light.h * scaleY
      drawLitLamp(light, litLamps[i])
      ctx.globalCompositeOperation = 'lighter'
      ctx.drawImage(halo, carX + light.x * scaleX - w * 0.5, carY + light.y * scaleY - h * 1.2, w * 2, h * 3.4)
      ctx.globalCompositeOperation = 'source-over'
    }
  } else if (state.isBraking) {
    for (const baseLight of [anchors.leftLight, anchors.rightLight]) {
      const light = {
        ...baseLight,
        w: baseLight.w * scaleX,
        h: baseLight.h * scaleY,
      }
      const lx = carX + baseLight.x * scaleX
      const ly = carY + baseLight.y * scaleY
      ctx.fillStyle = 'rgba(255, 28, 68, 0.45)'
      ctx.fillRect(lx - 7, ly - 6, light.w + 14, light.h + 12)
      ctx.fillStyle = '#ff6982'
      ctx.fillRect(lx, ly + 1, light.w, Math.max(4, light.h - 2))
      ctx.fillStyle = '#fff5b0'
      ctx.fillRect(lx + 4, ly + light.h * 0.3, Math.max(4, light.w - 8), 4)
    }
  }

  // Twin neon afterburner exhaust flames locked to rotated 3D quad exhaust tips
  const launchFlame = state.phase === 'racing' && state.raceTime < 0.42 && state.speed > 120
  if (state.boostTimer > 0 || launchFlame) {
    const perfectFlare = state.perfectBoostAge < 0.65 ? 8 : 0
    const launchBoost = launchFlame ? 1 - state.raceTime / 0.42 : 1
    const flicker = Math.round((14 + perfectFlare + (Math.floor(state.time * 42) % 3) * 6) * launchBoost)
    for (const ex of anchors.exhausts) {
      const fx = Math.round(carX + ex.x * scaleX)
      const fy = Math.round(carY + ex.y * scaleY)
      ctx.fillStyle = launchFlame && state.boostTimer <= 0 ? '#ff7b29' : perfectFlare > 0 ? '#ffe96b' : '#2cf6ff'
      ctx.fillRect(fx - 9, fy, 18, flicker)
      ctx.fillStyle = launchFlame && state.boostTimer <= 0 ? '#ffe96b' : '#ff2a85'
      ctx.fillRect(fx - 6, fy + 3, 12, Math.max(6, flicker - 4))
      ctx.fillStyle = '#fff5a3'
      ctx.fillRect(fx - 3, fy, 6, Math.max(4, flicker - 8))
    }
  } else if (state.driftBackfireAge < 0.22) {
    // Fiery twin-pipe exhaust backfire pop on skid-direction swaps
    const t = 1 - state.driftBackfireAge / 0.22
    const popH = Math.max(6, Math.round((18 + (Math.floor(state.time * 60) % 2) * 8) * t))
    const popW = Math.max(6, Math.round(14 * t))
    ctx.globalCompositeOperation = 'lighter'
    for (const ex of anchors.exhausts) {
      const fx = Math.round(carX + ex.x * scaleX)
      const fy = Math.round(carY + ex.y * scaleY)
      ctx.fillStyle = `rgba(255, 110, 30, ${(0.85 * t).toFixed(3)})`
      ctx.fillRect(fx - Math.round(popW * 0.7), fy - 1, Math.round(popW * 1.4), popH)
      ctx.fillStyle = `rgba(255, 240, 140, ${(0.95 * t).toFixed(3)})`
      ctx.fillRect(fx - Math.round(popW * 0.4), fy, Math.round(popW * 0.8), Math.max(4, Math.round(popH * 0.65)))
    }
    ctx.globalCompositeOperation = 'source-over'
  }
  ctx.restore()
}

/** Crisp arcade floating callout over the Ferrari for skid chains, near-misses, and on-beat boosts */
function renderDriftCallout(ctx: DrawContext, state: GameState): void {
  if (state.driftCalloutAge >= 1.15 || !state.driftCalloutText || state.phase !== 'racing') return
  const t = state.driftCalloutAge / 1.15
  const alpha = t < 0.14 ? t / 0.14 : t > 0.72 ? (1 - t) / 0.28 : 1
  const pop = t < 0.18 ? 1.28 - (t / 0.18) * 0.28 : 1.0
  const place = playerCarPlacement(state.visualYaw, state.driftDepth, CAR_CANVAS_WIDTH, CAR_CANVAS_HEIGHT)
  const cx = Math.round(place.x + place.w / 2)
  const cy = Math.round(place.groundY - 22 - t * 34)
  const flash = Math.floor(state.time * 16) % 2 === 0
  const pal: HudPalette =
    state.driftCalloutKind === 'perfectBoost'
      ? flash
        ? 'gold'
        : 'pink'
      : state.driftCalloutKind === 'apex'
        ? flash
          ? 'gold'
          : 'white'
        : state.driftCalloutKind === 'nearMiss' || state.driftCalloutKind === 'good'
          ? flash
            ? 'cyan'
            : 'gold'
          : state.driftCalloutKind === 'offBeat'
          ? 'white'
          : flash
            ? 'orange'
            : 'gold'
  ctx.globalAlpha = clamp(alpha, 0, 1)
  drawArcadeText(ctx, state.driftCalloutText, cx, cy, pal, 0.92 * pop, 'center')
  ctx.globalAlpha = 1
}

/** Soft red glow sprite for the tail lights, made once */
let tailGlow: HTMLCanvasElement | null = null
function getTailGlow(): HTMLCanvasElement {
  if (tailGlow) return tailGlow
  const c = document.createElement('canvas')
  c.width = 64
  c.height = 64
  const g = c.getContext('2d')!
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  grad.addColorStop(0, 'rgba(255, 60, 90, 0.85)')
  grad.addColorStop(0.4, 'rgba(255, 28, 68, 0.35)')
  grad.addColorStop(1, 'rgba(255, 28, 68, 0)')
  g.fillStyle = grad
  g.fillRect(0, 0, 64, 64)
  tailGlow = c
  return c
}

const STREAK_COLOURS = ['255, 42, 133', '44, 246, 255']

/** Fills a tapered quad from (x1,y1) width w1 to (x2,y2) width w2 */
function taper(
  ctx: DrawContext,
  x1: number,
  y1: number,
  w1: number,
  x2: number,
  y2: number,
  w2: number,
): void {
  const dx = x2 - x1
  const dy = y2 - y1
  const len = Math.hypot(dx, dy) || 1
  const nx = -dy / len
  const ny = dx / len
  ctx.beginPath()
  ctx.moveTo(x1 + nx * w1 * 0.5, y1 + ny * w1 * 0.5)
  ctx.lineTo(x2 + nx * w2 * 0.5, y2 + ny * w2 * 0.5)
  ctx.lineTo(x2 - nx * w2 * 0.5, y2 - ny * w2 * 0.5)
  ctx.lineTo(x1 - nx * w1 * 0.5, y1 - ny * w1 * 0.5)
  ctx.closePath()
  ctx.fill()
}

/**
 * Crisp peripheral arcade wind / speed lines radiating outward from the horizon vanishing point
 * at high speed (>68%) and flaring brightly during drift-exit turbo boosts (keeps centre road clear).
 */
function renderSpeedLines(
  ctx: DrawContext,
  state: GameState,
  horizonShift: number,
  roadCurve: number,
): void {
  if (state.phase !== 'racing' || state.crash) return
  const speedRatio = clamp(state.speed / MAX_SPEED, 0, 1.25)
  const perfectWarp =
    state.perfectBoostAge < 0.75
      ? Math.min(1, state.perfectBoostAge / 0.06) * Math.pow(1 - state.perfectBoostAge / 0.75, 1.65)
      : 0
  const boostExtra = (state.boostTimer > 0 ? 0.55 : 0) + perfectWarp * 0.85
  const intensity = clamp((speedRatio - 0.65) / 0.35 + boostExtra, 0, 1.65)
  if (intensity <= 0.02) return

  const vpX = SCREEN_WIDTH * 0.5 + clamp(roadCurve * 24, -65, 65)
  const vpY = SCREEN_HEIGHT * (0.5 + perfectWarp * 0.08) + horizonShift
  const count = perfectWarp > 0.05 ? 44 : state.boostTimer > 0 ? 28 : 18
  const speedFreq = 5.5 + speedRatio * 4.5 + (state.boostTimer > 0 ? 4 : 0) + perfectWarp * 6

  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  for (let i = 0; i < count; i++) {
    // Distribute lines around the outer perimeter (full 360° tunnel ring during Perfect Boost!)
    const side = i % 2 === 0 ? -1 : 1
    const h = hash01(i * 19.7 + 3.1)
    const spreadSpan = perfectWarp > 0.05 && i >= 26 ? 2.4 : 1.18
    const spread = (h - 0.5) * spreadSpan
    const angle = side > 0 ? spread : Math.PI - spread
    const dirX = Math.cos(angle)
    const dirY = Math.sin(angle)

    const phase = (state.time * speedFreq + hash01(i * 7.3)) % 1
    const r0 = (265 - perfectWarp * 48) + phase * phase * 260
    const len = (55 + intensity * 105) * (0.45 + phase * 0.9)
    const r1 = r0 + len
    const x0 = vpX + dirX * r0
    const y0 = vpY + dirY * r0
    const x1 = vpX + dirX * r1
    const y1 = vpY + dirY * r1

    const fade = Math.sin(phase * Math.PI) * Math.min(1, intensity)
    const alpha = (perfectWarp > 0.05 ? 0.44 : state.boostTimer > 0 ? 0.34 : 0.19) * fade
    if (alpha < 0.015) continue

    const colour =
      perfectWarp > 0.05
        ? i % 3 === 0
          ? '172, 74, 255'
          : i % 2 === 0
            ? '44, 214, 255'
            : '120, 130, 255'
        : state.boostTimer > 0
          ? i % 3 === 0
            ? '255, 233, 107'
            : i % 2 === 0
              ? '44, 246, 255'
              : '255, 42, 133'
          : i % 3 === 0
            ? '190, 248, 255'
            : '255, 255, 255'
    ctx.strokeStyle = `rgba(${colour}, ${alpha.toFixed(3)})`
    ctx.lineWidth =
      perfectWarp > 0.05
        ? 2.2 + phase * 2.2
        : state.boostTimer > 0
          ? 1.8 + phase * 1.6
          : 1.1 + phase * 1.0
    ctx.beginPath()
    ctx.moveTo(x0, y0)
    ctx.lineTo(x1, y1)
    ctx.stroke()
  }
  ctx.restore()
}

/**
 * Super-mode tyre streaks, drawn additively. Each streak is a wedge along its line from
 * the vanishing point: thin at the far (tail) end, thick at the near (head) end, and it
 * gets bigger the further it has travelled, which is what sells the depth.
 */
function renderLightStreaks(
  ctx: DrawContext,
  state: GameState,
): void {
  if (state.lightStreaks.length === 0 || state.driftDir !== 0) return
  ctx.globalCompositeOperation = 'lighter'
  for (const s of state.lightStreaks) {
    const a = Math.min(1, (s.life / s.maxLife) * 1.6)
    const depth = s.r / s.r0 // 1 at the tyre, bigger as it comes towards you
    const tailR = s.r0 + (s.r - s.r0) * 0.35
    const hx = s.vpX + s.dirX * s.r
    const hy = s.vpY + s.dirY * s.r
    const tx = s.vpX + s.dirX * tailR
    const ty = s.vpY + s.dirY * tailR
    const headW = Math.min(26, 2 + 5 * (depth - 1))
    ctx.fillStyle = `rgba(${STREAK_COLOURS[s.tyre]}, ${(0.35 * a).toFixed(3)})`
    taper(ctx, tx, ty, headW * 0.15, hx, hy, headW * 2.2)
    ctx.fillStyle = `rgba(255, 255, 255, ${(0.75 * a).toFixed(3)})`
    taper(ctx, tx, ty, 0.5, hx, hy, Math.max(1, headW * 0.55))
  }
  ctx.globalCompositeOperation = 'source-over'
}

/** Colour of each boost tier on the HUD */
const TIER_COLOURS = ['#2cf6ff', '#ffe96b', '#ff2a85', '#b46bff']

const TIER_PALETTES: readonly HudPalette[] = ['white', 'cyan', 'purple', 'pink']

/** Score, stage/zone callout, groove meter and boost tier, +points popup and tier-up banner. */
function renderScore(
  ctx: DrawContext,
  state: GameState,
  zoneName: string,
  stageNumber: number,
): void {
  const x = hudLeft() + 20
  const tier = Math.min(state.boostTier, HYPER_TIER)
  const flash = Math.floor(state.time * 10) % 2 === 0

  // Row 1: SCORE (gold) + 000000 (white)
  const scoreEnd = drawArcadeText(ctx, 'SCORE ', x, 14, 'gold', 1)
  const valEnd = drawArcadeText(
    ctx,
    String(state.score).padStart(6, '0'),
    scoreEnd,
    14,
    'white',
    1,
  )

  // "+20" pop-up after a pickup
  if (state.lastPickupAge < 0.8) {
    ctx.globalAlpha = 1 - state.lastPickupAge / 0.8
    drawArcadeText(
      ctx,
      `+${state.lastPickupPoints}`,
      valEnd + 8,
      14 - state.lastPickupAge * 20,
      TIER_PALETTES[tier],
      0.85,
    )
    ctx.globalAlpha = 1
  }

  // Row 2: STAGE N: <ZONE NAME> (electric cyan, scaled down slightly if extra wide so it stays clear of GOLD/TIME)
  const stageText = `STAGE ${stageNumber}: ${zoneName.toUpperCase()}`
  const maxStageW = 278
  const rawW = measureArcadeText(stageText, 1)
  const stageScale = rawW > maxStageW ? maxStageW / rawW : 1
  drawArcadeText(ctx, stageText, x, 40, 'cyan', stageScale)

  // Row 3: Groove / Boost tier + compact chrome-beveled groove meter (no dark box)
  const tierY = 66
  const name = `${TIERS[tier].name} X${tierMultiplier(state)}`
  if (isHyper(state)) {
    const end = drawArcadeText(ctx, name, x, tierY, flash ? 'pink' : 'gold', 0.72)
    drawArcadeText(ctx, ' ON TO THE END', end, tierY, flash ? 'cyan' : 'pink', 0.72)
  } else {
    const pal: HudPalette = tier > 0 && flash ? 'white' : TIER_PALETTES[tier]
    const end = drawArcadeText(ctx, name, x, tierY, pal, 0.72)
    const barX = Math.round(end + 10)
    const barW = 78
    const draining = isDraining(state)
    const barColour = draining
      ? flash
        ? '#ff3b3b'
        : '#f8f3ff'
      : TIER_COLOURS[tier + 1]
    drawMiniChromeBar(
      ctx,
      barX,
      tierY + 1,
      barW,
      11,
      state.groove / Math.max(1, grooveNeeded(state)),
      barColour,
    )
    // Tier pips building to HYPER
    for (let i = 1; i <= HYPER_TIER; i++) {
      const px = barX + barW + 6 + (i - 1) * 11
      ctx.fillStyle = '#000000'
      ctx.fillRect(px, tierY + 1, 9, 11)
      ctx.fillStyle = i <= tier ? TIER_COLOURS[i] : '#23263a'
      ctx.fillRect(px + 1, tierY + 2, 7, 9)
    }
  }

  // Big arcade banner when you go up a tier
  if (tier > 0 && state.superAge < 1.8) {
    const t = state.superAge / 1.8
    const pulse = 1 + 0.25 * Math.max(0, 1 - state.superAge * 4)
    ctx.globalAlpha = t < 0.75 ? 1 : 1 - (t - 0.75) / 0.25
    const cy = SCREEN_HEIGHT / 2 - 110
    const label = isHyper(state)
      ? 'HYPER MODE!'
      : `${TIERS[tier].name} X${TIERS[tier].multiplier}!`
    const pal: HudPalette = isHyper(state)
      ? Math.floor(state.time * 12) % 2 === 0
        ? 'pink'
        : 'gold'
      : TIER_PALETTES[tier]
    drawArcadeText(ctx, label, SCREEN_WIDTH / 2, cy, pal, 2.4 * pulse, 'center')
    ctx.globalAlpha = 1
  }
}

/** Car radio layout, in art pixels from the radio's top-left corner */
const RADIO_W = 360
const RADIO_H = 196
const RADIO_LCD = { x: 82, y: 20, w: 196, h: 166 }
const RADIO_DIAL = { x: 90, y: 38, w: 180, h: 18 }
const RADIO_KNOBS = [
  { x: 42, y: 166, label: 'VOL' },
  { x: 318, y: 166, label: 'TUNE' },
] as const
/** Cover sizes (art pixels) and spacing in the carousel: the chosen song, then its neighbours */
const SELECT_CARD = [
  { size: Math.round((COVER_PIXELS * 3) / 2), x: 0, alpha: 1 },
  { size: COVER_PIXELS, x: 64, alpha: 0.7 },
]

let radioArt: HTMLCanvasElement | null = null
/** The car radio's static parts, drawn once at art resolution */
function radioDeckArt(): HTMLCanvasElement {
  if (radioArt) return radioArt
  const c = makeCanvas(RADIO_W, RADIO_H)
  const g = c.getContext('2d')!
  drawPanel(g, 0, 0, RADIO_W, RADIO_H, { trim: TRIM_PINK, fill: '#1a1430' })
  // Chrome strip along the top, with the badge and the band labels
  const chrome = ['#e8e4f8', '#c8c2e0', '#a49dc4', '#8a83a8', '#6a6390']
  chrome.forEach((col, i) => {
    g.fillStyle = col
    g.fillRect(6, 6 + i * 2, RADIO_W - 12, 2)
  })
  ditherRect(g, 6, 16, RADIO_W - 12, 2, '#4a4466')
  g.fillStyle = PAL.ink
  g.fillRect(6, 18, RADIO_W - 12, 1)
  // Badges on black plates set into the chrome
  const badge = (text: string, x: number, align: 'left' | 'right', palette: 'pink' | 'cyan'): void => {
    const w = Math.ceil(measureArcadeText(text, 0.5)) + 8
    const left = align === 'left' ? x : x - w
    g.fillStyle = PAL.ink
    g.fillRect(left, 6, w, 12)
    pixelText(g, text, left + 4, 8, palette)
  }
  badge('BEAT FM', 12, 'left', 'pink')
  badge('AM/FM STEREO', RADIO_W - 28, 'right', 'cyan')
  // Speaker grilles either side
  for (const sx of [10, RADIO_W - 74]) {
    g.fillStyle = PAL.ink
    g.fillRect(sx, 24, 64, 106)
    g.fillStyle = '#120a22'
    g.fillRect(sx + 1, 25, 62, 104)
    g.fillStyle = '#3a3060'
    for (let y = 28; y < 128; y += 3) {
      for (let x = sx + 3 + ((y / 3) % 2 ? 1 : 0); x < sx + 62; x += 3) g.fillRect(x, y, 1, 1)
    }
    g.fillStyle = '#4a4466'
    g.fillRect(sx + 1, 25, 62, 1)
  }
  // Knobs, with their labels
  for (const k of RADIO_KNOBS) {
    drawDisc(g, k.x, k.y, 14, PAL.ink)
    drawDisc(g, k.x, k.y, 13, '#3a3352')
    drawDisc(g, k.x - 1, k.y - 1, 10, '#6a6390')
    drawDisc(g, k.x, k.y, 9, '#4a4466')
    pixelText(g, k.label, k.x, 137, 'dim', 1, 'center')
  }
  // The LCD: sunk in black, dark teal glass with scanlines
  const l = RADIO_LCD
  g.fillStyle = PAL.ink
  g.fillRect(l.x - 2, l.y - 2, l.w + 4, l.h + 4)
  g.fillStyle = '#4a4466'
  g.fillRect(l.x - 2, l.y + l.h + 1, l.w + 4, 1)
  g.fillStyle = '#071820'
  g.fillRect(l.x, l.y, l.w, l.h)
  for (let y = l.y + 1; y < l.y + l.h; y += 2) {
    g.fillStyle = 'rgba(0, 0, 0, 0.3)'
    g.fillRect(l.x, y, l.w, 1)
  }
  // Tuning dial: amber backlight, ticks and the FM band
  const d = RADIO_DIAL
  g.fillStyle = '#2a1206'
  g.fillRect(d.x, d.y, d.w, d.h)
  g.fillStyle = '#5a2a08'
  g.fillRect(d.x, d.y, d.w, 1)
  for (let i = 0; i <= 40; i++) {
    const x = d.x + 4 + Math.round((i / 40) * (d.w - 8))
    g.fillStyle = i % 8 === 0 ? '#ffb040' : '#a05a10'
    g.fillRect(x, d.y + d.h - (i % 8 === 0 ? 6 : 3), 1, i % 8 === 0 ? 6 : 3)
  }
  ;['88', '92', '96', '100', '104', '108'].forEach((n, i) => {
    pixelText(g, n, d.x + 4 + Math.round((i / 5) * (d.w - 8)), d.y + 2, 'orange', 1, 'center')
  })
  radioArt = c
  return c
}

/**
 * SELECT MUSIC as an OutRun-style car radio: chrome strip, speaker grilles and knobs round
 * a teal LCD with an amber tuning dial (its red needle moves to the chosen song), the album
 * covers, the song's details and a segmented equaliser bouncing to the beat.
 */
function renderMusicSelect(ctx: DrawContext, view: SelectView, state: GameState): void {
  const P = ART_PX
  const t = state.time
  const ox = Math.round((SCREEN_WIDTH / P - RADIO_W) / 2)
  const oy = 34
  const at = (x: number): number => (ox + x) * P
  const aty = (y: number): number => (oy + y) * P
  const cx = ox + RADIO_W / 2

  drawArcadeText(ctx, 'SELECT MUSIC', cx * P, 10 * P, 'gold', 2, 'center')
  ctx.fillStyle = 'rgba(6, 2, 16, 0.55)'
  ctx.fillRect(at(4), aty(4), RADIO_W * P, RADIO_H * P)
  ctx.drawImage(radioDeckArt(), at(0), aty(0), RADIO_W * P, RADIO_H * P)

  // Stereo lamp, flashing with the beat
  ctx.fillStyle = state.beatPulse > 0.4 ? PAL.red : '#5a1020'
  ctx.fillRect(at(RADIO_W - 20), aty(8), 6 * P, 4 * P)

  const l = RADIO_LCD
  // Source and song count across the top of the LCD
  const many = view.sourceCount > 1
  const src = fitArcadeText(`${many ? '▲▼ ' : ''}${view.sourceName}`, 120 * P)
  drawArcadeText(ctx, src, at(l.x + 6), aty(l.y + 5), 'gold')
  if (view.total) drawArcadeText(ctx, `${view.position}/${view.total}`, at(l.x + l.w - 6), aty(l.y + 5), 'cyan', 1, 'right')

  // Dial needle: glides to where the chosen song sits in the list
  const d = RADIO_DIAL
  const target = view.total > 1 ? (view.position - 1) / (view.total - 1) : 0.5
  radioNeedle += (target - radioNeedle) * 0.15
  const nx = d.x + 4 + Math.round(radioNeedle * (d.w - 8))
  ctx.fillStyle = PAL.red
  ctx.fillRect(at(nx), aty(d.y - 2), P, (d.h + 4) * P)
  ctx.fillStyle = '#ffb0b0'
  ctx.fillRect(at(nx), aty(d.y - 2), P, P)

  // Knob pointers: VOL wobbles with the beat, TUNE turns with the needle
  const pointer = (k: (typeof RADIO_KNOBS)[number], angle: number): void => {
    for (let r = 3; r <= 8; r++) {
      ctx.fillStyle = r > 6 ? PAL.gold : '#c8c2e0'
      ctx.fillRect(at(Math.round(k.x + Math.cos(angle) * r)), aty(Math.round(k.y + Math.sin(angle) * r)), P, P)
    }
  }
  pointer(RADIO_KNOBS[0], -Math.PI * 0.75 + state.beatPulse * 0.25)
  pointer(RADIO_KNOBS[1], Math.PI * (0.75 + radioNeedle * 1.5))

  // Cover carousel
  const coverY = oy + l.y + 68
  const smoothing = ctx.imageSmoothingEnabled
  ctx.imageSmoothingEnabled = false
  const visibleCards = view.cards
    .filter((c) => Math.abs(c.offset) <= 1)
    .sort((a, b) => Math.abs(b.offset) - Math.abs(a.offset))
  for (const card of visibleCards) {
    const look = SELECT_CARD[Math.abs(card.offset)]
    const x = Math.round(cx + Math.sign(card.offset) * look.x - look.size / 2)
    const y = Math.round(coverY - look.size / 2)
    ctx.fillStyle = PAL.ink
    ctx.fillRect((x - 1) * P, (y - 1) * P, (look.size + 2) * P, (look.size + 2) * P)
    ctx.globalAlpha = look.alpha
    if (card.cover) {
      ctx.drawImage(card.cover, x * P, y * P, look.size * P, look.size * P)
    } else {
      ctx.fillStyle = '#1b0f3a'
      ctx.fillRect(x * P, y * P, look.size * P, look.size * P)
      drawArcadeText(ctx, '♫', (x + look.size / 2) * P, (y + look.size / 2 - 4) * P, 'cyan', 1, 'center')
    }
    ctx.globalAlpha = 1
    if (card.offset === 0) {
      // Blinking two-tone frame round the chosen cover
      const lit = Math.floor(t * 4) % 2 === 0
      ctx.fillStyle = lit ? PAL.cyan : PAL.pink
      ctx.fillRect((x - 3) * P, (y - 3) * P, (look.size + 6) * P, P)
      ctx.fillRect((x - 3) * P, (y + look.size + 2) * P, (look.size + 6) * P, P)
      ctx.fillRect((x - 3) * P, (y - 3) * P, P, (look.size + 6) * P)
      ctx.fillRect((x + look.size + 2) * P, (y - 3) * P, P, (look.size + 6) * P)
    }
  }
  ctx.imageSmoothingEnabled = smoothing
  if (view.cards.length > 1) {
    const nudge = Math.floor(t * 4) % 2
    drawArcadeText(ctx, '◀', (cx - 36 - nudge) * P, (coverY - 4) * P, 'gold', 1, 'right')
    drawArcadeText(ctx, '▶', (cx + 36 + nudge) * P, (coverY - 4) * P, 'gold', 1, 'left')
  }

  // Song details
  const infoW = (l.w - 10) * P
  const chosen = view.cards.find((c) => c.offset === 0)
  const lineY = (row: number): number => aty(l.y + 104 + row * 12)
  if (chosen) {
    drawArcadeText(ctx, fitArcadeText(chosen.title, infoW), cx * P, lineY(0), 'white', 1, 'center')
    drawArcadeText(ctx, fitArcadeText(chosen.artist, infoW), cx * P, lineY(1), 'cyan', 1, 'center')
    if (view.message) {
      drawArcadeText(ctx, fitArcadeText(view.message, infoW), cx * P, lineY(2), view.busy ? 'green' : 'gold', 1, 'center')
    } else {
      const secs = Math.round(chosen.durationMs / 1000)
      const length = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`
      const bpm = chosen.bpm ? `${Math.round(chosen.bpm)} BPM` : 'BPM ?'
      drawArcadeText(ctx, fitArcadeText(`${bpm} · ${length} · ${courseKm(chosen.durationMs).toFixed(1)} KM`, infoW), cx * P, lineY(2), 'orange', 1, 'center')
    }
  } else {
    drawArcadeText(ctx, view.loading ? 'LOADING SONGS…' : 'NO SONGS TO SHOW', cx * P, lineY(0), 'cyan', 1, 'center')
    if (view.message) drawArcadeText(ctx, fitArcadeText(view.message, infoW), cx * P, lineY(1), view.busy ? 'green' : 'gold', 1, 'center')
  }

  // Segmented equaliser along the bottom of the LCD
  const bars = 24
  const eqTop = l.y + l.h - 22
  for (let i = 0; i < bars; i++) {
    const wave =
      0.3 +
      0.3 * Math.sin(t * (5.2 + (i % 6) * 1.1) + i * 1.4) +
      0.2 * Math.cos(t * (3.1 + (i % 5) * 0.7) - i) +
      state.beatPulse * 0.4
    const segs = Math.max(1, Math.min(9, Math.round(9 * clamp(wave, 0.1, 1))))
    const bx = l.x + 3 + i * 8
    for (let k = 0; k < segs; k++) {
      ctx.fillStyle = k >= 7 ? PAL.pink : k >= 5 ? PAL.gold : PAL.green
      ctx.fillRect(at(bx), aty(eqTop + 18 - k * 2), 6 * P, P)
    }
  }

  // Key hints under the radio
  const hint = state.touchControls ? 'TAP: SIDES FOR SONGS   TOP FOR LISTS   MIDDLE TO PLAY' : '◀ ▶ SONG    ↑↓ LIST    ENTER PLAY    ESC SKIP'
  drawArcadeText(ctx, hint, cx * P, aty(RADIO_H + 8), 'white', 1, 'center')
}
let radioNeedle = 0.5

/** Shortens text with an ellipsis to fit a pixel width (uses the current font) */
function fitText(
  ctx: DrawContext,
  text: string,
  maxW: number,
): string {
  if (ctx.measureText(text).width <= maxW) return text
  let t = text
  while (t.length > 1 && ctx.measureText(`${t}…`).width > maxW)
    t = t.slice(0, -1)
  return `${t}…`
}

/** Now-playing cover scales: 3x when expanded at race start, 2x when collapsed to artwork only */
const COVER_SCALE_EXPANDED = 3
const COVER_SCALE_COLLAPSED = 2
/** Seconds the full music card stays expanded after GO (or after a mid-race song change) */
const MUSIC_CARD_HOLD = 3.5
/** Duration of the smooth collapse/expand animation (seconds) */
const MUSIC_CARD_TRANSITION = 0.65

/**
 * Spotify now-playing card (bottom-left): hidden on menus, slides in expanded when the race
 * starts (and briefly if the song changes), then collapses smoothly down to just the framed
 * pixel-art album cover. Also shows short hints after N.
 */
function renderMusicCard(
  ctx: DrawContext,
  state: GameState,
): void {
  const m = state.music
  const baseX = hudLeft() + 16
  const coverExpanded = Math.round(COVER_PIXELS * COVER_SCALE_EXPANDED)
  const coverCollapsed = Math.round(COVER_PIXELS * COVER_SCALE_COLLAPSED)
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'

  // Hint toast (setup help, connect/disconnect)
  if (m.hint && m.hintAge < 4) {
    const hintY = SCREEN_HEIGHT - 16 - coverExpanded - 34
    ctx.font = 'bold 12px ui-monospace, Menlo, Consolas, monospace'
    const w = ctx.measureText(m.hint).width + 20
    ctx.globalAlpha = m.hintAge > 3.5 ? (4 - m.hintAge) / 0.5 : 1
    ctx.fillStyle = 'rgba(10, 6, 22, 0.85)'
    ctx.fillRect(baseX - 4, hintY, w, 22)
    ctx.fillStyle = '#ffe96b'
    ctx.fillText(m.hint, baseX + 6, hintY + 11)
    ctx.globalAlpha = 1
  }

  // Only show the music overlay once the game starts (countdown / racing / finished)
  const inRace =
    state.phase === 'countdown' || state.phase === 'racing' || state.phase === 'finished' || state.phase === 'timeout'
  if (
    !inRace ||
    m.status === 'not-configured' ||
    !m.visible ||
    (m.status !== 'playing' && m.status !== 'paused')
  ) {
    ctx.font = 'bold 20px ui-monospace, Menlo, Consolas, monospace'
    return
  }

  const ease = (t: number): number => {
    const c = clamp(t, 0, 1)
    return c * c * (3 - 2 * c)
  }

  // Expanded during countdown + first MUSIC_CARD_HOLD seconds of racing, then collapses to artwork
  let startExpand = 0
  if (state.phase === 'countdown') {
    startExpand = 1
  } else if (state.phase === 'racing') {
    startExpand = 1 - ease((state.raceTime - MUSIC_CARD_HOLD) / MUSIC_CARD_TRANSITION)
  }

  // Briefly re-expand if the track changes mid-race
  let changeExpand = 0
  const changeTotal = MUSIC_CARD_HOLD + 0.3 + MUSIC_CARD_TRANSITION
  if (m.changedAge >= 0 && m.changedAge < changeTotal) {
    const inT = ease(m.changedAge / 0.3)
    const outT = 1 - ease((m.changedAge - (MUSIC_CARD_HOLD + 0.3)) / MUSIC_CARD_TRANSITION)
    changeExpand = Math.min(inT, outT)
  }

  const expand = Math.max(startExpand, changeExpand)
  const enter = state.phase === 'countdown' ? ease(state.phaseTime / 0.3) : 1
  const trayEase = ease(state.hudDrawerHideT)
  if (enter <= 0.01 || trayEase >= 0.995) {
    ctx.font = 'bold 20px ui-monospace, Menlo, Consolas, monospace'
    return
  }
  const slideX = Math.round((1 - enter) * -28)
  const trayAlpha = enter * (1 - trayEase * 0.5)

  // Two-stage collapse: text fades out cleanly first, then the frame & cover shrink to artwork
  const textAlpha = clamp((expand - 0.6) / 0.4, 0, 1)
  const boxT = ease(Math.min(1, expand / 0.72))

  const coverSize = Math.round(coverCollapsed + (coverExpanded - coverCollapsed) * boxT)
  const textW = 190
  const cardW = coverSize + Math.round((12 + textW) * boxT)
  const x = baseX + slideX
  const y = SCREEN_HEIGHT - 16 - coverSize + Math.round(trayEase * (coverSize + 32))

  // Frame: neon border that brightens on each beat
  const kick = state.beatPulse
  ctx.globalAlpha = trayAlpha
  ctx.fillStyle = 'rgba(10, 6, 22, 0.78)'
  ctx.fillRect(x - 4, y - 4, cardW + 8, coverSize + 8)
  ctx.fillStyle = kick > 0.3 ? '#ff2a85' : '#2cf6ff'
  ctx.globalAlpha = (0.6 + 0.4 * kick) * trayAlpha
  ctx.fillRect(x - 4, y - 4, cardW + 8, 2)
  ctx.fillRect(x - 4, y + coverSize + 2, cardW + 8, 2)
  ctx.globalAlpha = trayAlpha

  // Pixel-art cover, scaled with hard pixel edges (exact 3x expanded, exact 2x collapsed)
  if (m.cover) {
    const smoothing = ctx.imageSmoothingEnabled
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(m.cover, x, y, coverSize, coverSize)
    ctx.imageSmoothingEnabled = smoothing
  } else {
    ctx.fillStyle = '#1a0b3d'
    ctx.fillRect(x, y, coverSize, coverSize)
    ctx.fillStyle = '#ff2a85'
    ctx.font = `bold ${Math.round(coverSize * 0.36)}px ui-monospace, Menlo, Consolas, monospace`
    ctx.textAlign = 'center'
    ctx.fillText('♫', x + coverSize / 2, y + coverSize / 2)
    ctx.textAlign = 'left'
  }

  // Track metadata & progress bar (visible while expanded, fades out cleanly before collapse)
  if (textAlpha > 0.01) {
    ctx.globalAlpha = textAlpha * trayAlpha
    const tx = x + coverSize + 12
    ctx.font = 'bold 11px ui-monospace, Menlo, Consolas, monospace'
    const fresh = m.changedAge < 4 || state.phase === 'countdown' || state.raceTime < MUSIC_CARD_HOLD
    ctx.fillStyle =
      fresh && Math.floor(state.time * 6) % 2 === 0 ? '#ffe96b' : '#ff2a85'
    ctx.fillText(
      m.status === 'paused' ? '❚❚ PAUSED' : fresh || IS_APP ? '♫ NOW PLAYING' : '♫ SPOTIFY',
      tx,
      y + 10,
    )

    ctx.font = 'bold 15px ui-monospace, Menlo, Consolas, monospace'
    ctx.fillStyle = '#f8f3ff'
    ctx.fillText(fitText(ctx, m.title.toUpperCase(), textW), tx, y + 36)
    ctx.font = 'bold 12px ui-monospace, Menlo, Consolas, monospace'
    ctx.fillStyle = '#2cf6ff'
    ctx.fillText(fitText(ctx, m.artist.toUpperCase(), textW), tx, y + 58)

    // Song progress
    ctx.fillStyle = 'rgba(255, 255, 255, 0.15)'
    ctx.fillRect(tx, y + 80, textW, 6)
    ctx.fillStyle = '#ff2a85'
    ctx.fillRect(tx, y + 80, Math.round(textW * Math.min(1, m.progress)), 6)
  }

  ctx.globalAlpha = 1
  ctx.font = 'bold 20px ui-monospace, Menlo, Consolas, monospace'
}

// Eagerly preload the animated cockpit PiP sprite sheet (30 frames @ 10fps, 6×5 grid)
const cockpitPipImg = new Image()
cockpitPipImg.decoding = 'async'
cockpitPipImg.src = cockpitPipSheetUrl

const PIP_FRAME_W = 240
const PIP_FRAME_H = 135
const PIP_SHEET_COLS = 6
const PIP_STRIDE_X = PIP_FRAME_W + 2
const PIP_STRIDE_Y = PIP_FRAME_H + 2
const PIP_FRAME_COUNT = 30
const PIP_FPS = 10

const PIP_IN_TIME = 0.22
const PIP_HOLD_TIME = 2.6
const PIP_OUT_TIME = 0.3
const PIP_TOTAL_TIME = PIP_IN_TIME + PIP_HOLD_TIME + PIP_OUT_TIME

let pipLaunched = false
let pipStartTime = 0

/**
 * Animated picture-in-picture cockpit cameo in the top-right corner when setting off in
 * a race: plays all 30 frames of the cockpit clip inside a retro monitor bezel with subtle
 * scanlines and a blinking LIVE indicator.
 */
function renderCockpitPip(
  ctx: DrawContext,
  state: GameState,
): void {
  if (state.phase !== 'racing') {
    pipLaunched = false
    return
  }

  // Trigger the exact moment the car sets off after GO
  if (!pipLaunched) {
    if (state.speed < 400) return
    pipLaunched = true
    pipStartTime = state.time
  }

  const age = state.time - pipStartTime
  if (age < 0 || age >= PIP_TOTAL_TIME) return
  if (!cockpitPipImg.complete || cockpitPipImg.naturalWidth === 0) return

  const ease = (t: number): number => {
    const c = clamp(t, 0, 1)
    return c * c * (3 - 2 * c)
  }

  // Entrance & exit envelope (smooth slide + CRT vertical shutter)
  let open = 1
  if (age < PIP_IN_TIME) {
    open = ease(age / PIP_IN_TIME)
  } else if (age > PIP_IN_TIME + PIP_HOLD_TIME) {
    open = 1 - ease((age - PIP_IN_TIME - PIP_HOLD_TIME) / PIP_OUT_TIME)
  }
  if (open <= 0.01) return

  const fullW = PIP_FRAME_W
  const fullH = PIP_FRAME_H
  const drawH = Math.max(4, Math.round(fullH * (0.15 + 0.85 * open)))
  const slideX = Math.round((1 - open) * 28)

  const x = hudRight() - 20 - fullW + slideX
  const baseY = 88
  const y = baseY + Math.round((fullH - drawH) / 2)

  const frameIdx = Math.min(PIP_FRAME_COUNT - 1, Math.floor(age * PIP_FPS))
  const col = frameIdx % PIP_SHEET_COLS
  const row = Math.floor(frameIdx / PIP_SHEET_COLS)

  const kick = state.beatPulse

  // Outer retro PiP bezel
  ctx.globalAlpha = open
  ctx.fillStyle = 'rgba(8, 5, 18, 0.9)'
  ctx.fillRect(x - 5, y - 5, fullW + 10, drawH + 10)

  // Crisp full-color animated cockpit frame
  ctx.drawImage(
    cockpitPipImg,
    col * PIP_STRIDE_X,
    row * PIP_STRIDE_Y,
    PIP_FRAME_W,
    PIP_FRAME_H,
    x,
    y,
    fullW,
    drawH,
  )

  // Subtle retro CRT scanlines across the PiP image
  ctx.fillStyle = 'rgba(0, 0, 0, 0.16)'
  for (let sy = y + 1; sy < y + drawH; sy += 2) {
    ctx.fillRect(x, sy, fullW, 1)
  }

  // Brief cyan-white CRT power-on / power-off scan flash
  if (open < 0.85) {
    ctx.fillStyle = `rgba(180, 250, 255, ${((1 - open) * 0.65).toFixed(3)})`
    ctx.fillRect(x, y, fullW, drawH)
  }

  // Beat-pulsing neon monitor border (cyan / hot pink)
  const borderCol = kick > 0.35 ? '#ff2a85' : '#2cf6ff'
  ctx.fillStyle = borderCol
  ctx.globalAlpha = (0.72 + 0.28 * kick) * open
  ctx.fillRect(x - 5, y - 5, fullW + 10, 2)
  ctx.fillRect(x - 5, y + drawH + 3, fullW + 10, 2)
  ctx.fillRect(x - 5, y - 5, 2, drawH + 10)
  ctx.fillRect(x + fullW + 3, y - 5, 2, drawH + 10)

  // Blinking red ● LIVE badge inside top-left of PiP screen
  if (open > 0.85) {
    ctx.globalAlpha = open
    ctx.fillStyle = 'rgba(8, 5, 18, 0.72)'
    ctx.fillRect(x + 5, y + 5, 48, 13)
    if (Math.floor(state.time * 3.5) % 2 === 0) {
      ctx.fillStyle = '#ff2a55'
      ctx.fillRect(x + 9, y + 9, 5, 5)
    }
    ctx.fillStyle = '#f8f3ff'
    ctx.font = 'bold 9px ui-monospace, Menlo, Consolas, monospace'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.fillText('LIVE', x + 18, y + 12)
  }

  ctx.globalAlpha = 1
  ctx.font = 'bold 20px ui-monospace, Menlo, Consolas, monospace'
}

function renderBeatBadge(
  ctx: DrawContext,
  state: GameState,
): void {
  const labels: Record<GameState['micStatus'], [string, HudPalette]> = {
    off: ['♪ OFF [V]', 'dim'],
    requesting: ['♪ MIC…', 'gold'],
    on: ['♪ BEAT [V]', state.beatPulse > 0.4 ? 'pink' : 'cyan'],
    denied: ['♪ NO MIC', 'red'],
    unsupported: ['♪ NO MIC', 'red'],
  }
  let [text, palette] = labels[state.micStatus]
  // Steady beat clock running: show its tempo and what it's lined up with
  if (state.beatSynced && state.beatLabel) {
    text = `♪ ${state.beatLabel}`
    palette =
      state.beatPulse > 0.4
        ? 'pink'
        : state.beatLabel.endsWith('LOCK')
          ? 'green'
          : 'cyan'
  }
  const bx = Math.round(SCREEN_WIDTH / 2 + 96)
  drawArcadeText(ctx, text, bx, 15, palette, 0.78)
  if (state.micStatus === 'on') {
    // Meter: cyan = bass the mic hears right now, white tick = loudness a beat must reach,
    // pink = beat kick
    ctx.fillStyle = '#000000'
    ctx.fillRect(bx - 1, 32, 98, 7)
    ctx.fillStyle = '#181c2e'
    ctx.fillRect(bx, 33, 96, 5)
    ctx.fillStyle = '#2cf6ff'
    ctx.fillRect(bx, 33, Math.round(96 * Math.min(1, state.micLevel)), 2)
    ctx.fillStyle = '#ff2a85'
    ctx.fillRect(bx, 36, Math.round(96 * state.beatPulse), 2)
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(bx + Math.round(96 * Math.min(1, state.micGate)) - 1, 31, 2, 9)
  }
}

export function formatRaceTime(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const sec = Math.floor(seconds % 60)
  const cs = Math.floor((seconds * 100) % 100)
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}.${String(cs).padStart(2, '0')}`
}

/** Big arcade countdown ("3 2 1 GO!") and the finish results card. */
function renderLowTimeWarning(ctx: DrawContext, state: GameState): void {
  if (
    state.timerMode !== 'arcade' ||
    state.autopilot ||
    state.phase !== 'racing' ||
    state.timeRemaining <= 0 ||
    state.timeRemaining > 10
  ) {
    return
  }
  const urgency = clamp((10 - state.timeRemaining) / 10, 0, 1)
  const pulse = 0.5 + 0.5 * Math.sin((10 - state.timeRemaining) * Math.PI * 2)
  const alpha = (0.08 + urgency * 0.16) * (0.45 + 0.55 * pulse)
  const edge = Math.round(34 + urgency * 26)

  ctx.save()
  // Top & bottom crimson warning glow
  const topGrad = ctx.createLinearGradient(0, 0, 0, edge)
  topGrad.addColorStop(0, `rgba(255, 36, 72, ${alpha.toFixed(3)})`)
  topGrad.addColorStop(1, 'rgba(255, 36, 72, 0)')
  ctx.fillStyle = topGrad
  ctx.fillRect(0, 0, SCREEN_WIDTH, edge)

  const botGrad = ctx.createLinearGradient(0, SCREEN_HEIGHT, 0, SCREEN_HEIGHT - edge)
  botGrad.addColorStop(0, `rgba(255, 36, 72, ${(alpha * 0.85).toFixed(3)})`)
  botGrad.addColorStop(1, 'rgba(255, 36, 72, 0)')
  ctx.fillStyle = botGrad
  ctx.fillRect(0, SCREEN_HEIGHT - edge, SCREEN_WIDTH, edge)

  // Left & right crimson warning glow
  const sideEdge = Math.round(edge * 1.35)
  const leftGrad = ctx.createLinearGradient(0, 0, sideEdge, 0)
  leftGrad.addColorStop(0, `rgba(255, 36, 72, ${(alpha * 0.9).toFixed(3)})`)
  leftGrad.addColorStop(1, 'rgba(255, 36, 72, 0)')
  ctx.fillStyle = leftGrad
  ctx.fillRect(0, 0, sideEdge, SCREEN_HEIGHT)

  const rightGrad = ctx.createLinearGradient(SCREEN_WIDTH, 0, SCREEN_WIDTH - sideEdge, 0)
  rightGrad.addColorStop(0, `rgba(255, 36, 72, ${(alpha * 0.9).toFixed(3)})`)
  rightGrad.addColorStop(1, 'rgba(255, 36, 72, 0)')
  ctx.fillStyle = rightGrad
  ctx.fillRect(SCREEN_WIDTH - sideEdge, 0, sideEdge, SCREEN_HEIGHT)
  ctx.restore()
}

function renderRaceOverlay(
  ctx: DrawContext,
  state: GameState,
  track: Track,
): void {
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  if (state.phase === 'countdown' && !state.startScreen && !isTitleCardHolding(state)) {
    if (state.phaseTime < 0) {
      const flash = Math.floor(state.time * 10) % 2 === 0
      drawArcadeText(
        ctx,
        'GET READY!',
        SCREEN_WIDTH / 2,
        SCREEN_HEIGHT / 2 - 96,
        flash ? 'gold' : 'cyan',
        2.3,
        'center',
      )
    } else {
      const left = COUNTDOWN_SECONDS - state.phaseTime
      const label = left > 0 ? String(Math.ceil(left)) : ''
      if (label) {
        const pulse = 1 + (Math.ceil(left) - left) * 0.35
        drawBigArcadeDigits(ctx, label, SCREEN_WIDTH / 2, SCREEN_HEIGHT / 2 - 86, 2.2 * pulse, 'center')
      }
    }
  } else if (state.phase === 'racing' && state.raceTime < 1.0) {
    drawArcadeText(ctx, 'GO!', SCREEN_WIDTH / 2, SCREEN_HEIGHT / 2 - 86, 'green', 4.5, 'center')
  } else if (state.phase === 'racing' && state.checkpointBanner && state.checkpointBanner.age < 2.8) {
    const b = state.checkpointBanner
    const enter = clamp(b.age / 0.16, 0, 1)
    const exit = b.age > 2.35 ? clamp((2.8 - b.age) / 0.45, 0, 1) : 1
    const alpha = enter * exit
    const slideY = Math.round((1 - enter) * -18)
    const flash = Math.floor(state.time * 12) % 2 === 0
    const y = 112 + slideY
    ctx.save()
    ctx.globalAlpha = alpha
    const title = b.miracle ? 'MIRACLE SAVE!' : 'CHECKPOINT!'
    const titlePal: HudPalette = b.miracle
      ? flash
        ? 'green'
        : 'gold'
      : flash
        ? 'gold'
        : 'cyan'
    drawArcadeText(ctx, title, SCREEN_WIDTH / 2, y, titlePal, 1.75, 'center')
    drawArcadeText(
      ctx,
      `EXTEND PLAY  +${b.added.toFixed(1)}S`,
      SCREEN_WIDTH / 2,
      y + 40,
      'green',
      1.05,
      'center',
    )
    const splitStr = b.split !== null ? `  ·  ${formatDelta(b.split)} GOLD` : ''
    drawArcadeText(
      ctx,
      `STAGE ${b.stage} · ${b.routeName}${splitStr}`,
      SCREEN_WIDTH / 2,
      y + 68,
      'white',
      0.76,
      'center',
    )
    ctx.restore()
  } else if (state.phase === 'timeout') {
    if (!state.timeoutStopped) {
      const flash = Math.floor(state.time * 12) % 2 === 0
      drawArcadeText(
        ctx,
        'TIME UP!',
        SCREEN_WIDTH / 2,
        SCREEN_HEIGHT / 2 - 96,
        flash ? 'red' : 'gold',
        2.8,
        'center',
      )
      drawArcadeText(
        ctx,
        'COAST TO THE LINE!',
        SCREEN_WIDTH / 2,
        SCREEN_HEIGHT / 2 - 24,
        'cyan',
        1.05,
        'center',
      )
    } else {
      const courseMeta = track.arcadeCourse
      const stageNum = courseMeta ? state.nextCheckpointIdx + 1 : (track.depth[state.routeId] ?? 0) + 1
      const stageLabel = courseMeta
        ? `${courseMeta.name}  ·  STAGE ${stageNum}`
        : `STAGE ${stageNum}  ·  ${ROUTE_NAMES[state.routeId]}`
      const pct = Math.round(state.timeoutCompletion * 100)
      const w = 460
      const h = 238
      const x = SCREEN_WIDTH / 2 - w / 2
      const y = SCREEN_HEIGHT / 2 - h / 2 - 48
      ctx.fillStyle = 'rgba(10, 6, 22, 0.86)'
      ctx.fillRect(x, y, w, h)
      ctx.fillStyle = '#ff2c52'
      ctx.fillRect(x, y, w, 4)
      ctx.fillStyle = '#ffe96b'
      ctx.fillRect(x, y + h - 4, w, 4)

      drawArcadeText(ctx, 'TIME OVER', SCREEN_WIDTH / 2, y + 22, 'red', 2.2, 'center')

      ctx.font = 'bold 18px ui-monospace, Menlo, Consolas, monospace'
      ctx.fillStyle = courseMeta ? courseMeta.accent : ROUTE_COLOURS[state.routeId]
      ctx.fillText(stageLabel, SCREEN_WIDTH / 2, y + 84)

      // Course completion meter
      const barW = 280
      const barX = Math.round(SCREEN_WIDTH / 2 - barW / 2)
      drawMiniChromeBar(ctx, barX, y + 104, barW, 13, state.timeoutCompletion, '#ff2c52')
      drawArcadeText(ctx, `${pct}% COMPLETE`, SCREEN_WIDTH / 2, y + 128, 'gold', 0.82, 'center')

      ctx.font = 'bold 17px ui-monospace, Menlo, Consolas, monospace'
      ctx.fillStyle = '#f8f3ff'
      ctx.fillText(
        `TIME ${formatRaceTime(state.raceTime)}  ·  SCORE ${String(state.score).padStart(6, '0')}`,
        SCREEN_WIDTH / 2,
        y + 162,
      )
      ctx.font = 'bold 15px ui-monospace, Menlo, Consolas, monospace'
      ctx.fillStyle = '#2cf6ff'
      ctx.fillText(
        `${state.pickupCount} NOTES  ·  ${TIERS[Math.min(state.boostTier, HYPER_TIER)].name}`,
        SCREEN_WIDTH / 2,
        y + 188,
      )
      ctx.fillStyle = 'rgba(243, 234, 255, 0.78)'
      ctx.fillText(
        state.touchControls
          ? 'TAP RETRY TO GO AGAIN'
          : courseMeta
            ? 'ENTER TO RETRY  ·  B / ESC FOR COURSES'
            : 'ENTER TO RETRY  ·  B / ESC FOR OPTIONS',
        SCREEN_WIDTH / 2,
        y + 214,
      )
      renderFrameReport(ctx, state, y + h + 10)
    }
  } else if (state.phase === 'finished') {
    const courseMeta = track.arcadeCourse
    const result = state.parResult
    const w = 460
    const h = result ? 258 : 202
    const x = SCREEN_WIDTH / 2 - w / 2
    const y = SCREEN_HEIGHT / 2 - h / 2 - 50
    ctx.fillStyle = 'rgba(10, 6, 22, 0.82)'
    ctx.fillRect(x, y, w, h)
    ctx.fillStyle = courseMeta ? courseMeta.accent : '#ff2a85'
    ctx.fillRect(x, y, w, 4)
    ctx.fillStyle = '#2cf6ff'
    ctx.fillRect(x, y + h - 4, w, 4)

    drawArcadeText(ctx, 'FINISH', SCREEN_WIDTH / 2, y + 18, 'gold', 2.0, 'center')
    if (state.newBestRecord) {
      const blink = Math.floor(state.time * 8) % 2 === 0
      drawArcadeText(ctx, 'NEW RECORD!', SCREEN_WIDTH / 2, y + 60, blink ? 'green' : 'gold', 0.78, 'center')
    }
    ctx.font = 'bold 30px ui-monospace, Menlo, Consolas, monospace'
    ctx.fillStyle = '#f8f3ff'
    ctx.fillText(formatRaceTime(state.raceTime), SCREEN_WIDTH / 2, y + (state.newBestRecord ? 94 : 88))
    let line = y + 124
    if (result) {
      // The gold time and how far under (green) or over (red) it you were
      ctx.font = 'bold 17px ui-monospace, Menlo, Consolas, monospace'
      ctx.fillStyle = result.delta <= 0 ? '#5cff9d' : '#ff5a6e'
      ctx.fillText(`GOLD ${formatRaceTime(result.gold)}   ${formatDelta(result.delta)}`, SCREEN_WIDTH / 2, line)
      line += 30
      const medalText = result.medal ? `${result.medal.toUpperCase()} MEDAL` : 'NO MEDAL'
      const medalPal: HudPalette =
        result.medal === 'gold' ? 'gold' : result.medal === 'silver' ? 'white' : result.medal === 'bronze' ? 'orange' : 'dim'
      const bonusText = result.bonus > 0 ? `  +${result.bonus} TIME BONUS` : ''
      const medalW = measureArcadeText(medalText, 1.1)
      const bonusW = bonusText ? measureArcadeText(bonusText, 0.8) : 0
      const left = SCREEN_WIDTH / 2 - (medalW + bonusW) / 2
      drawArcadeText(ctx, medalText, left, line - 8, medalPal, 1.1, 'left')
      if (bonusText) drawArcadeText(ctx, bonusText, left + medalW, line - 6, 'green', 0.8, 'left')
      line += 32
    }
    ctx.font = 'bold 17px ui-monospace, Menlo, Consolas, monospace'
    ctx.fillStyle = '#ffe96b'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(
      `SCORE ${String(state.score).padStart(6, '0')}  ·  ${state.pickupCount} NOTES  ·  ${TIERS[Math.min(state.boostTier, HYPER_TIER)].name}`,
      SCREEN_WIDTH / 2,
      line,
    )
    line += 26
    ctx.font = 'bold 16px ui-monospace, Menlo, Consolas, monospace'
    ctx.fillStyle = courseMeta ? courseMeta.accent : ROUTE_COLOURS[state.routeId]
    ctx.fillText(
      courseMeta ? `${courseMeta.name} COURSE` : `${ROUTE_NAMES[state.routeId]} ROUTE`,
      SCREEN_WIDTH / 2,
      line,
    )
    line += 24
    ctx.fillStyle = 'rgba(243, 234, 255, 0.72)'
    ctx.fillText(
      state.touchControls
        ? 'TAP RETRY TO RACE AGAIN'
        : courseMeta
          ? 'ENTER TO RETRY  ·  B / ESC FOR COURSES'
          : 'ENTER TO RACE AGAIN',
      SCREEN_WIDTH / 2,
      line,
    )
    renderFrameReport(ctx, state, y + h + 10)
  }

  ctx.textAlign = 'left'
  ctx.font = 'bold 20px ui-monospace, Menlo, Consolas, monospace'
}

/** Small print under the results: how smoothly the race ran on this device */
function renderFrameReport(ctx: DrawContext, state: GameState, y: number): void {
  const r = state.frameReport
  if (!r) return
  const colour = (fps: number): string => (fps >= 55 ? '#5cff9d' : fps >= 45 ? '#ffe96b' : '#ff5a6e')
  const parts: Array<[text: string, colour: string]> = [
    [`AVERAGE ${Math.round(r.average)} FPS`, colour(r.average)],
    [`SLOWEST 1% ${Math.round(r.low)}`, colour(r.low)],
  ]
  if (r.zone) parts.push([`WORST: ${r.zone.name} ${Math.round(r.zone.fps)}`, colour(r.zone.fps)])
  parts.push([r.pixels, 'rgba(243, 234, 255, 0.72)'])
  // (This font can still be read at low resolution)
  ctx.font = 'bold 14px ui-monospace, Menlo, Consolas, monospace'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  const gap = 20
  const widths = parts.map(([text]) => ctx.measureText(text).width)
  const total = widths.reduce((a, b) => a + b, 0) + gap * (parts.length - 1)
  let x = SCREEN_WIDTH / 2 - total / 2
  ctx.fillStyle = 'rgba(10, 6, 22, 0.82)'
  ctx.fillRect(x - 12, y, total + 24, 24)
  parts.forEach(([text, fill], i) => {
    ctx.fillStyle = fill
    ctx.fillText(text, x, y + 12)
    x += widths[i] + gap
  })
}

/** Seconds a fork split stays up after you pass a junction */
const PAR_SPLIT_SHOW = 3

/**
 * Left of the race clock: the time to beat for gold on row 1 and how far ahead (green, -) or behind (red, +)
 * its pace you are on row 2. Passing a fork flashes the split there for a few seconds.
 */
function renderGoldLine(ctx: DrawContext, state: GameState, track: Track, gold: number | null): void {
  if (gold === null) return
  const rightX = Math.round(SCREEN_WIDTH / 2 - 76)
  const showSplit = state.parSplit !== null && state.parSplitAge < PAR_SPLIT_SHOW
  const delta = showSplit ? state.parSplit : goldDelta(track, state)
  const goldText = `GOLD ${formatRaceTime(gold).slice(0, 5)}`
  drawArcadeText(ctx, goldText, rightX, 15, 'dim', 0.72, 'right')
  if (delta === null) return

  const deltaText = `${showSplit ? 'SPLIT ' : ''}${formatDelta(delta)}`
  const pal: HudPalette = delta <= 0 ? 'green' : 'red'
  const deltaScale = showSplit ? 0.88 : 0.8
  // The split flashes as it comes up
  if (!showSplit || state.parSplitAge > 0.6 || Math.floor(state.parSplitAge * 10) % 2 === 0) {
    drawArcadeText(ctx, deltaText, rightX, 40, pal, deltaScale, 'right')
  }
}

/** Segment index where each forking road starts to split (cached per road) */
const forkStarts = new WeakMap<object, number>()
function forkStartOf(segments: readonly { fork: number }[]): number {
  let start = forkStarts.get(segments)
  if (start === undefined) {
    start = segments.findIndex((seg) => seg.fork > 0)
    forkStarts.set(segments, start)
  }
  return start
}
/** The road signs show from this many segments before a fork */
const FORK_SIGN_AHEAD = 316

/**
 * Directly under the main race clock: compact progress bar + ETA countdown to the next fork
 * (or the finish line on the final stage), with the upcoming left/right route options beneath it.
 */
function renderBranchProgress(ctx: DrawContext, state: GameState, track: Track): void {
  if (state.phase !== 'racing') return
  const route = track.routes[state.routeId]
  const kids = track.children[state.routeId]
  const courseMeta = track.arcadeCourse
  const here = state.position / SEGMENT_LENGTH
  const seg = route.segments[Math.min(route.segments.length - 1, Math.floor(here))]
  const startSeg = courseMeta
    ? state.nextCheckpointIdx === 0
      ? 30
      : (courseMeta.checkpoints[state.nextCheckpointIdx - 1] ?? 30)
    : state.routeId === 'trunk'
      ? 30
      : 0
  const speedSegs = state.speed / SEGMENT_LENGTH
  // Blend live speed with expected cruise pace so the ETA stays steady and readable
  const pace = Math.max(95, state.speed > MAX_SPEED * 0.45 ? speedSegs * 0.4 + 138 * 0.6 : 138)

  const targetSeg = courseMeta
    ? (courseMeta.checkpoints[state.nextCheckpointIdx] ?? route.finishIndex ?? route.segments.length)
    : kids
      ? Math.max(startSeg + 1, forkStartOf(route.segments))
      : (route.finishIndex ?? route.segments.length)
  const progress = clamp((here - startSeg) / Math.max(1, targetSeg - startSeg), 0, 1)
  const remSegs = Math.max(0, targetSeg - here)
  const etaSec = Math.ceil(remSegs / pace)
  const inSplit = Boolean(kids && (remSegs <= 10 || (seg && seg.fork > 0)))

  const cx = SCREEN_WIDTH / 2
  const barY = 84
  const barW = 148
  const barH = 9
  const timeText = inSplit ? 'SPLIT!' : `${etaSec}S`
  const timeScale = 0.65
  const timeW = measureArcadeText(timeText, timeScale)
  const gap = 7
  const totalW = barW + gap + timeW
  const barX = Math.round(cx - totalW / 2)

  const flash = Math.floor(state.time * 10) % 2 === 0
  const barColour = inSplit
    ? flash
      ? '#ff2a85'
      : '#ffe96b'
    : !kids
      ? etaSec <= 4 && flash
        ? '#ff2a85'
        : '#ffe96b'
      : etaSec <= 4
        ? '#ffe96b'
        : '#2cf6ff'

  drawMiniChromeBar(ctx, barX, barY, barW, barH, progress, barColour)
  const timePal: HudPalette = inSplit
    ? flash
      ? 'pink'
      : 'gold'
    : etaSec <= 4
      ? 'gold'
      : 'cyan'
  drawArcadeText(ctx, timeText, barX + barW + gap, barY - 1, timePal, timeScale, 'left')

  // Row 2: upcoming branch destinations (left = easy, right = hard) or FINISH on final leg.
  // Commented out for now to keep the HUD minimal — uncomment to bring the route choices back.
  /*
  const optY = 99
  if (kids) {
    const leftText = `◀ ${ROUTE_NAMES[kids.left]}`
    const rightText = `${ROUTE_NAMES[kids.right]} ▶`
    const nearFork = remSegs < 320 || (seg && seg.fork > 0)
    const committedSide =
      seg && seg.fork > 0.25
        ? state.forkChoice === 'left'
          ? -1
          : 1
        : state.playerX < -0.35
          ? -1
          : state.playerX > 0.35
            ? 1
            : 0

    const leftPal: HudPalette = nearFork
      ? committedSide < 0
        ? 'green'
        : committedSide > 0
          ? 'dim'
          : 'green'
      : 'green'
    const rightPal: HudPalette = nearFork
      ? committedSide > 0
        ? 'red'
        : committedSide < 0
          ? 'dim'
          : 'orange'
      : 'orange'

    const optScale = 0.62
    const sepGap = 10
    drawArcadeText(ctx, '/', cx, optY, 'dim', optScale, 'center')
    drawArcadeText(ctx, leftText, cx - sepGap, optY, leftPal, optScale, 'right')
    drawArcadeText(ctx, rightText, cx + sepGap, optY, rightPal, optScale, 'left')
  } else {
    const finPal: HudPalette = etaSec <= 4 && flash ? 'pink' : 'gold'
    drawArcadeText(ctx, 'FINISH', cx, optY, finPal, 0.68, 'center')
  }
  */
}

/**
 * Approaching a fork: where each road goes, with the one you're heading for lit up. The left
 * road is the easy one, the right road the hard one. Past the divider only your road shows.
 */
function renderForkSign(ctx: DrawContext, state: GameState, track: Track): boolean {
  const kids = track.children[state.routeId]
  if (state.phase !== 'racing' || !kids) return false
  const start = forkStartOf(track.routes[state.routeId].segments)
  if (start < 0 || Math.floor(state.position / SEGMENT_LENGTH) < start - FORK_SIGN_AHEAD) return false
  const leaning = state.forkLocked ? (state.forkChoice === 'left' ? -1 : 1) : state.playerX < -0.25 ? -1 : state.playerX > 0.25 ? 1 : 0
  for (const side of [-1, 1] as const) {
    if (state.forkLocked && side !== leaning) continue
    const name = ROUTE_NAMES[side < 0 ? kids.left : kids.right]
    const label = side < 0 ? `◀ ${name}` : `${name} ▶`
    // Long names sit closer in, so they stay clear of the picture of the crew
    const x = SCREEN_WIDTH / 2 + side * Math.min(150, 200 - measureArcadeText(label, 0.9) / 2)
    const mine = side === leaning
    const pal: HudPalette = mine ? (side < 0 ? 'green' : 'red') : leaning === 0 ? 'white' : 'dim'
    drawArcadeText(ctx, label, x, 122, pal, mine ? 0.9 : 0.78, 'center')
    drawArcadeText(ctx, side < 0 ? 'EASY' : 'HARD', x, 142, mine ? 'white' : 'dim', 0.6, 'center')
  }
  return true
}

/** Approaching a sharp bend / hairpin: flashes a brief OutRun-style corner sightline cue until you drift into it */
function renderHairpinCue(ctx: DrawContext, state: GameState, track: Track): void {
  if (state.phase !== 'racing' || state.autopilot || state.crash) return
  const here = Math.floor(state.position / SEGMENT_LENGTH)
  let peak = 0
  for (let n = 26; n <= 98; n += 4) {
    const seg = segmentAt(track, state.routeId, here + n, state.forkChoice)
    if (!seg) break
    if (Math.abs(seg.curve) > Math.abs(peak)) peak = seg.curve
  }
  const absPeak = Math.abs(peak)
  if (absPeak < 2.45) return
  const dir: -1 | 1 = peak > 0 ? 1 : -1
  // Clear the cue as soon as the player commits to drifting into the bend
  if (state.driftDir === dir) return
  const flash = Math.floor(state.time * 10) % 2 === 0
  const hairpin = absPeak >= 3.0
  const label = hairpin
    ? dir < 0
      ? '◀◀ HAIRPIN'
      : 'HAIRPIN ▶▶'
    : dir < 0
      ? '◀◀ SHARP LEFT'
      : 'SHARP RIGHT ▶▶'
  const cx = SCREEN_WIDTH / 2
  const y = 124
  drawArcadeText(ctx, label, cx, y, hairpin ? (flash ? 'pink' : 'gold') : flash ? 'orange' : 'gold', 0.9, 'center')
  if (hairpin) {
    drawArcadeText(ctx, 'DRIFT!', cx, y + 20, flash ? 'cyan' : 'white', 0.64, 'center')
  }
}

const DRIFT_PALETTES: readonly HudPalette[] = ['cyan', 'orange', 'pink']
const DRIFT_TICKS = DRIFT_LEVELS.map((l) => l.charge)

function renderHud(
  ctx: DrawContext,
  state: GameState,
  track: Track,
  zoneName: string,
  stageNumber: number,
): void {
  const kmh = Math.round((state.speed / MAX_SPEED) * 320)
  const gear = kmh < 52 ? 1 : kmh < 120 ? 2 : kmh < 192 ? 3 : kmh < 262 ? 4 : 5

  // Top-left: SCORE + STAGE / ZONE + Groove tier
  renderScore(ctx, state, zoneName, stageNumber)

  // Top-centre: Arcade checkpoint countdown (or elapsed MM:SS in Free Run / Demo)
  const arcadeTimer = state.timerMode === 'arcade' && !state.autopilot
  const gold = state.phase === 'racing' || state.phase === 'finished' ? goldFor(track, state) : null
  if (arcadeTimer) {
    const rem = Math.max(0, state.timeRemaining)
    const lowTime = state.phase === 'racing' && rem <= 10 && rem > 0
    const isUp = state.phase === 'timeout'
    const flash = Math.floor(state.time * (rem <= 5 ? 10 : 5)) % 2 === 0
    const labelText = isUp ? 'TIME UP' : lowTime ? 'LOW TIME' : 'TIME'
    const labelPal: HudPalette = isUp
      ? flash
        ? 'red'
        : 'gold'
      : lowTime
        ? flash
          ? 'red'
          : 'pink'
        : 'orange'
    const clockStr =
      rem < 15
        ? rem.toFixed(1).padStart(4, '0')
        : String(Math.ceil(rem)).padStart(2, '0')
    const tickPulse =
      lowTime ? 1 + clamp((Math.ceil(rem) - rem) < 0.25 ? (0.25 - (Math.ceil(rem) - rem)) * 0.85 : 0, 0, 0.22) : 1
    drawArcadeText(ctx, labelText, SCREEN_WIDTH / 2, 12, labelPal, 1, 'center')
    drawBigArcadeDigits(ctx, clockStr, SCREEN_WIDTH / 2, 36, 0.98 * tickPulse, 'center')

    // Floating micro-time rescue callout (+0.5S VINYL / +1.0S BEAT!)
    if (state.timeBonusAge < 1.35 && state.timeBonusText) {
      const t = state.timeBonusAge / 1.35
      const rise = Math.round(t * 22)
      const alpha = t > 0.7 ? (1 - t) / 0.3 : 1
      ctx.save()
      ctx.globalAlpha = clamp(alpha, 0, 1)
      drawArcadeText(
        ctx,
        state.timeBonusText,
        SCREEN_WIDTH / 2 + 82,
        24 - rise,
        state.timeBonusText.includes('BEAT') ? 'gold' : 'green',
        0.82,
        'left',
      )
      ctx.restore()
    }
  } else {
    const mins = Math.floor(state.raceTime / 60)
    const secs = Math.floor(state.raceTime % 60)
    const clockStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
    // Past par (on a song's course, the song has ended): OVERTIME, flashing red
    const par = parFor(track, state)
    const overtime = par !== null && state.phase === 'racing' && state.raceTime > par
    const timeLabelPal: HudPalette = overtime ? (Math.floor(state.time * 3) % 2 === 0 ? 'red' : 'pink') : 'orange'
    drawArcadeText(ctx, overtime ? 'OVERTIME' : 'TIME', SCREEN_WIDTH / 2, 12, timeLabelPal, 1, 'center')
    drawBigArcadeDigits(ctx, clockStr, SCREEN_WIDTH / 2, 36, 0.95, 'center')
  }
  if (state.phase === 'racing') {
    renderGoldLine(ctx, state, track, gold)
    renderBranchProgress(ctx, state, track)
  }
  if (!renderForkSign(ctx, state, track)) {
    renderHairpinCue(ctx, state, track)
  }

  // Top-centre-right: Beat sync badge + Drift/Turbo gauge (appears while drifting or boosting)
  renderBeatBadge(ctx, state)
  if (state.boostTimer > 0 || state.driftCharge > 0.01) {
    const gx = Math.round(SCREEN_WIDTH / 2 + 96)
    const gy = 42
    const gw = 128
    if (state.boostTimer > 0) {
      const ratio = clamp(state.boostTimer / Math.max(0.01, state.boostDuration), 0, 1)
      const flash = Math.floor(state.time * 18) % 2 === 0
      drawMiniChromeBar(ctx, gx, gy, gw, 12, ratio, flash ? '#ffe96b' : '#ff2a85')
      drawArcadeText(ctx, 'TURBO!', gx + gw / 2, gy + 17, flash ? 'gold' : 'pink', 0.72, 'center')
    } else {
      const ratio = state.driftCharge
      const level = driftLevel(ratio)
      const colour = level > 0 ? DRIFT_LEVELS[level - 1].colour : '#d8d4f0'
      drawMiniChromeBar(ctx, gx, gy, gw, 12, ratio, colour, DRIFT_TICKS)
      const baseLabel = level > 0 ? DRIFT_LEVELS[level - 1].name : 'DRIFT'
      const driftLabel = state.driftChain >= 2 ? `${baseLabel} X${state.driftChain}` : baseLabel
      drawArcadeText(
        ctx,
        driftLabel,
        gx + gw / 2,
        gy + 17,
        level > 0 ? DRIFT_PALETTES[level - 1] : state.driftChain >= 2 ? 'gold' : 'white',
        0.72,
        'center',
      )
    }
  }

  // Top-right: SPEED 000 KM/H -> chrome-beveled segmented tachometer -> GEAR N / MANUAL (or DEMO)
  const rightEdge = hudRight() - 20
  const speedText = `${String(kmh).padStart(3, '0')} KM/H`
  const speedW = measureArcadeText(speedText, 1)
  const drafting = state.slipstream > 0.18 && state.phase === 'racing'
  const speedValPal: HudPalette =
    state.boostTimer > 0 && Math.floor(state.time * 16) % 2 === 0
      ? 'gold'
      : drafting && Math.floor(state.time * 12) % 2 === 0
        ? 'cyan'
        : 'white'
  drawArcadeText(ctx, speedText, rightEdge, 14, speedValPal, 1, 'right')
  drawArcadeText(ctx, drafting ? 'DRAFT ' : 'SPEED ', rightEdge - speedW, 14, drafting ? 'cyan' : 'gold', 1, 'right')

  const tachW = 204
  const tachX = rightEdge - tachW
  const burnout = introBurnoutPose(state.phase, state.phaseTime, Boolean(state.startScreen) || isTitleCardHolding(state))
  const tachRatio = burnout.active
    ? 0.84 - burnout.t * 0.32 + Math.sin(state.time * 40) * 0.05
    : state.phase === 'countdown' && state.phaseTime >= 0
      ? state.phaseTime % 1 < 0.24
        ? 0.68 - (state.phaseTime % 1) * 1.4
        : 0.16 + Math.sin(state.time * 18) * 0.03
      : state.speed / MAX_SPEED
  drawTachometerBar(ctx, tachX, 38, tachW, 18, tachRatio, state.boostTimer > 0 || burnout.active, state.time)

  const gearVal = `${gear} / ${state.autopilot ? 'DEMO' : 'MANUAL'}`
  const gearValW = measureArcadeText(gearVal, 1)
  drawArcadeText(ctx, gearVal, rightEdge, 62, 'white', 1, 'right')
  drawArcadeText(ctx, 'GEAR ', rightEdge - gearValW, 62, 'gold', 1, 'right')

  // Bottom-right: compact next-2-splits card (press B to expand into full route detail)
  renderNextSplitsHud(ctx, state, track)

  // Prompt when stopped in manual mode
  if (!state.autopilot && state.phase === 'racing' && state.speed < 200) {
    if (Math.floor(state.time * 2.5) % 2 === 0) {
      drawArcadeText(
        ctx,
        state.touchControls
          ? 'LEFT THUMB STEERS · HOLD RIGHT TO DRIFT'
          : 'HOLD ↑ GAS · TAP ↓ + STEER TO DRIFT',
        SCREEN_WIDTH / 2,
        SCREEN_HEIGHT / 2 - 26,
        'gold',
        0.9,
        'center',
      )
    }
  }
}

/** Compact crisp labels for the bottom-right Split Navigator */
const SHORT_ROUTE_NAME: Record<RouteId, string> = {
  trunk: 'MIAMI',
  forest: 'FOREST',
  beach: 'BEACH',
  ruins: 'RUINS',
  woods: 'WOODS',
  neon: 'NEON',
  coast: 'COAST',
  temple: 'TEMPLE',
  desert: 'DESERT',
  mist: 'ALPINE',
  autumn: 'AUTUMN',
  downtown: 'DOWNTOWN',
  causeway: 'CAUSEWAY',
  canyon: 'CYPRESS',
  surf: 'SURF',
}

/** Mood / climax descriptors shown when the user presses B to open the detailed route view */
const ROUTE_MOOD_NOTE: Record<RouteId, string> = {
  trunk: 'SUNNY PALMS',
  forest: 'BLOSSOM HILLS',
  beach: 'SAND & BOARDWALK',
  ruins: 'ANCIENT STONE',
  woods: 'MISTY PINES',
  neon: 'WATERFRONT DUSK',
  coast: 'SEA CLIFFS',
  temple: 'PYRAMIDS · SUNSET',
  desert: 'MESAS -> VEGAS NEON',
  mist: 'LAKES -> ALPINE SNOW',
  autumn: 'GOLDEN LEAVES',
  downtown: 'RAIN -> EXPWY NIGHT',
  causeway: 'BAY BRIDGE NIGHT',
  canyon: 'AMALFI -> CYPRESS',
  surf: 'VOLCANIC ATOLL',
}

let splitHudLastRoute: RouteId | null = null
let splitHudFlashStart = -10
let splitHudTakenName = ''

/**
 * Bottom-right Split Navigator HUD (replaces FPS & commit ID):
 * Cleanly shows the next two upcoming splits (Split 1 left/right + the 2nd split waiting
 * on the branch you're leaning toward), flashing when you take a split. Pressing `B` slides
 * both this box and the album card smoothly down off-screen; pressing `B` again slides them up.
 */
function renderNextSplitsHud(ctx: DrawContext, state: GameState, track: Track): void {
  if (state.phase === 'countdown') {
    splitHudLastRoute = state.routeId
    splitHudFlashStart = -10
    splitHudTakenName = ''
  } else if (splitHudLastRoute !== null && splitHudLastRoute !== state.routeId) {
    splitHudLastRoute = state.routeId
    splitHudFlashStart = state.time
    splitHudTakenName = ROUTE_NAMES[state.routeId] ?? SHORT_ROUTE_NAME[state.routeId]
  } else if (splitHudLastRoute === null) {
    splitHudLastRoute = state.routeId
  }

  const tHide = clamp(state.hudDrawerHideT, 0, 1)
  const trayEase = tHide * tHide * (3 - 2 * tHide)
  if (trayEase >= 0.995) return

  const flashAge = state.time - splitHudFlashStart
  const flash = flashAge >= 0 && flashAge < 2.2 ? 1 - flashAge / 2.2 : 0
  const pulse = flash > 0 ? Math.sin(flashAge * 18) * 0.5 + 0.5 : 0

  const curId = state.routeId
  const curCol = ROUTE_COLOURS[curId] ?? '#2cf6ff'
  const kids1 = track.children[curId]
  const route = track.routes[curId]
  const legEnd = route.finishIndex !== undefined ? route.finishIndex * SEGMENT_LENGTH : route.length
  const legProgress = clamp(state.position / Math.max(1, legEnd), 0, 1)

  const w = 264
  const h = 68
  const x = hudRight() - w - 14
  const y = SCREEN_HEIGHT - h - 12 + Math.round(trayEase * (h + 28))

  ctx.save()
  ctx.globalAlpha = 1 - trayEase * 0.5

  // Translucent dark GPS card + split-taken flash glow
  ctx.fillStyle = 'rgba(8, 5, 22, 0.82)'
  ctx.fillRect(x, y, w, h)
  if (flash > 0.01) {
    ctx.fillStyle = `rgba(44, 246, 255, ${(flash * (0.14 + 0.14 * pulse)).toFixed(3)})`
    ctx.fillRect(x, y, w, h)
  }

  // Outer neon border (pulses gold/cyan right after taking a split)
  const borderCol =
    flash > 0.05
      ? pulse > 0.5
        ? '#ffe96b'
        : '#2cf6ff'
      : 'rgba(44, 246, 255, 0.45)'
  ctx.fillStyle = borderCol
  ctx.fillRect(x, y, w, 1.5)
  ctx.fillRect(x, y + h - 1.5, w, 1.5)
  ctx.fillRect(x, y, 1.5, h)
  ctx.fillRect(x + w - 1.5, y, 1.5, h)

  // Header strip
  const headerH = 19
  ctx.fillStyle = 'rgba(18, 12, 42, 0.94)'
  ctx.fillRect(x + 1.5, y + 1.5, w - 3, headerH)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)'
  ctx.fillRect(x + 2, y + headerH + 1, w - 4, 1)

  if (flash > 0.15 && splitHudTakenName) {
    drawArcadeText(ctx, `▸ ${splitHudTakenName}`, x + 8, y + 6, pulse > 0.5 ? 'gold' : 'cyan', 0.54, 'left')
  } else {
    const title = track.arcadeCourse
      ? track.arcadeCourse.name
      : !kids1
        ? 'FINAL STAGE'
        : track.children[kids1.left] || track.children[kids1.right]
          ? 'NEXT 2 SPLITS'
          : 'FINAL SPLIT'
    drawArcadeText(ctx, title, x + 8, y + 6, 'cyan', 0.5, 'left')
  }
  drawArcadeText(ctx, '[A] HIDE', x + w - 8, y + 6, 'dim', 0.48, 'right')

  const bx = x + 10
  const by = y + headerH + 6
  const bw = w - 20

  if (track.arcadeCourse) {
    // Courses mode: 3-stage course progress bar with checkpoint ticks + active stage title
    const meta = track.arcadeCourse
    const midY = by + 14
    const barEnd = bx + bw - 48
    const barW = barEnd - bx
    const totalSegs = Math.max(1, (route.finishIndex ?? route.segments.length) - 30)
    const courseProg = clamp((state.position / SEGMENT_LENGTH - 30) / totalSegs, 0, 1)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)'
    ctx.fillRect(bx, midY - 2, barW, 4)
    ctx.fillStyle = meta.accent
    ctx.fillRect(bx, midY - 2, Math.max(2, barW * courseProg), 4)
    // Checkpoint tick markers along the bar
    for (let ci = 0; ci < meta.checkpoints.length; ci++) {
      const cpT = clamp((meta.checkpoints[ci] - 30) / totalSegs, 0, 1)
      const cx = bx + barW * cpT
      ctx.fillStyle = ci < state.nextCheckpointIdx ? '#5cff9d' : '#ffe96b'
      ctx.fillRect(cx - 1, midY - 5, 2, 10)
    }
    const px = bx + barW * courseProg
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(px - 2.5, midY - 4, 5, 8)
    drawArcadeText(ctx, 'GOAL', bx + bw, midY - 5, 'gold', 0.55, 'right')
    const actName = meta.stageNames[Math.min(state.nextCheckpointIdx, meta.stageNames.length - 1)] ?? meta.name
    drawArcadeText(
      ctx,
      `STAGE ${Math.min(state.nextCheckpointIdx + 1, meta.stageNames.length)}/${meta.stageNames.length} · ${actName}`,
      bx + bw / 2,
      by + 30,
      'white',
      0.48,
      'center',
    )
    ctx.restore()
    return
  }

  if (!kids1) {
    // Stage 4: clean sprint bar straight to GOAL
    const midY = by + 16
    const barEnd = bx + bw - 54
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)'
    ctx.fillRect(bx, midY - 2, barEnd - bx, 4)
    ctx.fillStyle = curCol
    ctx.fillRect(bx, midY - 2, Math.max(2, (barEnd - bx) * legProgress), 4)
    const px = bx + (barEnd - bx) * legProgress
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(px - 2.5, midY - 4, 5, 8)
    drawArcadeText(ctx, 'GOAL', bx + bw, midY - 5, 'gold', 0.58, 'right')
    drawArcadeText(ctx, ROUTE_NAMES[curId], bx + bw / 2, by + 31, 'white', 0.5, 'center')
    ctx.restore()
    return
  }

  const leanLeft = state.forkChoice === 'left'
  const leanRight = state.forkChoice === 'right'
  const next1Y = by + 3

  // Row 1: Immediate Next Split (◀ LEFT  |  RIGHT ▶) — big, crisp & instantly legible
  ctx.fillStyle = ROUTE_COLOURS[kids1.left]
  ctx.fillRect(bx, next1Y + 2, 4, 9)
  drawArcadeText(
    ctx,
    `◀ ${SHORT_ROUTE_NAME[kids1.left]}`,
    bx + 8,
    next1Y,
    leanLeft ? 'gold' : 'white',
    0.62,
    'left',
  )
  ctx.fillStyle = 'rgba(255, 255, 255, 0.2)'
  ctx.fillRect(bx + bw / 2 - 0.5, next1Y, 1, 13)
  drawArcadeText(
    ctx,
    `${SHORT_ROUTE_NAME[kids1.right]} ▶`,
    bx + bw - 8,
    next1Y,
    leanRight ? 'gold' : 'white',
    0.62,
    'right',
  )
  ctx.fillStyle = ROUTE_COLOURS[kids1.right]
  ctx.fillRect(bx + bw - 4, next1Y + 2, 4, 9)

  // Row 2: The 2nd Split waiting on whichever branch you're leaning toward!
  const chosenNext = leanLeft ? kids1.left : kids1.right
  const kids2 = track.children[chosenNext]
  const next2Y = by + 26
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)'
  ctx.fillRect(bx, next2Y - 5, bw, 1)

  if (kids2) {
    drawArcadeText(ctx, 'THEN:', bx, next2Y, 'dim', 0.48, 'left')
    drawArcadeText(
      ctx,
      `◀ ${SHORT_ROUTE_NAME[kids2.left]}  ·  ${SHORT_ROUTE_NAME[kids2.right]} ▶`,
      bx + bw,
      next2Y,
      'cyan',
      0.52,
      'right',
    )
  } else {
    drawArcadeText(ctx, 'THEN:', bx, next2Y, 'dim', 0.48, 'left')
    drawArcadeText(ctx, `${ROUTE_MOOD_NOTE[chosenNext]}`, bx + bw, next2Y, 'cyan', 0.48, 'right')
  }
  ctx.restore()
}
