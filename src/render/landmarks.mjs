import { studioSkullSections } from '../fit/section.mjs'
export function anchors(D) {
  const value = (n) => ({ value: new Float32Array(n) })
  const studioTip = value(4),
    studioAlar = value(4),
    studioRim = value(3),
    studioTissue = value(4),
    studioEarAnchor = value(4),
    studioCorneaLight = value(4),
    studioWhite = value(2)
  const { C, rise, toX, toZ, sz } = studioSkullSections(D)
  studioTip.value.set([C[8], rise(161.39), 0.5 * (D.nose[3] - D.nose[2]) * D.frame[5], toX(D.nose[0])])
  // Register the rim under the wing at the same tip used by the
  // relief sampler. The two cameras have independent vertical scales.
  const [front, inside, crown, high, rear, outside] = D.alar
  const correction = rise(161.39) - rise(164.35) + (D.side[2] - D.side[1]) * sz
  const diameter = 0.5 * D.frame[5] * (D.nares[0][3] + D.nares[1][3] - D.nares[0][6] - D.nares[1][6])
  studioAlar.value.set([front, crown, rear, diameter])
  studioRim.value.set([inside + correction, high + correction, outside + correction])
  studioTissue.value.set([D.tissue[0], D.throat[3], D.tissue[2], rise(152.32)])
  const [topZ, top, , , lobeZ, lobe, root] = D.shell
  studioEarAnchor.value.set([
    toZ(lobeZ),
    rise(152.32) + (D.side[5] - lobe) * sz,
    toZ((topZ + root) * 0.5),
    (lobe - top) * sz,
  ])
  // The iris shader uses units of 1.256 per iris diameter.
  const [pupil, w, h, light, temple, nose] = D.light
  const lens = 0.0628 / (D.frame[5] * D.iris)
  studioCorneaLight.value.set([pupil * lens, w * lens, h * lens, light / 160])
  studioWhite.value.set([temple * 0.01, nose * 0.01])

  return { studioTip, studioAlar, studioRim, studioTissue, studioEarAnchor, studioCorneaLight, studioWhite }
}
