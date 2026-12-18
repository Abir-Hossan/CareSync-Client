import marks from './marks.json'
import glyphs from './glyphs.json'
import lettering from './lettering.json'

export function Mark({name}:{name:keyof typeof marks}) {
  const {width,height,paths}=marks[name]
  return <svg aria-hidden="true" width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
    {paths.map((p,i)=><path key={i} fill={p.fill} transform={`translate(${p.x} ${p.y})`} d={p.d}/>)}
  </svg>
}

// Embedded glyph outlines preserve the original display lettering without a font download.
export function Lettering({node}:{node:keyof typeof lettering}) {
  // Each placement references a shared outline in the same canvas export.
  const {w,h,text,paths}=lettering[node]
  return <span className="lettering">
    <span>{text}</span>
    <svg aria-hidden="true" width={w} height={h} viewBox={`0 0 ${w} ${h}`} fill="currentColor">
      {paths.map((p,i)=><path key={i} d={glyphs[p.id as keyof typeof glyphs]} transform={`translate(${p.x} ${p.y}) scale(${p.size} ${-p.size})`}/>)}
    </svg>
  </span>
}
