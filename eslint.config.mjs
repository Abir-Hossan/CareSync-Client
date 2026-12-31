import ts from 'typescript-eslint'
import next from '@next/eslint-plugin-next'
export default [...ts.configs.recommended,{
  plugins:{'@next/next':next},
  rules:{...next.configs.recommended.rules,...next.configs['core-web-vitals'].rules}
}]
