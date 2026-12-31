// Two small illustrations for the documentation. The camera and materials
// are identical to those in the viewer. No reference images are inputs.
export function renderPlates() {
  const { portraitStage } = Faces
  const canvas = document.createElement('canvas')
  const stage = portraitStage(canvas)
  const make = (width, height, portraits) => {
    const sheet = document.createElement('canvas')
    sheet.width = width * portraits.length
    sheet.height = height
    const ctx = sheet.getContext('2d')
    ctx.imageSmoothingQuality = 'high'
    portraits.forEach(([id, options], i) => {
      const x = i * width
      const gradient = ctx.createRadialGradient(
        x + width * 0.42,
        height * 0.35,
        0,
        x + width * 0.5,
        height * 0.5,
        height * 0.8,
      )
      gradient.addColorStop(0, '#565b54')
      gradient.addColorStop(0.7, '#262c2a')
      gradient.addColorStop(1, '#141818')
      ctx.fillStyle = gradient
      ctx.fillRect(x, 0, width, height)
      stage.render(id, { width: width * 2, height: height * 2, ...options })
      ctx.drawImage(canvas, x, 0, width, height)
      if (stage.renderer.getContext().getError()) throw Error('Render failed ' + id)
    })
    return sheet.toDataURL('image/webp', 0.9)
  }
  const close = { span: 14, pan: 1.5, yaw: -0.25, offset: 1.92, reverse: true }
  const cover = make(400, 544, [
    ['falconer', { span: 35.7, pan: -0.14, yaw: -0.53, offset: -1 }],
    ['archer3', { span: 32.8, pan: 0.1, yaw: -0.12 }],
    ['villager2', { span: 34.7, pan: 0.5, yaw: 0.21, reverse: true }],
    ['samurai', { span: 35, pan: 1.5, yaw: 0.68, offset: 1.55, reverse: true }],
  ])
  const detail = make(492, 370, [
    ['leader3', { ...close, clay: true }],
    ['leader3', { ...close, detail: false }],
    ['leader3', close],
  ])
  stage.dispose()
  return { cover, detail }
}
