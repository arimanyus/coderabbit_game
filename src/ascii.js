import * as T from 'three'

// 4×6 bitmaps with a one-pixel gutter. Even at phone resolution a glyph is sharp.
function alphabet() {
  // space . : - = + x * o % # @ 0 1 < >
  const rows = ['000000', '000060', '060060', '000f00', '0f0f00', '022f22', '099699', '096f69',
    '069996', '912489', '5f55f5', '69db86', '699996', '262227', '124842', '842124']
  const pixels = new Uint8Array(80 * 7)
  rows.forEach((glyph, i) => {
    for (let y = 0; y < 6; y++) for (let x = 0; x < 4; x++) {
      if (parseInt(glyph[y], 16) & (8 >> x)) pixels[(6 - y) * 80 + 5 * i + x] = 255
    }
  })
  const map = new T.DataTexture(pixels, 80, 7, T.RedFormat)
  map.magFilter = map.minFilter = T.NearestFilter
  map.generateMipmaps = false
  map.needsUpdate = true
  return map
}

// Composite the scenery only. Dedicated targets avoid framebuffer reallocation mid-run.
export function sceneryPass(renderer) {
  const opts = { stencilBuffer: false, generateMipmaps: false, minFilter: T.LinearFilter }
  const asciiTarget = new T.WebGLRenderTarget(64, 64, { ...opts, magFilter: T.NearestFilter, minFilter: T.NearestFilter })
  const weatherTarget = new T.WebGLRenderTarget(64, 64, opts)
  const grid = new T.Vector2()
  const screen = new T.Scene()
  const camera = new T.OrthographicCamera()
  camera.position.z = 1
  const overlay = { transparent: true, depthTest: false, depthWrite: false }
  const weather = new T.MeshBasicMaterial({ ...overlay, map: weatherTarget.texture })
  const ascii = new T.ShaderMaterial({
    ...overlay,
    uniforms: {
      image: { value: asciiTarget.texture }, letters: { value: alphabet() }, grid: { value: grid },
      time: { value: 0 }, wave: { value: false }, opacity: { value: 1 }
    },
    vertexShader: `
      varying vec2 coord;
      void main() {
        coord = uv;
        gl_Position = vec4(position.xy, 0., 1.);
      }`,
    fragmentShader: `
      varying vec2 coord;
      uniform sampler2D image, letters;
      uniform vec2 grid;
      uniform float time, opacity;
      uniform bool wave;
      void main() {
        vec2 cell = coord * grid;
        vec2 index = floor(cell);
        vec3 rgb = sqrt(texture2D(image, (index + .5) / grid).rgb);
        float light = dot(rgb, vec3(.26, .57, .17));
        float glyph = floor(min(11., light * 13.));
        float column = fract(sin(index.x * 7.13) * 239.73);
        float trail = wave ? fract(abs(index.x - grid.x * .5) * .024 - time * .48 + sin(index.y * .2) * .2)
                           : fract(column + index.y * .041 + time * (.28 + column * .44));
        float stream = pow(1. - trail, 3.);
        float strength = smoothstep(.03, .72, light);
        if (light < .09) glyph = 12. + mod(index.x + floor(index.y * 3.14), 4.);
        vec3 ink = wave ? vec3(1., .12, .035) : vec3(1., .045, .17);
        vec3 color = mix(ink, vec3(1., .59, .47), smoothstep(.56, .95, light));
        float pixel = texture2D(letters, (vec2(glyph, 0.) + fract(cell)) / vec2(16., 1.)).r;
        vec3 paper = vec3(.022, .004, .019) + ink * strength * .14;
        gl_FragColor = vec4(paper + color * (strength + stream * .58) * pixel, opacity);
      }`
  })
  const panel = new T.Mesh(new T.PlaneGeometry(2, 2), ascii)
  panel.frustumCulled = false
  screen.add(panel)

  function pass(scene, view, arena, time, opacity) {
    const { width, height } = renderer.domElement
    let target
    if (arena.startsWith('ascii')) {
      const pixel = Math.max(1, Math.round(Math.min(width / 420, height / 580)))
      grid.set(width / (5 * pixel), height / (7 * pixel))
      const tw = Math.max(1, Math.ceil(grid.x) * 2)
      const th = Math.max(1, Math.ceil(grid.y) * 2)
      if (asciiTarget.width !== tw || asciiTarget.height !== th) asciiTarget.setSize(tw, th)
      target = asciiTarget
      panel.material = ascii
      ascii.uniforms.wave.value = arena === 'ascii-wave'
      ascii.uniforms.time.value = time
      ascii.uniforms.opacity.value = opacity
    } else {
      // Half resolution during the brief 1-second arena dissolve cuts fill-rate by 4x.
      const tw = Math.max(1, Math.ceil(width * .5))
      const th = Math.max(1, Math.ceil(height * .5))
      if (weatherTarget.width !== tw || weatherTarget.height !== th) weatherTarget.setSize(tw, th)
      target = weatherTarget
      panel.material = weather
      weather.opacity = opacity
    }
    renderer.setRenderTarget(target)
    renderer.render(scene, view)
    renderer.setRenderTarget(null)
    renderer.autoClear = false
    renderer.render(screen, camera)
    renderer.autoClear = true
  }

  pass.prewarm = () => {
    panel.material = ascii
    renderer.compile(screen, camera)
    panel.material = weather
    renderer.compile(screen, camera)
  }

  pass.dispose = () => {
    asciiTarget.dispose()
    weatherTarget.dispose()
  }

  return pass
}
