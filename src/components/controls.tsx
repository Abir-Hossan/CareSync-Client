import type {ComponentPropsWithoutRef} from 'react'

type ButtonProps = ComponentPropsWithoutRef<'button'> & {children:string}
export function Button({type='button',children,...props}:ButtonProps) {
  return <button type={type} {...props}>{children}</button>
}

type FieldProps = Omit<ComponentPropsWithoutRef<'input'>,'id'> & {id:string,label:string,error?:string}
export function Field({id,label,error,...props}:FieldProps) {
  return <div>
    <label htmlFor={id}>{label}</label>
    <input {...props} id={id} aria-invalid={!!error}
      aria-describedby={[props['aria-describedby'],error && id+'-error'].filter(Boolean).join(' ') || undefined}/>
    {error && <p role="alert" id={id+'-error'}>{error}</p>}
  </div>
}
